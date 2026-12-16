// Vercel serverless backend. Storage: Upstash Redis (free), added from
// Vercel > Storage > Upstash for Redis, which sets KV_REST_API_URL / KV_REST_API_TOKEN.
// Environment variables (Vercel > Settings > Environment Variables):
//   ADMIN_KEY, SCANNER_KEY  PINs for the desk and the scanner
//   SECRET                  long random text that signs coupons (never change after coupons go out)
//   MEAL_PRICE              rupees per meal (default 250)
//   TEEN_PRICE              rupees per meal for ages 11 to 18 (default 199)
//   MIN_CONTRIBUTION, MAX_MEALS, EVENT_CODE  optional
//   SMS_KEY                 long random text; the SMS forwarder posts to /api/pgl?sms=SMS_KEY
//   WA_TOKEN, WA_PHONE_ID, WA_VERIFY  WhatsApp Cloud API bot (optional, see README)
//   WA_CAPTION, MEAL_DETAIL optional text for the WhatsApp reply
const crypto = require('crypto');
const { pglCore } = require('../backend/core.js');
const { fetchCampaignPosts, probeDrivePublic, fetchDriveCreative } = require('../backend/campaign-sheet.js');

// The Vercel integration may add a prefix (e.g. STORAGE_KV_REST_API_URL), so match by suffix.
const envEnding = (...ends) => { const k = Object.keys(process.env).find(k => ends.some(e => k === e || k.endsWith('_' + e)) && !/READ_ONLY/.test(k)); return k ? process.env[k] : ''; };
const URL_ = envEnding('KV_REST_API_URL', 'UPSTASH_REDIS_REST_URL');
const TOKEN = envEnding('KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_TOKEN');
const P = process.env.REDIS_PREFIX || 'pgl';

async function redis(cmds) {
  const r = await fetch(URL_ + '/pipeline', { method: 'POST', headers: { authorization: 'Bearer ' + TOKEN, 'content-type': 'application/json' }, body: JSON.stringify(cmds) });
  if (!r.ok) throw new Error('storage ' + r.status);
  const out = await r.json();
  out.forEach(x => { if (x.error) throw new Error('storage: ' + x.error); });
  return out.map(x => x.result);
}

// Loads everything (an event has a few hundred bookings), lets core.js work on it
// in memory, then writes back only what changed.
async function snapshot() {
  const [h, l] = await redis([['HGETALL', P + ':orders'], ['LRANGE', P + ':log', '0', '-1']]);
  const orders = [];
  for (let i = 0; i < (h || []).length; i += 2) orders.push(JSON.parse(h[i + 1]));
  orders.sort((a, b) => a.createdAt < b.createdAt ? -1 : 1);
  return { orders, log: (l || []).map(s => JSON.parse(s)), dirty: new Set(), newLog: [] };
}

async function lock() {
  for (let i = 0; i < 40; i++) {
    const [ok] = await redis([['SET', P + ':lock', '1', 'NX', 'PX', '8000']]);
    if (ok === 'OK') return;
    await new Promise(r => setTimeout(r, 150));
  }
  throw new Error('busy, try again');
}
const unlock = () => redis([['DEL', P + ':lock']]);

const WRITES = new Set(['createOrder', 'adminSetStatus', 'redeem', 'ingestCredit', 'markWhatsApp', 'claimUtr', 'touchPay', 'updatePhone', 'adminLogWhatsApp', 'saidPaid']);
const num = (k, d) => process.env[k] ? Number(process.env[k]) : d;

module.exports = async (req, res) => {
  res.setHeader('cache-control', 'no-store');
  const send = o => res.status(200).json(o);
  const q = req.query || {};
  if (req.method === 'GET' && q.campaignImg) {
    const img = await fetchDriveCreative(String(q.campaignImg));
    const fn = String(q.name || 'creative.jpg').replace(/[^\w .+&()-]/g, '').trim() || 'creative.jpg';
    if (img) {
      res.setHeader('content-type', img.type);
      res.setHeader('content-disposition', `attachment; filename="${fn}"`);
      return res.status(200).send(img.buf);
    }
    const n = parseInt(q.n, 10);
    if (n > 0 && n < 100) return res.redirect(302, `/campaign/creatives/${String(n).padStart(2, '0')}.jpg`);
    return res.status(404).send('Not found');
  }
  if (req.method === 'GET' && q.campaign) {
    try {
      const posts = await fetchCampaignPosts(process.env.CAMPAIGN_SHEET_ID);
      const sample = posts.find(p => p.drive);
      const pub = sample ? await probeDrivePublic(sample.drive) : false;
      res.setHeader('x-drive-public', pub ? '1' : '0');
      return send(posts);
    } catch (e) { return res.status(502).json({ ok: false, error: 'Sheet fetch failed: ' + e.message }); }
  }
  if (!URL_ || !TOKEN) {
    const seen = Object.keys(process.env).filter(k => /REDIS|KV|UPSTASH/.test(k)); // names only, never values
    return send({ ok: false, error: 'Storage is not connected yet. In Vercel, add Storage > Upstash for Redis to this project and redeploy.' + (seen.length ? ' Storage variables found: ' + seen.join(', ') : ' No storage variables found in this deployment.') });
  }
  if (!process.env.SECRET || !process.env.ADMIN_KEY || !process.env.SCANNER_KEY) return send({ ok: false, error: 'Set SECRET, ADMIN_KEY and SCANNER_KEY in Vercel environment variables, then redeploy.' });
  // WhatsApp webhook verification (Meta calls this once when you save the webhook)
  if (req.method === 'GET' && q['hub.mode'] === 'subscribe') {
    return q['hub.verify_token'] && q['hub.verify_token'] === process.env.WA_VERIFY ? res.status(200).send(String(q['hub.challenge'])) : res.status(403).send('no');
  }
  if (req.method === 'GET' && q.img) return serveImage(req, res).catch(() => res.status(500).send('error'));
  if (req.method === 'GET' && q.t) return ticketLinkPage(req, res).catch(() => res.status(500).send('error'));
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = q.sms ? { text: body } : null; } }
  if (req.method === 'GET') body = { action: 'config' };
  if (!body || typeof body !== 'object') return send({ ok: false, error: 'Bad request' });

  try {
    if (body.object === 'whatsapp_business_account') {
      if (process.env.WA_TOKEN && process.env.WA_PHONE_ID) await whatsappIncoming(req, body);
      return send({ ok: true });
    }
    // SMS forwarder app: POST /api/pgl?sms=SMS_KEY with its default {"from":..,"text":..}
    if (q.sms) body = { action: 'ingestCredit', key: String(q.sms), from: body.from, text: body.text || body.message || body.body };
    if (body.action === 'saveTicketImage') return send(await saveTicketImage(body));
    if (body.action === 'config') { const out = await run(body); out.whatsapp = !!(process.env.WA_TOKEN && process.env.WA_PHONE_ID); return send(out); }
    send(await run(body));
  } catch (e) {
    send({ ok: false, code: 'server', error: 'Server error: ' + e.message });
  }
};

// Runs one core.js action against Redis. internal=true allows server-only actions.
async function run(body, internal) {
  const write = WRITES.has(body.action);
  let locked = false;
  try {
    if (write) { await lock(); locked = true; }
    const db = body.action === 'config' ? { orders: [], log: [], dirty: new Set(), newLog: [] } : await snapshot();
    const handle = pglCore({
      settings: {
        adminKey: process.env.ADMIN_KEY, scannerKey: process.env.SCANNER_KEY,
        mealPrice: num('MEAL_PRICE', 250), teenPrice: num('TEEN_PRICE', 199), minContribution: num('MIN_CONTRIBUTION', 100),
        maxMeals: num('MAX_MEALS', 12), eventCode: process.env.EVENT_CODE || 'PGL',
        smsKey: process.env.SMS_KEY || '', matchMinutes: num('MATCH_MINUTES', 30)
      },
      store: {
        listOrders: () => db.orders,
        getOrder: ref => db.orders.find(o => o.ref === ref) || null,
        insertOrder: o => { db.orders.push(o); db.dirty.add(o.ref); },
        updateOrder: (ref, patch) => { Object.assign(db.orders.find(o => o.ref === ref), patch); db.dirty.add(ref); },
        appendLog: e => { db.log.push(e); db.newLog.push(e); },
        listLog: ref => ref ? db.log.filter(e => e.ref === ref) : db.log
      },
      now: () => new Date().toISOString(),
      random: () => crypto.randomInt(1 << 30) / (1 << 30),
      hmac: m => crypto.createHmac('sha256', process.env.SECRET).update(m).digest('base64url'),
      withLock: fn => fn()
    });
    const out = handle(body, internal);
    const cmds = [];
    db.dirty.forEach(ref => cmds.push(['HSET', P + ':orders', ref, JSON.stringify(db.orders.find(o => o.ref === ref))]));
    if (db.newLog.length) cmds.push(['RPUSH', P + ':log', ...db.newLog.map(e => JSON.stringify(e))]);
    if (cmds.length) await redis(cmds);
    return out;
  } finally {
    if (locked) await unlock().catch(() => {});
  }
}

// ---------- ticket image (drawn on the resident's phone, kept for WhatsApp) ----------
async function saveTicketImage(body) {
  const r = await run({ action: 'getOrder', ref: body.ref, viewKey: body.viewKey });
  if (!r.ok) return r;
  if (r.order.status !== 'paid' || !r.order.meals) return { ok: false, error: 'Ticket not issued yet' };
  const m = /^data:image\/(jpeg|png);base64,([A-Za-z0-9+/=]+)$/.exec(String(body.img || ''));
  if (!m || m[2].length > 1500000) return { ok: false, error: 'Bad image' };
  await redis([['SET', P + ':img:' + r.order.ref, m[1] + ':' + m[2], 'EX', String(60 * 864e2)]]);
  return { ok: true };
}
async function serveImage(req, res) {
  const r = await run({ action: 'getOrder', ref: req.query.img, viewKey: req.query.k });
  const [v] = r.ok ? await redis([['GET', P + ':img:' + r.order.ref]]) : [null];
  if (!v) return res.status(404).send('Not found');
  const i = v.indexOf(':');
  res.setHeader('content-type', 'image/' + v.slice(0, i));
  res.status(200).send(Buffer.from(v.slice(i + 1), 'base64'));
}

// Short ticket link for WhatsApp: /t/REF-VIEWKEY (vercel.json rewrites it here).
// WhatsApp reads the og: tags and shows the ticket image as the link preview;
// a person opening it is sent on to their booking page.
async function ticketLinkPage(req, res) {
  const [ref, k] = String(req.query.t).toUpperCase().split('-');
  const r = await run({ action: 'getOrder', ref, viewKey: k });
  const base = 'https://' + (req.headers['x-forwarded-host'] || req.headers.host);
  const page = `${base}/status?ref=${encodeURIComponent(ref)}&k=${encodeURIComponent(k)}`;
  const o = r.ok && r.order;
  const [img] = o ? await redis([['EXISTS', P + ':img:' + o.ref]]) : [0];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const title = o ? `Lunch ticket · ${o.name} · Flat ${o.door}` : 'Sankranti 2027';
  const desc = o ? `${o.meals} meal${o.meals > 1 ? 's' : ''}. Show the QR at the dining entry.` : '';
  res.setHeader('content-type', 'text/html; charset=utf-8');
  res.status(200).send(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(title)}</title>
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
${img ? `<meta property="og:image" content="${esc(`${base}/api/pgl?img=${ref}&k=${k}`)}"><meta property="og:image:width" content="1080"><meta property="og:image:height" content="1500">` : ''}
<meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=${esc(page)}"></head><body><a href="${esc(page)}">Open your ticket</a></body></html>`);
}

// ---------- WhatsApp bot (Cloud API) ----------
// The resident taps "Send to my WhatsApp" on their ticket page, which opens a chat
// with the committee number and a prefilled "TICKET K7M3-ABCD2345". Their message opens
// a 24-hour window, and the bot's reply in it is a free service message (1,000 a month free).
const WA_VER = process.env.WA_GRAPH_VERSION || 'v23.0';
async function waSend(to, msg) {
  const r = await fetch(`https://graph.facebook.com/${WA_VER}/${process.env.WA_PHONE_ID}/messages`, {
    method: 'POST', headers: { authorization: 'Bearer ' + process.env.WA_TOKEN, 'content-type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual', to, ...msg })
  });
  if (!r.ok) console.error('whatsapp send', r.status, await r.text());
  return r.ok;
}
const fill = (t, o) => t.replace(/\{(\w+)\}/g, (_, k) => ({ name: o.name, door: o.door, ref: o.ref, meals: o.meals + ' meal' + (o.meals > 1 ? 's' : ''), detail: process.env.MEAL_DETAIL || '' }[k] ?? ''));
const CAPTION = process.env.WA_CAPTION || 'Vanakkam {name}! 🌾\n\nHere is your Sankranti lunch ticket for Flat {door}: {meals}. {detail}\n\nShow this QR at the dining entry. Save the image in case the network is slow. Happy Pongal!';

async function whatsappIncoming(req, body) {
  const base = 'https://' + (req.headers['x-forwarded-host'] || req.headers.host);
  const msgs = [];
  (body.entry || []).forEach(e => (e.changes || []).forEach(c => ((c.value || {}).messages || []).forEach(m => msgs.push(m))));
  for (const m of msgs) {
    const text = String((m.text && m.text.body) || (m.button && m.button.text) || '').toUpperCase();
    const hit = /\b([2-9A-HJKMNP-Z]{4})\W+([2-9A-HJKMNP-Z]{8})\b/.exec(text);
    if (!hit) {
      await waSend(m.from, { type: 'text', text: { body: 'Vanakkam! 🌾 To get your lunch ticket here, open your booking page and tap "Send to my WhatsApp". Questions? Ask the payment desk on the community group.' } });
      continue;
    }
    const r = await run({ action: 'ticketFor', ref: hit[1], viewKey: hit[2] }, true);
    const o = r.ok && r.order;
    if (!o) { await waSend(m.from, { type: 'text', text: { body: "Sorry, we couldn't find that booking. Please tap the button on your booking page again." } }); continue; }
    if (o.status !== 'paid') { await waSend(m.from, { type: 'text', text: { body: `Your booking ${o.ref} is still waiting for payment confirmation. Once it's confirmed, tap the button on your booking page again.` } }); continue; }
    const page = `${base}/status?ref=${o.ref}&k=${hit[2]}`;
    const [img] = await redis([['EXISTS', P + ':img:' + o.ref]]);
    const caption = fill(CAPTION, o);
    const ok = img
      ? await waSend(m.from, { type: 'image', image: { link: `${base}/api/pgl?img=${o.ref}&k=${hit[2]}`, caption } })
      : await waSend(m.from, { type: 'text', text: { body: caption + '\n\nYour ticket: ' + page, preview_url: true } });
    if (ok) await run({ action: 'markWhatsApp', ref: o.ref, to: m.from }, true);
  }
}

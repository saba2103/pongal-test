// Vercel serverless backend. Storage: Upstash Redis (free), added from
// Vercel > Storage > Upstash for Redis, which sets KV_REST_API_URL / KV_REST_API_TOKEN.
// Environment variables (Vercel > Settings > Environment Variables):
//   ADMIN_KEY, SCANNER_KEY  PINs for the desk and the scanner
//   SECRET                  long random text that signs coupons (never change after coupons go out)
//   MEAL_PRICE              rupees per meal (default 250)
//   MIN_CONTRIBUTION, MAX_MEALS, EVENT_CODE  optional
const crypto = require('crypto');
const { pglCore } = require('../backend/core.js');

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

const WRITES = new Set(['createOrder', 'adminSetStatus', 'redeem']);
const num = (k, d) => process.env[k] ? Number(process.env[k]) : d;

module.exports = async (req, res) => {
  res.setHeader('cache-control', 'no-store');
  const send = o => res.status(200).json(o);
  if (!URL_ || !TOKEN) {
    const seen = Object.keys(process.env).filter(k => /REDIS|KV|UPSTASH/.test(k)); // names only, never values
    return send({ ok: false, error: 'Storage is not connected yet. In Vercel, add Storage > Upstash for Redis to this project and redeploy.' + (seen.length ? ' Storage variables found: ' + seen.join(', ') : ' No storage variables found in this deployment.') });
  }
  if (!process.env.SECRET || !process.env.ADMIN_KEY || !process.env.SCANNER_KEY) return send({ ok: false, error: 'Set SECRET, ADMIN_KEY and SCANNER_KEY in Vercel environment variables, then redeploy.' });
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = null; } }
  if (req.method === 'GET') body = { action: 'config' };
  if (!body || typeof body !== 'object') return send({ ok: false, error: 'Bad request' });

  const write = WRITES.has(body.action);
  let locked = false;
  try {
    if (write) { await lock(); locked = true; }
    const db = body.action === 'config' ? { orders: [], log: [], dirty: new Set(), newLog: [] } : await snapshot();
    const handle = pglCore({
      settings: {
        adminKey: process.env.ADMIN_KEY, scannerKey: process.env.SCANNER_KEY,
        mealPrice: num('MEAL_PRICE', 250), minContribution: num('MIN_CONTRIBUTION', 100),
        maxMeals: num('MAX_MEALS', 12), eventCode: process.env.EVENT_CODE || 'PGL'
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
    const out = handle(body);
    const cmds = [];
    db.dirty.forEach(ref => cmds.push(['HSET', P + ':orders', ref, JSON.stringify(db.orders.find(o => o.ref === ref))]));
    if (db.newLog.length) cmds.push(['RPUSH', P + ':log', ...db.newLog.map(e => JSON.stringify(e))]);
    if (cmds.length) await redis(cmds);
    send(out);
  } catch (e) {
    send({ ok: false, code: 'server', error: 'Server error: ' + e.message });
  } finally {
    if (locked) await unlock().catch(() => {});
  }
};

// Local test server: serves the pages and fakes the Google Sheet with a JSON file.
// From the repo folder:  node dev/server.js
// Then open http://localhost:8787/ (festival site), /pay, /contribute, /admin (PIN 1111), /scan (PIN 2222). SMS key: sms
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { pglCore } = require('../backend/core.js');
const { fetchCampaignPosts, probeDrivePublic, fetchDriveCreative } = require('../backend/campaign-sheet.js');

const ROOT = path.resolve(__dirname, '..');
const DB = process.env.PGL_DB || path.join(__dirname, 'test-data.json');
const PORT = +process.env.PORT || 8787;
const load = () => { try { return JSON.parse(fs.readFileSync(DB, 'utf8')); } catch { return { orders: [], log: [] }; } };
const save = d => fs.writeFileSync(DB, JSON.stringify(d, null, 2));

const store = {
  listOrders: () => load().orders,
  getOrder: ref => load().orders.find(o => o.ref === ref) || null,
  insertOrder: o => { const d = load(); d.orders.push(o); save(d); },
  updateOrder: (ref, patch) => { const d = load(); Object.assign(d.orders.find(o => o.ref === ref), patch); save(d); },
  appendLog: e => { const d = load(); d.log.push(e); save(d); },
  listLog: ref => ref ? load().log.filter(e => e.ref === ref) : load().log
};
const handle = pglCore({
  settings: { adminKey: '1111', scannerKey: '2222', mealPrice: 399, teenPrice: 199, minContribution: 200, maxMeals: 12, eventCode: 'PGL', smsKey: 'sms' },
  store,
  now: () => new Date().toISOString(),
  random: () => crypto.randomInt(1 << 30) / (1 << 30),
  hmac: msg => crypto.createHmac('sha256', 'local-test-secret').update(msg).digest('base64url'),
  withLock: fn => fn()
});

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.json': 'application/json', '.gs': 'text/plain' };
http.createServer((req, res) => {
  const qp = new URLSearchParams(req.url.split('?')[1] || '');
  if (req.method === 'GET' && /^\/api(\/pgl)?$/.test(req.url.split('?')[0]) && qp.get('campaignImg')) {
    fetchDriveCreative(qp.get('campaignImg')).then(img => {
      const fn = String(qp.get('name') || 'creative.jpg').replace(/[^\w .+&()-]/g, '').trim() || 'creative.jpg';
      if (img) {
        res.writeHead(200, { 'content-type': img.type, 'content-disposition': `attachment; filename="${fn}"`, 'cache-control': 'no-store' });
        return res.end(img.buf);
      }
      const n = parseInt(qp.get('n'), 10);
      if (n > 0 && n < 100) { res.writeHead(302, { location: `/campaign/creatives/${String(n).padStart(2, '0')}.jpg` }); return res.end(); }
      res.writeHead(404); res.end('Not found');
    });
    return;
  }
  if (req.method === 'GET' && /^\/api(\/pgl)?$/.test(req.url.split('?')[0]) && qp.get('campaign')) {
    fetchCampaignPosts(process.env.CAMPAIGN_SHEET_ID).then(
      async posts => {
        const sample = posts.find(p => p.drive);
        const pub = sample ? await probeDrivePublic(sample.drive) : false;
        res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-drive-public': pub ? '1' : '0' });
        res.end(JSON.stringify(posts));
      },
      e => { res.writeHead(502, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify({ ok: false, error: e.message })); }
    );
    return;
  }
  // /api = the pages; /api?sms=sms = pretend SMS forwarder (POST {"text": "..."})
  if (req.method === 'POST' && /^\/api(\/pgl)?$/.test(req.url.split('?')[0])) {
    const sms = new URLSearchParams(req.url.split('?')[1] || '').get('sms');
    let body = '';
    req.on('data', c => body += c);
    req.on('end', () => {
      let out;
      try {
        let b = JSON.parse(body);
        if (sms) b = { action: 'ingestCredit', key: sms, from: b.from, text: b.text };
        out = b.action === 'saveTicketImage' ? { ok: true } : handle(b);
      } catch { out = { ok: false, error: 'Bad request' }; }
      setTimeout(() => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(out)); }, 150);
    });
    return;
  }
  let url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/contribute') url = '/pay';
  if (/^\/(pay|status|admin|scan)$/.test(url)) url += '.html'; // clean URLs, same as vercel.json
  let file = path.join(ROOT, url);
  if (file.startsWith(ROOT) && fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404, {'content-type': 'text/html; charset=utf-8'}); return res.end(fs.readFileSync(path.join(ROOT, '404.html'))); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}).listen(PORT, () => console.log(`Sangamam test server: http://localhost:${PORT}/  (data: ${DB})`));

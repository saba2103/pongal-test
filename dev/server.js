// Local test server: serves the pages and fakes the Google Sheet with a JSON file.
// Run from the "Makar Sankranti 2027" folder:  node payments/dev/server.js
// Then open http://localhost:8787/payments/pay.html  (admin PIN 1111, scanner PIN 2222, SMS key sms)
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { pglCore } = require('../backend/core.js');

const ROOT = path.resolve(__dirname, '..', '..');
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
  settings: { adminKey: '1111', scannerKey: '2222', mealPrice: 250, minContribution: 100, maxMeals: 12, eventCode: 'PGL', smsKey: 'sms', uniquePaise: true },
  store,
  now: () => new Date().toISOString(),
  random: () => crypto.randomInt(1 << 30) / (1 << 30),
  hmac: msg => crypto.createHmac('sha256', 'local-test-secret').update(msg).digest('base64url'),
  withLock: fn => fn()
});

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json' };
http.createServer((req, res) => {
  // /api = the pages; /api?sms=sms = pretend SMS forwarder (POST {"text": "..."})
  if (req.method === 'POST' && req.url.split('?')[0] === '/api') {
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
  const url = decodeURIComponent(req.url.split('?')[0]);
  const file = path.join(ROOT, url.endsWith('/') ? url + 'index.html' : url);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('Not found'); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}).listen(PORT, () => console.log(`Pongal payments test server: http://localhost:${PORT}/payments/pay.html  (data: ${DB})`));

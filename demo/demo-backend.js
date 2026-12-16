/* DEMO ONLY: runs the real backend logic (core.js) inside the browser, with
   data in this phone's localStorage instead of the Google Sheet. Load after
   config.js, core.js and common.js. Never use this for the live event. */
(function () {
  const K = 'pgl-demo-db';
  const load = () => { try { return JSON.parse(localStorage.getItem(K)) || { orders: [], log: [] }; } catch (e) { return { orders: [], log: [] }; } };
  const save = d => localStorage.setItem(K, JSON.stringify(d));
  const store = {
    listOrders: () => load().orders,
    getOrder: ref => load().orders.find(o => o.ref === ref) || null,
    insertOrder: o => { const d = load(); d.orders.push(o); save(d); },
    updateOrder: (ref, patch) => { const d = load(); Object.assign(d.orders.find(o => o.ref === ref), patch); save(d); },
    appendLog: e => { const d = load(); d.log.push(e); save(d); },
    listLog: ref => load().log.filter(e => e.ref === ref)
  };

  // Small synchronous SHA-256 / HMAC (core.js expects a sync hmac).
  function sha256(bytes) {
    const K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
    const H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    const l = bytes.length, n = ((l + 9 + 63) >> 6) << 6, m = new Uint8Array(n);
    m.set(bytes); m[l] = 0x80; const dv = new DataView(m.buffer); dv.setUint32(n - 4, l * 8); dv.setUint32(n - 8, Math.floor(l / 0x20000000));
    const w = new Uint32Array(64), r = (x, s) => (x >>> s) | (x << (32 - s));
    for (let i = 0; i < n; i += 64) {
      for (let t = 0; t < 16; t++) w[t] = dv.getUint32(i + t * 4);
      for (let t = 16; t < 64; t++) { const a = w[t - 15], b = w[t - 2]; w[t] = (w[t - 16] + (r(a, 7) ^ r(a, 18) ^ (a >>> 3)) + w[t - 7] + (r(b, 17) ^ r(b, 19) ^ (b >>> 10))) | 0; }
      let [a, b, c, d, e, f, g, h] = H;
      for (let t = 0; t < 64; t++) {
        const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[t] + w[t]) | 0;
        const t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      [a, b, c, d, e, f, g, h].forEach((v, j) => H[j] = (H[j] + v) | 0);
    }
    const out = new Uint8Array(32), ov = new DataView(out.buffer); H.forEach((v, j) => ov.setUint32(j * 4, v)); return out;
  }
  const enc = s => new TextEncoder().encode(s);
  function hmac(key, msg) {
    let k = enc(key); if (k.length > 64) k = sha256(k);
    const kp = new Uint8Array(64); kp.set(k);
    const ip = kp.map(b => b ^ 0x36), op = kp.map(b => b ^ 0x5c), m = enc(msg);
    const inner = new Uint8Array(64 + m.length); inner.set(ip); inner.set(m, 64);
    const outer = new Uint8Array(96); outer.set(op); outer.set(sha256(inner), 64);
    return btoa(String.fromCharCode(...sha256(outer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  window.PGL_HMAC_SELFTEST = () => hmac('key', 'The quick brown fox jumps over the lazy dog'); // = 97yD9DBThCSxMpjmqm-xQ-9NWaFJRhdZl0edvC0aPNg

  const handle = pglCore({
    settings: { adminKey: '1111', scannerKey: '2222', mealPrice: PGL.mealPrice, teenPrice: PGL.teenPrice, minContribution: PGL.minContribution, maxMeals: PGL.maxMeals, eventCode: 'PGL' },
    store, now: () => new Date().toISOString(), random: Math.random,
    hmac: m => hmac('demo-secret-not-for-live-use', m), withLock: fn => fn()
  });

  PGL.demo = true;
  P.api = async (action, data = {}) => {
    await new Promise(r => setTimeout(r, 250));
    const out = handle(Object.assign({ action }, data));
    if (!out.ok) throw Object.assign(new Error(out.error), { code: out.code });
    return out;
  };
  window.PGL_DEMO_RESET = () => localStorage.removeItem(K);

  // The artifact frame blocks confirm(), downloads and app links; keep the demo usable.
  window.confirm = () => true;
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="upi:"],a[href^="gpay:"],a[href^="phonepe:"],a[href^="paytmmp:"]');
    if (!a) return;
    e.preventDefault();
    P.toast('Demo: on the live site this opens your UPI app with the amount and note filled in. No money moves here.');
  }, true);
})();

// Zero-dependency Web Push (RFC 8291 aes128gcm + RFC 8292 VAPID ES256) using Node built-in crypto.
// Works on Vercel Serverless (Node 20/22) and local dev/server.js with no npm packages.
const crypto = require('crypto');

function b64u(buf) {
  return Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromB64(str) {
  const s = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(s + '==='.slice((s.length + 3) % 4), 'base64');
}

function generateVapidKeys() {
  const ecdh = crypto.createECDH('prime256v1');
  ecdh.generateKeys();
  return {
    publicKey: b64u(ecdh.getPublicKey()),
    privateKey: b64u(ecdh.getPrivateKey())
  };
}

function vapidAuthHeader(endpoint, vapid, subject) {
  const origin = new URL(endpoint).origin;
  const pub = fromB64(vapid.publicKey);
  const priv = fromB64(vapid.privateKey);
  if (pub.length !== 65 || pub[0] !== 4 || priv.length !== 32) {
    throw new Error('Invalid VAPID keypair');
  }
  const jwk = {
    kty: 'EC',
    crv: 'P-256',
    x: b64u(pub.subarray(1, 33)),
    y: b64u(pub.subarray(33, 65)),
    d: b64u(priv)
  };
  const keyObj = crypto.createPrivateKey({ key: jwk, format: 'jwk' });
  const header = b64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const payload = b64u(JSON.stringify({
    aud: origin,
    exp: Math.floor(Date.now() / 1000) + 12 * 3600,
    sub: subject || 'mailto:saba@sankrantisangamam2027.vercel.app'
  }));
  const input = header + '.' + payload;
  const sig = crypto.sign('sha256', Buffer.from(input, 'utf8'), { key: keyObj, dsaEncoding: 'ieee-p1363' });
  const jwt = input + '.' + b64u(sig);
  return 'vapid t=' + jwt + ', k=' + vapid.publicKey;
}

function encryptPayload(subscription, payloadStr) {
  const uaPublic = fromB64(subscription.keys && subscription.keys.p256dh);
  const authSecret = fromB64(subscription.keys && subscription.keys.auth);
  if (uaPublic.length !== 65 || authSecret.length < 12) {
    throw new Error('Invalid push subscription keys');
  }

  const asEcdh = crypto.createECDH('prime256v1');
  asEcdh.generateKeys();
  const asPublic = asEcdh.getPublicKey();
  const ecdhSecret = asEcdh.computeSecret(uaPublic);
  const salt = crypto.randomBytes(16);

  // RFC 8291 Section 3.4: derive IKM from ECDH shared secret and client auth secret
  const keyInfo = Buffer.concat([Buffer.from('WebPush: info\0', 'ascii'), uaPublic, asPublic]);
  const ikm = Buffer.from(crypto.hkdfSync('sha256', ecdhSecret, authSecret, keyInfo, 32));

  // RFC 8188 aes128gcm CEK (16 bytes) and NONCE (12 bytes)
  const cekInfo = Buffer.from('Content-Encoding: aes128gcm\0', 'ascii');
  const nonceInfo = Buffer.from('Content-Encoding: nonce\0', 'ascii');
  const cek = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, cekInfo, 16));
  const nonce = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, nonceInfo, 12));

  // Single final record padded with 0x02 delimiter
  const plain = Buffer.concat([Buffer.from(payloadStr, 'utf8'), Buffer.from([2])]);
  const cipher = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  const encrypted = Buffer.concat([cipher.update(plain), cipher.final(), cipher.getAuthTag()]);

  // 86-byte aes128gcm header: salt(16) || rs(4) || idlen(1) || keyid(65)
  const header = Buffer.alloc(21 + asPublic.length);
  salt.copy(header, 0);
  header.writeUInt32BE(4096, 16);
  header.writeUInt8(asPublic.length, 20);
  asPublic.copy(header, 21);

  return Buffer.concat([header, encrypted]);
}

async function sendWebPush(subscription, payloadObj, vapid) {
  if (!subscription || !subscription.endpoint || !subscription.keys) {
    return { ok: false, status: 0, gone: true };
  }
  const body = encryptPayload(subscription, typeof payloadObj === 'string' ? payloadObj : JSON.stringify(payloadObj));
  const auth = vapidAuthHeader(subscription.endpoint, vapid);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 4500);
  try {
    const res = await fetch(subscription.endpoint, {
      method: 'POST',
      headers: {
        Authorization: auth,
        'Content-Type': 'application/octet-stream',
        'Content-Encoding': 'aes128gcm',
        'Content-Length': String(body.length),
        TTL: '86400',
        Urgency: 'high'
      },
      body,
      signal: ctrl.signal
    });
    const gone = res.status === 404 || res.status === 410;
    return { ok: res.status >= 200 && res.status < 300, status: res.status, gone };
  } catch (e) {
    return { ok: false, status: 0, gone: false, error: e && e.message };
  } finally {
    clearTimeout(timer);
  }
}

async function broadcastPush(subsMap, payloadObj, vapid, onlySubId) {
  const entries = Object.entries(subsMap || {}).filter(([id, s]) => s && s.endpoint && (!onlySubId || id === onlySubId));
  if (!entries.length || !vapid || !vapid.publicKey || !vapid.privateKey) {
    return { sent: 0, failed: 0, prunedIds: [] };
  }
  const results = await Promise.all(entries.map(async ([id, sub]) => {
    const r = await sendWebPush(sub, payloadObj, vapid);
    return { id, ...r };
  }));
  let sent = 0, failed = 0;
  const prunedIds = [];
  for (const r of results) {
    if (r.ok) sent++;
    else failed++;
    if (r.gone) prunedIds.push(r.id);
  }
  return { sent, failed, prunedIds };
}

function subIdFor(endpoint) {
  return 's_' + crypto.createHash('sha256').update(String(endpoint || '')).digest('hex').slice(0, 20);
}

module.exports = { generateVapidKeys, vapidAuthHeader, encryptPayload, sendWebPush, broadcastPush, subIdFor };

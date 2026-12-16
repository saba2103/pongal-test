/* =====================================================================
   PONGAL PAYMENTS · shared backend logic
   ---------------------------------------------------------------------
   The same file runs in two places:
     - Google Apps Script (copied in as core.gs), storing rows in a Sheet
     - dev/server.js on a laptop, storing rows in a JSON file for testing
   Each host passes in an `env` with storage, HMAC, clock and settings.
   ===================================================================== */

var PGL_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; // no 0/O, 1/I/L
var TOKEN_PREFIX = 'PGL1';

function pglCore(env) {
  var S = env.settings;

  function err(code, message) { var e = new Error(message); e.code = code; return e; }
  function str(v, max) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max || 60); }
  function doorKey(d) { return String(d || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function doorLabel(d) {
    // Canvas & Cove flat numbers look like C027: "c 27" / "c-027" / "C027" -> "C027". Other formats stay as typed, tidied.
    var k = doorKey(d), m = k.match(/^([A-Z]+)(\d+)$/);
    return m ? m[1] + (m[2].length < 3 ? ('000' + m[2]).slice(-3) : m[2]) : str(d, 12).toUpperCase();
  }
  function randomCode(n) {
    var s = '';
    for (var i = 0; i < n; i++) s += PGL_ALPHABET.charAt(Math.floor(env.random() * PGL_ALPHABET.length));
    return s;
  }
  function requireKey(key, role) {
    var ok = role === 'admin' ? key === S.adminKey : role === 'sms' ? (!!S.smsKey && key === S.smsKey) : (key === S.scannerKey || key === S.adminKey);
    if (!key || !ok) throw err('auth', 'Wrong PIN');
  }
  function sign(ref, meals) { return env.hmac(TOKEN_PREFIX + '.' + ref + '.' + meals).slice(0, 16); }
  function tokenFor(o) { return TOKEN_PREFIX + '.' + o.ref + '.' + o.meals + '.' + sign(o.ref, o.meals); }
  function noteFor(ref, door, name) {
    // UPI notes are short; keep it under ~40 chars so every app shows it whole.
    return str(S.eventCode + ' ' + ref + ' ' + door + ' ' + name, 40);
  }
  function markAutoPaid(o, c, info) {
    var patch = { status: 'paid', paidAt: env.now(), paidBy: 'auto', utr: c.utr, paidAmount: c.amount };
    env.store.updateOrder(o.ref, patch);
    for (var k in patch) o[k] = patch[k];
    log(o, 'status:paid', 0, 'sms', 'auto', info);
  }
  function paise(n) { return Math.round(+n * 100); }
  // Reads a bank / UPI app credit alert. Returns null for debits and anything else.
  function parseCredit(text) {
    var t = String(text || '').replace(/\s+/g, ' ');
    var c = t.search(/credited|received|deposited|\bcredit\b/i);
    if (c < 0) return null;
    var d = t.search(/debited|\bsent\b|paid to|withdrawn|\bdebit\b/i);
    if (d >= 0 && d < c) return null;
    if (/\botp\b|one time password/i.test(t)) return null;
    var m = t.match(/(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i);
    if (!m) return null;
    var amount = +m[1].replace(/,/g, '');
    if (!(amount > 0)) return null;
    var u = t.match(/(?:utr|ref(?:erence)?(?: no\.?| number)?|upi)[^\d]{0,12}(\d{12})\b/i) || t.match(/\b(\d{12})\b/);
    return { amount: amount, utr: u ? u[1] : '' };
  }
  // price for ages 11 to 18; falls back to the adult price where it isn't set
  function tp() { return S.teenPrice == null || isNaN(S.teenPrice) ? S.mealPrice : S.teenPrice; }
  function upi() { return String(S.upiId || '').replace(/\s+/g, ''); }
  function publicOrder(o) {
    return {
      ref: o.ref, door: o.door, name: o.name, meals: +o.meals, kids: +o.kids || 0, teens: +o.teens || 0, contribution: +o.contribution,
      amount: +o.amount, note: o.note, status: o.status, createdAt: o.createdAt,
      paidAt: o.paidAt || null, used: +o.used || 0, lastUsedAt: o.lastUsedAt || null,
      autoPaid: o.paidBy === 'auto', claimedUtr: o.claimedUtr || ''
    };
  }
  function adminOrder(o) {
    var p = publicOrder(o);
    p.phone = o.phone || ''; p.paidBy = o.paidBy || ''; p.viewKey = o.viewKey; p.utr = o.utr || ''; p.waSentAt = o.waSentAt || ''; p.saidPaidAt = o.saidPaidAt || ''; p.remindedAt = o.remindedAt || ''; p.thanksSentAt = o.thanksSentAt || ''; p.couponRemindedAt = o.couponRemindedAt || '';
    if (o.status === 'paid' && +o.meals > 0) p.token = tokenFor(o);
    return p;
  }
  function log(o, action, count, method, by, detail, extra) {
    var e = { time: env.now(), ref: o.ref, door: o.door, action: action, count: count || 0, method: method || '', by: str(by, 30) };
    if (detail) e.detail = str(detail, 200);
    for (var x in extra || {}) e[x] = extra[x];
    env.store.appendLog(e);
  }

  var actions = {
    config: function () {
      var out = { mealPrice: S.mealPrice, teenPrice: tp(), minContribution: S.minContribution, eventCode: S.eventCode };
      if (upi()) out.upiId = upi();
      return out;
    },

    createOrder: function (p) {
      var door = doorLabel(p.door), name = str(p.name, 40), phone = str(p.phone, 15).replace(/[^\d+]/g, '');
      // meals = everyone on the coupon; teens = how many pay the teen price (11 to 18);
      // kids = how many eat free (10 and under, they still need a seat at the entry)
      var meals = Math.floor(+p.meals || 0), kids = Math.floor(+p.kids || 0), teens = Math.floor(+p.teens || 0), contribution = Math.floor(+p.contribution || 0);
      if (!doorKey(door) || doorKey(door).length > 8) throw err('input', 'Enter your flat number, like A123');
      if (name.length < 2) throw err('input', 'Enter your name');
      if (meals < 0 || meals > S.maxMeals) throw err('input', 'Meals must be between 0 and ' + S.maxMeals);
      if (kids < 0 || teens < 0 || kids + teens > meals) throw err('input', 'Check the number of kids');
      if (kids && kids === meals) throw err('input', 'Add at least one person aged 11 or up');
      if (contribution < 0 || contribution > 100000) throw err('input', 'Check the contribution amount');
      if (contribution > 0 && contribution < S.minContribution) throw err('input', 'Minimum contribution is ₹' + S.minContribution);
      var amount = (meals - kids - teens) * S.mealPrice + teens * tp() + contribution;
      if (amount <= 0) throw err('input', 'Pick at least one meal or a contribution');
      phone = phone.replace(/^\+/, '').replace(/^0/, '');
      if (/^[6-9]\d{9}$/.test(phone)) phone = '91' + phone;
      if (!/^91[6-9]\d{9}$/.test(phone)) throw err('input', 'Enter your 10-digit WhatsApp number');
      return env.withLock(function () {
        var ref;
        for (var tries = 0; tries < 20; tries++) { ref = randomCode(4); if (!env.store.getOrder(ref)) break; }
        var o = {
          ref: ref, createdAt: env.now(), door: door, doorKey: doorKey(door), name: name, phone: phone,
          meals: meals, kids: kids, teens: teens, contribution: contribution, amount: amount, note: noteFor(ref, door, name),
          status: 'pending', paidAt: '', paidBy: '', viewKey: randomCode(8), used: 0, lastUsedAt: ''
        };
        env.store.insertOrder(o);
        log(o, 'created', meals, 'web', name);
        var out = publicOrder(o); out.phone = o.phone;
        var res = { order: out, viewKey: o.viewKey };
        if (upi()) res.upiId = upi();
        return res;
      });
    },

    getOrder: function (p) {
      var o = env.store.getOrder(str(p.ref, 8).toUpperCase());
      if (!o || o.viewKey !== p.viewKey) throw err('notfound', 'Booking not found');
      var out = publicOrder(o);
      if (o.status === 'paid' && +o.meals > 0) out.token = tokenFor(o);
      out.phone = o.phone || '';
      var res = { order: out };
      if (upi()) res.upiId = upi();
      return res;
    },

    // Resident fixes their WhatsApp number from their booking page.
    updatePhone: function (p) {
      var phone = String(p.phone || '').replace(/[^\d]/g, '').replace(/^0/, '');
      if (/^[6-9]\d{9}$/.test(phone)) phone = '91' + phone;
      if (!/^91[6-9]\d{9}$/.test(phone)) throw err('input', 'Enter your 10-digit WhatsApp number');
      return env.withLock(function () {
        var o = env.store.getOrder(str(p.ref, 8).toUpperCase());
        if (!o || o.viewKey !== p.viewKey) throw err('notfound', 'Booking not found');
        env.store.updateOrder(o.ref, { phone: phone });
        log(o, 'phone', 0, 'web', o.name, 'WhatsApp number changed');
        return { phone: phone };
      });
    },

    adminList: function (p) {
      requireKey(p.key, 'admin');
      return { orders: env.store.listOrders().map(adminOrder).reverse() };
    },

    adminLog: function (p) {
      requireKey(p.key, 'admin');
      return { log: env.store.listLog().slice().reverse() };
    },

    adminSetStatus: function (p) {
      requireKey(p.key, 'admin');
      var status = p.status;
      if (['paid', 'pending', 'cancelled'].indexOf(status) < 0) throw err('input', 'Bad status');
      return env.withLock(function () {
        var o = env.store.getOrder(str(p.ref, 8).toUpperCase());
        if (!o) throw err('notfound', 'Booking not found');
        if (status !== 'paid' && +o.used > 0) throw err('state', 'Meals were already served on this coupon');
        var patch = { status: status, paidAt: status === 'paid' ? env.now() : '', paidBy: status === 'paid' ? str(p.by, 30) : '' };
        env.store.updateOrder(o.ref, patch);
        log(o, 'status:' + status, 0, 'admin', p.by);
        for (var k in patch) o[k] = patch[k];
        return { order: adminOrder(o) };
      });
    },

    adminUpdateOrder: function (p) {
      requireKey(p.key, 'admin');
      return env.withLock(function () {
        var o = env.store.getOrder(str(p.ref, 8).toUpperCase());
        if (!o) throw err('notfound', 'Booking not found');
        var door = p.door != null ? doorLabel(p.door) : o.door;
        if (!doorKey(door) || doorKey(door).length > 8) throw err('input', 'Enter a flat number, like A123');
        var name = p.name != null ? str(p.name, 40) : o.name;
        if (name.length < 1) throw err('input', 'Enter a name');
        var phone = p.phone != null ? String(p.phone).replace(/[^\d+]/g, '').replace(/^\+/, '').replace(/^0/, '') : (o.phone || '');
        if (/^[6-9]\d{9}$/.test(phone)) phone = '91' + phone;
        if (phone && !/^\d{10,15}$/.test(phone)) throw err('input', 'Enter a valid 10-digit WhatsApp number');
        var teens = p.teens != null ? Math.floor(+p.teens || 0) : (+o.teens || 0);
        var kids = p.kids != null ? Math.floor(+p.kids || 0) : (+o.kids || 0);
        var meals = p.adults != null ? (Math.floor(+p.adults || 0) + teens + kids) : (p.meals != null ? Math.floor(+p.meals || 0) : (+o.meals || 0));
        if (meals < 0 || meals > 50 || teens < 0 || kids < 0 || teens + kids > meals) throw err('input', 'Check the plate counts');
        var contribution = p.contribution != null ? Math.floor(+p.contribution || 0) : (+o.contribution || 0);
        if (contribution < 0 || contribution > 500000) throw err('input', 'Check the contribution amount');
        var calcAmt = (meals - kids - teens) * S.mealPrice + teens * tp() + contribution;
        var amount = (p.amount != null && p.amount !== '' && isFinite(+p.amount)) ? Math.round(+p.amount) : calcAmt;
        if (amount < 0 || (meals === 0 && contribution === 0 && amount === 0)) throw err('input', 'Booking needs plates or a contribution');
        var used = p.used != null ? Math.floor(+p.used || 0) : (+o.used || 0);
        if (used < 0 || used > meals) throw err('input', 'Served meals must be between 0 and ' + meals);
        var status = p.status || o.status;
        if (['paid', 'pending', 'cancelled'].indexOf(status) < 0) throw err('input', 'Bad status');
        var oldAutoNote = noteFor(o.ref, o.door, o.name);
        var rawNote = p.note != null ? str(p.note, 60) : o.note;
        var note = (!rawNote || rawNote === oldAutoNote) ? noteFor(o.ref, door, name) : rawNote;
        var patch = {
          door: door, doorKey: doorKey(door), name: name, phone: phone,
          meals: meals, teens: teens, kids: kids, contribution: contribution,
          amount: amount, used: used, status: status, note: note
        };
        if (status === 'paid' && o.status !== 'paid') { patch.paidAt = env.now(); patch.paidBy = str(p.by, 30); }
        else if (status !== 'paid' && o.status === 'paid') { patch.paidAt = ''; patch.paidBy = ''; }
        env.store.updateOrder(o.ref, patch);
        for (var k in patch) o[k] = patch[k];
        log(o, 'edited', meals, 'admin', p.by, door + ' · ' + name + ' · Rs ' + amount);
        return { order: adminOrder(o) };
      });
    },

    adminDeleteOrder: function (p) {
      requireKey(p.key, 'admin');
      return env.withLock(function () {
        var o = env.store.getOrder(str(p.ref, 8).toUpperCase());
        if (!o) throw err('notfound', 'Booking not found');
        env.store.deleteOrder(o.ref);
        return { deleted: o.ref };
      });
    },

    // Called by the SMS forwarder on the phone that receives the money (or the
    // Gmail alert script). Marks the matching waiting booking paid, no desk needed.
    ingestCredit: function (p) {
      requireKey(p.key, 'sms');
      var text = str(p.text, 600), c = parseCredit(text);
      if (!c) return { matched: false, reason: 'not a credit alert' };
      return env.withLock(function () {
        if (c.utr && env.store.listOrders().some(function (o) { return o.utr === c.utr; })) return { matched: false, reason: 'duplicate', utr: c.utr };
        var pending = env.store.listOrders().filter(function (o) { return o.status === 'pending'; });
        var since = Date.parse(env.now()) - (S.matchMinutes || 30) * 60000;
        var same = function (o) { return paise(o.amount) === paise(c.amount); };
        var recent = function (o) { return Date.parse(o.createdAt) > since || Date.parse(o.payOpenedAt || 0) > since; };
        // 0) the resident already pasted this UPI ref on their booking page
        var byClaim = c.utr ? pending.filter(function (o) { return o.claimedUtr === c.utr; }) : [];
        // 1) the note made it into the alert: "PGL K7M3 ..."
        var byRef = pending.filter(function (o) { return new RegExp('\\b' + S.eventCode + '\\W*' + o.ref + '\\b', 'i').test(text); });
        // 2) the amount, among bookings started in the last 30 minutes (old abandoned
        //    ones would clash), else among all waiting bookings if only one has it
        var open = pending.filter(function (o) { return same(o) && !o.claimedUtr; });
        var byAmt = open.filter(recent);
        if (!byAmt.length) byAmt = open;
        var hit = byClaim.length === 1 ? byClaim[0] : byRef.length === 1 && paise(byRef[0].amount) <= paise(c.amount) ? byRef[0] : byAmt.length === 1 ? byAmt[0] : null;
        var info = 'Rs ' + c.amount + (c.utr ? ' UTR ' + c.utr : '') + (p.from ? ' via ' + str(p.from, 20) : '');
        if (!hit) {
          log({ ref: '', door: '' }, 'credit:unmatched', 0, 'sms', 'auto', info + (byAmt.length > 1 ? ' (' + byAmt.length + ' bookings waiting with this amount)' : '') + ' :: ' + text, { utr: c.utr, amount: c.amount });
          return { matched: false, reason: byAmt.length > 1 ? 'ambiguous' : 'no booking with this amount', amount: c.amount };
        }
        markAutoPaid(hit, c, info);
        return { matched: true, ref: hit.ref };
      });
    },

    // Resident pastes the 12-digit UPI ref from their payment app. Matches a credit
    // that already arrived, or is kept so the next alert with that ref matches.
    claimUtr: function (p) {
      var utr = String(p.utr || '').replace(/\D/g, '');
      if (!/^\d{12}$/.test(utr)) throw err('input', 'The UPI reference is the 12-digit number in your payment app (UTR / UPI Ref No.)');
      return env.withLock(function () {
        var o = env.store.getOrder(str(p.ref, 8).toUpperCase());
        if (!o || o.viewKey !== p.viewKey) throw err('notfound', 'Booking not found');
        if (o.status !== 'pending') return { order: publicOrder(o) };
        if (env.store.listOrders().some(function (x) { return x.utr === utr || (x.claimedUtr === utr && x.ref !== o.ref); })) throw err('input', 'This UPI reference is already used on another booking. Ask the payment desk.');
        var credit = env.store.listLog().filter(function (e) { return e.action === 'credit:unmatched' && e.utr === utr; })[0];
        if (credit && paise(credit.amount) >= paise(o.amount)) {
          markAutoPaid(o, { utr: utr, amount: credit.amount }, 'Rs ' + credit.amount + ' UTR ' + utr + ' (ref given by resident)');
        } else {
          env.store.updateOrder(o.ref, { claimedUtr: utr }); o.claimedUtr = utr;
          log(o, 'utr:claimed', 0, 'web', o.name, 'UTR ' + utr + (credit ? ' (credit found but amount is Rs ' + credit.amount + ')' : ' (waiting for the bank alert)'));
        }
        return { order: publicOrder(o) };
      });
    },
    saidPaid: function (p) {
      return env.withLock(function () {
        var o = env.store.getOrder(str(p.ref, 8).toUpperCase());
        if (!o || o.viewKey !== p.viewKey || o.status !== 'pending') return {};
        env.store.updateOrder(o.ref, { saidPaidAt: env.now() });
        log(o, 'saidpaid', 0, 'web', o.name);
        return {};
      });
    },
    touchPay: function (p) {
      return env.withLock(function () {
        var o = env.store.getOrder(str(p.ref, 8).toUpperCase());
        if (!o || o.viewKey !== p.viewKey || o.status !== 'pending') return {};
        env.store.updateOrder(o.ref, { payOpenedAt: env.now() });
        return {};
      });
    },

    // Server-side only (WhatsApp bot): looks up a booking from "ref + viewKey".
    ticketFor: function (p) {
      if (!p.internal) throw err('input', 'Unknown action');
      var o = env.store.getOrder(str(p.ref, 8).toUpperCase());
      if (!o || o.viewKey !== str(p.viewKey, 12).toUpperCase()) return { order: null };
      return { order: publicOrder(o), phone: o.phone || '' };
    },
    adminLogWhatsApp: function (p) {
      requireKey(p.key, 'admin');
      var remind = p.kind === 'remind';
      return env.withLock(function () {
        var o = env.store.getOrder(str(p.ref, 8).toUpperCase());
        if (!o) throw err('notfound', 'Booking not found');
        var at = env.now();
        var cr = p.kind === 'couponremind';
        var field = remind ? 'remindedAt' : cr ? 'couponRemindedAt' : p.kind === 'thanks' ? 'thanksSentAt' : 'waSentAt', patch = {};
        patch[field] = at;
        env.store.updateOrder(o.ref, patch);
        log(o, remind ? 'whatsapp:remind' : cr ? 'whatsapp:couponremind' : p.kind === 'thanks' ? 'whatsapp:thanks' : 'whatsapp', 0, 'desk', p.by, 'to ' + (o.phone || ''));
        return { at: at };
      });
    },
    markWhatsApp: function (p) {
      if (!p.internal) throw err('input', 'Unknown action');
      return env.withLock(function () {
        var o = env.store.getOrder(p.ref);
        if (!o) return {};
        env.store.updateOrder(o.ref, { waSentAt: env.now() });
        log(o, 'whatsapp', 0, 'whatsapp', str(p.to, 15));
        return {};
      });
    },

    scanVerify: function (p) {
      requireKey(p.key, 'scanner');
      var parts = String(p.token || '').trim().split('.');
      if (parts.length !== 4 || parts[0] !== TOKEN_PREFIX) throw err('invalid', 'Not a festival coupon');
      var ref = parts[1], meals = parts[2];
      if (sign(ref, meals) !== parts[3]) throw err('invalid', 'Fake or damaged coupon. Signature does not match.');
      var o = env.store.getOrder(ref);
      if (!o) throw err('invalid', 'Coupon not found');
      if (o.status !== 'paid') throw err('invalid', 'This booking is not marked paid (' + o.status + ')');
      if (String(o.meals) !== meals) throw err('invalid', 'Coupon is out of date. Ask the desk to reissue it.');
      return { order: publicOrder(o), log: env.store.listLog(o.ref) };
    },

    scanSearch: function (p) {
      requireKey(p.key, 'scanner');
      var k = doorKey(p.door);
      if (!k) throw err('input', 'Enter a flat number');
      var list = env.store.listOrders().filter(function (o) { return o.doorKey === k && o.status !== 'cancelled'; });
      return { orders: list.map(function (o) { var r = publicOrder(o); r.log = env.store.listLog(o.ref); return r; }) };
    },

    redeem: function (p) {
      requireKey(p.key, 'scanner');
      var count = Math.floor(+p.count || 0);
      if (count < 1) throw err('input', 'Admit at least 1');
      return env.withLock(function () {
        var o = env.store.getOrder(str(p.ref, 8).toUpperCase());
        if (!o) throw err('notfound', 'Booking not found');
        if (o.status !== 'paid') throw err('state', 'Not paid yet');
        var used = +o.used || 0, left = +o.meals - used;
        if (left <= 0) throw err('used', 'All ' + o.meals + ' meals on this coupon are already used');
        if (count > left) throw err('state', 'Only ' + left + ' meal' + (left > 1 ? 's' : '') + ' left');
        var now = env.now();
        env.store.updateOrder(o.ref, { used: used + count, lastUsedAt: now });
        o.used = used + count; o.lastUsedAt = now;
        log(o, 'served', count, p.method === 'manual' ? 'manual' : 'qr', p.by);
        return { order: publicOrder(o), log: env.store.listLog(o.ref) };
      });
    }
  };

  return function handle(req, internal) {
    if (req) req.internal = !!internal;
    try {
      var fn = actions[req && req.action];
      if (!fn) throw err('input', 'Unknown action');
      var data = fn(req);
      data.ok = true;
      return data;
    } catch (e) {
      return { ok: false, code: e.code || 'server', error: e.code ? e.message : 'Server error: ' + e.message };
    }
  };
}

if (typeof module !== 'undefined') module.exports = { pglCore: pglCore, TOKEN_PREFIX: TOKEN_PREFIX };

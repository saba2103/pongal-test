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
    // "c 302" / "C302" / "c-302" -> "C-302". Leaves other formats tidy but as typed.
    var k = doorKey(d), m = k.match(/^([A-Z]+)(\d+)$/);
    return m ? m[1] + '-' + m[2] : str(d, 12).toUpperCase();
  }
  function randomCode(n) {
    var s = '';
    for (var i = 0; i < n; i++) s += PGL_ALPHABET.charAt(Math.floor(env.random() * PGL_ALPHABET.length));
    return s;
  }
  function requireKey(key, role) {
    var ok = role === 'admin' ? key === S.adminKey : (key === S.scannerKey || key === S.adminKey);
    if (!key || !ok) throw err('auth', 'Wrong PIN');
  }
  function sign(ref, meals) { return env.hmac(TOKEN_PREFIX + '.' + ref + '.' + meals).slice(0, 16); }
  function tokenFor(o) { return TOKEN_PREFIX + '.' + o.ref + '.' + o.meals + '.' + sign(o.ref, o.meals); }
  function noteFor(ref, door, name) {
    // UPI notes are short; keep it under ~40 chars so every app shows it whole.
    return str(S.eventCode + ' ' + ref + ' ' + door + ' ' + name, 40);
  }
  function publicOrder(o) {
    return {
      ref: o.ref, door: o.door, name: o.name, meals: +o.meals, contribution: +o.contribution,
      amount: +o.amount, note: o.note, status: o.status, createdAt: o.createdAt,
      paidAt: o.paidAt || null, used: +o.used || 0, lastUsedAt: o.lastUsedAt || null
    };
  }
  function adminOrder(o) {
    var p = publicOrder(o);
    p.phone = o.phone || ''; p.paidBy = o.paidBy || ''; p.viewKey = o.viewKey;
    if (o.status === 'paid' && +o.meals > 0) p.token = tokenFor(o);
    return p;
  }
  function log(o, action, count, method, by) {
    env.store.appendLog({ time: env.now(), ref: o.ref, door: o.door, action: action, count: count || 0, method: method || '', by: str(by, 30) });
  }

  var actions = {
    config: function () {
      return { mealPrice: S.mealPrice, minContribution: S.minContribution, eventCode: S.eventCode };
    },

    createOrder: function (p) {
      var door = doorLabel(p.door), name = str(p.name, 40), phone = str(p.phone, 15).replace(/[^\d+]/g, '');
      var meals = Math.floor(+p.meals || 0), contribution = Math.floor(+p.contribution || 0);
      if (!doorKey(door) || doorKey(door).length > 8) throw err('input', 'Enter your door number, like C-302');
      if (name.length < 2) throw err('input', 'Enter your name');
      if (meals < 0 || meals > S.maxMeals) throw err('input', 'Meals must be between 0 and ' + S.maxMeals);
      if (contribution < 0 || contribution > 100000) throw err('input', 'Check the contribution amount');
      if (contribution > 0 && contribution < S.minContribution) throw err('input', 'Minimum contribution is ₹' + S.minContribution);
      var amount = meals * S.mealPrice + contribution;
      if (amount <= 0) throw err('input', 'Pick at least one meal or a contribution');
      return env.withLock(function () {
        var ref;
        for (var tries = 0; tries < 20; tries++) { ref = randomCode(4); if (!env.store.getOrder(ref)) break; }
        var o = {
          ref: ref, createdAt: env.now(), door: door, doorKey: doorKey(door), name: name, phone: phone,
          meals: meals, contribution: contribution, amount: amount, note: noteFor(ref, door, name),
          status: 'pending', paidAt: '', paidBy: '', viewKey: randomCode(8), used: 0, lastUsedAt: ''
        };
        env.store.insertOrder(o);
        log(o, 'created', meals, 'web', name);
        return { order: publicOrder(o), viewKey: o.viewKey };
      });
    },

    getOrder: function (p) {
      var o = env.store.getOrder(str(p.ref, 8).toUpperCase());
      if (!o || o.viewKey !== p.viewKey) throw err('notfound', 'Booking not found');
      var out = publicOrder(o);
      if (o.status === 'paid' && +o.meals > 0) out.token = tokenFor(o);
      return { order: out };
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
      if (!k) throw err('input', 'Enter a door number');
      var list = env.store.listOrders().filter(function (o) { return o.doorKey === k && o.status !== 'cancelled'; });
      return { orders: list.map(publicOrder) };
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

  return function handle(req) {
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

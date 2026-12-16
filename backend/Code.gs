/* =====================================================================
   PONGAL PAYMENTS · Google Apps Script backend (free)
   ---------------------------------------------------------------------
   Setup (once, about 5 minutes; see README.md for screenshots-level steps)
   1. Create a Google Sheet. Extensions > Apps Script.
   2. Paste this file as Code.gs and backend/core.js as a new file core.gs.
   3. Project Settings > Script properties, add:
        SECRET       long random text (signs the coupon QR codes; never share)
        ADMIN_KEY    PIN for the admin page (payment desk)
        SCANNER_KEY  PIN for the volunteers at the dining entry
        MEAL_PRICE   price of one meal in rupees, e.g. 250
      Optional: MIN_CONTRIBUTION (default 100), MAX_MEALS (default 12), EVENT_CODE (default PGL)
   4. Run setup() once from the editor and allow access.
   5. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone.
      Copy the /exec URL into payments/config.js (apiUrl).
   ===================================================================== */

var ORDER_COLS = ['ref', 'createdAt', 'door', 'doorKey', 'name', 'phone', 'meals', 'contribution', 'amount', 'note',
  'status', 'paidAt', 'paidBy', 'viewKey', 'used', 'lastUsedAt', 'kids', 'teens', 'tokenNo'];
var LOG_COLS = ['time', 'ref', 'door', 'action', 'count', 'method', 'by'];

function setup() {
  var ss = SpreadsheetApp.getActive();
  [['Orders', ORDER_COLS], ['Log', LOG_COLS]].forEach(function (s) {
    var sh = ss.getSheetByName(s[0]) || ss.insertSheet(s[0]);
    sh.getRange(1, 1, 1, s[1].length).setValues([s[1]]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange('A:Z').setNumberFormat('@'); // keep refs and doors as plain text
  });
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('SECRET')) props.setProperty('SECRET', Utilities.getUuid() + Utilities.getUuid());
}

function sheetStore_() {
  var ss = SpreadsheetApp.getActive();
  var orders = ss.getSheetByName('Orders'), logs = ss.getSheetByName('Log');
  var cache = null;
  function rows() {
    if (cache) return cache;
    var n = orders.getLastRow() - 1;
    var vals = n > 0 ? orders.getRange(2, 1, n, ORDER_COLS.length).getValues() : [];
    cache = vals.map(function (r, i) {
      var o = { _row: i + 2 };
      ORDER_COLS.forEach(function (c, j) { o[c] = r[j] === '' ? '' : String(r[j]); });
      return o;
    });
    return cache;
  }
  return {
    listOrders: function () { return rows(); },
    getOrder: function (ref) { return rows().filter(function (o) { return o.ref === ref; })[0] || null; },
    insertOrder: function (o) {
      orders.appendRow(ORDER_COLS.map(function (c) { return o[c] == null ? '' : String(o[c]); }));
      cache = null;
    },
    updateOrder: function (ref, patch) {
      var o = this.getOrder(ref);
      Object.keys(patch).forEach(function (k) {
        if (ORDER_COLS.indexOf(k) >= 0) orders.getRange(o._row, ORDER_COLS.indexOf(k) + 1).setValue(String(patch[k]));
        o[k] = String(patch[k]);
      });
    },
    deleteOrder: function (ref) {
      var o = this.getOrder(ref);
      if (o) { orders.deleteRow(o._row); cache = null; }
    },
    appendLog: function (e) { logs.appendRow(LOG_COLS.map(function (c) { return String(e[c] == null ? '' : e[c]); })); },
    listLog: function (ref) {
      var n = logs.getLastRow() - 1;
      if (n < 1) return [];
      return logs.getRange(2, 1, n, LOG_COLS.length).getValues()
        .filter(function (r) { return !ref || String(r[1]) === ref; })
        .map(function (r) { var e = {}; LOG_COLS.forEach(function (c, j) { e[c] = String(r[j]); }); return e; });
    },
    getNextTokenNo: function () {
      var v = parseInt(PropertiesService.getScriptProperties().getProperty('NEXT_TOKEN_NO'), 10);
      return v >= 1 ? v : 1;
    },
    setNextTokenNo: function (n) {
      PropertiesService.getScriptProperties().setProperty('NEXT_TOKEN_NO', String(Math.max(1, Math.floor(+n || 1))));
    }
  };
}

function handler_() {
  var P = PropertiesService.getScriptProperties();
  var num = function (k, d) { var v = P.getProperty(k); return v ? Number(v) : d; };
  return pglCore({
    settings: {
      adminKey: P.getProperty('ADMIN_KEY'), scannerKey: P.getProperty('SCANNER_KEY'),
      upiId: P.getProperty('UPI_ID') || '',
      mealPrice: num('MEAL_PRICE', 250), teenPrice: num('TEEN_PRICE', 199), minContribution: num('MIN_CONTRIBUTION', 100),
      maxMeals: num('MAX_MEALS', 12), eventCode: P.getProperty('EVENT_CODE') || 'PGL'
    },
    store: sheetStore_(),
    now: function () { return new Date().toISOString(); },
    random: Math.random,
    hmac: function (msg) {
      var b = Utilities.computeHmacSha256Signature(msg, P.getProperty('SECRET'));
      return Utilities.base64EncodeWebSafe(b).replace(/=+$/, '');
    },
    withLock: function (fn) {
      var lock = LockService.getScriptLock();
      lock.waitLock(20000);
      try { return fn(); } finally { SpreadsheetApp.flush(); lock.releaseLock(); }
    }
  });
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// The pages send JSON as text/plain so the browser skips the CORS preflight Apps Script can't answer.
function doPost(e) {
  var req;
  try { req = JSON.parse(e.postData.contents); } catch (x) { return json_({ ok: false, error: 'Bad request' }); }
  return json_(handler_()(req));
}

function doGet() { return json_(handler_()({ action: 'config' })); }

/* =====================================================================
   SANKRANTI SANGAMAM 2027 · WhatsApp message templates
   ---------------------------------------------------------------------
   Single source of default WhatsApp messages across /admin and /status.
   You can edit defaults here in code, OR edit them live anytime inside
   /admin → "Templates" (saved in Upstash Redis, no redeploy needed).

   Available placeholders:
     {name}          Resident's name (e.g. Navjeet)
     {flat}          Flat number (e.g. D194)
     {meals}         Meal count with word (e.g. 3 meals, 1 meal)
     {mealsCount}    Meal count number only (e.g. 3)
     {tokenNo}       3-digit coupon number (e.g. 001)
     {ref}           4-char booking reference (e.g. GBAB)
     {amount}        Total amount formatted in ₹ (e.g. ₹798)
     {contribution}  Contribution amount formatted in ₹ (e.g. ₹500)
     {detail}        Feast date, time & venue (e.g. Sat 9 Jan · 1–3 PM · Event area)
     {payLink}       Direct payment retry link (used in "Not received")
     {helpName}      Payment contact name from config.js (e.g. Saba)
   ===================================================================== */
(function () {
  'use strict';

  const DEFAULTS = {
    coupon:
      'Hi {name}! 🌾\n\n' +
      'Your payment is confirmed. Thank you! ✅\n\n' +
      '🎟️ Flat {flat} · {meals}\n' +
      '📅 {detail}\n\n' +
      'Please show this coupon at the dining entry.\n' +
      'See you there. Happy Pongal & Sankranti! ☀️',

    reminder:
      'Vanakkam {name}! 🌾 A quick reminder: the Sangamam feast is on {detail}\n\n' +
      'Your coupon (#{tokenNo}) for flat {flat} ({meals}) is coming next in this chat. Please keep it handy and show the QR at the dining entry.\n\n' +
      'See you there! Happy Pongal!',

    thanks:
      'Vanakkam {name}! 🙏 We received your festival contribution of {contribution} (flat {flat}).\n\n' +
      'Thank you for helping make Sankranti Sangamam 2027 happen for the whole community. A small thank-you card is coming next in this chat.\n\n' +
      'Happy Pongal! 🌾',

    paymentFollowup:
      'Vanakkam {name}! 🌾 We couldn\'t find your payment of {amount} for your Sankranti Sangamam booking (Flat {flat}, ref {ref}).\n\n' +
      'If it didn\'t go through, you can scan the payment QR shared here (prefilled with {amount}) or pay via: {payLink}\n\n' +
      'If you did pay, just reply with the 12-digit UPI ref from your payment app and we\'ll sort it out.',

    residentHelp:
      'Hi {helpName}, about my Sankranti Sangamam booking {ref} (flat {flat}): '
  };

  const META = [
    {
      id: 'coupon',
      label: 'Send coupon',
      hint: 'Sent from /admin when a feast booking is marked paid (with the first-time flat-number coupon).',
      tags: ['{name}', '{flat}', '{meals}', '{detail}', '{amount}', '{ref}']
    },
    {
      id: 'reminder',
      label: 'Reminder coupon',
      hint: 'Sent closer to the feast from /admin → Reminder coupon (with the QR-centred token-number coupon).',
      tags: ['{name}', '{tokenNo}', '{flat}', '{meals}', '{detail}', '{ref}']
    },
    {
      id: 'thanks',
      label: 'Send thanks',
      hint: 'Sent from /admin → Contributions when a contribution is marked paid (with the thank-you card).',
      tags: ['{name}', '{contribution}', '{flat}', '{ref}']
    },
    {
      id: 'paymentFollowup',
      label: 'Not received',
      hint: 'Sent from /admin → Not received when a booking is still waiting for payment (with the payment QR card).',
      tags: ['{name}', '{amount}', '{flat}', '{ref}', '{payLink}']
    },
    {
      id: 'residentHelp',
      label: 'Resident help',
      hint: 'Prefilled when a resident taps the WhatsApp icon on their booking /status page to message payments help.',
      tags: ['{helpName}', '{ref}', '{flat}', '{name}', '{amount}']
    }
  ];

  const SAMPLE_ORDER = {
    ref: 'GBAB',
    tokenNo: '001',
    door: 'D194',
    name: 'Navjeet',
    meals: 3,
    teens: 0,
    kids: 1,
    amount: 798,
    contribution: 500,
    viewKey: 'SAMPLEKEY'
  };

  let overrides = {};

  const inr = n => '₹' + Number(n || 0).toLocaleString('en-IN');

  function varsFor(o, extra) {
    const ord = o || SAMPLE_ORDER;
    const C = (typeof window !== 'undefined' && window.PGL) || {};
    const mealsNum = +ord.meals || 0;
    const detail = String(C.mealDetail || 'Sat 9 Jan · 1–3 PM · Event area').replace('1 to 3 PM', '1–3 PM');
    const flat = String(ord.door || '').toUpperCase();
    const tokenNo = String(ord.tokenNo || ord.ref || '');
    const payPath = mealsNum > 0
      ? `?ref=${encodeURIComponent(ord.ref)}&k=${encodeURIComponent(ord.viewKey)}#event-feast`
      : `contribute?ref=${encodeURIComponent(ord.ref)}&k=${encodeURIComponent(ord.viewKey)}`;
    const defaultPay = (typeof location !== 'undefined' && ord.ref && ord.viewKey)
      ? new URL(payPath, location.origin + '/').href
      : 'https://sankrantisangamam2027.vercel.app/?ref=GBAB&k=SAMPLE#event-feast';
    return Object.assign({
      name: ord.name || '',
      flat,
      door: flat,
      meals: `${mealsNum} meal${mealsNum === 1 ? '' : 's'}`,
      mealsCount: String(mealsNum),
      tokenNo,
      ref: ord.ref || '',
      amount: inr(ord.amount || 0),
      contribution: inr(ord.contribution || ord.amount || 0),
      detail,
      payLink: defaultPay,
      helpName: (C.helpContact && C.helpContact.name) || 'Saba'
    }, extra || {});
  }

  function render(templateStr, o, extra) {
    const v = varsFor(o, extra);
    return String(templateStr == null ? '' : templateStr).replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m));
  }

  function setOverrides(map) {
    const next = {};
    if (map && typeof map === 'object') {
      Object.keys(DEFAULTS).forEach(k => {
        if (typeof map[k] === 'string' && map[k].trim()) next[k] = map[k];
      });
    }
    overrides = next;
  }

  function get(id) {
    return (overrides && overrides[id]) || DEFAULTS[id] || '';
  }

  function format(id, o, extra) {
    return render(get(id), o, extra);
  }

  window.PGL_MESSAGES = DEFAULTS;
  window.PGLMessages = {
    defaults: Object.assign({}, DEFAULTS),
    meta: META,
    sampleOrder: SAMPLE_ORDER,
    getOverrides: () => Object.assign({}, overrides),
    setOverrides,
    get,
    render,
    format,
    varsFor
  };
})();

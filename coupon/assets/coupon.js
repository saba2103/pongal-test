/* Shared helpers for the 4 coupon pages.
   - Fills every [data-field] from the COUPON object on the page (or from the URL: ?flat=C027&token=027&...)
   - Draws the QR (plain square modules, Figma colour) with vendor/qrcode.js
   - Shrinks a value that would overflow its column (data-fit = max width in px), never grows it
   - Scales the 1272px artboard to fit its container */
(function () {
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const inr = n => Number(n || 0).toLocaleString('en-IN');

  function data(src) {
    const d = Object.assign({}, src || window.COUPON || {});
    // URL values (?flat=C027&token=027...) only on the standalone pages, which carry data-url-params
    if (document.querySelector('[data-url-params]')) new URLSearchParams(location.search).forEach((v, k) => { d[k] = v; });
    const guests = +d.guests || 0, kids = +d.kids || 0;
    d.guestsLabel = guests === 1 ? 'guest' : 'guests';
    d.breakdown = [`${guests - kids} paid`, kids ? `${kids} ${kids === 1 ? 'child' : 'children'}` : ''].filter(Boolean).join(' · ');
    d.amountDigits = inr(d.amount);
    d.amountText = '₹' + inr(d.amount);
    d.flat = String(d.flat || '').toUpperCase();
    d.flatLine = 'Flat no: ' + d.flat;
    d.contributionText = '₹' + (+d.contribution || 0);
    return d;
  }

  function qrSvg(el, text) {
    const q = qrcode(0, 'M'); q.addData(text); q.make();
    const n = q.getModuleCount(); let p = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) p += `M${c} ${r}h1v1h-1z`;
    el.innerHTML = `<svg viewBox="0 0 ${n} ${n}" width="100%" height="100%" shape-rendering="crispEdges" style="display:block"><path d="${p}" fill="${el.dataset.color || '#163b2a'}"/></svg>`;
  }

  function fit(el) {
    const max = +el.dataset.fit; if (!max) return;
    el.style.transform = ''; const w = el.scrollWidth;
    if (w > max) { el.style.transformOrigin = el.dataset.fitOrigin || 'left bottom'; el.style.transform = `scale(${max / w})`; }
  }

  function scale() {
    $$('.ss-coupon-stage').forEach(stage => {
      const art = stage.querySelector('.ss-coupon'); const s = stage.clientWidth / 1272;
      art.style.transform = `scale(${s})`; stage.style.height = art.offsetHeight * s + 'px';
    });
  }

  // render(values?, root?) fills one coupon (root) or every coupon on the page
  function render(values, root) {
    const d = data(values); const scope = root || document;
    $$('[data-field]', scope).forEach(el => {
      const k = el.dataset.field;
      if (k === 'qr') return d.qr && qrSvg(el, d.qr);
      if (d[k] != null) el.textContent = d[k];
    });
    $$('[data-fit]', scope).forEach(fit);
    // "guests" sits after the number with Figma's gap; it moves right only if the number gets wider (e.g. 12)
    $$('[data-follow]', scope).forEach(el => {
      const ref = scope.querySelector('#' + el.dataset.follow); if (!ref) return;
      const right = ref.offsetLeft + ref.scrollWidth;
      el.style.left = Math.max(+el.dataset.minLeft, right + +el.dataset.gap) + 'px';
    });
    scale();
  }

  window.SSCoupon = { render, scale };
  addEventListener('resize', scale);
  if (window.COUPON || document.querySelector('[data-url-params]')) {
    render(); (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => render());
  } else scale();
})();

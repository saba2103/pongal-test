/* Sankranti Sangamam 2027 · coupon artwork (Ancy's Figma "SS27", node 4:2)
 *
 * Draws the shareable images on a <canvas>, pixel-matched to the Figma frames:
 *   CouponArt.feast(o, token, { variant: 'qr-centre' | 'photo-top' })  -> Promise<HTMLCanvasElement> 1272 x 2112
 *   CouponArt.thanks(o)                                                 -> Promise<HTMLCanvasElement> 1272 x 1942
 *   CouponArt.awaitingSrc                                               -> URL of the static "Awaiting payment confirmation" card (1272 x 1942)
 *
 * o = the order object the site already uses: { ref, door, name, meals, kids, teens, amount, contribution }
 * token = the signed QR text (o.token, "PGL1.<ref>.<meals>.<sig>"). Nothing else goes in the QR.
 *
 * Everything that never changes (pattern, ticket shape, logos, "The Sangamam Feast" lettering in Argent CF,
 * banana-leaf photo, labels, dividers, hands illustration) is baked into the plate images in
 * assets/img/coupon/. Only the per-booking values are drawn here, at the exact Figma positions,
 * in DM Sans (static optical-size instances, see loadFonts) and Space Mono Bold, self-hosted in assets/fonts/.
 *
 * Needs vendor/qrcode.js (already on the site) loaded first. No other dependency.
 */
(function () {
  'use strict';
  const here = (document.currentScript && document.currentScript.src) || location.href;
  const url = p => new URL(p, here).href;   // paths are relative to this file (assets/)

  const PLATE = {
    'photo-top': url('img/coupon/feast-a.webp?v=2'),
    'qr-centre': url('img/coupon/feast-b.webp'),
    thanks: url('img/coupon/thanks.webp'),
    awaiting: url('img/coupon/awaiting.webp'),
  };

  // Colours from the Figma file
  const INK = '#163b2a', BROWN = '#896c4f', RUST = '#793b26';

  // ---------- fonts (loaded once, under private names so nothing else on the page is affected)
  const SANS = 'SSCoupon Sans', SANS14 = 'SSCoupon Sans14', MONO = 'SSCoupon Mono';
  // Figma positions text by the top of its line box ("line height: normal" = hhea ascent + descent).
  // Canvas draws on the baseline, so baseline = top + ascent * size.
  const ASC = { [SANS]: 0.992, [MONO]: 1.12 };
  let fontsReady;
  function loadFonts() {
    if (!fontsReady) {
      // Figma renders DM Sans with automatic optical size (opsz = font size, max 40), so the files are
      // static instances cut at those sizes: 400 is only used at ~32px, 500/600/700 only at 40px and above.
      const files = { 400: 'dmsans-o32-400', 500: 'dmsans-o40-500', 600: 'dmsans-o40-600', 700: 'dmsans-o40-700' };
      const faces = Object.entries(files).map(([w, f]) => new FontFace(SANS, `url(${url(`fonts/${f}.woff2`)}) format('woff2')`, { weight: w }))
        // The big amount on the qr-centre coupon is the one place Figma keeps optical size 14 (it is two mixed-size spans).
        .concat(new FontFace(SANS14, `url(${url('fonts/dmsans-o14-600-digits.woff2')}) format('woff2')`, { weight: '600' }))
        .concat(new FontFace(MONO, `url(${url('fonts/spacemono-700.woff2')}) format('woff2')`, { weight: '700' }));
      fontsReady = Promise.all(faces.map(f => f.load().then(ff => { document.fonts.add(ff); }))).catch(() => {});
    }
    return fontsReady;
  }

  const imgCache = {};
  function loadImg(src) {
    if (!imgCache[src]) imgCache[src] = new Promise((ok, bad) => { const i = new Image(); i.decoding = 'async'; i.onload = () => ok(i); i.onerror = bad; i.src = src; });
    return imgCache[src];
  }

  // ---------- text helper: Figma-style text box (left/top), letter spacing in px, optional max width
  // t = { text, x, y, size, weight, family, color, ls, maxW, align: 'left'|'right' }
  function text(ctx, t) {
    const fam = t.family || SANS;
    let size = t.size;
    const set = s => { ctx.font = `${t.weight || 400} ${s}px "${fam}"`; };
    const ls = s => (t.ls || 0) * s / t.size;      // letter spacing scales with font size
    set(size);
    if (t.maxW) { // shrink to fit, never grow
      let w = measure(ctx, t.text, ls(size));
      if (w > t.maxW) { size = size * t.maxW / w; set(size); }
    }
    const w = measure(ctx, t.text, ls(size));
    const base = t.y + ASC[fam] * t.size;          // keep the original baseline when shrinking
    const x = t.align === 'right' ? t.x - w : t.x;
    ctx.fillStyle = t.color || INK;
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    draw(ctx, t.text, x, base, ls(size));
    return { w, size, right: x + w };
  }
  const hasLS = (() => { try { return 'letterSpacing' in document.createElement('canvas').getContext('2d'); } catch (e) { return false; } })();
  function measure(ctx, s, ls) {
    if (!ls) return ctx.measureText(s).width;
    if (hasLS) { ctx.letterSpacing = ls + 'px'; const w = ctx.measureText(s).width; ctx.letterSpacing = '0px'; return w; }
    return ctx.measureText(s).width + ls * s.length;
  }
  function widthOf(ctx, s, weight, size, ls) { const f = ctx.font; ctx.font = `${weight} ${size}px "${SANS}"`; const w = measure(ctx, s, ls); ctx.font = f; return w; }
  function draw(ctx, s, x, y, ls) {
    if (!ls) return ctx.fillText(s, x, y);
    if (hasLS) { ctx.letterSpacing = ls + 'px'; ctx.fillText(s, x, y); ctx.letterSpacing = '0px'; return; }
    for (const ch of s) { ctx.fillText(ch, x, y); x += ctx.measureText(ch).width + ls; } // older Safari
  }

  // ---------- QR: plain square modules, Figma colour, no centre hole (error level M)
  function qr(ctx, x, y, size, data, color) {
    const q = qrcode(0, 'M'); q.addData(data); q.make();
    const n = q.getModuleCount(), cell = size / n;
    // work in real pixels (the ticket origin has a fractional offset) so modules butt together with no seams
    const m = ctx.getTransform(); ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); x += m.e; y += m.f;
    ctx.fillStyle = color || INK;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      if (!q.isDark(r, c)) continue;
      // snap to whole pixels so neighbouring modules don't show hairline seams
      const x0 = Math.round(x + c * cell), y0 = Math.round(y + r * cell);
      ctx.fillRect(x0, y0, Math.round(x + (c + 1) * cell) - x0, Math.round(y + (r + 1) * cell) - y0);
    }
    ctx.restore();
  }

  // ---------- data → strings (same wording as the Figma sample)
  const inr = n => '₹' + Number(n || 0).toLocaleString('en-IN');
  function guests(o) {
    const total = +o.meals || 0, kids = +o.kids || 0;
    return {
      count: String(total),
      label: total === 1 ? 'guest' : 'guests',
      breakdown: [`${total - kids} paid`, kids ? `${kids} ${kids === 1 ? 'child' : 'children'}` : ''].filter(Boolean).join(' · '),
    };
  }
  const flat = o => String(o.door || '').toUpperCase();
  const tokenNo = o => String(o.tokenNo || o.ref || '');   // "TOKEN NO." shows the booking ref unless the order has a tokenNo

  async function canvasFor(plateKey) {
    const [img] = await Promise.all([loadImg(PLATE[plateKey]), loadFonts()]);
    const cv = document.createElement('canvas');
    cv.width = img.naturalWidth; cv.height = img.naturalHeight;   // 1272 x 2112 (feast) / 1272 x 1942 (thanks)
    const ctx = cv.getContext('2d');
    ctx.drawImage(img, 0, 0);
    return { cv, ctx };
  }

  // =====================================================================================
  // Feast coupon · variant "photo-top"   (Figma 1:2  "Sangamam Feast · Mobile coupon 9×16")
  // Ticket origin in the frame: (115, 129.78). All numbers below are Figma values inside the ticket.
  // =====================================================================================
  async function feastPhotoTop(o, token) {
    const { cv, ctx } = await canvasFor('photo-top');
    ctx.save(); ctx.translate(115, 129.78);
    const g = guests(o);
    // ADMIT column
    const n = text(ctx, { text: g.count, x: 65.61, y: 968.67, size: 149.546, weight: 500, ls: -6.7537, color: INK });
    const gx = 188.27 + Math.max(0, n.w - widthOf(ctx, '4', 500, 149.546, -6.7537));   // keep Figma's gap after the number
    text(ctx, { text: g.label, x: gx, y: 1006.30, size: 47.276, weight: 600, color: INK });
    text(ctx, { text: g.breakdown, x: gx, y: 1070.94, size: 32.804, weight: 400, color: INK, maxW: 490 - gx });
    // AMOUNT PAID column
    text(ctx, { text: inr(o.amount), x: 563.45, y: 1000.51, size: 87.798, weight: 700, ls: -2.8944, color: INK, maxW: 420 });
    // Stub: flat number, QR (token number is only shown on the qr-centre reminder coupon)
    text(ctx, { text: flat(o), x: 65, y: 1352, size: 176, weight: 700, ls: -7.5, color: INK, maxW: 430 });
    qr(ctx, 535.34 + 41.56, 1308.19 + 41.56, 342.88, token, INK);   // white rounded card is in the plate
    ctx.restore();
    return cv;
  }

  // =====================================================================================
  // Feast coupon · variant "qr-centre"   (Figma 1:483  "Sangamam Feast · QR-centred coupon")
  // Ticket origin: (96, 96).
  // =====================================================================================
  async function feastQrCentre(o, token) {
    const { cv, ctx } = await canvasFor('qr-centre');
    ctx.save(); ctx.translate(96, 96);
    const g = guests(o);
    text(ctx, { text: flat(o), family: MONO, x: 83.44, y: 272.90, size: 29, weight: 700, color: INK });
    qr(ctx, 215.65 + 43.55, 292.51 + 23.80, 561.62, token, INK);
    // TOKEN NO. column (x 83 → divider at 389.8)
    text(ctx, { text: tokenNo(o), x: 83.44, y: 1057.34, size: 142.498, weight: 700, ls: -4.3181, color: INK, maxW: 285 });
    // ADMIT column (divider 389.8 → 732.9)
    const n = text(ctx, { text: g.count, x: 445.08, y: 1063.31, size: 95, weight: 500, ls: -7, color: BROWN });
    const gx = 518.08 + Math.max(0, n.w - widthOf(ctx, '4', 500, 95, -7));
    text(ctx, { text: g.label, x: gx, y: 1092.31, size: 43, weight: 600, color: BROWN, maxW: 722 - gx });
    text(ctx, { text: g.breakdown, x: 454.08, y: 1170.15, size: 31, weight: 400, color: INK, maxW: 268 });
    // AMOUNT PAID column: small ₹ + big digits on one baseline, letter spacing 2px
    const digits = Number(o.amount || 0).toLocaleString('en-IN');
    ctx.font = `600 40px "${SANS}"`; const wR = measure(ctx, '₹', 2);
    ctx.font = `600 76px "${SANS14}"`; const wD = measure(ctx, digits, 2);
    const k = Math.min(1, (1000 - 793.64) / (wR + wD));     // shrink both parts together if it would hit the ticket edge
    const base = 1075.81 + ASC[SANS] * 76;
    ctx.fillStyle = BROWN; ctx.textBaseline = 'alphabetic';
    ctx.font = `600 ${40 * k}px "${SANS}"`; draw(ctx, '₹', 793.64, base, 2 * k);
    ctx.font = `600 ${76 * k}px "${SANS14}"`; draw(ctx, digits, 793.64 + wR * k, base, 2 * k);
    ctx.restore();
    return cv;
  }

  // =====================================================================================
  // Contribution thank-you   (Figma 1:1043)   Ticket origin: (115, 130).
  // =====================================================================================
  async function thanks(o) {
    const { cv, ctx } = await canvasFor('thanks');
    ctx.save(); ctx.translate(115, 130);
    text(ctx, { text: flat(o), family: MONO, x: 80.19, y: 262.49, size: 29, weight: 700, color: INK });
    // right edge of "₹5000" in Figma = 868.77 + 89 = 957.77; grows leftwards for bigger amounts
    text(ctx, { text: '₹' + (+o.contribution || +o.amount || 0), family: MONO, x: 957.77, y: 262.49, size: 29, weight: 700, color: RUST, align: 'right' });
    ctx.restore();
    return cv;
  }

  async function feast(o, token, opts) {
    const v = (opts && opts.variant) || window.CouponArt.variant;
    return v === 'photo-top' ? feastPhotoTop(o, token) : feastQrCentre(o, token);
  }

  // Same shape as common.js couponFile/thanksFile so they can be swapped 1:1.
  async function toFile(cv, name) {
    const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
    return { cv, blob, file: new File([blob], name, { type: 'image/png' }) };
  }

  window.CouponArt = {
    variant: 'qr-centre',          // change to 'photo-top' to use the other Figma layout
    feast, thanks,
    awaitingSrc: PLATE.awaiting,
    couponFile: async (o, token, opts) => {
      const v = (opts && opts.variant) || window.CouponArt.variant;
      return toFile(await feast(o, token, opts), `feast-coupon-${o.door}${v === 'photo-top' ? '' : '-' + (o.tokenNo || o.ref)}.png`);
    },
    thanksFile: async o => toFile(await thanks(o), `thank-you-${o.door}-${o.ref}.png`),
    preload: () => Promise.all([loadFonts(), ...Object.values(PLATE).map(loadImg)]),
  };
})();

/* Draws the festival site's header and feast ribbon on the pay / contribute / booking pages. Needs content/site.js (window.SITE). */
(function () {
  const S = window.SITE || {}, F = S.festival || {}, el = document.getElementById('site-top');
  if (!el) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const path = location.pathname.replace(/\.html$/, ''), onPay = path === '/pay' && !/contribute/.test(location.search), onGive = /contribute/.test(path + location.search);
  const f = (S.events || []).find(e => e.id === 'feast'), d = f && (F.days || []).find(x => x.n === f.day) || {};
  const arrow = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>';
  let rib = `<b>${esc(F.title)}</b><span class="dot">·</span><span>${esc((F.dates || '').replace(/ \d{4}$/, ''))}</span>`;
  if (f) {
    const [price] = (f.price || '').split(' · '), num = (price || '').split(' ')[0], per = (price || '').replace(num, '').trim(), day = (d.short || '').replace(',', '');
    rib = `<span class="lg"><b>${esc(F.title)}</b></span><span class="dot lg">·</span><span class="lg">${esc((F.dates || '').replace(/ \d{4}$/, ''))}</span><span class="dot lg">·</span><span class="lg">${esc(f.name)}, ${esc(day)} · ${esc(num)} ${esc(per)}, kids free</span><span class="sm"><b>Feast,</b> ${esc(day)} · ${esc(num)}<span class="xs">, kids free</span></span>${onPay ? '' : `<a class="rib-cta" href="/pay">Book<span class="lg">your plate</span><span class="sm">now</span> ${arrow}</a>`}`;
  }
  el.className = 'site-top';
  el.innerHTML = `<div class="rib">${rib}</div>
  <div class="wrap st-in">
    <a class="st-brand" href="/" aria-label="${esc(F.title || 'Home')}, home"><img class="sun" src="/assets/img/icon-loop-still.webp" width="206" height="182" alt=""><img class="logo" src="/assets/img/logo-sangamam-720.webp" width="1200" height="546" alt=""></a>
    <nav class="st-links" aria-label="Main"><a href="/#schedule">Events</a><a class="day" href="/#day-1">Sat, 9 Jan</a><a class="day" href="/#day-2">Sun, 10 Jan</a><a href="/#stalls">Stalls</a><a href="/#contacts">Contacts</a><a class="btn primary" href="/contribute"${onGive ? ' aria-current="true"' : ''}>Contribute</a></nav>
    <img class="st-org" src="/assets/img/logo-assetz-canvas-cove.webp" width="647" height="221" alt="Assetz Canvas &amp; Cove">
  </div>`;
})();

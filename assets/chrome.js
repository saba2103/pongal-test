/* Draws the festival site's header and feast ribbon on the pay / contribute / booking pages. Needs content/site.js (window.SITE). */
(function () {
  const S = window.SITE || {}, F = S.festival || {}, el = document.getElementById('site-top');
  if (!el) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const path = location.pathname.replace(/\.html$/, ''), onPay = path === '/pay' && !/contribute/.test(location.search), onGive = /contribute/.test(path + location.search);
  const A = S.announcement || {}, key = 'ann-closed:' + (A.id || A.title || '');
  let closed = false; try { closed = localStorage.getItem(key) === '1'; } catch (e) {}
  const annOn = A.show && A.title && !closed;
  const annHref = A.link && A.link.charAt(0) === '#' ? '/' + A.link : A.link;
  el.className = 'site-top';
  el.innerHTML = `<div class="ann-bar" role="region" aria-label="Announcement"><a class="ann-link"${annHref ? ` href="${esc(annHref)}"` : ''}><span class="ann-track" aria-hidden="true"></span></a><button class="ann-x" type="button" aria-label="Close announcement">&#x2715;</button></div>
  <div class="wrap st-in">
    <a class="st-brand" href="/" aria-label="${esc(F.title || 'Home')}, home"><img class="sun" src="/assets/img/icon-loop-still.webp" width="206" height="182" alt=""><img class="logo" src="/assets/img/logo-sangamam-720.webp" width="1200" height="546" alt=""></a>
    <nav class="st-links" aria-label="Main"><a href="/#schedule">Events</a><a class="day" href="/#day-1">Sat, 9 Jan</a><a class="day" href="/#day-2">Sun, 10 Jan</a><a href="/#stalls">Stalls</a><a href="/#contacts">Contacts</a><a class="btn primary" href="/pay"${onPay ? ' aria-current="true"' : ''}>Book your feast</a></nav>
    <img class="st-org" src="/assets/img/logo-assetz-canvas-cove.webp" width="647" height="221" alt="Assetz Canvas &amp; Cove">
  </div>`;
  if (annOn) {
    const item = `<span class="ann-item"><b>${esc(A.title)}</b>${A.details ? `<span>${esc(A.details)}<i>→</i></span>` : ''}</span>`;
    const l = el.querySelector('.ann-link'), track = el.querySelector('.ann-track');
    l.setAttribute('aria-label', A.details ? `${A.title}${/[.!?]$/.test(A.title) ? '' : '.'} ${A.details}` : A.title);
    document.documentElement.classList.add('ann');
    let bw = 0;
    const run = () => {
      if (l.clientWidth === bw) return; bw = l.clientWidth;
      track.innerHTML = item;
      const one = track.firstElementChild.getBoundingClientRect().width || 1, n = Math.max(1, Math.ceil(bw / one));
      track.innerHTML = item.repeat(n * 2);
      track.style.setProperty('--dur', (one * n / 42).toFixed(1) + 's');
    };
    run(); if (document.fonts) document.fonts.ready.then(() => { bw = 0; run(); }); addEventListener('resize', run);
    el.querySelector('.ann-x').addEventListener('click', () => { document.documentElement.classList.remove('ann'); try { localStorage.setItem(key, '1'); } catch (e) {} });
  }
})();

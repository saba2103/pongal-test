/* The feast booking and the contribution form, with the pay step after it.
   Used on the feast's event page (index.html #event-feast) and on /contribute (pay.html).
   Needs config.js (window.PGL) and common.js (window.P).

   Booking.mount({root, bar, mode})
     root: where the form and the pay step are drawn
     bar:  where the main button goes (the fixed bar at the bottom of the page)
     mode: 'feast' (plates + optional contribution) or 'contribute' (contribution only)
   A link with ?ref=..&k=.. opens straight on the pay step for that booking. */
(function () {
  const P = window.P, C = window.PGL;
  if (!P || !C) return;
  const { mix, $, esc, rupees, api, isIOS, isMobile, upiLink, iosApps, statusUrl, mine, remember, qrCanvas, phoneBox, toast, shareFile, download } = P;
  // false: personal UPI ID, so no upi:// "open app" links (apps decline them under NPCI's risk rules). true only for a merchant UPI ID.
  const APPLINK = !!C.upiAppLink;

  const css = `
.bk{text-align:left;color:var(--ink,#262d26);font-family:var(--sans,system-ui,sans-serif)}
.bk h3{font:500 21px/1.2 var(--serif,Georgia,serif);color:var(--olive,#304333);margin:0}
.bk .bk-sec{padding:22px 0;border-top:1px solid var(--line,#ebe5d9)}
.bk .bk-sec:first-child{border-top:0;padding-top:4px}
.bk .bk-muted{color:var(--muted,#5f6359);font-size:14.5px;line-height:1.45;margin:4px 0 0}
.bk .bk-f{display:grid;gap:6px;margin-top:14px}
.bk .bk-f label{font-weight:600;font-size:14.5px;color:var(--ink,#262d26)}
.bk input{width:100%;min-height:50px;padding:12px 14px;border:1.5px solid #e2d8c3;border-radius:12px;background:#fff;font:500 16px/1.2 var(--sans,system-ui,sans-serif);color:var(--ink,#262d26);box-sizing:border-box}
.bk input:focus{outline:none;border-color:var(--terra,#a45e40);box-shadow:0 0 0 3px rgba(164,94,64,.15)}
.bk .bk-row{display:flex;align-items:center;justify-content:space-between;gap:14px;margin-top:16px}
.bk .bk-row b{display:block;font-weight:600;font-size:15.5px}
.bk .bk-row span{display:block;color:var(--muted,#5f6359);font-size:14px;margin-top:2px}
.bk .bk-step{flex:none;display:flex;align-items:center;border:1.5px solid #e2d8c3;border-radius:12px;background:#fff;overflow:hidden}
.bk .bk-step button{width:44px;height:46px;border:0;background:none;font:500 22px/1 var(--sans,system-ui,sans-serif);color:var(--olive,#304333);cursor:pointer}
.bk .bk-step button:disabled{opacity:.3;cursor:default}
.bk .bk-step output{min-width:34px;text-align:center;font:600 17px/1 var(--sans,system-ui,sans-serif)}
.bk .bk-chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}
.bk .bk-chip{min-height:42px;padding:0 16px;border-radius:99px;border:1.5px solid #e2d8c3;background:#fff;font:600 15px/1 var(--sans,system-ui,sans-serif);color:var(--ink,#262d26);cursor:pointer}
.bk .bk-chip[aria-pressed=true]{background:var(--deep,#233a2d);border-color:var(--deep,#233a2d);color:#fff}
.bk .bk-total{display:flex;justify-content:space-between;align-items:baseline;padding:18px 0 4px;border-top:1px dashed #d8cbb0}
.bk .bk-total span{font-weight:600}
.bk .bk-total strong{font:500 30px/1 var(--serif,Georgia,serif);color:var(--olive,#304333)}
.bk .bk-err{color:#a3342a;font-weight:600;font-size:14.5px;min-height:1px;margin:6px 0 0}
.bk .bk-err:empty{display:none}
.bk .bk-facts{margin:14px 0 0;display:grid}
.bk .bk-facts>div{display:grid;grid-template-columns:6.5em minmax(0,1fr);gap:12px;padding:11px 0;border-top:1px solid var(--line,#ebe5d9);font-size:15px}
.bk .bk-facts dt{color:var(--muted,#5f6359)}
.bk .bk-facts dd{margin:0;font-weight:600;color:var(--olive,#304333);overflow-wrap:anywhere}
.bk .bk-facts dd.hot{color:var(--terra-d,#8f4c31)}
.bk .bk-note{font:600 16px/1.3 ui-monospace,Menlo,monospace;background:var(--soft,#f7efdf);border:1px dashed #cdb98f;padding:10px 12px;border-radius:10px;word-break:break-all;margin:6px 0 0}
.bk .bk-btns{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}
.bk .bk-btns .btn{min-height:42px;padding:8px 14px;font-size:14.5px}
.bk .bk-wide{width:100%}
.bk .bk-steps{margin:16px 0 0;padding:0;list-style:none;counter-reset:st;display:grid;gap:12px}
.bk .bk-steps li{counter-increment:st;display:grid;grid-template-columns:28px minmax(0,1fr);gap:6px 10px;align-items:center;font-size:15px}
.bk .bk-steps li::before{content:counter(st);grid-row:span 2;align-self:start;width:28px;height:28px;border-radius:50%;background:var(--olive,#304333);color:#fff;display:grid;place-items:center;font-weight:700;font-size:14px}
.bk .bk-steps .btn{justify-self:start;min-height:40px;padding:6px 14px;font-size:14.5px}
.bk .bk-qr{display:grid;justify-items:center;gap:8px;margin-top:16px;text-align:center}
.bk .bk-qr canvas{width:220px;height:220px;border:1px solid var(--line,#ebe5d9);border-radius:12px;background:#fff}
.bk .bk-safe{display:flex;gap:8px;margin-top:16px;font-size:13.5px;line-height:1.45;color:var(--muted,#5f6359)}
.bk .bk-safe svg{flex:none;margin-top:2px}
.bk .bk-link{border:0;background:none;padding:0;font:600 15px/1.3 var(--sans,system-ui,sans-serif);color:var(--terra-d,#8f4c31);text-decoration:underline;text-underline-offset:3px;cursor:pointer}
.bk .bk-phone{margin-top:12px;font-size:14.5px;line-height:1.45}
.bk .bk-phone a{color:var(--terra-d,#8f4c31);font-weight:600}
.bk .bk-phone .row{display:flex;gap:8px}
.bk .bk-mine{list-style:none;margin:10px 0 0;padding:0}
.bk .bk-mine li{display:flex;justify-content:space-between;gap:10px;padding:10px 0;border-top:1px solid var(--line,#ebe5d9);font-size:14.5px}
.bk .bk-mine a{color:var(--terra-d,#8f4c31);font-weight:600}
.bk [hidden]{display:none!important}
#toast{position:fixed;left:50%;bottom:calc(96px + env(safe-area-inset-bottom));transform:translate(-50%,30px);opacity:0;background:#233a2d;color:#fff;padding:12px 18px;border-radius:12px;font:600 15px/1.3 var(--sans,system-ui,sans-serif);transition:.25s;z-index:80;pointer-events:none;max-width:90vw}
#toast.show{opacity:1;transform:translate(-50%,0)}
`;
  const addCss = () => { if ($('#bk-css')) return; const s = document.createElement('style'); s.id = 'bk-css'; s.textContent = css; document.head.appendChild(s); };
  const shield = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#8a6b3c" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 5 6v5c0 4.4 3 8.3 7 9.5 4-1.2 7-5.1 7-9.5V6z"/><path d="m9 12 2 2 4-4"/></svg>';

  function mount({ root, bar, mode = 'feast', onStep }) {
    addCss();
    const CONTRIB = mode === 'contribute';
    let meals = 0, teens = 0, kids = 0, contribution = 0, other = false, watching = 0;
    root.classList.add('bk');
    bar.innerHTML = `<button class="btn primary" type="button" id="bk-go">${CONTRIB ? 'Contribute' : 'Continue to pay'}</button>`;
    const go = $('#bk-go', bar);

    const form = () => {
      root.innerHTML = `
      <form class="bk-form" novalidate>
        <div class="bk-sec">
          <h3>Your details</h3>
          <div class="bk-f"><label for="bk-door">Flat number</label><input id="bk-door" type="text" autocomplete="off" autocapitalize="characters" placeholder="e.g. A123"></div>
          <div class="bk-f"><label for="bk-name">Your name</label><input id="bk-name" type="text" autocomplete="name" placeholder="${CONTRIB ? 'Your name' : 'Name for the coupon'}"></div>
          <div class="bk-f"><label for="bk-phone">WhatsApp number</label><input id="bk-phone" type="tel" inputmode="numeric" autocomplete="tel" maxlength="14" placeholder="10-digit mobile"></div>
        </div>
        ${CONTRIB ? '' : `<div class="bk-sec">
          <h3>How many plates?</h3>
          <div class="bk-row"><div><b>Adults (19 and up)</b><span><span class="bk-price"></span> each</span></div>
            <div class="bk-step"><button type="button" data-k="m" data-d="-1" aria-label="One less adult">−</button><output id="bk-m" aria-live="polite">0</output><button type="button" data-k="m" data-d="1" aria-label="One more adult">+</button></div></div>
          <div class="bk-row"><div><b>Ages 11 to 18</b><span><span class="bk-tprice"></span> each</span></div>
            <div class="bk-step"><button type="button" data-k="t" data-d="-1" aria-label="One less, ages 11 to 18">−</button><output id="bk-t" aria-live="polite">0</output><button type="button" data-k="t" data-d="1" aria-label="One more, ages 11 to 18">+</button></div></div>
          <div class="bk-row"><div><b>Kids 10 and under</b><span>Free. Count them so we save a seat.</span></div>
            <div class="bk-step"><button type="button" data-k="k" data-d="-1" aria-label="One less kid">−</button><output id="bk-k" aria-live="polite">0</output><button type="button" data-k="k" data-d="1" aria-label="One more kid">+</button></div></div>
        </div>`}
        <div class="bk-sec">
          <h3>${CONTRIB ? 'Choose an amount' : 'Add a festival contribution <span class="bk-muted" style="font:500 14px var(--sans,system-ui)">(optional)</span>'}</h3>
          <p class="bk-muted" id="bk-cp">${CONTRIB ? `Minimum ${rupees(C.minContribution)}. Give what feels right.` : "Helps pay for the Bhogi fire, Pongal, kids' activities, games, prizes and the DJ night."}</p>
          <div class="bk-chips" id="bk-chips"></div>
          <div class="bk-f" id="bk-other-w" hidden><label for="bk-other">Amount (₹)</label><input id="bk-other" type="number" inputmode="numeric" min="0" step="50"></div>
        </div>
        <div class="bk-total"><span>Total</span><strong id="bk-total">₹0</strong></div>
        <p class="bk-err" id="bk-err" role="alert"></p>
        <div class="bk-sec" id="bk-mine-w" hidden><h3>Your bookings on this phone</h3><ul class="bk-mine" id="bk-mine"></ul></div>
      </form>`;
      prices();
      chips(); total();
      $('#bk-chips', root).addEventListener('click', e => {
        const b = e.target.closest('.bk-chip'); if (!b) return;
        other = b.dataset.v === 'other';
        $('#bk-other-w', root).hidden = !other;
        contribution = other ? Math.max(0, Math.floor(+$('#bk-other', root).value || 0)) : +b.dataset.v;
        if (other) $('#bk-other', root).focus();
        chips(); total();
      });
      $('#bk-other', root).addEventListener('input', () => { contribution = Math.max(0, Math.floor(+$('#bk-other', root).value || 0)); total(); });
      root.querySelectorAll('.bk-step button').forEach(b => b.addEventListener('click', () => {
        const d = +b.dataset.d;
        const room = k => C.maxMeals - meals - teens - kids + k;
        if (b.dataset.k === 'm') meals = Math.max(0, Math.min(room(meals), meals + d));
        else if (b.dataset.k === 't') teens = Math.max(0, Math.min(room(teens), teens + d));
        else kids = Math.max(0, Math.min(room(kids), kids + d));
        total();
      }));
      $('.bk-form', root).addEventListener('input', () => { $('#bk-err', root).textContent = ''; });
      $('.bk-form', root).addEventListener('submit', e => { e.preventDefault(); submit(); });
      const m = mine();
      if (m.length) {
        $('#bk-mine-w', root).hidden = false;
        $('#bk-mine', root).innerHTML = m.map(b => `<li><span>Flat ${esc(b.door)} · ${rupees(b.amount)}</span><a href="${esc(statusUrl(b.ref, b.viewKey))}">View</a></li>`).join('');
      }
      go.textContent = CONTRIB ? 'Contribute' : 'Continue to pay'; go.disabled = false;
      go.onclick = submit;
      onStep && onStep(1);
    };
    const $$ = s => [...root.querySelectorAll(s)];
    const teenPrice = () => C.teenPrice == null ? C.mealPrice : C.teenPrice;
    const prices = () => { $$('.bk-price').forEach(x => x.textContent = rupees(C.mealPrice)); $$('.bk-tprice').forEach(x => x.textContent = rupees(teenPrice())); };
    const chips = () => {
      $('#bk-chips', root).innerHTML = C.contributionChips.filter(v => !CONTRIB || v).map(v => `<button type="button" class="bk-chip" data-v="${v}" aria-pressed="${!other && contribution === v}">${v ? rupees(v) : 'None'}</button>`).join('')
        + `<button type="button" class="bk-chip" data-v="other" aria-pressed="${other}">Other</button>`;
    };
    const total = () => {
      const t = meals * C.mealPrice + teens * teenPrice() + contribution;
      if (!CONTRIB) { $('#bk-m', root).textContent = meals; $('#bk-t', root).textContent = teens; $('#bk-k', root).textContent = kids; }
      $('#bk-total', root).textContent = rupees(t);
      go.textContent = t ? `${CONTRIB ? 'Contribute' : 'Continue to pay'} ${rupees(t)}` : (CONTRIB ? 'Contribute' : 'Continue to pay');
      return t;
    };
    async function submit() {
      const err = $('#bk-err', root); err.textContent = '';
      const door = $('#bk-door', root).value.trim(), name = $('#bk-name', root).value.trim(), phone = $('#bk-phone', root).value;
      const bad = (msg, el) => { err.textContent = msg; if (el) el.focus(); else err.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
      if (!door) return bad('Enter your flat number', $('#bk-door', root));
      if (name.length < 2) return bad('Enter your name', $('#bk-name', root));
      if (!/^(\+?91|0)?[6-9]\d{9}$/.test(phone.replace(/[\s-]/g, ''))) return bad('Enter your 10-digit WhatsApp number', $('#bk-phone', root));
      if (CONTRIB && !contribution) return bad('Choose an amount');
      if (!CONTRIB && !meals && !teens) return bad(kids ? 'Add at least one person aged 11 or up' : 'Add at least one plate');
      if (contribution && contribution < C.minContribution) return bad(`Minimum contribution is ${rupees(C.minContribution)}`);
      go.disabled = true; go.setAttribute('aria-busy', 'true'); go.textContent = 'Saving…';
      try {
        const r = await api('createOrder', { door, name, phone, meals: CONTRIB ? 0 : meals + teens + kids, teens: CONTRIB ? 0 : teens, kids: CONTRIB ? 0 : kids, contribution });
        remember({ ref: r.order.ref, viewKey: r.viewKey, door: r.order.door, amount: r.order.amount, at: r.order.createdAt });
        pay(r.order, r.viewKey, true);
      } catch (x) { err.textContent = x.message; go.disabled = false; go.removeAttribute('aria-busy'); total(); }
    }

    function pay(o, viewKey, fresh) {
      const link = upiLink(o);
      const what = [o.meals ? `${o.meals} plate${o.meals > 1 ? 's' : ''}${mix(o)}` : '', o.contribution ? `${rupees(o.contribution)} contribution` : ''].filter(Boolean).join(' + ') + ` · Flat ${o.door}`;
      root.innerHTML = `
      <div class="bk-sec">
        <h3>Pay ${rupees(o.amount)}</h3>
        <p class="bk-muted">Pay the <b>exact amount</b> from any UPI app. Your coupon comes on WhatsApp once the payment desk sees it.</p>
        <dl class="bk-facts"><div><dt>Pay to</dt><dd>${esc(C.upiId)}</dd></div><div><dt>Amount</dt><dd class="hot">${rupees(o.amount)}</dd></div><div><dt>Booking</dt><dd>${esc(what)}</dd></div></dl>
        <p class="bk-muted" style="margin-top:14px">Payment note${APPLINK ? ' (filled in for you)' : ''}</p>
        <p class="bk-note">${esc(o.note)}</p>
        ${APPLINK ? `
        ${isMobile ? `<a class="btn line bk-wide" style="margin-top:14px" href="${esc(link)}">Open UPI app</a>` : ''}
        ${isIOS ? `<p class="bk-muted" style="margin-top:12px">Or open a specific app:</p><div class="bk-btns">${iosApps(o).map(([n, h]) => `<a class="btn line" href="${esc(h)}">${n}</a>`).join('')}</div>` : ''}
        <div class="bk-qr" id="bk-qr"${isMobile ? ' hidden' : ''}><p class="bk-muted">Scan with GPay, PhonePe, Paytm or any UPI app</p></div>
        <div class="bk-btns"><button class="btn line" type="button" data-copy="upi">Copy UPI ID</button><button class="btn line" type="button" data-copy="note">Copy note</button>${isMobile ? '<button class="btn line" type="button" id="bk-showqr">Show QR</button>' : ''}</div>` : isMobile ? `
        <ol class="bk-steps">
          <li><span><b>Copy the UPI ID.</b></span><button class="btn line" type="button" data-copy="upi">Copy UPI ID</button></li>
          <li><span>Open <b>GPay, PhonePe or Paytm</b>, tap <b>Pay UPI ID</b> (or "To UPI ID") and paste it.</span></li>
          <li><span>Enter <b>${rupees(o.amount)}</b> and paste the note.</span><button class="btn line" type="button" data-copy="note">Copy note</button></li>
        </ol>
        <p class="bk-muted" style="margin-top:16px"><b>Or pay by QR:</b> save this QR, then in your UPI app tap <b>Scan</b> and pick it from your photos. Amount and note fill in by themselves.</p>
        <div class="bk-qr" id="bk-qr"><button class="btn line" type="button" id="bk-saveqr">Save QR to photos</button></div>
        <p class="bk-muted" style="margin-top:12px">UPI apps block "open in app" payment links to personal UPI IDs for safety, so please pay by UPI ID or QR.</p>` : `
        <div class="bk-qr" id="bk-qr"><p class="bk-muted">Scan with GPay, PhonePe, Paytm or any UPI app</p></div>
        <div class="bk-btns"><button class="btn line" type="button" data-copy="upi">Copy UPI ID</button><button class="btn line" type="button" data-copy="note">Copy note</button></div>`}
        <p class="bk-safe">${shield}<span>We never ask for your UPI PIN outside your UPI app.</span></p>
      </div>
      <div class="bk-sec">
        <h3>Did your payment go through?</h3>
        <p class="bk-muted">No screenshot needed. The payment desk checks payments a few times a day.</p>
        <p style="margin-top:12px"><button class="bk-link" type="button" id="bk-no">It failed or I cancelled</button></p>
        <p class="bk-muted" id="bk-retry" hidden>No problem. When a payment fails, no money is taken. ${isMobile && APPLINK ? 'Tap <b>Open UPI app</b> to try again, or try another app.' : isMobile ? 'Try again by UPI ID or the saved QR, or try another app.' : 'Scan the QR again, or try another app.'}</p>
        <div class="bk-phone" id="bk-ph"></div>
        ${C.helpText ? `<p class="bk-muted" style="margin-top:12px">${esc(C.helpText)}</p>` : ''}
      </div>`;
      const qr = $('#bk-qr', root); qr.prepend(qrCanvas(link, 260));
      const sv = $('#bk-saveqr', root); if (sv) sv.onclick = () => qr.querySelector('canvas').toBlob(async b => { const f = new File([b], `pay-${o.ref}.png`, { type: 'image/png' }); try { if (await shareFile(f, `Pay ${rupees(o.amount)}`)) return; } catch (e) { if (e.name === 'AbortError') return; } download(b, f.name); toast('QR saved'); }, 'image/png');
      const sq = $('#bk-showqr', root); if (sq) sq.onclick = () => { qr.hidden = !qr.hidden; sq.textContent = qr.hidden ? 'Show QR' : 'Hide QR'; };
      root.querySelectorAll('[data-copy]').forEach(b => b.onclick = () => copy(b.dataset.copy === 'upi' ? C.upiId : o.note, b.dataset.copy === 'upi' ? 'UPI ID copied' : 'Note copied'));
      $('#bk-no', root).onclick = () => { $('#bk-retry', root).hidden = false; };
      phoneBox($('#bk-ph', root), o.ref, viewKey, o.phone);
      go.disabled = false; go.removeAttribute('aria-busy'); go.textContent = "Yes, I've paid";
      go.onclick = async () => { go.disabled = true; go.setAttribute('aria-busy', 'true'); go.textContent = 'One moment…'; try { await api('saidPaid', { ref: o.ref, viewKey }); } catch (e) { } location.href = statusUrl(o.ref, viewKey); };
      const u = new URL(location.href); u.searchParams.set('ref', o.ref); u.searchParams.set('k', viewKey); history.replaceState(history.state, '', u);
      onStep && onStep(2);
      watch(o.ref, viewKey);
      if (!fresh) api('touchPay', { ref: o.ref, viewKey }).catch(() => {});
      // Android shows its UPI app chooser straight away
      if (fresh && APPLINK && isMobile && !isIOS && !C.demo) setTimeout(() => { location.href = link; }, 300);
    }
    // checks every few seconds while the page is on screen, and moves to the coupon once the desk marks it paid
    function watch(ref, viewKey) {
      clearTimeout(watching);
      const started = Date.now();
      const tick = async () => {
        if (!root.isConnected) return;
        if (document.visibilityState === 'visible') {
          try { const r = await api('getOrder', { ref, viewKey }); if (r.order.status !== 'pending') return location.replace(statusUrl(ref, viewKey) + '&new=1'); } catch (e) { }
        }
        watching = setTimeout(tick, Date.now() - started < 15 * 60000 ? 4000 : 30000);
      };
      watching = setTimeout(tick, 4000);
    }
    async function copy(t, msg) { try { await navigator.clipboard.writeText(t); toast(msg); } catch (e) { toast(t); } }

    form();
    // the server decides the prices: show its numbers
    api('config').then(c => { C.mealPrice = c.mealPrice; if (c.teenPrice != null) C.teenPrice = c.teenPrice; C.minContribution = c.minContribution; prices(); const cp = $('#bk-cp', root); if (cp && CONTRIB) cp.textContent = `Minimum ${rupees(C.minContribution)}. Give what feels right.`; if ($('#bk-total', root)) total(); }).catch(() => {});
    // a link back to a booking that isn't paid yet opens on the pay step
    const q = new URLSearchParams(location.search);
    if (q.get('ref') && q.get('k')) {
      api('getOrder', { ref: q.get('ref'), viewKey: q.get('k') }).then(r => {
        if (r.order.status === 'pending') pay(r.order, q.get('k'), false); else location.replace(statusUrl(r.order.ref, q.get('k')));
      }).catch(() => {});
    }
    return { destroy() { clearTimeout(watching); } };
  }
  window.Booking = { mount };
})();

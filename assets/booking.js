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
  const { mix, $, esc, rupees, api, isIOS, isMobile, upiLink, iosApps, statusUrl, mine, remember, qrCanvas, drawQR, shareFile, download, phoneBox, toast } = P;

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
.bk .bk-paybtn{margin-top:16px;min-height:52px;font-size:16.5px;background:var(--deep,#233a2d);border-color:var(--deep,#233a2d);color:#fff}
.bk .bk-paybtn:hover{background:#18291f;border-color:#18291f}
.bk .bk-or{margin:12px 0 0;text-align:center}
.bk .bk-qr{display:grid;justify-items:center;gap:8px;margin-top:16px;text-align:center}
.bk .bk-qr canvas{width:220px;height:220px;border:1px solid var(--line,#ebe5d9);border-radius:12px;background:#fff}
.bk .bk-qr .btn{min-height:42px;padding:8px 16px;font-size:14.5px;margin-top:2px}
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
.bk-ov{position:fixed;inset:0;z-index:100;background:rgba(25,36,28,.55);display:flex;align-items:flex-end;justify-content:center;animation:bkFade .2s ease-out}
.bk-ov[hidden]{display:none!important}
@keyframes bkFade{from{opacity:0}}
@keyframes bkUp{from{transform:translateY(100%)}}
.bk-sh{width:100%;max-width:520px;max-height:90svh;background:var(--bg,#fdf8ec);color:var(--ink,#262d26);font-family:var(--sans,system-ui,sans-serif);border-radius:22px 22px 0 0;box-shadow:0 -10px 40px rgba(0,0,0,.22);display:flex;flex-direction:column;animation:bkUp .26s cubic-bezier(.2,.8,.2,1);text-align:left}
.bk-sh-hd{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:18px 18px 14px;border-bottom:1px solid var(--line,#ebe5d9);flex:none}
.bk-sh-hd h3{font:500 22px/1.2 var(--serif,Georgia,serif);color:var(--olive,#304333);margin:0}
.bk-sh-bd{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:16px 18px}
.bk-steps{list-style:none;margin:0;padding:0;display:grid;gap:15px}
.bk-st{display:grid;gap:8px}
.bk-st-t{display:flex;align-items:flex-start;gap:10px;font-size:15px;line-height:1.42;color:var(--ink,#262d26);margin:0}
.bk-hl{color:var(--terra-d,#8f4c31);font-weight:700;white-space:nowrap}
.bk-st-n{flex:none;width:24px;height:24px;border-radius:50%;background:var(--terra,#a45e40);color:#fff;font:700 13px/24px var(--sans,system-ui,sans-serif);text-align:center;margin-top:1px}
.bk-box{display:flex;align-items:center;justify-content:space-between;gap:10px;background:var(--soft,#f7efdf);border:1px dashed #cdb98f;border-radius:12px;padding:8px 8px 8px 12px}
.bk-box code{font:600 15px/1.3 ui-monospace,Menlo,monospace;color:var(--olive,#304333);word-break:break-all;min-width:0}
.bk-copy{flex:none;min-height:38px;padding:6px 14px;border-radius:9px;border:1.5px solid var(--olive,#304333);background:#fff;color:var(--olive,#304333);font:600 14px/1 var(--sans,system-ui,sans-serif);cursor:pointer}
.bk-copy:hover,.bk-copy[data-copied]{background:var(--olive,#304333);color:#fff}
.bk-apps{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}
.bk-app{display:flex;align-items:center;justify-content:center;text-align:center;min-height:46px;padding:6px 2px;border-radius:11px;border:1.5px solid #e2d8c3;background:#fff;color:var(--olive,#304333);font:600 11.5px/1.2 var(--sans,system-ui,sans-serif);letter-spacing:-.015em;text-decoration:none;transition:background .15s,border-color .15s}
.bk-app:hover,.bk-app:active{background:var(--soft,#f7efdf);border-color:var(--terra,#a45e40)}
.bk-sh-ft{flex:none;padding:12px 18px calc(16px + env(safe-area-inset-bottom));border-top:1px solid var(--line,#ebe5d9);background:var(--bg,#fdf8ec);display:grid;gap:6px}
.bk-sh-help{margin:0 0 4px;text-align:center;font-size:13.5px;line-height:1.35;color:var(--muted,#5f6359)}
@keyframes bkSpin{to{transform:rotate(360deg)}}
.bk-spin{width:17px;height:17px;border-radius:50%;border:2.2px solid rgba(255,255,255,.32);border-top-color:#fff;animation:bkSpin .8s linear infinite;flex:none}
.bk-sh-pri{width:100%;min-height:50px;padding:12px 20px;border-radius:12px;border:0;background:var(--terra,#a45e40);color:#fff;font:600 16px/1.2 var(--sans,system-ui,sans-serif);display:inline-flex;align-items:center;justify-content:center;gap:10px;cursor:pointer;transition:background .2s,opacity .2s}
.bk-sh-pri:hover:not(:disabled){background:var(--terra-d,#8f4c31)}
.bk-sh-pri:disabled{background:var(--terra,#a45e40);color:rgba(255,255,255,.92);opacity:.72;cursor:not-allowed}
.bk-sh-pri[aria-busy=true]{opacity:1;color:rgba(255,255,255,.78);cursor:progress}
.bk-sh-ghost{width:100%;min-height:42px;padding:8px 16px;border-radius:10px;border:0;background:transparent;color:var(--muted,#5f6359);font:600 15px/1.2 var(--sans,system-ui,sans-serif);cursor:pointer;transition:background .15s,color .15s}
.bk-sh-ghost:hover,.bk-sh-ghost:active{background:rgba(48,67,51,.07);color:var(--olive,#304333)}
.bk-sh-ghost:disabled{opacity:.45;cursor:default}
.bk-cfm{position:fixed;inset:0;z-index:115;background:rgba(25,36,28,.55);display:grid;place-items:center;padding:20px;animation:bkFade .16s ease-out}
@keyframes bkPop{from{opacity:0;transform:scale(.96) translateY(8px)}}
.bk-cfm-card{width:min(340px,calc(100vw - 40px));background:var(--bg,#fdf8ec);color:var(--ink,#262d26);font-family:var(--sans,system-ui,sans-serif);border-radius:20px;padding:24px 20px 18px;box-shadow:0 20px 60px rgba(0,0,0,.28);text-align:center;animation:bkPop .2s cubic-bezier(.2,.8,.2,1)}
.bk-cfm-card h4{font:500 23px/1.2 var(--serif,Georgia,serif);color:var(--olive,#304333);margin:0}
.bk-cfm-card p{margin:8px 0 0;font-size:14.5px;line-height:1.45;color:var(--muted,#5f6359)}
.bk-cfm-acts{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:18px}
.bk-cfm-no{min-height:44px;padding:8px 12px;border-radius:11px;border:1.5px solid var(--olive,#304333);background:#fff;color:var(--olive,#304333);font:600 15px/1.2 var(--sans,system-ui,sans-serif);cursor:pointer}
.bk-cfm-no:hover{background:var(--soft,#f7efdf)}
.bk-cfm-yes{min-height:44px;padding:8px 12px;border-radius:11px;border:1.5px solid var(--terra,#a45e40);background:var(--terra,#a45e40);color:#fff;font:600 15px/1.2 var(--sans,system-ui,sans-serif);cursor:pointer}
.bk-cfm-yes:hover{background:var(--terra-d,#8f4c31);border-color:var(--terra-d,#8f4c31)}
@media(prefers-reduced-motion:reduce){.bk-ov,.bk-sh,.bk-cfm,.bk-cfm-card{animation:none}}
#toast{position:fixed;left:50%;bottom:calc(96px + env(safe-area-inset-bottom));transform:translate(-50%,30px);opacity:0;background:#233a2d;color:#fff;padding:12px 18px;border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.28);font:600 15px/1.3 var(--sans,system-ui,sans-serif);transition:.25s;z-index:130;pointer-events:none;max-width:90vw}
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
        if (r.upiId) C.upiId = r.upiId;
        remember({ ref: r.order.ref, viewKey: r.viewKey, door: r.order.door, amount: r.order.amount, at: r.order.createdAt });
        pay(r.order, r.viewKey, true);
      } catch (x) { err.textContent = x.message; go.disabled = false; go.removeAttribute('aria-busy'); total(); }
    }

    let sheetCleanup = null, appTimer = 0, cancelAppWatch = null;
    function clearAppWatch() {
      if (appTimer) { clearTimeout(appTimer); appTimer = 0; }
      if (cancelAppWatch) { cancelAppWatch(); cancelAppWatch = null; }
    }
    function watchAppOpen(name) {
      clearAppWatch();
      const onHide = () => { if (document.visibilityState !== 'visible') clearAppWatch(); };
      const onLeave = () => clearAppWatch();
      document.addEventListener('visibilitychange', onHide);
      window.addEventListener('pagehide', onLeave);
      cancelAppWatch = () => {
        document.removeEventListener('visibilitychange', onHide);
        window.removeEventListener('pagehide', onLeave);
      };
      appTimer = setTimeout(() => {
        clearAppWatch();
        if (document.visibilityState === 'visible') toast(`Couldn't open ${name}. Open it from your home screen.`);
      }, 2000);
    }
    function closeSheet() { if (sheetCleanup) sheetCleanup(); }
    const appHref = a => isIOS ? `${a.iosScheme || a.scheme}://` : `intent://open#Intent;scheme=${a.scheme};package=${a.pkg};end`;

    async function finishPaid(o, viewKey, btn) {
      if (btn) { btn.disabled = true; btn.setAttribute('aria-busy', 'true'); btn.textContent = 'One moment…'; }
      go.disabled = true; go.setAttribute('aria-busy', 'true'); go.textContent = 'One moment…';
      try { await api('saidPaid', { ref: o.ref, viewKey }); } catch (e) { }
      clearTimeout(watching); clearAppWatch();
      location.href = statusUrl(o.ref, viewKey);
    }

    function openSheet(o, viewKey, opener) {
      closeSheet();
      const amt = rupees(o.amount), apps = Array.isArray(C.upiApps) ? C.upiApps : [];
      const ov = document.createElement('div');
      ov.className = 'bk-ov'; ov.id = 'bk-ov';
      ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'bk-sh-h');
      ov.innerHTML = `
      <div class="bk-sh">
        <div class="bk-sh-hd">
          <h3 id="bk-sh-h">How to pay ${amt}</h3>
        </div>
        <div class="bk-sh-bd">
          <ol class="bk-steps">
            <li class="bk-st">
              <p class="bk-st-t"><span class="bk-st-n" aria-hidden="true">1</span><span>Copy the UPI ID</span></p>
              <div class="bk-box"><code id="bk-sh-upi">${esc(C.upiId)}</code><button class="bk-copy" type="button" data-copy="upi">Copy</button></div>
            </li>
            <li class="bk-st">
              <p class="bk-st-t"><span class="bk-st-n" aria-hidden="true">2</span><span>Open any UPI app and paste the UPI ID under <b>“Pay UPI ID”</b> (or <b>“To UPI ID”</b>).</span></p>
              ${apps.length ? `<div class="bk-apps">${apps.map(a => `<a class="bk-app" href="${esc(appHref(a))}" data-app="${esc(a.name)}">${esc(a.name)}</a>`).join('')}</div>` : ''}
            </li>
            <li class="bk-st">
              <p class="bk-st-t"><span class="bk-st-n" aria-hidden="true">3</span><span>Enter <b class="bk-hl">${amt}</b> and add your flat number <b class="bk-hl" id="bk-sh-flat">${esc(o.door)}</b> in the remarks.</span></p>
            </li>
          </ol>
        </div>
        <div class="bk-sh-ft">
          <p class="bk-sh-help" id="bk-sh-help">Please don’t close this tab.</p>
          <button class="bk-sh-pri" type="button" id="bk-sh-done" disabled><span class="bk-spin" aria-hidden="true"></span><span>Waiting for payment</span></button>
          <button class="bk-sh-ghost" type="button" id="bk-sh-cancel">Cancel</button>
        </div>
      </div>`;
      const htmlEl = document.documentElement, prevHtmlOv = htmlEl.style.overflow, prevBodyOv = document.body.style.overflow;
      htmlEl.style.overflow = 'hidden'; document.body.style.overflow = 'hidden';
      if (window.lenis && window.lenis.stop) window.lenis.stop();
      const WAIT_MS = 30000, openedAt = Date.now();
      let waitTimer = 0, unlocked = false, cfm = null;
      const doneBtn = $('#bk-sh-done', ov), cancelBtn = $('#bk-sh-cancel', ov);
      const unlockDone = () => {
        if (unlocked) return;
        unlocked = true; clearTimeout(waitTimer);
        doneBtn.disabled = false; doneBtn.textContent = 'Payment done';
      };
      const syncWait = () => {
        if (unlocked) return;
        const left = WAIT_MS - (Date.now() - openedAt);
        if (left <= 0) unlockDone();
        else { clearTimeout(waitTimer); waitTimer = setTimeout(unlockDone, left); }
      };
      syncWait();
      const onNav = () => { if (!root.isConnected) closeSheet(); };
      document.addEventListener('visibilitychange', syncWait);
      window.addEventListener('focus', syncWait);
      window.addEventListener('pageshow', syncWait);
      window.addEventListener('hashchange', onNav);
      window.addEventListener('popstate', onNav);
      sheetCleanup = () => {
        sheetCleanup = null;
        clearTimeout(waitTimer);
        clearAppWatch();
        document.removeEventListener('visibilitychange', syncWait);
        window.removeEventListener('focus', syncWait);
        window.removeEventListener('pageshow', syncWait);
        window.removeEventListener('hashchange', onNav);
        window.removeEventListener('popstate', onNav);
        htmlEl.style.overflow = prevHtmlOv; document.body.style.overflow = prevBodyOv;
        if (window.lenis && window.lenis.start) window.lenis.start();
        if (cfm) { cfm.remove(); cfm = null; }
        ov.remove();
        if (opener && opener.isConnected) opener.focus({ preventScroll: true });
      };
      doneBtn.onclick = () => {
        if (!unlocked || doneBtn.disabled) return;
        cancelBtn.disabled = true;
        finishPaid(o, viewKey, doneBtn);
      };
      cancelBtn.onclick = () => {
        if (cfm || cancelBtn.disabled) return;
        cfm = document.createElement('div');
        cfm.className = 'bk-cfm'; cfm.id = 'bk-cfm';
        cfm.setAttribute('role', 'alertdialog'); cfm.setAttribute('aria-modal', 'true'); cfm.setAttribute('aria-labelledby', 'bk-cfm-h');
        cfm.innerHTML = `
        <div class="bk-cfm-card">
          <h4 id="bk-cfm-h">Are you sure?</h4>
          <p>If you’ve already paid, stay here to mark your payment done.</p>
          <div class="bk-cfm-acts">
            <button class="bk-cfm-no" type="button" id="bk-cfm-no">No</button>
            <button class="bk-cfm-yes" type="button" id="bk-cfm-yes">Yes</button>
          </div>
        </div>`;
        $('#bk-cfm-no', cfm).onclick = () => { cfm.remove(); cfm = null; cancelBtn.focus({ preventScroll: true }); };
        $('#bk-cfm-yes', cfm).onclick = () => closeSheet();
        document.body.appendChild(cfm);
        $('#bk-cfm-no', cfm).focus({ preventScroll: true });
      };
      ov.querySelectorAll('[data-copy]').forEach(b => b.onclick = () => copy(b.dataset.copy === 'upi' ? C.upiId : o.note, b.dataset.copy === 'upi' ? 'UPI ID copied' : 'Note copied', b));
      ov.querySelectorAll('[data-app]').forEach(a => a.addEventListener('click', () => watchAppOpen(a.dataset.app)));
      document.body.appendChild(ov);
      const c1 = ov.querySelector('[data-copy="upi"]'); if (c1) c1.focus({ preventScroll: true });
    }

    async function saveQr(link, o) {
      const S = 560, pad = 24, cv = document.createElement('canvas');
      cv.width = cv.height = S;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, S, S);
      drawQR(ctx, pad, pad, S - pad * 2, link);
      const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
      if (!blob) return;
      const file = new File([blob], `upi-qr-${o.ref}.png`, { type: 'image/png' });
      try { if (await shareFile(file, `${C.eventTitle} · ${rupees(o.amount)}`)) return; }
      catch (e) { if (e && e.name === 'AbortError') return; }
      download(blob, file.name);
      toast('QR saved');
    }

    function pay(o, viewKey, fresh) {
      const link = upiLink(o), amt = rupees(o.amount), manual = isMobile && !C.upiAppLink;
      const what = [o.meals ? `${o.meals} plate${o.meals > 1 ? 's' : ''}${mix(o)}` : '', o.contribution ? `${rupees(o.contribution)} contribution` : ''].filter(Boolean).join(' + ') + ` · Flat ${o.door}`;
      root.innerHTML = `
      <div class="bk-sec">
        <h3>Pay ${amt}</h3>
        <p class="bk-muted">Pay the <b>exact amount</b> from any UPI app. Your coupon comes on WhatsApp once the payment desk sees it.</p>
        <dl class="bk-facts"><div><dt>Pay to</dt><dd>${esc(C.upiId)}</dd></div><div><dt>Amount</dt><dd class="hot">${amt}</dd></div><div><dt>Booking</dt><dd>${esc(what)}</dd></div></dl>
        ${manual ? `
        <button class="btn bk-wide bk-paybtn" type="button" id="bk-pay" aria-haspopup="dialog">Pay ${amt}</button>
        <p class="bk-or"><button class="bk-link" type="button" id="bk-showqr" aria-expanded="false">Or pay by scanning a QR</button></p>
        <div class="bk-qr" id="bk-qr" hidden>
          <p class="bk-muted">Save it, then in your UPI app tap <b>Scan</b> and pick it from your photos.</p>
          <button class="btn line" type="button" id="bk-saveqr">Save QR to photos</button>
        </div>` : `
        <p class="bk-muted" style="margin-top:14px">Payment note (filled in for you)</p>
        <p class="bk-note">${esc(o.note)}</p>
        ${isMobile ? `<a class="btn line bk-wide" style="margin-top:14px" href="${esc(link)}">Open UPI app</a>` : ''}
        ${isIOS ? `<p class="bk-muted" style="margin-top:12px">Or open a specific app:</p><div class="bk-btns">${iosApps(o).map(([n, h]) => `<a class="btn line" href="${esc(h)}">${n}</a>`).join('')}</div>` : ''}
        <div class="bk-qr" id="bk-qr"${isMobile ? ' hidden' : ''}><p class="bk-muted">Scan with GPay, PhonePe, Paytm or any UPI app</p></div>
        <div class="bk-btns"><button class="btn line" type="button" data-copy="upi">Copy UPI ID</button><button class="btn line" type="button" data-copy="note">Copy note</button>${isMobile ? '<button class="btn line" type="button" id="bk-showqr">Show QR</button>' : ''}</div>`}
        <p class="bk-safe">${shield}<span>We never ask for your UPI PIN outside your UPI app.</span></p>
      </div>
      <div class="bk-sec">
        <h3>Did your payment go through?</h3>
        <p class="bk-muted">No screenshot needed. The payment desk checks payments a few times a day.</p>
        <p style="margin-top:12px"><button class="bk-link" type="button" id="bk-no">It failed or I cancelled</button></p>
        <p class="bk-muted" id="bk-retry" hidden>No problem. When a payment fails, no money is taken. ${manual ? `Tap <b>Pay ${amt}</b> above to copy the UPI ID and try another app, or pay by scanning the QR.` : isMobile ? 'Tap <b>Open UPI app</b> to try again, or try another app.' : 'Scan the QR again, or try another app.'}</p>
        <div class="bk-phone" id="bk-ph"></div>
        ${C.helpText ? `<p class="bk-muted" style="margin-top:12px">${esc(C.helpText)}</p>` : ''}
      </div>`;
      const qr = $('#bk-qr', root); qr.prepend(qrCanvas(link, manual ? 220 : 260));
      const pb = $('#bk-pay', root); if (pb) pb.onclick = () => openSheet(o, viewKey, pb);
      const sq = $('#bk-showqr', root);
      if (sq) sq.onclick = () => {
        qr.hidden = !qr.hidden;
        if (manual) {
          sq.setAttribute('aria-expanded', String(!qr.hidden));
          if (!qr.hidden) requestAnimationFrame(() => qr.scrollIntoView({ block: 'center', behavior: 'smooth' }));
        } else sq.textContent = qr.hidden ? 'Show QR' : 'Hide QR';
      };
      const sv = $('#bk-saveqr', root); if (sv) sv.onclick = () => saveQr(link, o);
      root.querySelectorAll('[data-copy]').forEach(b => b.onclick = () => copy(b.dataset.copy === 'upi' ? C.upiId : o.note, b.dataset.copy === 'upi' ? 'UPI ID copied' : 'Note copied', b));
      $('#bk-no', root).onclick = () => { $('#bk-retry', root).hidden = false; };
      phoneBox($('#bk-ph', root), o.ref, viewKey, o.phone);
      go.disabled = false; go.removeAttribute('aria-busy'); go.textContent = "Yes, I've paid";
      go.onclick = () => { closeSheet(); finishPaid(o, viewKey); };
      const u = new URL(location.href); u.searchParams.set('ref', o.ref); u.searchParams.set('k', viewKey); history.replaceState(history.state, '', u);
      onStep && onStep(2);
      watch(o.ref, viewKey);
      if (!fresh) api('touchPay', { ref: o.ref, viewKey }).catch(() => {});
      // Android shows its UPI app chooser straight away (merchant/business UPI IDs only)
      if (fresh && C.upiAppLink && isMobile && !isIOS && !C.demo) setTimeout(() => { location.href = link; }, 300);
      // phones with a personal UPI ID: show the How to pay sheet straight after Continue to pay
      if (fresh && manual && pb) openSheet(o, viewKey, pb);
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
    async function copy(t, msg, btn) {
      try { await navigator.clipboard.writeText(t); toast(msg); }
      catch (e) {
        try {
          const ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', '');
          ta.style.cssText = 'position:fixed;left:-9999px'; document.body.appendChild(ta); ta.select();
          const ok = document.execCommand('copy'); ta.remove();
          toast(ok ? msg : t);
        } catch (_) { toast(t); }
      }
      if (btn && btn.classList.contains('bk-copy')) {
        clearTimeout(btn._t); btn.textContent = 'Copied'; btn.setAttribute('data-copied', '');
        btn._t = setTimeout(() => { btn.textContent = 'Copy'; btn.removeAttribute('data-copied'); }, 1600);
      }
    }

    form();
    // the server decides the prices (and UPI_ID when set in env vars): show its values
    api('config').then(c => { if (c.upiId) C.upiId = c.upiId; C.mealPrice = c.mealPrice; if (c.teenPrice != null) C.teenPrice = c.teenPrice; C.minContribution = c.minContribution; prices(); const cp = $('#bk-cp', root); if (cp && CONTRIB) cp.textContent = `Minimum ${rupees(C.minContribution)}. Give what feels right.`; if ($('#bk-total', root)) total(); }).catch(() => {});
    // a link back to a booking that isn't paid yet opens on the pay step
    const q = new URLSearchParams(location.search);
    if (q.get('ref') && q.get('k')) {
      api('getOrder', { ref: q.get('ref'), viewKey: q.get('k') }).then(r => {
        if (r.upiId) C.upiId = r.upiId;
        if (r.order.status === 'pending') pay(r.order, q.get('k'), false); else location.replace(statusUrl(r.order.ref, q.get('k')));
      }).catch(() => {});
    }
    return { destroy() { clearTimeout(watching); closeSheet(); } };
  }
  window.Booking = { mount };
})();

/* Keeps a page's pinned button above the phone keyboard.
   Android (Chrome, Firefox): the viewport meta asks for interactive-widget=resizes-content, so the page itself
   shrinks above the keyboard and pinned bars follow on their own.
   iPhone (Safari): the page doesn't shrink, so this sets --kb to the height the keyboard covers, and the CSS
   lifts pinned bars by that much.
   Both: while you type, <html> gets .kb-open, which hides the bottom tab bar so the button sits right on the keyboard. */
(() => {
  const root = document.documentElement, vv = window.visualViewport;
  const typing = el => el && el.matches && el.matches('input:not([type=radio]):not([type=checkbox]):not([type=button]):not([type=submit]),textarea,select,[contenteditable=""],[contenteditable=true]');
  const touch = matchMedia('(pointer: coarse)');
  let raf = 0;
  const update = () => {
    raf = 0;
    const kb = vv ? Math.max(0, Math.round(root.clientHeight - vv.height - vv.offsetTop)) : 0;
    root.style.setProperty('--kb', (kb > 60 ? kb : 0) + 'px');
    root.classList.toggle('kb-open', touch.matches && (kb > 60 || typing(document.activeElement)));
  };
  const soon = () => { if (!raf) raf = requestAnimationFrame(update); };
  if (vv) { vv.addEventListener('resize', soon); vv.addEventListener('scroll', soon); }
  addEventListener('resize', soon);
  document.addEventListener('focusin', soon);
  document.addEventListener('focusout', () => setTimeout(soon, 60));
  update();
})();

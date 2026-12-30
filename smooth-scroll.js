/* Jemný dojezd kolečka, společný pro homepage a podstránky.
   Posouvá skutečný dokument: sticky sekce i scrollové animace fungují dál.
   Dotyk, vodorovné tažení, klávesnice a vnořené scrolly zůstávají nativní. */
(() => {
  'use strict';
  const root = document.documentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0, active = false, suspended = false, lastTime = 0;
  let position = window.scrollY, target = position, lastWritten = position;
  let maximum = 0, journey = null;
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  const blocked = () => reduced.matches || suspended || document.hidden ||
    root.classList.contains('is-page-loading') || root.classList.contains('cookie-dialog-open');
  // Čtou jej animované pásy: dojezd stále znamená skutečný pohyb stránky.
  window.DanekScroll = { get active() { return active; }, to: scrollToPosition };

  // Krátké zarovnání fullscreen galerie používá tutéž smyčku jako kolečko.
  // Galerie může dokončit jediné dorovnání i při dalších impulsech dolů.
  // Opačný směr, klik, klávesnice a dotyk mu stále mají přednost.
  function scrollToPosition(top, { duration = 1000, easing, keepDirection = false, onComplete, onCancel } = {}) {
    if (blocked() || !Number.isFinite(top)) return false;
    const scroller = document.scrollingElement || root;
    maximum = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
    const destination = clamp(top, 0, maximum);
    if (Math.abs(destination - window.scrollY) < 1) return false;
    stop();
    journey = { from: position, to: destination, start: performance.now(), duration: clamp(duration, 200, 1600),
      ease: typeof easing === 'function' ? easing : null, keepDirection, onComplete, onCancel };
    target = destination; active = true; lastTime = journey.start;
    frame = requestAnimationFrame(tick);
    return true;
  }

  // cause: true = skok dojel do cíle, jinak událost, která ho přerušila (onCancel dostane její typ).
  function stop(cause) {
    const wasActive = active;
    const ended = journey;
    cancelAnimationFrame(frame);
    frame = 0; active = false; lastTime = 0; journey = null;
    position = target = lastWritten = window.scrollY;
    if (wasActive) window.dispatchEvent(new Event('danek:scroll-stop'));
    const callback = cause === true ? ended?.onComplete : ended?.onCancel;
    if (typeof callback === 'function') callback(cause?.type);
  }

  function tick(time) {
    frame = 0;
    // Skok na cíl (journey) jiná poloha nepřerušuje: iPhone hlásí scrollY se zpožděním a skok z hero by skončil hned u věty pod ním.
    // Zásah uživatele pozná dotyk, kolečko a klávesa níže.
    if (blocked() || !journey && Math.abs(window.scrollY - lastWritten) > 2) { stop(); return; }
    const dt = clamp(time - lastTime, 0, 64);
    lastTime = time;
    let done;
    if (journey) {
      const progress = clamp((time - journey.start) / journey.duration, 0, 1);
      const ease = journey.ease || window.DanekMotionCurve?.value || (p => 1 - (1 - p) ** 4);
      position = journey.from + (journey.to - journey.from) * ease(progress);
      done = progress === 1;
    } else {
      position += (target - position) * (1 - Math.exp(-dt / 180));
      done = Math.abs(target - position) < 0.25;
    }
    if (done) position = target;
    // Vlastní interpolace nesmí spustit další nativní smooth-scroll animaci.
    lastWritten = position;
    window.scrollTo({ top: position, left: window.scrollX, behavior: 'instant' });
    lastWritten = window.scrollY;
    if (done) stop(true);
    else frame = requestAnimationFrame(tick);
  }

  function nestedScroll(event, delta) {
    const path = event.composedPath ? event.composedPath() : [];
    if (!path.length) {
      for (let node = event.target; node; node = node.parentElement) path.push(node);
    }
    for (const node of path) {
      if (node === root || node === document.body) break;
      if (node.nodeType !== 1) continue;
      // Například textarea musí jít posouvat samostatně, stejně jako výběr hodnot.
      if (node.matches('input, textarea, select') || node.isContentEditable) return true;
      if (node.scrollHeight <= node.clientHeight + 1) continue;
      const style = getComputedStyle(node);
      if (!/^(auto|scroll|overlay)$/.test(style.overflowY)) continue;
      const canScroll = delta > 0 ? node.scrollTop < node.scrollHeight - node.clientHeight - 1 : node.scrollTop > 0;
      if (canScroll || /^(contain|none)$/.test(style.overscrollBehaviorY)) return true;
    }
    return false;
  }

  function onWheel(event) {
    if (blocked() || event.defaultPrevented || !event.cancelable || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey ||
        !event.deltaY || Math.abs(event.deltaX) > Math.abs(event.deltaY)) { stop(event); return; }
    const rootStyle = getComputedStyle(root), bodyStyle = getComputedStyle(document.body);
    if (/^(hidden|clip)$/.test(rootStyle.overflowY) || /^(hidden|clip)$/.test(bodyStyle.overflowY)) { stop(event); return; }
    const unit = event.deltaMode === 1 ? parseFloat(rootStyle.fontSize) || 16 : event.deltaMode === 2 ? window.innerHeight : 1;
    const delta = event.deltaY * unit;
    if (!Number.isFinite(delta) || nestedScroll(event, delta)) { stop(event); return; }

    // Další impuls ve stejném směru nesmí zrušit právě probíhající dorovnání.
    // Platí jen pro výslovně vyžádaný krátký přesun galerie, ne běžné scrollování.
    if (journey?.keepDirection && (journey.to - journey.from) * delta > 0) {
      event.preventDefault(); return;
    }
    if (journey) stop(event);

    const scroller = document.scrollingElement || root;
    maximum = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
    if (!active || Math.abs(window.scrollY - lastWritten) > 2) stop();
    // Otočení kolečka změní směr hned, bez boje s rozjetou setrvačností.
    if ((target - position) * delta < 0) target = position;
    const next = clamp(target + delta, 0, maximum);
    if (Math.abs(next - position) < 0.25) { stop(event); return; }
    event.preventDefault();
    target = next;
    if (!active) { active = true; lastTime = performance.now(); }
    if (!frame) frame = requestAnimationFrame(tick);
  }

  document.addEventListener('wheel', onWheel, { passive: false });
  // Nativní odkazy stále používají scroll-behavior: smooth ze společných stylů.
  // Klik, dotyk nebo klávesnice mají přednost před rozjetým kolečkem.
  document.addEventListener('pointerdown', stop, { passive: true, capture: true });
  document.addEventListener('touchstart', stop, { passive: true, capture: true });
  document.addEventListener('keydown', stop, true);
  document.addEventListener('click', stop, true);
  window.addEventListener('scroll', () => {
    if (active && !journey && Math.abs(window.scrollY - lastWritten) > 2) stop();
  }, { passive: true });
  // Jen při změně šířky: na mobilu mění výšku okna lišta prohlížeče, rozjetý skok kvůli ní nesmí skončit v půlce.
  let width = window.innerWidth;
  window.addEventListener('resize', () => { if (window.innerWidth !== width) { width = window.innerWidth; stop(); } }, { passive: true });
  window.addEventListener('blur', stop);
  window.addEventListener('hashchange', stop);
  window.addEventListener('popstate', stop);
  document.addEventListener('visibilitychange', stop);
  window.addEventListener('pagehide', () => { suspended = true; stop(); });
  window.addEventListener('pageshow', () => { suspended = false; stop(); });
  window.addEventListener('danek:loader-finished', stop);
  reduced.addEventListener('change', stop);
})();

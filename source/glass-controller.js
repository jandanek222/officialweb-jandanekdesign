import { FRAME_INTERVAL } from './glass-performance.js';
import { mountLandscape } from './hero-landscape.js';

const REST = Object.freeze({ x: -0.045, y: -0.07 });
const clamp = value => Math.max(-1, Math.min(1, value));

export function mountGlassHero(root, createView) {
  if (!root || root.dataset.glassMounted) return null;
  root.dataset.glassMounted = 'true';
  const stage = root.querySelector('[data-glass-stage]');
  const track = root.closest?.('[data-hero-scroll-track]');
  const pin = track?.querySelector('[data-hero-scroll-pin]');
  const mobile = window.matchMedia('(max-width: 768px)');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const listeners = [];
  let view = null, viewListeners = [], frame = 0, previous = 0;
  let ready = false, visible = true, lost = false, failed = false, destroyed = false;
  let needsSize = true, current = { ...REST }, target = { ...REST };
  let nextRender = 0, pointer = null, lastPointer = null;
  let observer, resizeObserver;
  let panEnabled = false, panStart = 0, panDistance = 1, paintedPan = -1;
  let needsExit = true;
  const landscape = mountLandscape(stage, () => { needsSize = true; requestFrame(); });

  function setPan(enabled) {
    if (enabled === panEnabled) return;
    panEnabled = enabled;
    needsSize = true;
    paintedPan = -1;
    track?.classList.toggle('is-mobile-hero-pan', enabled);
    if (!enabled && track) {
      for (const name of ['--hero-pin-height', '--hero-pan-distance', '--hero-pin-top']) track.style.removeProperty(name);
    }
  }

  function measurePan(rect) {
    if (!panEnabled) return;
    const pinRect = pin.getBoundingClientRect();
    const height = window.innerHeight || document.documentElement.clientHeight;
    const center = rect.top - pinRect.top + rect.height / 2;
    // Krátké okno nejprve nechá vizuál přijet doprostřed; pak začne připnutí.
    const top = Math.min(0, Math.round(height / 2 - center));
    panDistance = Math.ceil(Math.max(480, rect.width * 1.75) / 8) * 8;
    panStart = track.getBoundingClientRect().top + (window.scrollY || 0) - top;
    track.style.setProperty('--hero-pin-height', `${pin.offsetHeight}px`);
    track.style.setProperty('--hero-pan-distance', `${panDistance}px`);
    track.style.setProperty('--hero-pin-top', `${top}px`);
  }
  // Pod loaderem připravíme první snímek i při otevření odkazu s #kotvou.
  let warming = !!window.DanekLoader?.active;

  function listen(element, type, handler, list = listeners) {
    element.addEventListener(type, handler, { passive: type !== 'webglcontextlost' });
    list.push(() => element.removeEventListener(type, handler));
  }

  function setReady(value) {
    ready = value;
    root.classList.toggle('is-glass-ready', value);
  }

  function stop() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    previous = 0;
    nextRender = 0;
    pointer = null;
    lastPointer = null;
  }

  function detachView() {
    viewListeners.forEach(remove => remove());
    viewListeners = [];
    view?.dispose();
    view = null;
  }

  function fail() {
    failed = true;
    setPan(false);
    stop();
    detachView();
    setReady(false);
    warming = false;
    window.DanekLoader?.heroFailed();
    if (landscape) { needsSize = true; requestFrame(); }
  }

  function init() {
    if (view || failed || destroyed) return;
    try {
      view = createView(stage);
      listen(view.canvas, 'webglcontextlost', event => {
        event.preventDefault();
        lost = true;
        setPan(false);
        stop();
        setReady(false);
      }, viewListeners);
      listen(view.canvas, 'webglcontextrestored', () => {
        detachView();
        lost = false;
        needsSize = true;
        requestFrame();
      }, viewListeners);
    } catch (_) { fail(); }
  }

  function requestFrame() {
    if (!frame && !destroyed && (!failed || landscape) && (!lost || landscape) && (visible || warming) && !document.hidden) {
      frame = requestAnimationFrame(tick);
    }
  }

  function tick(time) {
    frame = 0;
    if (nextRender && time < nextRender - 0.1) { requestFrame(); return; }
    if (!nextRender) nextRender = time + FRAME_INTERVAL;
    else nextRender += FRAME_INTERVAL * Math.max(1, Math.floor((time - nextRender) / FRAME_INTERVAL) + 1);
    init();
    if (destroyed || ((!view || lost || failed) && !landscape)) return;
    const activeView = !lost && !failed ? view : null;
    try {
      // Malé logo je součástí údolí; původní mobilní průjezd velkým logem
      // zůstává dostupný jen pro starou kompozici bez fotografických vrstev.
      setPan(!landscape && !!track && !!pin && mobile.matches && !reduced.matches);
      const elapsed = previous ? time - previous : 0;
      const pan = panEnabled ? Math.max(0, Math.min(1, ((window.scrollY || 0) - panStart) / panDistance)) : 0;
      const needsPaint = needsSize || !ready || panEnabled && pan !== paintedPan;
      let rect;
      if (needsSize) {
        rect = stage.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        measurePan(rect);
        landscape?.resize(rect.width, rect.height);
        activeView?.resize(rect.width, rect.height, mobile.matches, panEnabled);
        needsExit = true;
        needsSize = false;
      }
      if (landscape && needsExit) {
        const area = rect || stage.getBoundingClientRect();
        landscape.renderExit(area.top, area.height, reduced.matches);
        needsExit = false;
      }
      if (pointer) {
        const area = (landscape ? stage : root).getBoundingClientRect();
        const viewportWidth = document.documentElement?.clientWidth || window.innerWidth;
        const inside = pointer.y >= area.top && pointer.y <= area.top + area.height;
        if (inside && viewportWidth > 0 && area.height > 0) {
          const nx = landscape ? clamp((pointer.x - area.left) / area.width * 2 - 1) : clamp(pointer.x / viewportWidth * 2 - 1);
          const ny = clamp((pointer.y - area.top) / area.height * 2 - 1);
          target = { x: REST.x + ny * 0.18, y: REST.y + nx * 0.38 };
        } else target = { ...REST };
        pointer = null;
      }
      const beforeX = current.x, beforeY = current.y;
      const dt = elapsed ? Math.min(elapsed / 1000, 0.05) : 1 / 60;
      previous = time;
      if (reduced.matches || !finePointer.matches || panEnabled || mobile.matches) current = target = { ...REST };
      else {
        const smoothing = 1 - Math.exp(-10 * dt);
        current.x += (target.x - current.x) * smoothing;
        current.y += (target.y - current.y) * smoothing;
      }
      const unsettled = Math.abs(current.x - target.x) + Math.abs(current.y - target.y) > 0.00015;
      if (!unsettled) current = { ...target };
      const progress = panEnabled ? Math.max(0, Math.min(1, ((window.scrollY || 0) - panStart) / panDistance)) : 0;
      if (needsPaint || current.x !== beforeX || current.y !== beforeY || activeView?.hasActiveEffects?.()) {
        landscape?.render((current.y - REST.y) / 0.38, (current.x - REST.x) / 0.18);
        activeView?.render(current.x, current.y, !panEnabled && !reduced.matches && finePointer.matches && !!lastPointer, progress);
        paintedPan = progress;
      }
      if (!ready && activeView) {
        setReady(true);
        warming = false;
        window.DanekLoader?.complete('frame');
      }
      if ((unsettled || activeView?.hasActiveEffects?.()) && !reduced.matches && finePointer.matches) requestFrame();
      else previous = 0;
    } catch (_) { fail(); }
  }

  function neutral() {
    pointer = null;
    lastPointer = null;
    target = { ...REST };
    requestFrame();
  }

  // Reakce přes celou šířku okna, včetně okrajů mimo vnitřní rám hero.
  listen(window, 'pointermove', event => {
    if (mobile.matches || event.pointerType !== 'mouse' || !finePointer.matches || reduced.matches || !visible || window.DanekLoader?.active) return;
    // Myš může poslat stovky událostí za sekundu; zpracuje se poslední v jednom snímku.
    pointer = lastPointer = { x: event.clientX, y: event.clientY };
    requestFrame();
  });
  listen(window, 'pointerout', event => { if (!event.relatedTarget) neutral(); });
  listen(window, 'pointercancel', neutral);
  listen(window, 'scroll', () => {
    if (landscape) { needsExit = true; if (visible) requestFrame(); }
    if (panEnabled && !window.DanekLoader?.active) { requestFrame(); return; }
    if (lastPointer && visible) { pointer = lastPointer; requestFrame(); }
  });
  listen(window, 'blur', neutral);
  function resize() { needsSize = true; needsExit = true; requestFrame(); }
  listen(window, 'resize', resize);
  listen(mobile, 'change', () => { neutral(); resize(); });
  listen(reduced, 'change', () => { if (reduced.matches) setPan(false); needsExit = true; neutral(); });
  listen(finePointer, 'change', neutral);
  listen(document, 'visibilitychange', () => {
    landscape?.setVisible(visible && !document.hidden);
    if (document.hidden) stop();
    else { needsSize = true; neutral(); }
  });
  listen(window, 'pagehide', event => {
    stop();
    if (!event.persisted) destroy();
  });
  listen(window, 'pageshow', () => { needsSize = true; neutral(); });
  if ('ResizeObserver' in window) {
    resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(stage);
    if (pin) resizeObserver.observe(pin);
  }
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      landscape?.setVisible(visible && !document.hidden);
      if (visible) { needsSize = true; neutral(); }
      else { stop(); target = { ...REST }; if (warming) requestFrame(); }
    }, { rootMargin: '0px', threshold: 0 });
    observer.observe(stage);
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    setPan(false);
    stop();
    observer?.disconnect();
    resizeObserver?.disconnect();
    listeners.forEach(remove => remove());
    landscape?.destroy();
    detachView();
    root.classList.remove('is-glass-ready');
    delete root.dataset.glassMounted;
  }

  requestFrame();
  landscape?.setVisible(visible && !document.hidden);
  // Použije stávající písmo webu i v lomu skla; jeho načtení neblokuje první snímek.
  if (!landscape) document.fonts?.load('400 16px "coolvetica"', 'BRAND DESIGNER').then(() => {
    if (destroyed || failed) return;
    view?.refreshTypography();
    needsSize = true;
    requestFrame();
  }).catch(() => {});
  return { destroy };
}

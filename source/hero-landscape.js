import { createHeroOptics } from './hero-optics.js';

const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, Number(value) || 0));

export function landscapePose(x, y, depth, width, height) {
  return {
    x: -clamp(x, -1, 1) * Math.min(width * 0.01, 16) * depth,
    y: -clamp(y, -1, 1) * Math.min(height * 0.01, 8) * depth
  };
}

export function mountLandscapeHero(track, createEffects = createHeroOptics) {
  if (!track || track.dataset.heroMounted) return null;
  const surface = track.querySelector('[data-hero-exit]');
  const stage = track.querySelector('[data-hero-landscape]');
  if (!surface || !stage) return null;
  track.dataset.heroMounted = 'true';
  const layers = [...stage.querySelectorAll('[data-hero-layer]')];
  const effects = createEffects(stage);
  const mobile = window.matchMedia('(max-width: 768px)');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  const removers = [];
  let frame = 0, previous = 0, dirty = true, visible = true, destroyed = false;
  let width = 1, height = 1, firstFrame = true;
  let current = { x: 0, y: 0 }, target = { x: 0, y: 0 };
  let flat = false, prepared = false;   // navigace: vrstvy sloučené, parallax stojí
  let pointer = null;
  let observer, resizeObserver;
  const canMove = () => !mobile.matches && !reduced.matches && fine.matches;
  function listen(node, name, fn) {
    node.addEventListener(name, fn, { passive: true });
    removers.push(() => node.removeEventListener(name, fn));
  }
  function request() {
    if (!frame && !destroyed && visible && !document.hidden) frame = requestAnimationFrame(tick);
  }
  function stop() {
    cancelAnimationFrame(frame); frame = 0; previous = 0;
  }
  function measure() {
    const rect = surface.getBoundingClientRect();
    width = rect.width; height = rect.height;
    if (width <= 0 || height <= 0) return false;
    effects?.resize(width, height, mobile.matches);
    // I ustálená poloha musí po resize respektovat nový rozsah a okrajovou rezervu.
    pose();
    dirty = false;
    return true;
  }
  function pose() {
    for (const layer of layers) {
      if (layer.hidden) continue;
      const value = landscapePose(current.x, current.y, Number(layer.dataset.depth), width, height);
      // při navigaci 2D posun → vrstvy se sloučí do jedné (otáčení celé stránky je pak lehké)
      layer.style.transform = flat ? `translate(${value.x.toFixed(3)}px, ${value.y.toFixed(3)}px)` : `translate3d(${value.x.toFixed(3)}px, ${value.y.toFixed(3)}px, 0)`;
    }
  }
  const navOpen = () => prepared || document.documentElement.classList.contains('site-nav-open');
  function setFlat(on) {
    if (flat === on) return;
    flat = on;
    stage.classList.toggle('is-landscape-flat', on);
    pose();
  }
  function tick(time) {
    frame = 0;
    if (destroyed || document.hidden) return;
    if (navOpen()) { previous = 0; return; }   // během navigace (i přechodu) parallax stojí – stránka se jen posouvá
    if (dirty && !measure()) return;
    stage.classList.toggle('is-landscape-active', canMove());
    if (canMove()) {
      // Události myši se sloučí: maximálně jedno měření v animačním snímku.
      if (pointer) {
        const rect = stage.getBoundingClientRect();
        target = pointer.y < rect.top || pointer.y > rect.bottom ? { x: 0, y: 0 } : {
          x: clamp((pointer.x - rect.left) / rect.width * 2 - 1, -1, 1),
          y: clamp((pointer.y - rect.top) / rect.height * 2 - 1, -1, 1)
        };
        pointer = null;
      }
      const dt = previous ? Math.min((time - previous) / 1000, 0.05) : 1 / 60;
      const amount = 1 - Math.exp(-10 * dt);
      const changed = current.x !== target.x || current.y !== target.y || firstFrame;
      current.x += (target.x - current.x) * amount;
      current.y += (target.y - current.y) * amount;
      const unsettled = Math.abs(current.x - target.x) + Math.abs(current.y - target.y) > 0.0005;
      if (!unsettled) current = { ...target };
      if (changed) pose();
      previous = unsettled ? time : 0;
      if (unsettled) request();
    } else {
      previous = 0;
      pointer = null;
      target = { ...current };
      if ((mobile.matches || reduced.matches || !fine.matches) && (current.x || current.y || firstFrame)) {
        current = target = { x: 0, y: 0 };
        pose();
      }
    }
    if (firstFrame) {
      firstFrame = false;
      window.DanekLoader?.complete('frame');
    }
  }
  function resize() { dirty = true; request(); }
  function neutral() {
    pointer = null;
    target = { x: 0, y: 0 };
    request();
  }
  listen(window, 'resize', resize);
  listen(window, 'pointermove', event => {
    if (!canMove() || event.pointerType !== 'mouse' || window.DanekLoader?.active || navOpen()) return;
    pointer = { x: event.clientX, y: event.clientY };
    request();
  });
  listen(window, 'pointerout', event => { if (!event.relatedTarget) neutral(); });
  listen(window, 'pointercancel', neutral);
  listen(window, 'blur', neutral);
  for (const media of [mobile, reduced, fine]) listen(media, 'change', resize);
  listen(document, 'visibilitychange', () => {
    if (document.hidden) { stop(); stage.classList.remove('is-landscape-active'); }
    else resize();
  });
  listen(window, 'danek:loader-finished', resize);
  // Najetí na menu (příprava) a samotná navigace: 18 vrstev přes celou obrazovku se sloučí do jedné,
  // jinak by je grafika při natáčení stránky skládala každý snímek znovu.
  listen(window, 'danek:site-nav-prepare', event => { prepared = !!event.detail?.on; setFlat(navOpen()); if (!navOpen()) request(); });
  listen(window, 'danek:site-nav', () => { if (document.documentElement.classList.contains('site-nav-open')) setFlat(true); else { prepared = false; setFlat(false); request(); } });
  listen(window, 'pageshow', resize);
  listen(window, 'pagehide', event => { if (event.persisted) stop(); else destroy(); });
  for (const image of layers) {
    const loaded = () => { image.hidden = false; pose(); request(); };
    const failed = () => { image.hidden = true; request(); };
    listen(image, 'load', loaded); listen(image, 'error', failed);
    if (image.complete && !image.naturalWidth) image.hidden = true;
  }
  if ('ResizeObserver' in window) {
    resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(surface);
  }
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      if (visible) resize();
      else { stop(); stage.classList.remove('is-landscape-active'); }
    }, { threshold: 0 });
    observer.observe(track);
  }
  function destroy() {
    if (destroyed) return;
    destroyed = true; stop();
    effects?.destroy();
    removers.forEach(remove => remove());
    observer?.disconnect(); resizeObserver?.disconnect();
    stage.classList.remove('is-landscape-active');
    layers.forEach(image => image.style.removeProperty('transform'));
    delete track.dataset.heroMounted;
  }
  request();
  return { destroy };
}

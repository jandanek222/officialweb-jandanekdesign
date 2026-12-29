/* Společná křivka a velké fotografie. Bez knihoven, bez trvalého RAF. */
(() => {
  'use strict';
  const css = 'cubic-bezier(0.16, 1, 0.3, 1)';
  // Stejná Bézierova křivka pro ručně kreslený WebGL i CSS/WAAPI.
  function value(progress) {
    const x = Math.max(0, Math.min(1, progress));
    if (x === 0 || x === 1) return x;
    let low = 0, high = 1, t = x;
    for (let i = 0; i < 16; i++) {
      const inverse = 1 - t;
      const sample = 3 * inverse * inverse * t * 0.16 + 3 * inverse * t * t * 0.3 + t * t * t;
      if (Math.abs(sample - x) < 0.000001) break;
      if (sample < x) low = t; else high = t;
      t = (low + high) / 2;
    }
    return 1 - (1 - t) ** 3;
  }
  window.DanekMotionCurve = { css, value };

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (reduced.matches || !('IntersectionObserver' in window) || !document.documentElement.animate) return;
  const records = [];
  let observer, disabled = false;
  const ready = () => !window.DanekNavigation?.arriving && !window.DanekLoader?.active && !document.documentElement.classList.contains('is-page-loading');
  const visible = () => document.visibilityState !== 'hidden';
  const pose = record => ({ opacity: '1', transform: 'translateY(0) scale(1)',
    clipPath: `inset(0 0% round ${record.radius})` });
  function finish(record) {
    if (record.animation) { record.animation.onfinish = null; record.animation.cancel(); }
    record.animation = null;
    Object.assign(record.surface.style, pose(record), { willChange: '' });
    record.state = 'done';
  }
  function play(record) {
    if (disabled || record.state !== 'waiting' || !record.visible || !visible() || !ready()) return;
    record.radius = getComputedStyle(record.root).getPropertyValue('--image-radius').trim() || '1rem';
    record.state = 'running';
    try {
      record.surface.style.willChange = 'transform, clip-path, opacity';
      record.animation = record.surface.animate([
        { opacity: '0', transform: 'translateY(2rem) scale(0.8)', clipPath: `inset(0 50% round ${record.radius})` },
        pose(record)
      ], {
        duration: 2200, delay: Math.min(2000, Number(record.root.dataset.imageDelay || 0) * 1.25),
        easing: css, fill: 'both'
      });
      record.animation.onfinish = () => finish(record);
    } catch (_) { finish(record); }
  }
  const revealVisible = () => records.forEach(play);
  function showAll() {
    disabled = true; observer?.disconnect();
    records.forEach(finish);
  }
  try {
    observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const record = records.find(item => item.root === entry.target);
        if (!record) continue;
        record.visible = entry.isIntersecting;
        if (record.visible) play(record);
        else if (record.state === 'running') finish(record);
      }
    }, { rootMargin: '0px 0px -4% 0px', threshold: 0 });
    document.querySelectorAll('[data-image-motion]').forEach(root => {
      const surface = root.querySelector('.motion-image__surface');
      if (!surface) return;
      const record = { root, surface, state: 'waiting', visible: false,
        radius: getComputedStyle(root).getPropertyValue('--image-radius').trim() || '1rem', animation: null };
      records.push(record);
      Object.assign(surface.style, { transform: 'translateY(2rem) scale(0.8)', opacity: '0', clipPath: `inset(0 50% round ${record.radius})` });
      observer.observe(root); // Rámeček má plný rozměr po celou dobu animace.
      // Případné budoucí video nebo odkaz uvnitř se při fokusu ihned zpřístupní.
      root.addEventListener('focusin', () => finish(record));
    });
    window.addEventListener('danek:loader-finished', revealVisible);
    window.addEventListener('danek:navigation-reveal', revealVisible);
    // Návrat historií: už navštívené fotografie (nad výřezem a v něm) se ukážou rovnou.
    window.addEventListener('danek:history-restore', () => records.forEach(record => {
      const rect = record.root.getBoundingClientRect();
      if (record.state === 'waiting' && rect.height > 0 && rect.top < window.innerHeight) finish(record);
    }));
    window.addEventListener('resize', () => records.forEach(record => {
      record.radius = getComputedStyle(record.root).getPropertyValue('--image-radius').trim() || '1rem';
      if (record.state !== 'waiting') finish(record);
    }), { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (visible()) revealVisible();
      else records.forEach(record => { if (record.state === 'running') finish(record); });
    });
    window.addEventListener('pagehide', () => records.forEach(record => {
      if (record.state !== 'waiting') finish(record);
    }));
    window.addEventListener('pageshow', event => { if (event.persisted) showAll(); });
    reduced.addEventListener('change', () => { if (reduced.matches) showAll(); });
  } catch (_) { showAll(); }
})();

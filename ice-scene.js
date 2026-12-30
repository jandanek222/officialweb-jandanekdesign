/* Ledová scéna sekce Služby (homepage) – zavaděč. Samotná scéna (three.js podle Blender
   scény) je v ice-scene.bundle.js (zdroj source/ice-scene.entry.js, npm run build) a stáhne
   se až poblíž sekce a po úvodním loaderu. Bez WebGL2 nebo při chybě zůstane původní
   vzhled sekce s HTML tečkou. */
(() => {
  'use strict';
  const root = document.querySelector('[data-seq]');
  const host = root?.querySelector('[data-seq-scene]');
  const stage = root?.querySelector('[data-seq-stage]');
  const core = root?.querySelector('[data-seq-core]');
  if (!root || !host || !stage || !core || !window.WebGL2RenderingContext) return;

  const mount = () => import('./ice-scene.bundle.js?v=42')
    .then(module => module.mountIceScene({ root, host, stage, core }))
    .catch(error => {
      console.warn('Ledová scéna: zůstává původní vzhled sekce.', error);
      root.classList.remove('has-ice');
      host.querySelector('.seq-ice')?.remove();
    });
  let started = false;
  const begin = () => {
    if (started) return;
    started = true;
    // až po nástupu hero (~2 s po loaderu), ve volné chvíli – start scény nesmí sekat úvodní animaci
    const idle = () => (window.requestIdleCallback ? requestIdleCallback(mount, { timeout: 1500 }) : setTimeout(mount, 200));
    const go = () => setTimeout(idle, 2400);
    if (document.documentElement.classList.contains('is-page-loading')) window.addEventListener('danek:loader-finished', go, { once: true });
    else go();
  };
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries, observer) => {
      if (entries[0].isIntersecting) { observer.disconnect(); begin(); }
    }, { rootMargin: '150% 0px' }).observe(root);
  } else begin();
})();

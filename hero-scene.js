/* Hero homepage – zasněžená pláň ve 3D (three.js), zavaděč. Scéna je v hero-scene.bundle.js (zdroj
   source/hero-scene.entry.js, npm run build). Startuje hned (hero je první obrazovka); úvodní loader
   čeká, až scéna plynule běží (krok „scene“; pojistka 60 s jen na zaseknuté stahování). Bez WebGL2 nebo při chybě zůstane
   obrázek hero. */
(() => {
  'use strict';
  const track = document.querySelector('[data-landscape-hero]');
  const stage = track?.querySelector('[data-hero-landscape]');
  const scene = stage?.querySelector('[data-landscape-scene]');
  const image = scene?.querySelector('[data-hero-layer]');
  const step = value => window.DanekLoader?.complete('scene', value);   // 0…1: průběh pro procenta loaderu
  const done = () => { step(1); window.dispatchEvent(new Event('danek:hero-ready')); };   // událost: voda ve službách se bez loaderu chystá až po hero
  if (!track || !stage || !scene || !image || !window.WebGL2RenderingContext || !window.createImageBitmap) { done(); return; }
  import('./hero-scene.bundle.js?v=86')
    .then(module => module.mountHeroScene({ track, stage, scene, image, onReady: done, onProgress: step }))
    .catch(error => {
      console.warn('3D hero: zůstává obrázek.', error);
      stage.classList.remove('is-hero-3d');
      scene.querySelector('.hero-landscape__canvas')?.remove();
      done();
    });
})();

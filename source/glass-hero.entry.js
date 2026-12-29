import { mountLandscapeHero } from './hero-landscape.js';

// Název výstupního souboru zachovaný kvůli aktualizaci webu; žádný 3D renderer.
window.DanekLoader?.complete('script');
try {
  if (!mountLandscapeHero(document.querySelector('[data-landscape-hero]'))) {
    window.DanekLoader?.heroFailed();
  }
} catch (_) {
  window.DanekLoader?.heroFailed();
}

/* CTA: smyčka videa (images/homepage/cta/cta-video.mp4, jedno pro všechna rozlišení).
   Stahuje se až poblíž sekce a po loaderu, hraje jen, když je vidět ve viditelné záložce;
   při omezeném pohybu stojí na prvním snímku. */
(() => {
  'use strict';
  const video = document.querySelector('[data-cta-video]');
  if (!video) return;
  const root = video.closest('.contact-visual') || video;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let nearby = false, inView = false, suspended = false;
  video.muted = true;

  const loaderReady = () => !window.DanekLoader?.active && !document.documentElement.classList.contains('is-page-loading');
  function update() {
    // Načítání až poblíž CTA, aby video nebralo přenos úvodní 3D scéně.
    if (nearby && loaderReady() && !video.src) video.src = `${video.dataset.src}#t=0.001`;   // #t: Safari ukáže první snímek i bez přehrání
    if (video.src && inView && !suspended && !reduced.matches && document.visibilityState === 'visible') video.play()?.catch(() => {});
    else video.pause();
  }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => { nearby = entries[0].isIntersecting; update(); }, { rootMargin: '400px 0px' }).observe(root);
    new IntersectionObserver(entries => { inView = entries[0].isIntersecting; update(); }).observe(root);
  } else {
    const measure = () => {
      const rect = root.getBoundingClientRect();
      nearby = rect.bottom > -400 && rect.top < window.innerHeight + 400;
      inView = rect.bottom > 0 && rect.top < window.innerHeight;
      update();
    };
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure, { passive: true });
    measure();
  }
  document.addEventListener('visibilitychange', update);
  reduced.addEventListener('change', update);
  window.addEventListener('danek:loader-finished', update);
  window.addEventListener('pagehide', () => { suspended = true; update(); });
  window.addEventListener('pageshow', () => { suspended = false; update(); });
})();

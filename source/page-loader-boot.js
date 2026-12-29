// Malá pojistka běží před styly i před skriptem hero.
(() => {
  const root = document.documentElement;
  const boot = window.DanekLoaderBoot = {
    started: performance.now(), finished: false, timer: 0,
    release() {
      if (boot.finished) return;
      boot.finished = true;
      clearTimeout(boot.timer);
      root.classList.remove('is-page-loading');
      const loader = document.getElementById('page-loader');
      if (loader) loader.hidden = true;
      document.querySelectorAll('[data-loader-inert]').forEach(node => {
        node.removeAttribute('inert');
        node.removeAttribute('data-loader-inert');
      });
    }
  };
  // Loader při každém načtení homepage, i při příchodu z jiné stránky webu – 3D hero se vždy načte pod ním.
  root.classList.add('is-page-loading');
  // I chyba hlavního skriptu nebo nefunkční síť musí stránku nakonec odemknout (loader sám čeká na 3D hero nejvýš 60 s).
  boot.timer = setTimeout(() => {
    if (window.DanekLoader) boot.timer = setTimeout(() => window.DanekLoader.dismiss(), 50000);
    else boot.release();
  }, 22000);
  window.addEventListener('pageshow', event => {
    if (event.persisted) {
      if (window.DanekLoader) window.DanekLoader.dismiss();
      else boot.release();
    }
  });
})();

// Procenta vyjadřují dokončené kroky úvodního zobrazení, nikoli přenesené bajty. Začínají vždy na 1 % a jedou plynule
// (nikdy neskočí, ani když je většina kroků hotová dřív, než se loader poprvé vykreslí); většinu tvoří příprava 3D hero.
// Další média carouselu zůstávají lazy. Každý nový dokument spustí nový loader.
(() => {
  'use strict';
  const boot = window.DanekLoaderBoot;
  const overlay = document.getElementById('page-loader');
  if (!boot || boot.finished || !overlay) return;
  const number = overlay.querySelector('[data-loader-percent]');
  const progressbar = overlay.querySelector('[data-loader-progress]');
  const edgeBar = overlay.querySelector('[data-loader-edge]');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const weights = { document: 3, styles: 4, fonts: 5, images: 6, script: 2, frame: 2, load: 3, scene: 75 };   // load = celá stránka stažená
  const MOVE = { smooth: 0.32, speed: 62, creep: 3 };   // dojezd (s), nejvyšší rychlost (%/s), nejvýš o kolik % popojede při čekání na další krok
  // Hned po prvním vykreslení prohlížeč ještě překládá kreslení stránky (stíny, písma) a na chvíle se zastavuje: počítadlo počká
  // na 1 %, dokud neproběhne tolik plynulých snímků po sobě (nejdéle max ms) – pak už se nezadrhne.
  const CALM = { frames: 12, max: 2500 };
  const stages = Object.fromEntries(Object.keys(weights).map(key => [key, 0]));
  const listeners = [], timers = new Set();
  let phase = 'loading', shown = 1, target = 1, velocity = 0, waited = 0, frame = 0, lastTick = 0, firstTick = 0, calm = 0, finishing = false;
  const oldFocus = document.activeElement;

  const later = (fn, delay) => {
    const id = setTimeout(() => { timers.delete(id); fn(); }, delay);
    timers.add(id);
    return id;
  };
  const cancelTimer = id => { clearTimeout(id); timers.delete(id); };
  function listen(node, type, fn, options) {
    node.addEventListener(type, fn, options);
    const remove = () => node.removeEventListener(type, fn, options);
    listeners.push(remove);
    return remove;
  }
  function paint(value) {
    const percent = Math.floor(value);
    overlay.style.setProperty('--loader-progress', value.toFixed(2) + '%');
    overlay.style.setProperty('--loader-ratio', (value / 100).toFixed(4));
    number.textContent = percent + '\u00a0%';
    progressbar.setAttribute('aria-valuenow', String(percent));
    progressbar.setAttribute('aria-valuetext', percent + ' %');
  }
  function allReady() { return Object.values(stages).every(value => value === 1); }
  function wake() {
    if (!frame && phase === 'loading' && !document.hidden) frame = requestAnimationFrame(tick);
  }
  function tick(time) {
    frame = 0;
    if (phase !== 'loading') return;
    const gap = lastTick ? time - lastTick : 1000, dt = Math.min(gap, 40) / 1000;   // dlouhý snímek pohyb jen pozdrží, nepřeskočí
    // Příchod z jiné stránky webu: počítadlo stojí na 1 %, dokud neodjedou modré pásy, které ho zakrývají.
    if (document.documentElement.matches('.is-nav-covered, .is-nav-revealing')) { lastTick = 0; wake(); return; }
    lastTick = time; firstTick ||= time;
    if (calm < CALM.frames && time - firstTick < CALM.max && !reduced.matches) {
      calm = gap < 40 ? calm + 1 : 0;
      wake();
      return;
    }
    // Kriticky tlumený dojezd s omezenou rychlostí: plynulý rozjezd i dobrzdění, žádný skok. Při čekání na další krok
    // procenta ještě nepatrně popojedou (creep), aby nestála.
    waited += dt;
    const goal = target < 99 ? Math.min(99, target + MOVE.creep * (1 - Math.exp(-waited / 4))) : target;
    if (reduced.matches) shown = Math.max(shown, target);
    else {
      const w = 2 / MOVE.smooth, x = w * dt, decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
      const change = Math.max(shown - goal, -MOVE.speed * MOVE.smooth), push = (velocity + w * change) * dt;
      velocity = (velocity - w * push) * decay;
      const next = shown - change + (change + push) * decay;
      if (next >= goal || goal - next < 0.05) { shown = Math.max(shown, goal); velocity = 0; } else shown = Math.max(shown, next);
    }
    paint(shown);
    if (allReady() && shown === 100 && !finishing) {
      finishing = true;
      later(beginCover, reduced.matches ? 0 : 160);
    } else if (!finishing) wake();
  }
  function report(key, value = 1) {
    if (phase !== 'loading' || !Object.hasOwn(weights, key)) return;
    stages[key] = Math.max(stages[key], Math.min(1, Math.max(0, value)));
    const sum = Object.entries(weights).reduce((total, [name, weight]) => total + weight * stages[name], 0);
    const next = Math.max(target, allReady() ? 100 : Math.min(99, sum));
    if (next > target) { target = next; waited = 0; }
    wake();
  }
  function heroFailed() {
    document.querySelector("[data-landscape-hero]")?.removeAttribute("data-hero-transition");
    window.dispatchEvent(new Event("danek:hero-revealed"));
    ['script', 'frame'].forEach(key => report(key));
  }

  // 5 pruhů po jednom zleva doprava (poslední vpravo hlásí konec), v obou fázích nahoru.
  function waitForEdge(next) {
    let finished = false;
    let timer;
    const done = () => {
      if (finished || phase === 'done') return;
      finished = true;
      remove();
      cancelTimer(timer);
      next();
    };
    const remove = listen(edgeBar, 'transitionend', event => {
      if (event.target === edgeBar && event.propertyName === 'transform') done();
    });
    // Pojistka pro ztracený transitionend (změna velikosti, uspání záložky).
    timer = later(done, 1320);
  }
  function beginCover() {
    if (phase !== 'loading') return;
    if (reduced.matches) { finish(); return; }
    phase = 'covering';
    waitForEdge(() => {
      phase = 'revealing';
      // Všechny pruhy už zakrývají obrazovku; teprve teď odstraníme černý podklad.
      waitForEdge(finish);
      overlay.classList.add('is-revealing');
    });
    overlay.classList.add('is-covering');
  }
  function finish() {
    if (phase === 'done') return;
    phase = 'done';
    cancelAnimationFrame(frame);
    frame = 0;
    timers.forEach(clearTimeout);
    timers.clear();
    listeners.forEach(remove => remove());
    const restoreFocus = document.activeElement === overlay;
    boot.release();
    if (restoreFocus) {
      if (oldFocus && oldFocus !== document.body && oldFocus.isConnected) oldFocus.focus({ preventScroll: true });
      else overlay.blur();
    }
    overlay.remove();
    enterHero();   // ve stejné úloze jako odebrání třídy: skryté prvky neproblikne
    window.dispatchEvent(new Event('danek:loader-finished'));
  }
  // Nástup hero hned po loaderu, stejný pohyb jako zbytek webu (page-motion): header
  // shora → hlavní text → spodní text se štítky → tlačítka vpravo po jednom. Do té doby
  // prvky skrývá kritické CSS (html.is-page-loading); bez loaderu je hero rovnou hotové.
  function enterHero() {
    if (reduced.matches || document.visibilityState !== 'visible') return;
    const ease = window.DanekMotionCurve?.css || 'cubic-bezier(0.16, 1, 0.3, 1)';
    const play = (selector, from, delay, step = 0, duration = 1500) =>
      document.querySelectorAll(selector).forEach((node, i) => node.animate(
        [{ transform: from, opacity: 0 }, { transform: 'none', opacity: 1 }],
        { duration, delay: delay + i * step, easing: ease, fill: 'backwards' }));
    play('[data-site-bar]', 'translateY(-100%)', 0, 0, 1100);
    play('.hero-intro, .hero-status', 'translateY(3rem)', 120);
    play('.hero-copy p, .hero-service', 'translateY(3rem)', 240, 70);
    play('.hero-actions .hero-button', 'translateY(3rem)', 480, 110);
  }
  window.DanekLoader = {
    get active() { return phase !== 'done'; },
    complete: report, heroFailed, dismiss: finish
  };

  document.querySelectorAll('body > header, body > main, body > footer').forEach(node => {
    if (!node.hasAttribute('inert')) {
      node.setAttribute('data-loader-inert', '');
      node.setAttribute('inert', '');
    }
  });
  overlay.focus({ preventScroll: true });
  listen(document, 'keydown', event => {
    if (event.key === 'Tab') { event.preventDefault(); overlay.focus({ preventScroll: true }); }
  });
  listen(document, 'visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(frame); frame = 0; lastTick = 0; }
    else wake();
  });
  listen(reduced, 'change', () => {
    if (reduced.matches && phase !== 'loading') finish();
    else wake();
  });
  listen(window, 'pagehide', finish);
  listen(window, 'error', event => {
    if (event.target?.id === 'glass-hero-script' || /(?:^|\/)glass-hero\.js(?:[?#]|$)/.test(event.filename || '')) heroFailed();
  }, true);

  function imageReady(image) {
    return new Promise(resolve => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        removeLoad(); removeError();
        // Ani chybějící obrázek nesmí zablokovat dostupnou stránku.
        if (image.naturalWidth > 0 && image.decode) image.decode().then(resolve, resolve);
        else resolve();
      };
      const removeLoad = listen(image, 'load', done);
      const removeError = listen(image, 'error', done);
      if (image.complete) done();
    });
  }
  function styleReady(link) {
    return new Promise(resolve => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        removeLoad(); removeError(); removeWindow(); resolve();
      };
      const removeLoad = listen(link, 'load', done);
      const removeError = listen(link, 'error', done);
      // Pokryje i chybu stylesheetu, ke které došlo před připojením listeneru.
      const removeWindow = listen(window, 'load', done);
      if (link.sheet || document.readyState === 'complete') done();
    });
  }
  const styles = [...document.querySelectorAll('link[rel="stylesheet"]')];
  let stylesDone = 0;
  Promise.all(styles.map(link => styleReady(link).then(() => report('styles', ++stylesDone / styles.length))))
    .then(async () => {
      report('styles');
      if (document.fonts) {
        await Promise.all([
          document.fonts.load('300 16px "coolvetica"', 'Pokud nemá pevné základy, celá se časem sesype.'),
          document.fonts.load('400 16px "coolvetica"', 'Design značky je jako stavba domu.')
        ]).catch(() => {});
        await document.fonts.ready;
      }
      report('fonts');
    }).catch(() => report('fonts'));
  const images = [...document.querySelectorAll('img[src]')].filter(image => image.loading !== 'lazy');
  let imagesDone = 0;
  if (!images.length) report('images');
  images.forEach(image => imageReady(image).then(() => report('images', ++imagesDone / images.length)));
  if (document.readyState === 'loading') listen(document, 'DOMContentLoaded', () => report('document'));
  else report('document');
  if (document.readyState === 'complete') report('load');
  else listen(window, 'load', () => report('load'));
  // Po dlouhém čekání je připravená náhradní statická verze; nikdy nekonečný loader. 3D hero (hero-scene.js) ohlásí krok „scene“,
  // až plynule běží (nebo selže); na zaseknuté stahování scény se čeká nejvýš 60 s.
  later(() => Object.keys(stages).forEach(key => key !== 'scene' && report(key)), 18000);
  later(() => report('scene'), 60000);
  paint(1);
  wake();
})();

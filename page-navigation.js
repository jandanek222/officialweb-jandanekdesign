/* Potvrzená volba platí pro celý web. V dialogu se změny ukládají až potvrzením. */
(() => {
  'use strict';
  const key = 'danek-cookie-preferences-v1';
  const defaults = Object.freeze({ necessary: true, analytics: false, marketing: false });
  let confirmed = null;
  let storage;
  try { storage = window.localStorage; } catch (_) { /* Soukromý režim bez úložiště. */ }

  function readPreferences() {
    if (!storage) return confirmed;
    let value;
    try { value = storage.getItem(key); } catch (_) { return confirmed; }
    try {
      const saved = JSON.parse(value);
      if (!saved || !Object.keys(defaults).every(name => typeof saved[name] === 'boolean')) return null;
      return Object.freeze({ necessary: saved.necessary, analytics: saved.analytics, marketing: saved.marketing });
    } catch (_) {
      return null;
    }
  }

  confirmed = readPreferences();
  window.DanekCookies = { get preferences() { return confirmed ?? defaults; } };

  function mount() {
    const categories = [
      ['necessary', 'Nezbytné cookies', 'Zajišťují základní funkčnost a bezpečnost webu. Bez nich by to zkrátka nefungovalo.'],
      ['analytics', 'Analytické cookies', 'Pomáhaly by mi zjistit, jak návštěvníci web používají a co můžu zlepšit. Zatím je nepoužívám.'],
      ['marketing', 'Marketingové cookies', 'Sloužily by k personalizaci reklam a vyhodnocování jejich účinnosti. Zatím je nepoužívám.']
    ];

    const banner = document.createElement('aside');
    banner.className = 'cookie-panel cookie-banner';
    confirmed = readPreferences();
    banner.hidden = confirmed !== null;
    banner.setAttribute('aria-labelledby', 'cookie-banner-title');
    banner.innerHTML = `
      <div class="cookie-banner__copy">
        <h2 id="cookie-banner-title">Cookies ještě nejsou vychladlé.</h2>
        <p>Web používá jen nezbytné technické úložiště, aby fungoval, jak má. Analytické ani marketingové cookies zatím nemám – kdyby přibyly, spustily by se jen s vaším souhlasem.</p>
      </div>
      <div class="cookie-banner__actions">
        <button type="button" class="cookie-button cookie-button--solid" data-cookie-all><span>Přijmout vše</span></button>
        <button type="button" class="cookie-button cookie-button--solid" data-cookie-necessary><span>Přijmout nezbytné</span></button>
        <button type="button" class="cookie-button" data-cookie-settings aria-haspopup="dialog" aria-controls="cookie-settings"><span>Nastavení</span></button>
      </div>`;

    const dialog = document.createElement('dialog');
    const arrowPath = '<path d="M6 18 18 6M7 6h11v11" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>';
    dialog.id = 'cookie-settings';
    dialog.className = 'cookie-panel cookie-settings';
    dialog.setAttribute('aria-labelledby', 'cookie-settings-title');
    dialog.innerHTML = `
      <h2 id="cookie-settings-title" tabindex="-1" autofocus>Nastavte si vlastní teplotu.</h2>
      <button type="button" class="cookie-settings__close" aria-label="Zavřít nastavení">×</button>
      ${categories.map(([name, label, description]) => `
        <div class="cookie-settings__category" role="group" aria-labelledby="cookie-${name}-title" aria-describedby="cookie-${name}-description">
          <h3 id="cookie-${name}-title">${label}</h3>
          <p id="cookie-${name}-description">${description}</p>
          <button type="button" class="cookie-switch" role="switch" data-category="${name}" aria-labelledby="cookie-${name}-title" aria-checked="${name === 'necessary'}"${name === 'necessary' ? ' disabled' : ''}><span class="cookie-switch__knob" aria-hidden="true"></span></button>
        </div>`).join('')}
      <button type="button" class="showcase-button cookie-confirm" data-cookie-confirm>
        <span class="button-face">
          <span>Potvrdit</span>
          <span class="showcase-button__arrow" aria-hidden="true">
            <svg class="button-arrow__icon--main" viewBox="0 0 24 24" fill="none" focusable="false">${arrowPath}</svg>
            <svg class="button-arrow__icon--copy" viewBox="0 0 24 24" fill="none" focusable="false">${arrowPath}</svg>
          </span>
        </span>
      </button>`;
    document.body.append(banner, dialog);

    let opener = null;
    let edits = {};
    // Přepínač kategorie; nezbytné cookies jsou vždy zapnuté a nejdou vypnout.
    const switches = dialog.querySelectorAll('.cookie-switch[data-category]');
    const confirmButton = dialog.querySelector('[data-cookie-confirm]');

    function reflect() {
      const draft = { ...confirmed, ...edits };
      switches.forEach(item => {
        const name = item.dataset.category;
        item.setAttribute('aria-checked', String(name === 'necessary' || draft[name] === true));
      });
    }

    function announce() {
      window.dispatchEvent(new CustomEvent('danek:consent-change', { detail: window.DanekCookies.preferences }));
    }

    function save(next) {
      confirmed = Object.freeze(next);
      try { storage?.setItem(key, JSON.stringify(confirmed)); }
      catch (_) { storage = null; }
      announce();
    }

    function updateBanner() {
      banner.hidden = dialog.open || confirmed !== null;
    }

    function syncPreferences() {
      confirmed = readPreferences();
      if (dialog.open) reflect();
      updateBanner();
      announce();
    }

    function leave(panel, done) {
      if (panel.classList.contains('cookie-panel--leaving')) return;
      panel.classList.add('cookie-panel--leaving');
      const animation = panel.getAnimations?.().find(item => item.animationName === 'cookie-leave');
      const finish = () => {
        done();
        panel.classList.remove('cookie-panel--leaving');
      };
      if (animation) animation.finished.then(finish, finish);
      else finish();
    }

    function closeSettings() {
      leave(dialog, () => dialog.close());
    }

    function openSettings(trigger) {
      if (dialog.open || banner.classList.contains('cookie-panel--leaving')) return;
      opener = trigger;
      confirmed = readPreferences();
      edits = {};
      reflect();
      banner.hidden = true;
      document.documentElement.classList.add('cookie-dialog-open');
      dialog.showModal();
    }

    document.addEventListener('click', event => {
      const trigger = event.target.closest('[data-cookie-settings]');
      if (!trigger || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      openSettings(trigger);
    });

    banner.addEventListener('click', event => {
      const button = event.target.closest('[data-cookie-all], [data-cookie-necessary]');
      if (!button || banner.classList.contains('cookie-panel--leaving')) return;
      const allow = button.hasAttribute('data-cookie-all');
      save({ necessary: true, analytics: allow, marketing: allow });
      leave(banner, updateBanner);
    });

    dialog.addEventListener('click', event => {
      if (dialog.classList.contains('cookie-panel--leaving')) return;
      const toggle = event.target.closest('.cookie-switch[data-category]');
      if (toggle) {
        const name = toggle.dataset.category;
        if (name === 'necessary' || toggle.disabled) return;
        edits[name] = toggle.getAttribute('aria-checked') !== 'true';
        reflect();
      } else if (event.target.closest('[data-cookie-confirm]')) {
        save({ ...defaults, ...readPreferences(), ...edits, necessary: true });
        closeSettings();
      } else if (event.target.closest('.cookie-settings__close')) {
        closeSettings();
      } else if (event.target === dialog) {
        const rect = dialog.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right ||
            event.clientY < rect.top || event.clientY > rect.bottom) closeSettings();
      }
    });
    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      closeSettings();
    });
    dialog.addEventListener('close', () => {
      document.documentElement.classList.remove('cookie-dialog-open');
      edits = {};
      updateBanner();
      if (opener && (!banner.hidden || !banner.contains(opener))) opener.focus({ preventScroll: true });
      opener = null;
    });


    window.addEventListener('storage', event => {
      if (event.key === key || event.key === null) syncPreferences();
    });
    window.addEventListener('pageshow', event => {
      if (event.persisted) syncPreferences();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();
})();

/* Plynulý přechod z homepage na publikované případové studie.
   Zůstává běžná navigace dokumentů i historie. */
(() => {
  'use strict';
  // Adresy jsou bez .html (GitHub Pages je umí samy): kdo přijde starým odkazem /medusa.html nebo /index.html, uvidí čistou.
  if (/\.html$/.test(location.pathname) && location.protocol !== 'file:')
    history.replaceState(history.state, '', location.pathname.replace(/^\/+/, '/').replace(/(index)?\.html$/, '') + location.search + location.hash);
  const root = document.documentElement;
  const key = 'danek-page-transition-v1';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const destinations = new Set(['/medusa', '/florian', '/vydejni-automaty', '/the-off', '/tokio', '/jwood-design', '/babit', '/hame', '/byci', '/zd-autoservis', '/brand-design', '/ux-ui-design', '/motion-design', '/vibe-coding', '/projekty', '/ochrana-osobnich-udaju', '/podminky-uzivani', '/']
    .map(name => new URL(name, window.location.href).href));
  const classes = ['is-nav-covered', 'is-nav-leaving', 'is-nav-revealing', 'is-nav-clear'];
  let arriving = false, leaving = false, timer = 0, guard = 0, bandsIn = false;
  // Modré pásy jako v úvodním loaderu (5 sloupců po jednom zleva doprava, rohy 48 px): při odchodu vyjedou
  // zdola a zakryjí stránku, nová stránka je pod nimi a pásy pokračují nahoru. Odcházející stránka
  // se neztmaví ani nerozostří (is-nav-clear) a příchozí se pod pásy rovnou ukáže se svým nástupem.
  const BANDS = { count: 5, cover: 600, reveal: 720, stagger: 60, ease: 'cubic-bezier(0.76, 0, 0.24, 1)' };
  const bandsSpan = duration => duration + (BANDS.count - 1) * BANDS.stagger;
  const bandsStyle = document.createElement('style');
  bandsStyle.textContent = `
.nav-bands { position: fixed; inset: 0; z-index: 2147483601; display: grid; grid-template-columns: repeat(${BANDS.count}, minmax(0, 1fr)); overflow: hidden; pointer-events: none; --band-radius: 3rem; }
@media (max-width: 1400px) { .nav-bands { --band-radius: 1rem; } }
.nav-bands > span { height: calc(100% + 2 * var(--band-radius)); margin: calc(-1 * var(--band-radius)) -2px 0; border-radius: var(--band-radius); background: #01BAFE; transform: translate3d(0, 101%, 0); }
.nav-bands.is-cover > span, .nav-bands.is-covered > span { transform: translate3d(0, 0, 0); }
.nav-bands.is-cover > span { transition: transform ${BANDS.cover}ms ${BANDS.ease} calc(var(--d) * ${BANDS.stagger}ms); }
.nav-bands.is-reveal > span { transform: translate3d(0, -101%, 0); transition: transform ${BANDS.reveal}ms ${BANDS.ease} calc(var(--d) * ${BANDS.stagger}ms); }
html.is-nav-bands.is-nav-covered::after { background-color: #01BAFE; }
html.has-page-navigation.is-nav-clear::after { background-color: transparent; -webkit-backdrop-filter: none; backdrop-filter: none; transition: none; }`;
  document.head.append(bandsStyle);
  let bandsEl = null;
  function bands(state) {
    if (!bandsEl) {
      bandsEl = document.createElement('div');
      bandsEl.className = 'nav-bands';
      bandsEl.setAttribute('aria-hidden', 'true');
      bandsEl.innerHTML = Array.from({ length: BANDS.count }, (_, i) => `<span style="--d: ${i}"></span>`).join('');
      document.body.append(bandsEl);
      bandsEl.getBoundingClientRect();   // výchozí poloha (pod oknem) se musí vykreslit, jinak by pásy nepřijely
    }
    bandsEl.className = `nav-bands is-${state}`;
  }
  let generation = 0, savedInert = null;
  const warmed = new Set();
  try {
    let marker = null;
    if (window.DanekCookies.preferences.necessary) {
      marker = JSON.parse(sessionStorage.getItem(key) || 'null');
      sessionStorage.removeItem(key);
    }
    arriving = !reduced.matches && marker?.url === window.location.href &&
      Date.now() - marker.time >= 0 && Date.now() - marker.time < 15000;
    bandsIn = arriving && marker.bands === true;
    if (bandsIn) root.classList.add('is-nav-bands');   // krytí je do příchodu pásů modré (navazuje na odchod)
    // Záznam historie, na který se přešlo z jiné stránky webu (tlačítko Zpět ho vrátí historií).
    if (arriving) window.history.replaceState({ ...window.history.state, danekInternal: 1 }, '');
  } catch (_) { /* Nedostupné úložiště ponechá běžný přechod. */ }

  // Návrat historií (Zpět/Vpřed) na stránku s data-nav-restore (homepage) bez bfcache:
  // pod krytím se obnoví uložená pozice i stav sekcí a stránka se odkryje stejným
  // přechodem jako při příchodu na podstránku; úvodní loader se přehraje jako vždy.
  const restorable = root.hasAttribute('data-nav-restore');
  let restoring = false, savedScroll = NaN;
  try {
    restoring = restorable && performance.getEntriesByType('navigation')[0]?.type === 'back_forward';
    if (restoring) {
      savedScroll = Number(window.history.state?.danekScroll);
      window.history.scrollRestoration = 'manual';
      if (!reduced.matches) arriving = true;
    }
  } catch (_) { restoring = false; }

  root.classList.add('has-page-navigation');
  if (arriving) root.classList.add('is-nav-covered');

  // Pozice se ukládá do vlastního záznamu historie (každý návrat má svou).
  function saveScroll() {
    if (!restorable) return;
    try { window.history.replaceState({ ...window.history.state, danekScroll: Math.round(window.scrollY) }, ''); }
    catch (_) { /* Bez History API zůstane běžné chování prohlížeče. */ }
  }
  if (restorable) {
    let saveTimer = 0;
    window.addEventListener('scroll', () => {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(saveScroll, 200);
    }, { passive: true });
  }
  function restoreState() {
    if (Number.isFinite(savedScroll)) window.scrollTo({ top: savedScroll, behavior: 'instant' });
    // Sekce převezmou konečný stav podle obnovené pozice (bez opakování vstupních animací).
    window.dispatchEvent(new Event('danek:history-restore'));
  }

  function lock() {
    if (document.body && savedInert === null) {
      savedInert = document.body.inert;
      document.body.inert = true;
    }
  }
  function unlock() {
    if (document.body && savedInert !== null) document.body.inert = savedInert;
    savedInert = null;
  }
  function reset() {
    const wasArriving = arriving;
    generation++;
    clearTimeout(timer); clearTimeout(guard);
    arriving = leaving = false;
    root.classList.remove(...classes, 'is-nav-bands');
    bandsEl?.remove(); bandsEl = null; bandsIn = false;
    unlock();
    if (wasArriving) window.dispatchEvent(new Event('danek:navigation-reveal'));
  }
  function warm(href) {
    const url = new URL(href, window.location.href);
    if (!destinations.has(url.href) || !/^https?:$/.test(url.protocol) || warmed.has(url.href) ||
        navigator.connection?.saveData) return;
    warmed.add(url.href);
    // Stránka i její úvodní obrázek se stáhnou předem (rel=prefetch Safari neumí): pásy pak odjedou hned a nad hotovou stránkou.
    fetch(url.href).then(response => response.text()).then(text => {
      const hero = new DOMParser().parseFromString(text, 'text/html').querySelector('.project-hero img');
      if (hero) document.importNode(hero.closest('picture') || hero, true);   // kopie v této stránce se hned načte (i výběr verze pro telefon)
    }).catch(() => {});
  }
  function go(href) {
    const url = new URL(href, window.location.href);
    if (!destinations.has(url.href.split('#')[0]) || url.href === window.location.href) return false;
    if (leaving) return true;
    saveScroll();
    if (reduced.matches || !window.DanekCookies.preferences.necessary) { window.location.assign(url.href); return true; }
    // Bez předávací značky nelze zaručit krytí příchozí stránky; odkaz dál funguje.
    try { sessionStorage.setItem(key, JSON.stringify({url: url.href, time: Date.now(), bands: true})); }
    catch (_) { window.location.assign(url.href); return true; }
    warm(url.href);
    leaving = true;
    lock();
    root.classList.add('is-nav-leaving', 'is-nav-clear');
    bands('cover');
    timer = setTimeout(() => {
      try { window.location.assign(url.href); }
      catch (_) { reset(); }
    }, bandsSpan(BANDS.cover));
    // Zrušená nebo zablokovaná navigace nesmí nechat původní stránku zakrytou.
    guard = setTimeout(reset, 8000);
    return true;
  }
  // Stejný odchod jako go(), cílem je předchozí záznam historie (tlačítko Zpět na podstránce).
  function back() {
    if (leaving) return true;
    if (reduced.matches) { window.history.back(); return true; }
    leaving = true;
    lock();
    root.classList.add('is-nav-leaving');
    timer = setTimeout(() => window.history.back(), 460);
    guard = setTimeout(reset, 8000);
    return true;
  }
  function waitMedia(node) {
    if (!node) return Promise.resolve();
    // Obrázek i dekódovaný: jinak by se dekódoval až během odjezdu pásů a obraz by se zasekl.
    if (node.tagName === 'IMG') return Promise.race([node.decode().catch(() => {}), new Promise(resolve => setTimeout(resolve, 1400))]);
    if (node.readyState >= 2 || node.error) return Promise.resolve();
    return new Promise(resolve => {
      const events = ['loadeddata', 'error'];
      const done = () => {
        clearTimeout(timeout);
        events.forEach(name => node.removeEventListener(name, done));
        resolve();
      };
      const timeout = setTimeout(done, 1400);
      events.forEach(name => node.addEventListener(name, done));
      node.preload = 'auto';
    });
  }
  // Obrázky v obnoveném výřezu (např. fotky karet portfolia), aby se neodkryla prázdná plocha.
  function visibleImages() {
    return Array.from(document.images).filter(image => {
      const rect = image.getBoundingClientRect();
      return rect.width > 0 && rect.bottom > 0 && rect.top < window.innerHeight && rect.right > 0 && rect.left < window.innerWidth;
    });
  }
  async function reveal() {
    if (restoring) restoreState();
    if (!arriving) return;
    lock();
    // Pásy převezmou modré krytí; pod nimi už je stránka bez krytí (po odjezdu pásů rovnou její nástup).
    if (bandsIn) { bands('covered'); root.classList.remove('is-nav-bands'); root.classList.add('is-nav-clear'); }
    const version = generation;
    // Čekáme jen na úvodní médium a fonty, nikdy na celou galerii nebo celé video.
    await Promise.race([
      Promise.all([
        document.fonts?.ready,
        waitMedia(document.querySelector('[data-project-hero-video]')),
        ...Array.from(document.querySelectorAll('.site-bar__logo, .project-hero img')).map(waitMedia),
        ...(restoring ? visibleImages().map(waitMedia) : [])
      ]),
      new Promise(resolve => setTimeout(resolve, 1500))
    ]);
    if (version !== generation || !arriving) return;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (version !== generation || !arriving) return;
      arriving = false;
      root.classList.add('is-nav-revealing');
      root.classList.remove('is-nav-covered');
      if (bandsIn) bands('reveal');
      window.dispatchEvent(new Event('danek:navigation-reveal'));
      timer = setTimeout(reset, bandsIn ? bandsSpan(BANDS.reveal) : 660);
    }));
  }
  window.DanekNavigation = { go, back, warm, get arriving() { return arriving; }, get restoring() { return restoring; } };
  if (arriving) guard = setTimeout(reset, 5000);
  if (arriving || restoring) {
    // DOMContentLoaded přichází až po odložených skriptech (výšky sekcí jsou hotové).
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', reveal, { once: true });
    else reveal();
  }
  // Odkazy s data-page-transition (např. Ochrana osobních údajů) používají stejný přechod.
  document.addEventListener('click', event => {
    const link = event.target.closest?.('a[data-page-transition]');
    if (!link || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (go(link.href)) event.preventDefault();
  });
  // Návrat z bfcache: stránka zmrazená pod krytím odchodu se odkryje stejně jako při příchodu.
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    const covered = leaving || arriving || root.classList.contains('is-nav-covered');
    reset();
    if (!covered || reduced.matches) return;
    root.classList.add('is-nav-revealing');
    timer = setTimeout(reset, 660);
  });
  window.addEventListener('pagehide', event => {
    clearTimeout(timer); clearTimeout(guard);
    // Homepage odcházející do bfcache bez přechodu (např. Vpřed v prohlížeči) se po návratu odkryje stejně.
    if (restorable && event.persisted && !leaving && !reduced.matches) root.classList.add('is-nav-covered');
  });
  reduced.addEventListener('change', () => { if (reduced.matches && arriving) reset(); });
  // iPhone v úsporném režimu (i spořič dat) videa sám nespustí: rozběhnou se prvním ťuknutím.
  document.addEventListener('touchend', () => {
    if (reduced.matches) return;
    document.querySelectorAll('video').forEach(video => {
      const rect = video.getBoundingClientRect();
      if (video.paused && video.muted && !video.controls && rect.width && rect.bottom > 0 && rect.top < window.innerHeight) video.play().catch(() => {});
    });
  }, { passive: true });
})();

/* Kopie inline skriptu portfolio-page-motion z index.html (zdroj source/page-motion.js) pro stránky služeb.
   Při úpravě změň všechna tři místa. */
// Skutečný pohyb celých prvků s opacity 0 → 1, bez odkrývací masky.
// Hero zůstává beze změny; nativní WAAPI pracuje pouze během přechodu.
(() => {
  'use strict';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const capable = 'IntersectionObserver' in window && typeof document.documentElement.animate === 'function';
  const ease = window.DanekMotionCurve?.css || 'cubic-bezier(0.16, 1, 0.3, 1)';
  const FOOTER = { step: window.matchMedia('(max-width: 600px), (pointer: coarse)').matches ? 60 : 150, duration: 1500 };   // patička: rozestup a délka nástupu (ms); na telefonu a tabletu kratší – 20 položek by jinak naskakovalo přes 3 s
  const records = new Map(), watched = new Map(), listeners = [];
  let observer, logoObserver, logoFrame = 0, logoVisible = false, readyTimer = 0;
  let disabled = !capable || reduced.matches;
  const logo = document.querySelector('.site-footer__logo');
  let viewportWidth = window.innerWidth;
  const listen = (target, event, fn, options) => {
    target.addEventListener(event, fn, options);
    listeners.push(() => target.removeEventListener(event, fn, options));
  };
  const ready = () => !window.DanekLoader?.active && !document.documentElement.classList.contains('is-page-loading');
  const canRun = () => !disabled && !reduced.matches && document.visibilityState !== 'hidden' && ready();
  const restoreItems = record => record.items.forEach(item => {
    item.element.style.transform = item.saved.transform;
    item.element.style.opacity = item.saved.opacity;
    item.element.style.willChange = item.saved.willChange;
  });
  const unwatch = record => {
    const group = watched.get(record.anchor);
    group?.delete(record);
    if (group && !group.size) { observer?.unobserve(record.anchor); watched.delete(record.anchor); }
  };
  const watch = record => {
    if (!watched.has(record.anchor)) { watched.set(record.anchor, new Set()); observer.observe(record.anchor); }
    watched.get(record.anchor).add(record);
  };

  function finish(record) {
    if (!record || record.state === 'done') return;
    record.state = 'done';
    unwatch(record);
    record.animations.forEach(animation => { animation.onfinish = null; animation.cancel(); });
    record.animations = [];
    restoreItems(record);
  }

  function arm(record) {
    record.items = record.factory().map(item => ({ ...item, saved: {
      transform: item.element.style.transform || '', opacity: item.element.style.opacity || '',
      willChange: item.element.style.willChange || ''
    } }));
    record.items.forEach(item => {
      // Čekající fotografie si ponechá skutečný obdélník pro observer a lazy
      // načtení; scale(0) nastane až v prvním neviditelném snímku animace.
      item.element.style.transform = item.waitTransform || item.from;
      item.element.style.opacity = '0';
    });
  }

  function prepare(element, factory, group, anchor = element) {
    if (!element || disabled) return null;
    const record = { element, anchor, factory, group, items: [], animations: [], state: 'waiting', visible: false };
    records.set(element, record);
    arm(record);
    watch(record);
    return record;
  }

  function play(record, delay = 0) {
    if (record.state !== 'waiting') return;
    record.state = 'running';
    try {
      let remaining = record.items.length;
      if (!remaining) { finish(record); return; }
      for (const item of record.items) {
        item.element.style.transform = item.saved.transform;
        // I během stagger delay zůstává skutečný prvek na nule. Neobjeví se
        // předčasně ani tehdy, když prohlížeč zařadí WAAPI až v dalším snímku.
        item.element.style.opacity = '0';
        item.element.style.willChange = 'transform, opacity';
        const animation = item.element.animate([
          { transform: item.from, opacity: 0 }, { transform: item.saved.transform || 'none', opacity: 1 }
        ], { duration: item.duration || 1800, delay: delay + (item.delay || 0), easing: ease, fill: 'both' });
        record.animations.push(animation);
        animation.onfinish = () => { if (--remaining === 0) finish(record); };
      }
    } catch (_) { finish(record); }
  }

  function flush() {
    if (!canRun()) return;
    clearTimeout(readyTimer);
    const counts = new Map();
    for (const record of records.values()) {
      if (!record.visible || record.state !== 'waiting') continue;
      const order = counts.get(record.group) || 0;
      counts.set(record.group, order + 1);
      // Patička bez stropu: i poslední sloupec najede řádek po řádku (strop by spojil poslední řádky).
      play(record, record.group === 'footer' ? order * FOOTER.step : Math.min(order * 200, 2200));
    }
    requestLogo();
  }

  function updateLogo() {
    logoFrame = 0;
    if (!logo || disabled || !canRun()) return;
    const rect = logo.getBoundingClientRect(), height = window.innerHeight;
    const travel = Math.max(1, Math.min(rect.height, height * 0.65) - height * 0.02);
    let progress = Math.max(0, Math.min(1, (height * 0.98 - rect.top) / travel));
    if (window.scrollY + height >= document.documentElement.scrollHeight - 2) progress = 1;
    logo.style.opacity = String(0.25 * (window.DanekMotionCurve?.value(progress) ?? (1 - (1 - progress) ** 4)));
  }
  function requestLogo() {
    if (logoVisible && !logoFrame && canRun()) logoFrame = requestAnimationFrame(updateLogo);
  }
  function showEverything() {
    disabled = true;
    records.forEach(finish);
    observer?.disconnect(); logoObserver?.disconnect();
    cancelAnimationFrame(logoFrame); logoFrame = 0;
    if (logo) logo.style.opacity = '0.25';
    clearTimeout(readyTimer);
  }

  if (disabled) return;
  listen(window, 'danek:hero-revealed', flush);
  try {
    observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        for (const record of watched.get(entry.target) || []) {
          record.visible = entry.isIntersecting;
          if (!entry.isIntersecting && record.state === 'running') finish(record);
        }
      }
      flush();
    }, { rootMargin: '0px 0px -4% 0px', threshold: 0 });
    const up = element => [{ element, from: 'translateY(3rem)' }];
    document.querySelectorAll('.contact-info li, .contact-title, .contact-progress, .contact-field, .contact-services legend, .contact-choice, .contact-step.is-active .contact-question, .contact-step.is-active .contact-option, .contact-privacy, .contact-form__actions').forEach(node => prepare(node, () => up(node), 'contact'));
    // Velké fotografie řídí motion-core.js; text a obrázek nesdílejí transform.
    // Pozorujeme neměnný sloupec, ne ořezaný/posunutý odkaz. První sloupec
    // proto nemůže čekat navždy skrytý mimo levý okraj nebo v prázdné masce.
    document.querySelectorAll('.footer-column').forEach(column => {
      column.querySelectorAll('.footer-column__title, .footer-column__links a, .footer-column__text').forEach(node => {
        prepare(node, () => [{ element: node, from: 'translateX(-3rem)', duration: FOOTER.duration }], 'footer', column);
      });
    });
    // Spodní řada patičky: v jedné řadě (PC, tablet podstránek) vyjíždí zdola nahoru prvek po prvku (rozestup jako sloupce).
    // V dvousloupcové kompozici (telefon, tablet homepage – řada je display: contents) jako sloupce v pořadí mřížky: Právní informace (nadpis a řádky),
    // ikony sítí (pozoruje se jejich seznam – Behance by po posunu stál celý mimo okno a nikdy by se
    // neodkryl), Zpátky nahoru a pod ním copyright. Homepage má právní odkazy jako čtvrtý sloupec (nástup se sloupci)
    // a copyright samostatně (.footer-copy).
    const footerRow = document.querySelector('.footerbottom');
    if (footerRow && getComputedStyle(footerRow).display !== 'contents') {
      const nodes = [...footerRow.querySelectorAll('.footer-social li, .footer-legal li, .footer-copy, .footer-top')];
      // Pozoruje se seznam ikon: na telefonu je řada display: contents (bez rámečku) – po přepnutí šířky by se jinak nikdy neodkryla.
      prepare(footerRow, () => nodes.map((element, i) => ({ element, from: 'translateY(3rem)', delay: i * FOOTER.step, duration: FOOTER.duration })), 'footer', footerRow.querySelector('.footer-social') || footerRow);
    } else {
      const slide = (node, anchor) => prepare(node, () => [{ element: node, from: 'translateX(-3rem)', duration: FOOTER.duration }], 'footer', anchor);
      const legal = [...document.querySelectorAll('.footer-legal li')];
      [document.querySelector('.footer-legal__title'), ...legal.slice(0, -1)].forEach(node => node && slide(node));
      document.querySelectorAll('.footer-social li').forEach(node => slide(node, node.parentElement));
      [document.querySelector('.footer-top'), ...legal.slice(-1), document.querySelector('.footer-copy')].forEach(node => node && slide(node));
    }

    if (logo) {
      logo.style.opacity = '0';
      logoObserver = new IntersectionObserver(entries => {
        const entry = entries[0];
        logoVisible = entry.isIntersecting;
        if (logoVisible) requestLogo();
        else logo.style.opacity = entry.boundingClientRect.bottom < 0 ? '0.25' : '0';
      });
      logoObserver.observe(logo);
      listen(logo, 'load', requestLogo);
    }
    const focus = event => records.forEach(record => {
      if (record.element === event.target || record.element.contains(event.target)) finish(record);
    });
    listen(document, 'focusin', focus, true);
    listen(document, 'invalid', focus, true);
    // Prvky, které převezme vlastní logika (kroky poptávky), se dokončí hned – nástup už nesmí držet jejich styl.
    listen(window, 'danek:motion-finish', event => (event.detail || []).forEach(element => finish(records.get(element))));
    listen(window, 'danek:loader-finished', flush);
    // Návrat historií: už navštívené části (nad výřezem a v něm) se ukážou rovnou.
    listen(window, 'danek:history-restore', () => {
      records.forEach(record => {
        const rect = record.anchor.getBoundingClientRect();
        if (record.state === 'waiting' && rect.height > 0 && rect.top < window.innerHeight) finish(record);
      });
      requestLogo();
    });
    listen(window, 'scroll', requestLogo, { passive: true });
    listen(window, 'resize', () => {
      // Schování lišty mobilního prohlížeče mění výšku, ne šířku. Nesmí tím
      // zrušit dosud nepřehrané vstupy v dalších sekcích.
      if (window.innerWidth !== viewportWidth) {
        viewportWidth = window.innerWidth;
        records.forEach(record => {
          if (record.state === 'running') finish(record);
          else if (record.state === 'waiting') { restoreItems(record); arm(record); }
        });
      }
      requestLogo();
    }, { passive: true });
    listen(window, 'pageshow', event => { if (event.persisted) showEverything(); else flush(); });
    listen(window, 'pagehide', event => {
      records.forEach(record => { if (record.state === 'running') finish(record); });
      cancelAnimationFrame(logoFrame); logoFrame = 0;
      if (!event.persisted) { showEverything(); listeners.forEach(remove => remove()); }
    });
    listen(document, 'visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        records.forEach(record => { if (record.state === 'running') finish(record); });
        cancelAnimationFrame(logoFrame); logoFrame = 0;
      } else flush();
    });
    listen(reduced, 'change', () => { if (reduced.matches) showEverything(); });
    readyTimer = setTimeout(() => { if (ready()) flush(); else showEverything(); }, 27000);
  } catch (_) { showEverything(); }
})();

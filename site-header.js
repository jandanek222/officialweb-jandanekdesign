/* Společný header a celoobrazovková navigace (všechny stránky kromě 404).
   Stránka obsahuje jen <header data-site-bar> s logem; ovládání (menu, zvuk)
   a samotnou navigaci doplní tento skript. Vzhled: site-header.css.
   Parametry animací a zvuku: CONFIG. */
(() => {
  'use strict';
  const bar = document.querySelector('[data-site-bar]');
  if (!bar || bar.dataset.siteBarReady) return;
  bar.dataset.siteBarReady = '1';
  const html = document.documentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(any-hover: hover) and (any-pointer: fine)');

  const CONFIG = {
    // Easy Ease In & Out (power3.inOut) pro celý header a navigaci: pomalý rozjezd,
    // plynulé zrychlení, postupné zpomalení a měkký dojezd. Stejná křivka je v CSS
    // (--site-nav-ease). Délky jsou kratší než u dřívějšího ease-out, aby celá
    // sekvence nebyla delší – mění se charakter pohybu, ne tempo.
    ease: 'cubic-bezier(0.65, 0, 0.35, 1)',
    open: {
      blur: 14,             // px rozostření stránky pod navigací
      blurDuration: 1200,
      darkDelay: 80,        // ztmavnutí hned po začátku rozpití obsahu
      darkDuration: 1200,
      left: 120,            // ms: první řádek vlevo (Navigace)
      leftStagger: 60,
      right: 520,           // ms: první prvek vpravo (lehce se překrývá s levou částí)
      rightStagger: 90,
      duration: 1200,       // délka odhalení jednoho prvku
      shift: '1.5rem',      // posun prvků pravé části
      indicator: 180        // světlo aktuální sekce se rozsvítí chvíli po odhalení jejího odkazu
    },
    // 3D protočení písmen velkého odkazu (GSAP): při najetí vlna zleva doprava do aktivního
    // stavu, při odjezdu návrat z aktuální polohy. Rychlý nájezd, pomalý dojezd (expo.out);
    // duration = délka jednoho pohybu (s), stagger = zpoždění dalšího písmene (s).
    flip: { duration: 0.6, stagger: 0.02, ease: 'expo.out', src: 'vendor/gsap/gsap.min.js?v=3.15.1' },
    // Zavření: prvky postupně vyprchají (poslední odhalený jako první), pak se tma pomalu
    // rozplyne a rozostřená stránka se zaostří. Na konci nic necukne.
    close: {
      duration: 480, stagger: 22,
      line: '40%', shift: '0.75rem',   // řádky vlevo klesnou do masky, prvky vpravo dolů
      veil: 300, darkDuration: 760, blurDuration: 980
    },
    // Diagonální přechod (všechny stránky s headerem, html[data-nav-style="diagonal"]): celá stránka
    // sjede šikmo dolů a odkryje navigaci, ta přijede šikmo shora; zavření = stránka se vrátí
    // zdola s opačným sklonem a navigace odjede nahoru. tilt = sklon stránky (°), menu = sklon
    // a posun obsahu navigace, page = délka pohybu stránky (ms).
    diagonal: { tilt: 4, page: 1150, menuTilt: 3, menuShift: '-9vh', menuDelay: 120, closePage: 1100, closeDelay: 160, rotLag: 1.22, menuExit: '-32vh' },
    sound: { src: 'sound/sound.mp3', volume: 1, fadeIn: 1400, fadeOut: 700, leave: 420 },
    // Kruh zvuku (viewBox 100): poloměr, tenký obrys, rozsah tloušťky při přehrávání.
    ring: { radius: 48, thin: 8, min: 0.6, max: 15, points: 72, morphIn: 1100, morphOut: 800 }
  };

  const home = html.hasAttribute('data-nav-restore');   // jen homepage
  const base = home ? '' : 'index.html';
  const normalize = path => path.replace(/\/index\.html$/, '/');
  const samePage = url => url.origin === location.origin && normalize(url.pathname) === normalize(location.pathname);
  const arrowIcon = cls => `<svg class="${cls}" focusable="false" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M6 18 18 6M7 6h11v11" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  // Služby vedou na své stránky; Kontakt vždy na poptávku homepage.
  const GROUPS = [
    ['Navigace', [['home', 'Domů', 'index.html'], ['projects', 'Projekty', 'prace.html'], ['contact', 'Kontakt', `${base}#kontakt`]]],
    ['Služby', [['branding', 'Brand design', 'branding.html'], ['web', 'UX/UI design', 'ux-ui-design.html'], ['motion', 'Motion design', 'motion-design.html'], ['vibe', 'Vibe coding', 'vibe-coding.html']]]
  ];
  // Písmena velkých odkazů jako kostky: písmeno vpředu, kopie na horní stěně (jen pro pohyb, čtečky ji neslyší).
  const chars = text => [...text].map(ch => ch === ' ' ? ch :
    `<span class="site-nav__char"><span class="site-nav__cube">${ch}<span class="site-nav__cube-top" aria-hidden="true">${ch}</span></span></span>`).join('');
  const line = (text, split) => `<span class="site-nav__mask"><span data-nav-line>${split ? chars(text) : text}</span></span>`;

  // ── Ovládání v headeru: zvuk vlevo, logo uprostřed (stránka), menu vpravo ──
  bar.insertAdjacentHTML('afterbegin', `
    <button class="site-sound" type="button" aria-pressed="false" aria-label="Zvuk sněhu">
      <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false"><path/></svg>
    </button>`);
  bar.insertAdjacentHTML('beforeend', `
    <button class="site-menu-toggle" type="button" aria-expanded="false" aria-controls="site-nav" aria-label="Otevřít navigaci">
      <span class="site-menu-toggle__line"></span><span class="site-menu-toggle__line"></span><span class="site-menu-toggle__line"></span>
    </button>`);
  const toggle = bar.querySelector('.site-menu-toggle');
  const soundButton = bar.querySelector('.site-sound');
  const ringPath = soundButton.querySelector('path');

  // ── Navigace ───────────────────────────────────────────────────────────────
  const nav = document.createElement('div');
  nav.className = 'site-nav';
  nav.id = 'site-nav';
  nav.hidden = true;
  nav.innerHTML = `
    <div class="site-nav__veil"></div>
    <div class="site-nav__scroll">
      <div class="site-nav__inner">
        <div class="site-nav__grid">
          <nav class="site-nav__menu" aria-label="Hlavní navigace">
            <span class="site-nav__indicator" aria-hidden="true"><span class="site-nav__glow"></span></span>
            <span class="site-nav__indicator" aria-hidden="true"><span class="site-nav__glow"></span></span>
            ${GROUPS.map(([title, links]) => `
            <div class="site-nav__group">
              <h2 class="site-nav__title">${line(title)}</h2>
              <ul class="site-nav__links">
                ${links.map(([key, label, href]) => `<li><a class="site-nav__link" href="${href}" data-nav-key="${key}">${line(label, true)}</a></li>`).join('')}
              </ul>
            </div>`).join('')}
          </nav>
          <div class="site-nav__aside">
            <p class="site-nav__status" data-nav-item><span class="site-nav__dot" aria-hidden="true"></span>Otevřený novým projektům</p>
            <a class="site-nav__mail" href="mailto:design.danek@gmail.com" data-nav-item>design.danek@gmail.com</a>
            <p class="site-nav__pitch" data-nav-item>Je načase zjistit, jak vaši značku posunout na vyšší level <span class="site-nav__muted">a zasypat konkurenci.</span></p>
            <a class="site-nav__cta showcase-button" href="${base}#kontakt" data-nav-item>
              <span class="button-face"><span>Prolomit ledy</span><span class="showcase-button__arrow" aria-hidden="true">${arrowIcon('button-arrow__icon--main')}${arrowIcon('button-arrow__icon--copy')}</span></span>
            </a>
            <div class="site-nav__bottom">
              <ul class="site-nav__social" aria-label="Sociální sítě" data-nav-item>
                <li><a href="https://www.behance.net/jandank" target="_blank" rel="noopener noreferrer" aria-label="Behance (otevře se v nové záložce)"><img src="images/homepage/social/homepage-footer-behance.svg" width="36" height="36" alt="" decoding="async"></a></li>
                <li><a href="https://www.instagram.com/_danek.design/" target="_blank" rel="noopener noreferrer" aria-label="Instagram (otevře se v nové záložce)"><img src="images/homepage/social/homepage-footer-instagram.svg" width="36" height="36" alt="" decoding="async"></a></li>
              </ul>
              <ul class="site-nav__legal" data-nav-item>
                <li><a href="soukromi.html" data-page-transition>Ochrana osobních údajů</a></li>
                <li><a href="podminky.html" data-page-transition>Podmínky užívání</a></li>
                <li><a href="soukromi.html#cookies" data-cookie-settings aria-haspopup="dialog">Cookies</a></li>
                <li>Copyright &copy; 2026; Designed by Jan Daněk</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>`;
  bar.after(nav);
  const veil = nav.querySelector('.site-nav__veil');
  const scroller = nav.querySelector('.site-nav__scroll');
  const menu = nav.querySelector('.site-nav__menu');
  const indicators = [...nav.querySelectorAll('.site-nav__indicator')];
  const glows = indicators.map(node => node.firstElementChild);
  const lines = [...menu.querySelectorAll('[data-nav-line]')];
  const items = [...nav.querySelectorAll('[data-nav-item]')];
  const links = [...menu.querySelectorAll('.site-nav__link')];
  const cta = nav.querySelector('.site-nav__cta');
  const blurProperty = window.CSS?.supports?.('backdrop-filter', 'blur(1px)') ? 'backdropFilter' : 'webkitBackdropFilter';

  // ── Aktivní odkaz podle skutečné stránky / sekce ───────────────────────────
  function currentKey() {
    if (document.body.dataset.navKey) return document.body.dataset.navKey;   // stránka služby (např. branding)
    if (document.body.classList.contains('project-page')) return 'projects';
    if (!home) return null;
    const middle = window.scrollY + window.innerHeight / 2;
    const top = node => node ? node.getBoundingClientRect().top + window.scrollY : Infinity;
    const seq = document.querySelector('[data-seq]');
    if (middle < top(seq)) return 'home';
    // Před aktivací služeb je zbytek stránky zamčený (kotva portfolia leží na službách).
    if (html.classList.contains('seq-locked') || middle < top(document.getElementById('projekty'))) return 'services';
    if (middle < top(document.getElementById('kontakt'))) return 'projects';
    return 'contact';
  }
  // Záře svítí u aktuální sekce; při najetí jen u odkazu přímo pod kurzorem (nebo s fokusem
  // z klávesnice) – mezi odkazy hned přeskočí. V mezeře a vedle názvu jeho záře hned zhasne
  // a po chvíli se znovu rozsvítí u aktuální sekce. Světlo nikdy necestuje: dvě střídající se
  // světla – staré na svém místě vyhasne, nové se u odkazu objeví z ničeho (jen průhlednost).
  let activeLink = null, targetLink = null, glowIntro = null, returnTimer = 0;
  let lamp = 0, lampLink = null;
  function position(node, link) {
    const box = menu.getBoundingClientRect(), rect = link.getBoundingClientRect();
    node.style.setProperty('--x', `calc(${(rect.left - box.left).toFixed(1)}px - var(--nav-ind-gap))`);
    node.style.setProperty('--y', `${(rect.top + rect.height / 2 - box.top).toFixed(1)}px`);
  }
  function place(link) {
    const current = indicators[lamp];
    if (link && link === lampLink) {            // stejný odkaz (návrat, změna velikosti okna)
      position(current, link);
      current.classList.add('is-shown');
      return;
    }
    if (lampLink) current.classList.remove('is-shown');   // vyhasne na svém místě
    lampLink = link;
    if (!link) return;
    lamp = 1 - lamp;
    const next = indicators[lamp];
    next.style.transition = 'none';             // případné doznívání se utne – světlo nikam nejede
    next.classList.remove('is-shown');
    void next.offsetWidth;
    position(next, link);
    next.style.transition = '';
    next.classList.add('is-shown');
  }
  function point(link, mouse = false) {
    if (link === targetLink) return;
    const left = targetLink;
    if (targetLink) flip(targetLink, false);
    if (link && mouse) flip(link, true);
    targetLink?.classList.remove('is-target');
    targetLink = link;
    link?.classList.add('is-target');
    menu.classList.toggle('is-pointing', !!link);
    clearTimeout(returnTimer);
    if (link) {
      if (glowIntro?.playState === 'running') glowIntro.finish();   // najetí ještě během otevírání
      place(link);
      return;
    }
    // Odjezd z aktuálního odkazu: záře u něj zůstane (nezhasne ani neproblikne).
    if (left && left === activeLink) { place(activeLink); return; }
    place(null);
    if (activeLink) returnTimer = setTimeout(() => place(activeLink), 220);
  }
  function markActive() {
    const key = currentKey();
    activeLink = links.find(link => link.dataset.navKey === key) || null;
    links.forEach(link => {
      const on = link === activeLink;
      link.classList.toggle('is-current', on);
      if (on) link.setAttribute('aria-current', 'true'); else link.removeAttribute('aria-current');
    });
    point(null);
    clearTimeout(returnTimer);
    place(activeLink);
  }
  // 3D protočení písmen: kostka se otočí o −90° (kopie z horní stěny přijde dopředu =
  // aktivní stav) a při odjezdu zpět na 0° (výchozí stav), vlnou zleva doprava. Úhel je
  // proměnná --flip (CSS drží geometrii kostky); GSAP ji tweenuje. Obrat uprostřed pohybu
  // navazuje z aktuálního úhlu: overwrite 'auto' starý pohyb písmene ukončí až ve chvíli,
  // kdy jeho nový pohyb začne (písmeno během čekání vlny nezamrzne).
  // GSAP se stáhne až při prvním najetí na menu / otevření (stránky bez menu ho nenačítají).
  function loadGsap() {
    if (window.gsap || !finePointer.matches || reduced.matches || document.querySelector('script[src*="gsap.min.js"]')) return;
    const script = document.createElement('script');
    script.src = CONFIG.flip.src;
    document.head.append(script);
  }
  function flip(link, on) {
    const gsap = window.gsap;
    if (!gsap || !finePointer.matches || reduced.matches) return;
    const { duration, stagger, ease } = CONFIG.flip;
    gsap.to(link.querySelectorAll('.site-nav__cube'), { '--flip': on ? -90 : 0, duration, ease, stagger, overwrite: 'auto' });
  }
  function stopFlips() {
    const cubes = menu.querySelectorAll('.site-nav__cube');
    window.gsap?.killTweensOf(cubes);
    cubes.forEach(cube => cube.style.removeProperty('--flip'));
  }
  // Hover drží pevný obal odkazu (box textu); písmena pod ním se jen otáčí.
  menu.addEventListener('pointerover', event => {
    point(event.target.closest('.site-nav__link'), event.pointerType === 'mouse');
  });
  menu.addEventListener('pointerleave', () => point(null));
  menu.addEventListener('focusin', event => {
    const link = event.target.closest('.site-nav__link');
    if (link?.matches(':focus-visible')) point(link);
  });
  menu.addEventListener('focusout', event => { if (!menu.contains(event.relatedTarget)) point(null); });

  // ── Otevření a zavření ─────────────────────────────────────────────────────
  let state = 'closed', phase = 0, anims = [], inertNodes = [];
  function setInert(on) {
    if (on) {
      inertNodes = [...document.body.children].filter(node => node !== bar && node !== nav && !node.inert &&
        !node.matches('script, style, link, template, dialog, .cookie-panel'));
      inertNodes.forEach(node => { node.inert = true; });
    } else {
      inertNodes.forEach(node => { node.inert = false; });
      inertNodes = [];
    }
  }
  function signal(open) { window.dispatchEvent(new CustomEvent('danek:site-nav', { detail: { open } })); }
  function animate(list, element, frames, delay, duration, { easing = CONFIG.ease, order = -1, kind = 'item', exit = 'none' } = {}) {
    const anim = element.animate(frames, { delay, duration, easing, fill: 'both' });
    list.push({ anim, element, delay, duration, order, kind, exit });
  }
  // ── Diagonální přechod: stránka (main + patička) se otáčí kolem středu horní hrany okna,
  // navigace je oříznutá přesně nad horní hranou posunuté stránky (stejná křivka i délka).
  const diagonal = html.dataset.navStyle === 'diagonal';
  const prepare = on => window.dispatchEvent(new CustomEvent('danek:site-nav-prepare', { detail: { on } }));
  const pages = diagonal ? [...document.querySelectorAll('body > main, body > footer')] : [];
  function slide(t, deg) {                    // posun a sklon stránky + odpovídající ořez navigace
    const w = window.innerWidth, h = window.innerHeight, k = Math.tan(deg * Math.PI / 180) * w / 2;
    return {
      page: `translateY(${t * (h + Math.abs(k) + 40)}px) rotate(${deg}deg)`,
      clip: `polygon(0px 0px, ${w}px 0px, ${w}px ${t * (h + Math.abs(k) + 40) + k}px, 0px ${t * (h + Math.abs(k) + 40) - k}px)`
    };
  }
  function pagesOrigin() {
    pages.forEach(node => {                   // z rozložení – platí i pro stránku, která je právě odsunutá
      node.style.transformOrigin = `${window.innerWidth / 2 - node.offsetLeft}px ${window.scrollY - node.offsetTop}px`;
      node.style.willChange = 'transform';
    });
  }
  // Posun a sklon se počítají v JS (rAF), aby ořez navigace přesně sledoval hranu stránky
  // a sklon mohl doběhnout později než posun. Vrací položku kompatibilní s anims.
  const easeIO = p => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(2 - 2 * p, 3) / 2);   // power3.inOut = CONFIG.ease
  let slideNow = { t: 0, deg: 0 };
  function applySlide(t, deg) {
    slideNow = { t, deg };
    const s = slide(t, deg);
    pages.forEach(node => { node.style.transform = s.page; });
    nav.style.clipPath = s.clip;
  }
  function tween(t, deg, duration, rotDuration = duration, delay = 0) {
    const from = { ...slideNow };
    let raf = 0, begin = 0, stopped = false, done;
    const finished = new Promise(resolve => { done = resolve; });
    const step = now => {
      if (stopped) return;
      begin = begin || now;
      const e = now - begin - delay;
      const a = easeIO(Math.min(1, Math.max(0, e / duration))), b = easeIO(Math.min(1, Math.max(0, e / rotDuration)));
      applySlide(from.t + (t - from.t) * a, from.deg + (deg - from.deg) * b);
      if (e < Math.max(duration, rotDuration)) raf = requestAnimationFrame(step); else done();
    };
    raf = requestAnimationFrame(step);
    return { kind: 'slide', anim: { finished, commitStyles() {}, cancel() { stopped = true; cancelAnimationFrame(raf); done(); } } };
  }
  function diagonalOpen(list) {
    const d = CONFIG.diagonal;
    pagesOrigin();
    applySlide(0, 0);
    veil.style.backgroundColor = '#000609';
    list.push(tween(1, d.tilt, d.page));
    animate(list, scroller, [{ transform: `translateY(${d.menuShift}) rotate(${d.menuTilt}deg)` }, { transform: 'none' }], d.menuDelay, d.page, { kind: 'menu' });
  }
  function diagonalClose(leaving) {
    const d = CONFIG.diagonal, c = CONFIG.close, list = [];
    // Texty navigace nejdřív zajedou do masek / vyprchají (poslední odhalený první), pak se zdola
    // vrátí stránka s opačným sklonem a obsah navigace odjede šikmo nahoru. Sklon dobíhá o chvilku
    // déle než posun – stránka nahoře „dosedne“ a narovná se (jako ve videu).
    leaving.forEach((entry, i) => list.push({ anim: entry.element.animate([{ opacity: 0, transform: entry.exit }],
      { duration: c.duration, delay: i * c.stagger, easing: CONFIG.ease, fill: 'forwards' }) }));
    if (state === 'open') applySlide(1, -d.tilt);          // z plně otevřené: začátek mimo obraz, opačný sklon
    list.push(tween(0, 0, d.closePage, d.closePage * d.rotLag, d.closeDelay));
    list.push({ anim: scroller.animate([{ transform: `translateY(${d.menuExit}) rotate(${-d.menuTilt}deg)` }],
      { duration: d.closePage, delay: d.closeDelay, easing: CONFIG.ease, fill: 'forwards' }) });
    return list;
  }
  function timeline() {
    const o = CONFIG.open, list = [];
    if (diagonal) diagonalOpen(list);
    else {
      animate(list, veil, [{ [blurProperty]: 'blur(0px)' }, { [blurProperty]: `blur(${o.blur}px)` }], 0, o.blurDuration, { kind: 'blur' });
      animate(list, veil, [{ backgroundColor: 'rgb(0 6 9 / 0)' }, { backgroundColor: 'rgb(0 6 9 / 1)' }], o.darkDelay, o.darkDuration, { kind: 'dark' });
    }
    // Levá část v pořadí dokumentu (Navigace → Domů … → Služby → … Vibe coding).
    lines.forEach((node, i) => animate(list, node, [{ transform: 'translateY(110%)' }, { transform: 'none' }], o.left + i * o.leftStagger, o.duration,
      { order: i, exit: `translateY(${CONFIG.close.line})` }));
    const activeLine = activeLink ? lines.indexOf(activeLink.querySelector('[data-nav-line]')) : -1;
    glowIntro = null;
    if (activeLine >= 0) {
      animate(list, glows[lamp], [{ opacity: 0 }, { opacity: 1 }], o.left + activeLine * o.leftStagger + o.indicator, 900, { order: activeLine });
      glowIntro = list.at(-1).anim;
    }
    // Pravá část shora dolů podle skutečného rozložení (na mobilu je e-mail pod textem).
    items.map((node, i) => ({ node, i, top: Math.round(node.getBoundingClientRect().top / 8) }))
      .sort((a, b) => a.top - b.top || a.i - b.i)
      .forEach(({ node }, i) => animate(list, node, [{ opacity: 0, transform: `translateY(${o.shift})` }, { opacity: 1, transform: 'none' }],
        o.right + i * o.rightStagger, o.duration, { order: lines.length + i, exit: `translateY(${CONFIG.close.shift})` }));
    return list;
  }
  function whenDone(id, fn) {
    Promise.all(anims.map(entry => entry.anim.finished)).then(() => { if (phase === id) fn(); }, () => {});
  }
  function open(fromKeyboard) {
    loadGsap();
    if (state === 'open' || state === 'opening') return;
    if (state === 'closing') finishClose();   // rozpracované zavření se dokončí, otevření začne znovu
    html.classList.add('site-nav-open');
    toggle.setAttribute('aria-expanded', 'true');
    toggle.setAttribute('aria-label', 'Zavřít navigaci');
    setInert(true);
    nav.classList.remove('is-closing');
    const id = ++phase;
    nav.hidden = false;
    scroller.scrollTop = 0;
    markActive();
    if (reduced.matches) {
      veil.style.backgroundColor = '#000609';
      anims = [];
    } else anims = timeline();
    state = 'opening';
    signal(true);
    whenDone(id, settleOpen);
    if (fromKeyboard) links[0]?.focus({ preventScroll: true });
  }
  function settleOpen() {
    state = 'open';
    // Stránka je zcela zakrytá: rozostření už není potřeba a 3D scény se nekreslí.
    html.classList.add('site-nav-covered');
    anims.filter(entry => entry.kind === 'blur').forEach(entry => { entry.anim.cancel(); entry.cancelled = true; });
    signal(true);
  }
  function unlockPage() {
    html.classList.remove('site-nav-open', 'site-nav-covered');
    setInert(false);
  }
  function close({ instant = false, restoreFocus = false, unlockNow = false } = {}) {
    if (state === 'closed' || (state === 'closing' && !instant)) return;
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Otevřít navigaci');
    point(null);
    html.classList.remove('site-nav-covered');   // stránka pod navigací se smí zase vykreslovat
    if (unlockNow) unlockPage();                  // odkaz na sekci téže stránky: scroll a kotvy hned
    if (restoreFocus) toggle.focus({ preventScroll: true });
    if (instant || reduced.matches || !anims.length) { finishClose(); return; }
    nav.classList.add('is-closing');
    const id = ++phase;
    const c = CONFIG.close;
    // Výchozím bodem je aktuální stav (i rozpracovaného otevření), takže nic neskočí.
    const leaving = anims.filter(entry => entry.kind === 'item').sort((a, b) => b.order - a.order);
    anims.forEach(entry => {
      if (!entry.cancelled) { try { entry.anim.commitStyles(); } catch (_) { /* prvek mimo vykreslení */ } }
      entry.anim.cancel();
    });
    if (diagonal) {
      anims = diagonalClose(leaving);
      state = 'closing';
      signal(false);
      whenDone(id, finishClose);
      return;
    }
    // Rozostření se vrátí pod plnou tmou (neviditelně) a zaostří se spolu s jejím rozplynutím.
    if (!veil.style[blurProperty] || veil.style[blurProperty] === 'none') veil.style[blurProperty] = `blur(${CONFIG.open.blur}px)`;
    anims = leaving.map((entry, i) => ({ anim: entry.element.animate([{ opacity: 0, transform: entry.exit }],
      { duration: c.duration, delay: i * c.stagger, easing: CONFIG.ease, fill: 'forwards' }) }));
    anims.push({ anim: veil.animate([{ backgroundColor: 'rgb(0 6 9 / 0)' }], { duration: c.darkDuration, delay: c.veil, easing: CONFIG.ease, fill: 'forwards' }) });
    anims.push({ anim: veil.animate([{ [blurProperty]: 'blur(0px)' }], { duration: c.blurDuration, delay: c.veil, easing: CONFIG.ease, fill: 'forwards' }) });
    state = 'closing';
    signal(false);
    whenDone(id, finishClose);
  }
  function finishClose() {
    phase++;
    clearTimeout(returnTimer);
    stopFlips();
    anims.forEach(entry => entry.anim.cancel());
    anims = [];
    [veil, ...glows, ...lines, ...items].forEach(node => node.removeAttribute('style'));
    nav.style.clipPath = scroller.style.transform = '';
    pages.forEach(node => { node.style.transform = node.style.transformOrigin = node.style.willChange = ''; });
    slideNow = { t: 0, deg: 0 };
    nav.hidden = true;
    nav.classList.remove('is-closing');
    unlockPage();
    state = 'closed';
    signal(false);
    // kurzor zůstal na menu → příprava na další otevření hned (stránka i hero zůstanou připravené)
    if (diagonal && toggle.matches(':hover')) { pagesOrigin(); prepare(true); }
  }

  toggle.addEventListener('pointerenter', loadGsap);
  // Diagonální přechod: vrstvu stránky připravit už při najetí na menu (ne až v prvním snímku otevření).
  if (diagonal) {
    toggle.addEventListener('pointerenter', () => { if (state === 'closed') { pagesOrigin(); prepare(true); } });
    toggle.addEventListener('pointerleave', () => {
      if (state !== 'closed') return;
      pages.forEach(node => { node.style.transformOrigin = node.style.willChange = ''; });
      prepare(false);
    });
  }
  toggle.addEventListener('click', event => {
    if (state === 'open' || state === 'opening') close();
    else open(event.detail === 0);
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || state === 'closed' || state === 'closing' || document.querySelector('dialog[open]')) return;
    event.preventDefault();
    close({ restoreFocus: true });
  });
  // Domů / logo na téže stránce: plynule nahoru; z otevřené navigace hned, ještě pod jejím krytím
  // (plynulý posun by vracející se stránku vychýlil daleko do strany – otáčí se kolem středu horní hrany okna).
  function goTop() {
    const covered = state !== 'closed';
    if (covered) close({ unlockNow: true });
    window.scrollTo({ top: 0, behavior: covered || reduced.matches ? 'instant' : 'smooth' });
    if (state !== 'closed') pagesOrigin();
  }
  // Odkazy: jiná stránka → stávající animovaný přechod (page-navigation.js);
  // sekce téže stránky → navigace se zavře a posun obstará stávající logika kotev.
  nav.addEventListener('click', event => {
    const link = event.target.closest('a[href]');
    if (!link || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (link.hasAttribute('data-cookie-settings') || link.target === '_blank' || /^(mailto|tel):$/.test(link.protocol)) return;
    const url = new URL(link.href, location.href);
    if (samePage(url)) {
      if (url.hash) close({ unlockNow: true });
      else { event.preventDefault(); goTop(); }
      return;
    }
    if (link.hasAttribute('data-page-transition')) return;
    if (window.DanekNavigation?.go(url.href)) event.preventDefault();
  });
  // Logo = Domů: na homepage plynule nahoru, odjinud stejný přechod jako odkazy navigace (bez úvodního loaderu).
  document.querySelector('.site-bar__home')?.addEventListener('click', event => {
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const url = new URL(event.currentTarget.href, location.href);
    if (samePage(url)) { event.preventDefault(); goTop(); }
    else if (window.DanekNavigation?.go(url.href)) event.preventDefault();
  });
  // Pohyb myši nad navigací nepatří stránce pod ní (paralaxa hero…). Tlačítko neuhýbá kurzoru (celý web, jako homepage).
  nav.addEventListener('pointermove', event => event.stopPropagation(), { passive: true });
  window.addEventListener('resize', () => { if (state !== 'closed') place(targetLink || activeLink); }, { passive: true });
  // Odchod stránky (i do bfcache): po návratu je navigace zavřená a stránka odemčená.
  window.addEventListener('pagehide', () => { if (state !== 'closed') close({ instant: true }); });

  // ── Zvuk sněhu ─────────────────────────────────────────────────────────────
  // Stav (zapnuto + místo ve stopě) drží sessionStorage: přechod na jinou stránku
  // pokračuje ve stejné smyčce, nová návštěva začíná vypnutá. Jediný přehrávač na stránku.
  const SOUND_KEY = 'danek-sound-v1';
  const sound = { on: false, time: 0 };
  try { Object.assign(sound, JSON.parse(sessionStorage.getItem(SOUND_KEY) || 'null') || {}); } catch (_) { /* bez úložiště */ }
  let audio = null, blocked = false, fadeFrame = 0, armed = false;
  function saveSound() {
    try { sessionStorage.setItem(SOUND_KEY, JSON.stringify({ on: sound.on, time: audio ? audio.currentTime : sound.time })); }
    catch (_) { /* bez úložiště zůstane jen stav této stránky */ }
  }
  function player() {
    if (audio) return audio;
    audio = new Audio();
    audio.loop = true;
    audio.preload = 'auto';
    audio.volume = 0;
    audio.src = CONFIG.sound.src;
    if (sound.time > 0) audio.currentTime = sound.time;   // pokračování ve smyčce z předchozí stránky
    audio.addEventListener('error', () => { console.warn('Zvuk sněhu se nepodařilo načíst.'); blocked = false; morph(0); });
    return audio;
  }
  function fadeTo(target, ms, done) {
    cancelAnimationFrame(fadeFrame);
    const from = audio.volume, start = performance.now();
    const step = now => {
      const k = ms > 0 ? Math.min(1, (now - start) / ms) : 1;
      audio.volume = Math.min(1, Math.max(0, from + (target - from) * k * k * (3 - 2 * k)));
      if (k < 1) fadeFrame = requestAnimationFrame(step);
      else { fadeFrame = 0; done?.(); }
    };
    fadeFrame = requestAnimationFrame(step);
  }
  function play() {
    const media = player();
    const ready = media.paused ? media.play() : Promise.resolve();
    Promise.resolve(ready).then(() => {
      if (!sound.on) { media.pause(); return; }
      blocked = false;
      morph(1);
      fadeTo(CONFIG.sound.volume, CONFIG.sound.fadeIn);
    }, error => {
      // Prohlížeč bez interakce na této stránce přehrávání nepovolil: spustí se
      // při první interakci (klik, klávesa), stav zapnutí zůstává.
      if (error?.name === 'NotAllowedError') { blocked = true; armGesture(); }
      morph(0);
    });
  }
  function stop() {
    blocked = false;
    morph(0);
    if (audio) fadeTo(0, CONFIG.sound.fadeOut, () => { if (!sound.on) audio.pause(); });
  }
  function armGesture() {
    if (armed) return;
    armed = true;
    const types = ['pointerup', 'keydown', 'click'];
    const resume = event => {
      if (soundButton.contains(event.target)) return;   // klik na kruh obslouží jeho vlastní handler
      types.forEach(type => window.removeEventListener(type, resume, true));
      armed = false;
      if (sound.on && blocked) play();
    };
    types.forEach(type => window.addEventListener(type, resume, true));
  }
  function reflectSound() { soundButton.setAttribute('aria-pressed', String(sound.on)); }
  soundButton.addEventListener('click', () => {
    if (sound.on && blocked) { play(); return; }
    sound.on = !sound.on;
    reflectSound();
    saveSound();
    if (sound.on) { morph(1); play(); } else stop();   // kruh reaguje hned, i když se zvuk ještě načítá
  });
  // Animovaný odchod na jinou stránku: zvuk se pod krytím ztlumí (stav zůstává zapnutý).
  let leaving = false;
  new MutationObserver(() => {
    const now = html.classList.contains('is-nav-leaving');
    if (now === leaving) return;
    leaving = now;
    if (!audio || !sound.on || blocked) return;
    fadeTo(now ? 0 : CONFIG.sound.volume, now ? CONFIG.sound.leave : CONFIG.sound.fadeIn);
  }).observe(html, { attributes: true, attributeFilter: ['class'] });
  window.addEventListener('pagehide', event => {
    saveSound();
    if (event.persisted && audio) { cancelAnimationFrame(fadeFrame); audio.pause(); }
  });
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    try { Object.assign(sound, JSON.parse(sessionStorage.getItem(SOUND_KEY) || 'null') || {}); } catch (_) { /* bez úložiště */ }
    reflectSound();
    if (sound.on) play(); else { blocked = false; morph(0); }
  });

  // ── Kruh zvuku: vnější silueta kruhová, vnitřní obrys se pomalu a nepravidelně vlní ─
  const ringState = { mix: 0, from: 0, to: 0, start: 0, frame: 0 };
  function shape(time, mix) {
    const { radius: R, thin, min, max, points } = CONFIG.ring;
    const circle = r => `M${50 + r} 50A${r} ${r} 0 1 1 ${50 - r} 50A${r} ${r} 0 1 1 ${50 + r} 50Z`;
    if (mix <= 0) return circle(R) + circle(R - thin);
    // Tři vlny tloušťky s různou rychlostí a proměnlivou fází: silná a téměř neviditelná
    // místa se pomalu přesouvají po obvodu, pohyb se neopakuje pravidelně.
    // Převažuje třetí vlna: vnitřní obrys je zaoblený „trojúhelník“ jako v referenci.
    const t = time / 1000;
    const p1 = t * 0.35 + 1.3 * Math.sin(t * 0.13);
    const p2 = -t * 0.45 + 0.9 * Math.sin(t * 0.21 + 1.1);
    const p3 = t * 0.6 + 1.4 * Math.sin(t * 0.23 + 2.3);
    const a1 = 0.45 + 0.15 * Math.sin(t * 0.19 + 2.1), a2 = 0.5 + 0.25 * Math.sin(t * 0.17 + 0.4), a3 = 0.9 + 0.2 * Math.sin(t * 0.11 + 1.7);
    const inner = [];
    for (let i = 0; i < points; i++) {
      const angle = i / points * Math.PI * 2;
      const wave = (a1 * Math.sin(angle + p1) + a2 * Math.sin(2 * angle + p2) + a3 * Math.sin(3 * angle + p3)) / (a1 + a2 + a3);
      const thickness = thin + (min + (max - min) * ((wave + 1) / 2) ** 1.3 - thin) * mix;
      const r = R - thickness;
      inner.push(`${(50 + r * Math.cos(angle)).toFixed(2)} ${(50 + r * Math.sin(angle)).toFixed(2)}`);
    }
    return circle(R) + `M${inner.join('L')}Z`;
  }
  function ringFrame(now) {
    ringState.frame = 0;
    const duration = ringState.to ? CONFIG.ring.morphIn : CONFIG.ring.morphOut;
    const k = reduced.matches ? 1 : Math.min(1, (now - ringState.start) / duration);
    const eased = ringState.to ? 1 - (1 - k) ** 3 : k * k * (3 - 2 * k);
    ringState.mix = ringState.from + (ringState.to - ringState.from) * eased;
    ringPath.setAttribute('d', shape(reduced.matches ? 0 : now, ringState.mix));
    // Smyčka běží jen při přehrávání nebo během návratu do tenkého kruhu.
    if (ringState.to || k < 1) ringState.frame = requestAnimationFrame(ringFrame);
  }
  function morph(to) {
    if (ringState.to === to && (ringState.frame || ringState.mix === to)) return;
    ringState.from = ringState.mix;
    ringState.to = to;
    ringState.start = performance.now();
    if (!ringState.frame) ringState.frame = requestAnimationFrame(ringFrame);
  }
  ringPath.setAttribute('d', shape(0, 0));
  reduced.addEventListener('change', () => { if (ringState.to) morph(1); });
  reflectSound();
  if (sound.on) play();
})();

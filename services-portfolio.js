/* Služby → bílý panel, který vyroste zespodu → 3D portfolio (homepage). Stránky služeb mají jen 3D portfolio
   (sekce bez služeb a panelu, data-seq-projects = výběr projektů).
   Scroll-driven: odjezd služeb, růst panelu, rotace hranolu (jen myš), připnutí.
   Dotyk (telefon, tablet): hranol se otáčí tažením prstu do strany, scroll jede rovnou na další sekci.
   Scroll-triggered: příjezd karty, nadpis, název, štítky, tlačítka a změna
   projektu. Po překročení bodu se přehrají celé (WAAPI) a při návratu obrátí.
   Pohyb používá společnou křivku webu (DanekMotionCurve, motion-core).
   Vizuální rozměry a pozice jsou v services-portfolio.css (blok .seq). */
(() => {
  'use strict';

  // ── Nastavení ─────────────────────────────────────────────────────────────
  // Délky scrollu jsou v „obrazovkách“ (1 = výška viewportu).
  const CONFIG = {
    scroll: {
      servicesDwell: 0.1,  // krátké zastavení na službách, než začnou odjíždět
      panel: 2.3,          // odjezd služeb a růst bílého panelu až přes celou obrazovku
      // Carousel: rotace je lineární (rovnoměrná) vůči scrollu. Každý ze čtyř
      // projektů má stejně krátké zastavení v čelní pozici, všechny tři rotace
      // stejnou délku. Celkem ~3,95 obrazovky (dříve ~6,5).
      hold: 0.2,           // zastavení v čelní pozici (≈ jedno krátké potažení kolečkem)
      rotate: 1.05,        // jedna rotace o 90° na další projekt
      endHold: 0.2,        // zastavení posledního projektu před uvolněním sekce
      touchHold: 2.2,      // telefon: jak dlouho scéna po příjezdu karty stojí, než scroll pokračuje (homepage) – karta, název i tlačítko se stihnou objevit
      tabletHold: 0.2,     // tablet: totéž – poptávka se ukáže po jednom potažení
      mobileScale: 0.75,   // mobil (≤ 600 px): všechny výše uvedené délky scrollu × 0,75
      tabletScale: 0.85    // tablet (dotyk nad 600 px): totéž × 0,85
    },
    // Přechod služby → carousel (podle videa „Expanding panel“): služby odjíždějí nahoru přesně se scrollem, pod nimi
    // pokračuje tma a z ní uprostřed roste zaoblený panel v barvě další sekce, až vyplní celou obrazovku.
    // lead = po kolika obrazovkách se panel objeví (o tolik je sekce služeb protažená dolů), rise = kolikrát rychleji než scroll
    // stoupá jeho horní hrana, width = počáteční šířka (podíl okna; telefon), grow = křivka rozšiřování (1 = rovnoměrně).
    panel: { lead: 0.35, rise: 2, width: 0.13, widthMobile: 0.22, grow: 1.25 },
    // Společné hodnoty motion systému webu (page-motion v index.html)
    // wordStagger: název projektu vyjíždí po slovech (pohyby se překrývají), štítky po něm.
    motion: { duration: 1500, shift: '3rem', stagger: 180, wordStagger: 110, outDuration: 500, reverseRate: 2 },
    // Tažení na dotyku: step = kolik šířek karty prst ujede na jednu otočku (karta drží u prstu), flick = o kolik ms
    // dopředu se počítá švih, settle = časová konstanta dojezdu (rychlý nájezd, pomalý dojezd).
    drag: { step: 0.8, min: 0.12, flick: 180, settle: 170 },
    card: { startScale: 0.06, duration: 1600, delay: 250 },   // delay jen na stránkách služeb (homepage hned, jak panel vyplní obrazovku)
    // Zpoždění (ms) od spuštění příjezdu karty: nadpis → název → štítky → tlačítko
    // touchInfo: na dotyku dřív, ať je hned vidět název i „Všechny projekty“.
    sequence: { headline: 680, headlineStagger: 110, info: 980, touchInfo: 620, all: 180 },
    follow: 70,      // dotyk: vyhlazení odjezdu služeb a panelu za scrollem (časová konstanta, ms)
    core: {
      reach: 420,       // od jaké vzdálenosti (px od středu) tlačítko uhýbá
      calm: 60,         // pod touto vzdáleností už neuhýbá a jde spolehlivě kliknout
      maxShift: 170,    // maximální uhnutí (px) – omezený rozsah, nikdy neuteče
      smoothing: 140,   // setrvačnost: časová konstanta v ms
      lightAt: 0.12,    // rozsvítit, když je horní hrana sekce výš než 12 % výšky okna
      // Samovolné toulání tečky pod ledem (i bez kurzoru): součet pomalých sinusovek
      // s nesoudělnými frekvencemi a proměnlivým tempem – plynulé, živé, nikdy stejné.
      // amp = rozsah (podíl kratší strany okna), fade = náběh po rozsvícení (ms)
      wander: { amp: 0.085, fade: 700 }
    },
    revealDelay: 380, // ms od zhasnutí kolečka / od celé viditelné scény služeb do začátku odhalení textu
    // Homepage bez kolečka: nejdřív se objeví scéna služeb (voda už běží, přechod z věty – skript věty dole),
    // a až je celá vidět (horní hrana sekce výš než revealAt × výška okna), po revealDelay se postupně
    // odhalí text (nadpis → podnadpis → tlačítka). Pád postavy začne, jakmile se scéna začne objevovat
    // (fallAt × výška okna; voda se otevírá ze středu, OPEN ve skriptu věty).
    // Text čeká na vodu, dokud není celá rozsvícená (skutečný konec přechodu .seq-fall – první snímek vody ho umí
    // o vteřiny zdržet), nejdéle fallWait (ms od příjezdu).
    // Po návratu nad služby (scéna zase úplně zmizí) se text schová a při dalším příchodu nastoupí znovu.
    revealAt: 0.01,
    fallAt: 0.8,
    fallWait: 10000,
    fallLead: 2600, // ms po načtení stránky, než se voda začne připravovat (nástup hero trvá ~2 s)
    // Ruka z ledové scény (ice-scene): pojistka, kdyby dotyk nedoběhl (ms od kliknutí).
    hand: { touchMax: 3000 },
    // Odhalení služeb (ms od začátku): nadpis po slovech → podnadpis → tlačítka.
    // Posun a rozestup tlačítek jsou společné s webem (motion); křivka je výraznější
    // ease-out téhož charakteru (velmi rychlý nájezd, dlouhý jemný dojezd) a delší.
    reveal: { wordStagger: 110, lead: 600, services: 900, duration: 1900, ease: 'cubic-bezier(0.07, 0.94, 0.12, 1)' },
    // Vznášení tlačítek: plynulá uzavřená dráha (sin × sin), každé tlačítko vlastní
    // délka, poměr frekvencí a amplituda (px při --seq-float: 1). Pořadí jako v HTML.
    float: [
      { time: 19000, fx: 1, fy: 2, ax: 20, ay: 14 },
      { time: 23000, fx: 2, fy: 3, ax: 16, ay: 18 },
      { time: 17000, fx: 3, fy: 2, ax: 18, ay: 12 },
      { time: 21000, fx: 2, fy: 1, ax: 14, ay: 20 }
    ],
    introLockMax: 7000, // pojistka: nejdelší možné držení scrollu během vstupu portfolia (ms)
    portfolioEnter: 0.75 // stránka služby: portfolio přijede, když je horní hrana sekce ve 3/4 výšky okna
  };

  // Projekty. image = společný název fotky; varianty 1x/2x/4x (400/800/1600 px šířky)
  // ve složce dir vybírá prohlížeč přes srcset podle velikosti karty; src = jediná fotka.
  // color je jen podklad, než se fotka načte. Pořadí rotace: data-seq-projects sekce,
  // jinak výběr homepage.
  const IMAGE_DIR = 'images/homepage/work';
  const CATALOG = {
    va: { title: 'Výdejní-Automaty.com', categories: ['Brand design', 'UX/UI design', 'Redesign'], image: 'homapage-work-01', video: '', url: '/vydejni-automaty' },
    florian: { title: 'Florián & partneři', categories: ['UX/UI design', 'Redesign'], image: 'homapage-work-02', video: '', url: '/florian' },
    hame: { title: 'Hamé džem', categories: ['Brand design', 'Redesign', 'Ilustrace'], image: 'homapage-work-03', video: '', url: '/hame' },
    medusa: { title: 'Medusa', categories: ['Brand design', 'UX/UI design', 'AI vizualizace', 'Motion design'], image: 'homapage-work-04', video: '', url: '/medusa' },
    // Dočasné fotky z podstránek projektů (fotky karet dodá autor).
    zd: { title: 'ZD Autoservis', categories: ['Brand design', 'Redesign', 'AI vizualizace'], image: 'zd-case-hero-01', dir: 'images/zd/hero', video: '', url: '/zd-autoservis' },
    jw: { title: 'Jwood Design', categories: ['Brand design', 'Redesign'], src: 'images/jw01.avif', video: '', url: '/jwood-design' },
    babit: { title: 'Babit', categories: ['UX/UI design'], src: 'images/projects/projects-babit-01.avif', video: '', url: '/babit' },
    tokio: { title: 'Tokio', categories: ['Motion design'], video: 'video/video0001.mp4', url: '/tokio' },
    byci: { title: 'Býci nesnáší červenou barvu?', categories: ['Motion design'], video: 'video/video0002.mp4', url: '/byci' }
  };
  // Stránky služeb (body[data-nav-key]) mají vlastní fotky / videa karet (jeden soubor 1600 × 2320) místo fotky z CATALOG.
  const PAGE_MEDIA = {
    branding: { va: 'images/branding/branding-work-01.avif', medusa: 'images/branding/branding-work-02.avif', zd: 'images/branding/branding-work-03.avif', jw: 'images/branding/branding-work-04.avif' },
    web: { florian: 'images/uxui/ui-work-01.avif', babit: 'images/uxui/ui-work-02.avif', va: 'images/uxui/ui-work-03.avif', medusa: 'images/uxui/ui-work-04.avif' },
    motion: { va: 'images/motion/motion-carousel-03-4X.mp4', medusa: 'images/motion/motion-carousel-04-4X.mp4' }
  };
  // Šířka karty podle breakpointů v services-portfolio.css (--seq-card-w); na výšku do 1400 px svislá kompozice homepage.
  const IMAGE_SIZES = '(max-width: 600px) min(calc((100vw - 16px) / 1.26), calc(61.6vh - 138px)), (max-width: 1024px) min(calc(100vw - 32px), calc(61.6vh - 138px)), (max-width: 1400px) and (orientation: portrait) min(calc(100vw - 48px), calc(61.6vh - 138px)), (max-width: 1400px) and (max-aspect-ratio: 3 / 2) 59.2vh, (max-width: 1650px) min(44.6vw, 59.2vh), min(29.7vw, 59.2vh)';
  // Stránka se všemi projekty (projekty.html).
  const ALL_PROJECTS_URL = '/projekty';

  const root = document.querySelector('[data-seq]');
  if (!root) return;
  const pageMedia = PAGE_MEDIA[document.body.dataset.navKey] || {};
  const PROJECTS = (root.dataset.seqProjects || 'va florian hame tokio').split(/\s+/).filter(id => CATALOG[id]).map(id => {
    const file = pageMedia[id];
    if (!file) return CATALOG[id];
    return /\.mp4$/.test(file) ? { ...CATALOG[id], video: file } : { ...CATALOG[id], image: '', src: file, video: '' };
  });
  const html = document.documentElement;
  const stage = root.querySelector('[data-seq-stage]');
  const core = root.querySelector('[data-seq-core]');
  const fall = root.querySelector('[data-seq-fall]');      // pád pod vodou (3D scéna)
  let fallScene = null, fallLoading = false, fallShown;
  const fallSeen = new Promise(resolve => { fallShown = resolve; });   // voda je celá vidět (nebo nebude)
  fall?.addEventListener('transitionend', () => fallShown());
  const list = root.querySelector('.seq-services__list');
  const intro = root.querySelector('[data-seq-intro]');
  const services = root.querySelector('[data-seq-services]');
  const panel = root.querySelector('[data-seq-panel]');    // bílý panel pod službami (jen homepage)
  const portfolioOnly = !core;                             // stránka služby: jen 3D portfolio
  const prismWrap = root.querySelector('[data-seq-prism-wrap]');
  const prism = root.querySelector('[data-seq-prism]');
  const headline = root.querySelector('[data-seq-headline]');
  const title = root.querySelector('[data-seq-title]');
  const tags = root.querySelector('[data-seq-tags]');
  const all = root.querySelector('[data-seq-all]');
  const infoBox = root.querySelector('[data-seq-info]');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fine = window.matchMedia('(any-hover: hover) and (any-pointer: fine)');
  const mobile = window.matchMedia('(max-width: 600px)');
  const touch = window.matchMedia('(pointer: coarse)');   // telefon a tablet: carousel tažením, ne scrollem
  // Svislá (vystředěná) kompozice portfolia: vlastní hranice jen pro tuto sekci (telefon naležato = desktop);
  // i tablet na výšku do 1400 px; tablet naležato od 1024 px má kompozici PC – stejné hranice jako v services-portfolio.css.
  const stacked = window.matchMedia('(max-width: 1024px) and (orientation: portrait), (max-width: 1023px) and (min-height: 501px), '
    + '(max-width: 1400px) and (orientation: portrait)');
  const EASE = window.DanekMotionCurve?.css || 'cubic-bezier(0.16, 1, 0.3, 1)';
  const clamp01 = v => Math.max(0, Math.min(1, v));
  const ms = value => (reduced.matches ? 1 : value);

  // ── Karty ────────────────────────────────────────────────────────────────
  const icon = kind => `<svg class="button-arrow__icon--${kind}" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false"><path d="M6 18 18 6M7 6h11v11" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const arrow = icon('main') + icon('copy');
  // Celá karta je odkaz na projekt. Šipka je trvalá součást karty (otáčí se s ní).
  const cards = PROJECTS.map((project, i) => {
    const card = document.createElement('a');
    card.className = 'seq-card';
    card.href = project.url;
    card.draggable = false;
    card.setAttribute('aria-label', `Projekt ${project.title}`);
    card.style.setProperty('--seq-i', i);
    if (project.video) {
      const video = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, autoplay: true, src: `${project.video}#t=0.001` });   // #t: Safari ukáže první snímek i bez přehrání
      video.className = 'seq-card__media';
      card.append(video);
    } else if (project.image || project.src) {
      // Načítá se hned (s nízkou prioritou), aby byla fotka připravená před příjezdem karty.
      const image = Object.assign(document.createElement('img'), { alt: '', decoding: 'async', draggable: false });
      image.className = 'seq-card__media';
      image.setAttribute('fetchpriority', 'low');
      const dir = project.dir || IMAGE_DIR;
      if (project.image) {
        image.sizes = IMAGE_SIZES;
        image.srcset = [['1x', 400], ['2x', 800], ['4x', 1600]]
          .map(([v, w]) => `${dir}/${v}/${project.image}-${v}.avif ${w}w`).join(', ');
      }
      image.src = project.src || `${dir}/2x/${project.image}-2x.avif`;
      image.decode?.().catch(() => {});
      card.append(image);
    }
    const link = document.createElement('span');
    link.className = 'seq-card__link';
    link.setAttribute('aria-hidden', 'true');
    link.innerHTML = arrow;
    card.append(link);
    card.addEventListener('focus', () => { if (touch.matches && !turn.down) turnTo(i); });   // čtečka / klávesnice na dotyku
    // Stejný animovaný přechod jako ostatní odkazy na projekty (page-navigation.js).
    card.addEventListener('click', event => {
      if (turn.moved) { event.preventDefault(); return; }   // konec tažení není ťuknutí
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (window.DanekNavigation?.go(card.href)) event.preventDefault();
    });
    prism.append(card);
    return { card, link };
  });
  // Tečky pod carouselem: jen dotyk (services-portfolio.css), ťuknutí otočí na kartu.
  const dots = document.createElement('div');
  dots.className = 'seq-dots swipe-dots';
  dots.setAttribute('role', 'group');
  dots.setAttribute('aria-label', 'Projekty');
  dots.append(...PROJECTS.map((project, i) => {
    const dot = Object.assign(document.createElement('button'), { className: 'swipe-dot', type: 'button' });
    dot.setAttribute('aria-label', project.title);
    dot.addEventListener('click', () => { if (!turn.moved) turnTo(i); });   // konec tažení není ťuknutí
    return dot;
  }));
  prismWrap.after(dots);
  if (ALL_PROJECTS_URL) Object.assign(all.querySelector('a'), { href: ALL_PROJECTS_URL }).dataset.pageTransition = '';

  // Nadpis po slovech: každé slovo ve vlastní masce (overflow hidden).
  const words = headline.textContent.trim().split(/\s+/);
  headline.replaceChildren(...words.flatMap((word, i) => {
    const mask = document.createElement('span');
    mask.className = 'seq-word';
    const inner = document.createElement('span');
    inner.className = 'seq-word__inner';
    inner.textContent = word;
    mask.append(inner);
    return i ? [document.createTextNode(' '), mask] : [mask];
  }));

  // Nadpis služeb: každé slovo ve vlastní masce, stejně jako nadpis za carouselem.
  // Prochází se textové uzly, takže zalomení (<br>) i řez slova „vrcholu“ zůstanou.
  const introTitle = intro?.querySelector('.seq-services__title');
  const introLead = intro?.querySelector('.seq-services__lead');
  const introWords = [];
  if (introTitle) {
    const walker = document.createTreeWalker(introTitle, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(node => node.replaceWith(...node.textContent.split(/(\s+)/).filter(Boolean).map(part => {
      if (/^\s+$/.test(part)) return document.createTextNode(part);
      const mask = document.createElement('span');
      mask.className = 'seq-word';
      const inner = document.createElement('span');
      inner.className = 'seq-word__inner';
      inner.textContent = part;
      mask.append(inner);
      introWords.push(inner);
      return mask;
    })));
  }

  // ── Spouštěné animace (vratné) ───────────────────────────────────────────
  // Jedna WAAPI animace na prvek. Přepnutí směru jen změní rychlost přehrávání,
  // takže pokračuje z aktuální polohy: žádná fronta ani skok.
  function reversible(element, keyframes, { duration = CONFIG.motion.duration, delay = 0 } = {}) {
    const animation = element.animate(keyframes, { duration: ms(duration), delay: ms(delay), easing: EASE, fill: 'both' });
    animation.pause();
    animation.currentTime = 0;
    let on = false;
    const play = next => {
      if (next === on) return;
      on = next;
      animation.playbackRate = on ? 1 : -CONFIG.motion.reverseRate;
      animation.play();
    };
    play.animation = animation;
    return play;
  }
  const { motion, sequence } = CONFIG;
  if (touch.matches) sequence.info = sequence.touchInfo;
  const up = [{ transform: `translateY(${motion.shift})`, opacity: 0 }, { transform: 'none', opacity: 1 }];
  const cardIn = reversible(prismWrap, [
    { transform: `scale(${CONFIG.card.startScale})`, opacity: 0 },
    { opacity: 1, offset: 0.12 },
    { transform: 'scale(1)', opacity: 1 }
  ], { duration: CONFIG.card.duration, delay: panel ? 0 : CONFIG.card.delay });
  const triggered = [
    cardIn,
    // Slovo se schová celé i s diakritikou (háčky, čárky) pod spodní hranu masky.
    ...[...headline.querySelectorAll('.seq-word__inner')].map((word, i) => reversible(word,
      [{ transform: 'translateY(135%)' }, { transform: 'none' }],
      { delay: sequence.headline + i * sequence.headlineStagger })),
    reversible(dots, up, { delay: sequence.info + sequence.all + 2 * motion.stagger }),
    reversible(all, up, { delay: sequence.info + sequence.all + 3 * motion.stagger })
  ];

  // Název a štítky: přerušitelná změna. Odchod z aktuální polohy, výměna
  // obsahu, příchod názvu a postupně štítků. Rychlé změny se nehromadí.
  // Konečný stav se po každé animaci zapíše přímo do stylu a animace se zruší.
  // Viditelnost tak nikdy nezávisí na „fill“ staré nebo přerušené animace.
  let infoShown = null, infoTarget = null, infoVersion = 0, infoBusy = false;
  const infoNodes = () => [...title.children, ...tags.children];   // slova názvu + štítky
  const stopNodes = nodes => nodes.forEach(node => node.getAnimations().forEach(animation => animation.cancel()));
  function settle(nodes, visible) {
    stopNodes(nodes);
    nodes.forEach(node => { node.style.opacity = visible ? '1' : '0'; node.style.transform = ''; });
  }
  function fillInfo(index, titleEl = title, tagsEl = tags) {
    const project = PROJECTS[index];
    titleEl.replaceChildren(...project.title.split(' ').flatMap((word, i) => {
      const node = document.createElement('span');
      node.className = 'seq-portfolio__word';
      node.textContent = word;
      node.style.opacity = '0';
      return i ? [' ', node] : [node];
    }));
    tagsEl.replaceChildren(...project.categories.map(name => {
      const item = document.createElement('li');
      item.className = 'seq-portfolio__tag';
      item.textContent = name;
      item.style.opacity = '0';
      return item;
    }));
  }
  function setInfo(target, delay = 0) {
    if (target === infoTarget) return;
    infoTarget = target;
    const version = ++infoVersion;
    const nodes = infoNodes();
    // Převzít aktuální polohu (i uprostřed animace) a zapsat ji, než se animace zruší.
    const states = nodes.map(node => {
      const style = getComputedStyle(node);
      return { transform: style.transform, opacity: style.opacity };
    });
    stopNodes(nodes);
    nodes.forEach((node, i) => {
      node.style.opacity = states[i].opacity;
      node.style.transform = states[i].transform === 'none' ? '' : states[i].transform;
    });
    if (infoShown === null || states.every(state => Number(state.opacity) === 0)) { enter(version, delay); return; }
    infoBusy = true;
    const out = nodes.map((node, i) => node.animate([states[i], { transform: 'translateY(-1.5rem)', opacity: 0 }],
      { duration: ms(motion.outDuration), easing: EASE, fill: 'forwards' }));
    Promise.all(out.map(animation => animation.finished)).then(() => {
      if (version !== infoVersion) return;
      settle(nodes, false);
      enter(version, 0);
    }, () => {}); // zrušeno novější změnou, ta převzala řízení
  }
  function enter(version, delay) {
    infoShown = infoTarget;
    if (infoTarget === null) { settle(infoNodes(), false); infoBusy = false; return; }
    fillInfo(infoTarget);
    const nodes = infoNodes();
    settle(nodes, false);
    infoBusy = true;
    // Slova názvu po wordStagger, štítky navazují po posledním slově (stejný krok jako dřív).
    const words = title.children.length;
    const at = i => i < words ? i * motion.wordStagger : (words - 1) * motion.wordStagger + (i - words + 1) * motion.stagger;
    const animations = nodes.map((node, i) => node.animate(up,
      { duration: ms(motion.duration), delay: ms(delay + at(i)), easing: EASE, fill: 'both' }));
    Promise.all(animations.map(animation => animation.finished)).then(() => {
      if (version !== infoVersion) return;
      settle(nodes, true);
      infoBusy = false;
    }, () => {});
  }
  // Pojistka: v klidu musí zobrazený projekt mít viditelný název i štítky.
  function checkInfo() {
    if (infoBusy || infoShown === null) return;
    if (infoNodes().some(node => node.style.opacity !== '1')) settle(infoNodes(), true);
  }

  // Poloha odjezdu služeb a panelu na dotyku: plynule dojíždí za scrollem (větší skok – kotva, návrat – převezme hned).
  const glideOn = () => Boolean(panel) && touch.matches && !reduced.matches;
  let glideAt = null;
  function stepGlide(dt) {
    if (!glideOn() || !near) { glideAt = null; return false; }
    const u = -root.getBoundingClientRect().top / (H * K), gap = u - (glideAt ?? u);
    const to = glideAt === null || Math.abs(gap) > 1 ? u : glideAt + gap * (1 - Math.exp(-dt / CONFIG.follow));
    const moving = Math.abs(u - to) > 0.0004;
    if (to !== glideAt) scrollDirty = true;
    glideAt = moving ? to : u;
    return moving;
  }

  // ── Stav ─────────────────────────────────────────────────────────────────
  const written = new Map();
  const put = (key, value, apply) => { if (written.get(key) !== value) { written.set(key, value); apply(value); } };
  let near = true; // sekce v blízkosti viewportu; jinde se nic nepočítá
  let activated = false, activating = false, arriving = false, lit = false, introOn = false;
  let H = 1, W = 1, R = 0, T = {}, total = 0;   // R = zaoblení panelu (px)
  let K = 1; // obrazovky scrollu na jednotku časové osy (mobil a tablet zkracují všechny úseky)
  let frame = 0, scrollDirty = true, last = 0;
  const dodge = { x: 0, y: 0, tx: 0, ty: 0, home: null, pointer: null };
  const wander = { t: 0, k: 0, x: 0, y: 0 };

  root.classList.add('is-ready');
  if (portfolioOnly) activated = true;   // bez služeb: nic se neodemyká, portfolio přijede po dosednutí sekce
  // Ledová scéna na homepage není (kolečko je skryté): voda služeb běží hned, bez kliknutí.
  else { root.classList.add('is-locked', 'is-ice-gone'); html.classList.add('seq-locked'); }

  function timeline() {
    const s = CONFIG.scroll;
    T.exit = portfolioOnly ? 0 : s.servicesDwell;            // služby začínají odjíždět
    T.trigger = portfolioOnly ? 0 : T.exit + s.panel;        // panel je přes celou obrazovku, přijíždí karta
    T.rotStart = T.trigger + s.hold;
    total = touch.matches ? (portfolioOnly ? 0 : T.trigger + (mobile.matches ? s.touchHold : s.tabletHold)) : T.rotStart + 3 * s.rotate + 2 * s.hold + s.endHold;
    K = mobile.matches ? s.mobileScale : touch.matches ? s.tabletScale : 1;
    // Homepage: scéna zůstane připnutá o obrazovku déle – přes stojící carousel zatím zdola najede CTA
    // (#kontakt o obrazovku výš, services-portfolio.css).
    root.style.setProperty('--seq-screens', activated ? (total * K + (portfolioOnly ? 0 : 1)).toFixed(4) : '0');
    root.style.setProperty('--seq-anchor', ((T.trigger + s.hold / 4) * K).toFixed(4));
  }

  // Nadpis přes celou šířku, dole: účaří versálek na spodním okraji obsahu. Výška versálek
  // určuje, kam sahá karta (--seq-headline-cap na .seq, services-portfolio.css).
  function fitHeadline() {
    headline.style.removeProperty('--seq-headline-size');
    headline.style.removeProperty('--seq-headline-drop');
    root.style.removeProperty('--seq-headline-cap');
    trimTitle();
    if (stacked.matches) return;
    headline.style.setProperty('--seq-headline-size', '100px');
    const style = getComputedStyle(headline);
    const room = headline.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const text = document.createRange();
    text.selectNodeContents(headline);
    const width = text.getBoundingClientRect().width;
    if (!(width > 0)) return;
    const size = 100 * room / width;
    const context = document.createElement('canvas').getContext('2d');
    context.font = `${style.fontWeight} 100px ${style.fontFamily}`;
    const metrics = context.measureText('DESIGN KTERÝ MĚNÍ KLIMA');
    const cap = context.measureText('H').actualBoundingBoxAscent;
    const ascent = metrics.fontBoundingBoxAscent, descent = metrics.fontBoundingBoxDescent;
    headline.style.setProperty('--seq-headline-size', `${size.toFixed(2)}px`);
    if (!Number.isFinite(ascent + descent + cap)) return;
    // line-height: 1 → od účaří k dolní hraně řádku zbývá (100 − ascent + descent) / 2
    headline.style.setProperty('--seq-headline-drop', `${((100 - ascent + descent) / 2 * size / 100).toFixed(2)}px`);
    root.style.setProperty('--seq-headline-cap', `${(cap * size / 100).toFixed(2)}px`);
  }

  // Horní hrana versálek názvu = horní hrana karty (ne horní hrana řádku).
  function trimTitle() {
    root.style.removeProperty('--seq-title-trim');
    if (stacked.matches) return;
    const style = getComputedStyle(title);
    const size = parseFloat(style.fontSize), line = parseFloat(style.lineHeight) || size * 1.1;
    const context = document.createElement('canvas').getContext('2d');
    context.font = `${style.fontWeight} ${size}px ${style.fontFamily}`;
    const metrics = context.measureText('HÉ');
    const cap = context.measureText('H').actualBoundingBoxAscent;
    const ascent = metrics.fontBoundingBoxAscent, descent = metrics.fontBoundingBoxDescent;
    if (!Number.isFinite(ascent + descent + cap)) return;
    root.style.setProperty('--seq-title-trim', `${((line - ascent - descent) / 2 + ascent - cap).toFixed(2)}px`);
  }

  // Prázdný pruh připnuté scény nad prvním obsahem (název / karta) a pod posledním (karta / „Všechny
  // práce“) → --seq-lead / --seq-tail na rodiči sekce: service-page.css jimi srovná mezery sekcí,
  // na homepage dojede CTA s rámem v téže výšce jako začátek obsahu (services-portfolio.css).
  // Měří se rozložení bez animací (offsetTop) a s názvem prvního projektu, který přijede první.
  function fitFlow() {
    const empty = infoShown === null;
    if (empty) fillInfo(0);
    const top = node => { let y = 0; for (let n = node; n && n !== stage; n = n.offsetParent) y += n.offsetTop; return y; };
    const parts = [infoBox, prismWrap, all, ...(touch.matches ? [dots] : [])];
    const lead = Math.min(...parts.map(top));
    const tail = H - Math.max(...parts.map(node => top(node) + node.offsetHeight));
    if (empty) { title.replaceChildren(); tags.replaceChildren(); }
    // Na rodiči (.svc-flow, na homepage main), aby je měly i sousední sekce; .seq je zdědí.
    const flow = root.parentElement;
    flow.style.setProperty('--seq-lead', `${Math.max(0, Math.round(lead))}px`);
    flow.style.setProperty('--seq-tail', `${Math.max(0, Math.round(tail))}px`);
  }

  // Svislá kompozice: nejvyšší blok názvu se štítky ze všech projektů sekce a výška „Všechny práce“
  // → --seq-info-h / --seq-all-h; services-portfolio.css podle nich vejde celou sekci do okna.
  // Měří se na skryté kopii bloku, zobrazený název se nemění.
  function fitStack() {
    if (!stacked.matches) return;
    const probe = infoBox.cloneNode(true);
    probe.removeAttribute('data-seq-info');
    probe.setAttribute('aria-hidden', 'true');
    probe.style.visibility = 'hidden';
    infoBox.after(probe);
    const probeTitle = probe.querySelector('[data-seq-title]'), probeTags = probe.querySelector('[data-seq-tags]');
    let height = 0;
    PROJECTS.forEach((_, index) => { fillInfo(index, probeTitle, probeTags); height = Math.max(height, probe.offsetHeight); });
    probe.remove();
    root.style.setProperty('--seq-info-h', `${Math.ceil(height)}px`);
    root.style.setProperty('--seq-all-h', `${Math.ceil(all.offsetHeight)}px`);
  }

  function measure() {
    if (intro) root.style.setProperty('--seq-intro-h', `${intro.offsetHeight}px`);
    W = stage.clientWidth || window.innerWidth;
    H = stage.clientHeight || window.innerHeight;
    if (panel) {
      R = parseFloat(getComputedStyle(panel).borderTopLeftRadius) || 0;
      ['services', 'panel'].forEach(key => written.delete(key));   // po změně velikosti znovu
    }
    timeline();
    fitHeadline();
    fitStack();
    fitFlow();
    if (floats && parseFloat(getComputedStyle(root).getPropertyValue('--seq-float')) !== floatScale) {
      stopFloat();
      startFloat();
    }
    dodge.home = null;
    scrollDirty = true;
    request();
  }

  // Pozice v ose projektů (0–3) podle scrollu.
  function projectFloat(u) {
    const { rotate, hold } = CONFIG.scroll;
    let x = u - T.rotStart;
    if (x <= 0) return 0;
    for (let i = 0; i < 3; i++) {
      if (x < rotate) return i + x / rotate;
      x -= rotate;
      if (i < 2) { if (x < hold) return i + 1; x -= hold; }
    }
    return 3;
  }

  // ── Tažení prstem (dotyk) ────────────────────────────────────────────────
  // at = natočení v projektech (bez konce dokola), to = cíl dojezdu po puštění. Svislý tah patří stránce (touch-action
  // v services-portfolio.css): prohlížeč ho převezme, pošle pointercancel a karta se vrátí na místo.
  const turn = { at: 0, to: 0, from: 0, base: 0, x: 0, y: 0, v: 0, time: 0, id: null, down: false, moved: false };
  const count = PROJECTS.length;
  const wrap = i => ((i % count) + count) % count;
  const turnStep = () => prismWrap.offsetWidth * CONFIG.drag.step || 1;
  function turnTo(i) {   // nejkratší cestou na projekt i
    const d = wrap(i - Math.round(turn.at));
    turn.to = Math.round(turn.at) + (d > count / 2 ? d - count : d);
    request();
  }
  function stepTurn(dt) {
    if (turn.down || turn.at === turn.to) return false;
    turn.at += (turn.to - turn.at) * (1 - Math.exp(-dt / (reduced.matches ? 1 : CONFIG.drag.settle)));
    if (Math.abs(turn.to - turn.at) < 0.0005) turn.at = turn.to = wrap(turn.to);
    scrollDirty = true;
    return true;
  }
  const portfolio = prismWrap.parentElement;
  portfolio.addEventListener('pointerdown', event => {
    turn.moved = false;
    if (!touch.matches || event.button || turn.id !== null) return;   // i myš / trackpad u tabletu
    Object.assign(turn, { id: event.pointerId, x: event.clientX, y: event.clientY, from: turn.at, v: 0, time: event.timeStamp });
  });
  portfolio.addEventListener('pointermove', event => {
    if (event.pointerId !== turn.id) return;
    const dx = event.clientX - turn.x;
    if (!turn.down) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(event.clientY - turn.y)) return;
      turn.down = turn.moved = true;
      Object.assign(turn, { x: event.clientX, from: turn.at, base: Math.round(turn.to), time: event.timeStamp });   // od místa, kde se tah poznal – karta neposkočí ani za dojezdu
      portfolio.setPointerCapture(event.pointerId);
      return;
    }
    // Jeden tah = nejvýš jedna karta (base = karta, na které carousel stojí nebo na ni právě dojíždí).
    const at = Math.min(Math.max(turn.from, turn.base + 1), Math.max(Math.min(turn.from, turn.base - 1), turn.from - dx / turnStep()));
    const dt = event.timeStamp - turn.time;
    if (dt > 0) { turn.v += ((at - turn.at) / dt - turn.v) * 0.5; turn.time = event.timeStamp; }
    turn.at = turn.to = at;
    scrollDirty = true; request();
  });
  for (const type of ['pointerup', 'pointercancel']) {
    window.addEventListener(type, event => {   // window: myš se může pustit i mimo carousel
      if (event.pointerId !== turn.id) return;
      turn.id = null;
      if (!turn.down) return;
      turn.down = false;
      setTimeout(() => { turn.moved = false; }, 50);   // jen click hned po tažení
      const v = event.timeStamp - turn.time > 80 ? 0 : turn.v;   // prst před puštěním stál = žádný švih
      const pull = turn.at - turn.from;   // o kolik karet ji posunul tento tah
      let aim = Math.round(pull + v * CONFIG.drag.flick);
      if (!aim && Math.abs(pull) > CONFIG.drag.min && v * pull >= 0) aim = Math.sign(pull);
      turn.to = turn.base + Math.max(-1, Math.min(1, aim));
      request();
    });
  }

  function render() {
    const top = root.getBoundingClientRect().top;
    const u = glideOn() && glideAt !== null ? glideAt : -top / (H * K);

    // Příjezd na služby: nejdřív celá scéna i s vodou, pak postupně text a pak se odemkne scroll.
    if (core && top <= H * CONFIG.revealAt) { passed = true; arrive(); }
    else if (core && !jumping && layoutTop(root) - window.scrollY >= H * CONFIG.fallAt) conceal();
    else if (arriving && top > H * 0.1) { arriving = false; if (!activated) activating = false; }   // uživatel se vrátil dřív, než text začal – nastoupí až při dalším příjezdu
    if (fallScene && top <= H * CONFIG.fallAt) fallScene.start();

    // Odjezd služeb a růst panelu (scroll-driven, jen homepage; hýbe se jen transform hotových vrstev). Zapisuje se jen změna.
    // Omezený pohyb: nic nejede, bílá plocha se přes služby jen objeví z průhlednosti.
    if (panel) {
      const { lead, rise, width, widthMobile, grow } = CONFIG.panel;
      const still = reduced.matches, v = Math.max(0, u - T.exit) * K, end = CONFIG.scroll.panel * K;   // obrazovky scrollu od začátku odjezdu
      const k = clamp01((v - lead) / (end - lead));                           // růst panelu: 0 = objevuje se, 1 = přes celou obrazovku
      const y = still ? 0 : Math.max(0, 1 - rise * (v - lead));                        // jeho horní hrana (podíl výšky)
      const w0 = (mobile.matches ? widthMobile : width) * W;
      const d = still ? 0 : (1 - k ** grow) * ((W - w0) / 2 + R);                         // o kolik jsou boky blíž středu; na konci jsou i rohy za okrajem
      const gone = still ? 0 : Math.min(1, v);
      put('services', gone.toFixed(4), n => {
        services.style.transform = +n ? `translate3d(0, ${(-n * H).toFixed(1)}px, 0)` : '';
      });
      put('past', still ? k >= 1 : v >= 1, on => { root.classList.toggle('is-past-services', on); updateFall(); });
      // Panel = průnik dvou zaoblených ploch: vnější ořízne pravý bok, vnitřní (posunutá zpět) má levý.
      put('sheer', still ? k.toFixed(3) : '', n => { panel.style.opacity = n; });
      put('shown', v > lead, on => { panel.style.visibility = on ? 'visible' : 'hidden'; });
      const dx = Math.round(d), dy = Math.round(y * H);   // celé pixely: na zlomku měl bok panelu schod
      put('panel', `${dx} ${dy}`, () => {
        panel.style.transform = `translate3d(${-dx}px, ${dy}px, 0)`;
        panel.firstElementChild.style.transform = `translate3d(${2 * dx}px, 0, 0)`;
      });
      // Při rychlém návratu portfolio zmizí dřív, než by přečnívalo přes zužující se panel.
      put('fade', clamp01((k - 0.85) / 0.15).toFixed(3), n => { portfolio.style.opacity = n === '1.000' ? '' : n; });
      // Společný header (site-header.css) se nad světlou plochou panelu a portfolia invertuje.
      put('bar', near && k > (still ? 0.5 : 0) && y < 0.15, on => html.classList.toggle('site-bar-blend', on));
      // Vznášení běží jen u viditelných služeb (mimo sekci a po odjezdu se pozastaví).
      if (floats) put('float', near && v < 1, on => floats.forEach(animation => (on ? animation.play() : animation.pause())));
    }

    // Spouštěný příjezd karty a celé portfolio. Na stránce služby už při vjezdu sekce do okna
    // a jen jednou (při návratu nahoru zůstane).
    const on = portfolioOnly ? introOn || top <= H * CONFIG.portfolioEnter : u >= T.trigger;
    if (on !== introOn) {
      introOn = on;
      setPortfolio(on, top);
    }

    // Rotace hranolu (myš = scroll, dotyk = tažení) a přepnutí projektu v polovině rotace
    const pf = touch.matches ? turn.at : projectFloat(u);
    const index = wrap(Math.round(pf));
    const angle = -90 * (reduced.matches ? Math.round(pf) : pf);
    put('prism', angle.toFixed(3), v => { prism.style.setProperty('--seq-angle', `${v}deg`); });
    // Šipka je vidět, dokud je přední strana karty natočená k divákovi (méně než 90°). Kliknout jde
    // jen na prostřední (čelní) kartu – přes boční a odvrácené karty jde při scrollu dál scroll.
    cards.forEach(({ card, link }, i) => {
      const off = Math.abs(wrap(i - pf + count / 2) - count / 2);   // vzdálenost od čelní polohy (dokola)
      put(`face${i}`, off < 1, v => { link.style.visibility = v ? '' : 'hidden'; });
      put(`click${i}`, i === index, v => { card.style.pointerEvents = v ? '' : 'none'; });
      put(`tab${i}`, i === index || touch.matches, v => { card.tabIndex = v ? 0 : -1; card.setAttribute('aria-hidden', String(!v)); });
      // Jemné rozostření podle natočení: čelní karta ostrá, boční a zadní lehce rozmazané.
      put(`blur${i}`, Math.min(1, off).toFixed(2), v => {
        card.style.filter = +v ? `blur(calc(${v} * var(--seq-side-blur)))` : '';
      });
    });
    put('dot', index, v => {
      [...dots.children].forEach((dot, i) => dot.setAttribute('aria-current', String(i === v)));
      dots.style.setProperty('--dot-from', dots.style.getPropertyValue('--dot-i') || 0);
      dots.style.setProperty('--dot-i', v);
    });
    setInfo(on ? index : null, infoShown === null ? sequence.info : 0);
    checkInfo();
  }

  // Dopředu: jakmile panel vyplní obrazovku, roste karta a po ní texty. Zpět se vše schová.
  let phase = 0;
  function setPortfolio(on, top) {
    const version = ++phase;
    if (on) {
      root.classList.add('is-portfolio');
      triggered.forEach(play => play(true));
      // Dokud se karta neobjeví, nejde pokračovat dolů (scroll se
      // nehromadí, carousel začne přesně na prvním projektu). Carousel je pak hned
      // ovladatelný – nečeká na nadpis, název, štítky ani tlačítko, ty doběhnou samy.
      // Na dotyku se scroll nedrží: carousel na něm nezávisí a setrvačnost prstu by se s bránou přetahovala.
      if (!touch.matches && !jumping && -top / (H * K) < total) {
        holdScroll(Math.ceil(window.scrollY + top + (T.trigger + 0.01) * H * K));
        // Karta je díky zpomalující křivce vizuálně na místě už po ~35 % příjezdu;
        // zbytek je jen dosednutí, na které se nečeká.
        const { delay = 0, duration = 0 } = cardIn.animation.effect?.getTiming?.() || {};
        const appeared = new Promise(resolve => setTimeout(resolve, (+delay || 0) + (+duration || 0) * 0.35));
        appeared.then(() => { if (version === phase) releaseScroll(); });
        // Pojistka proti trvalému zablokování (např. pozastavené animace na pozadí).
        setTimeout(() => { if (version === phase) releaseScroll(); }, CONFIG.introLockMax);
      }
      return;
    }
    releaseScroll();
    triggered.forEach(play => play(false));
    cardIn.animation.finished.then(() => {
      if (version === phase) root.classList.remove('is-portfolio');
    });
  }

  // ── Vznášení tlačítek služeb ─────────────────────────────────────────────
  // Jedna transform animace na tlačítko (kompozitor). Dráha x = sin(fx·t), y = sin(fy·t)
  // je uzavřená a začíná v nule; rychlost je plynulá, bez zastavení v bodech.
  let floats = null, floatScale = 0;
  function startFloat(delays = []) {
    if (floats || reduced.matches) return;
    floatScale = parseFloat(getComputedStyle(root).getPropertyValue('--seq-float')) || 1;
    floats = [...list.children].map((item, i) => {
      const { time, fx, fy, ax, ay } = CONFIG.float[i % CONFIG.float.length];
      const frames = Array.from({ length: 49 }, (_, k) => {
        const t = k / 48 * 2 * Math.PI;
        return { transform: `translate(${(ax * floatScale * Math.sin(fx * t)).toFixed(2)}px, ${(ay * floatScale * Math.sin(fy * t)).toFixed(2)}px)` };
      });
      return item.animate(frames, { duration: time, delay: delays[i] || 0, iterations: Infinity, easing: 'linear' });
    });
    written.delete('float');
    scrollDirty = true;
    request();
  }
  function stopFloat() {
    floats?.forEach(animation => animation.cancel());
    floats = null;
  }

  // ── Uhýbání centrálního tlačítka ─────────────────────────────────────────
  function dodgeTarget() {
    dodge.tx = 0; dodge.ty = 0;
    if (!dodge.pointer || !lit || activated || activating || !fine.matches || reduced.matches) return;
    if (!dodge.home) {
      const r = core.getBoundingClientRect();
      dodge.home = { x: r.left + r.width / 2 - dodge.x - wander.x, y: r.top + r.height / 2 - dodge.y - wander.y };
    }
    const { reach, calm, maxShift } = CONFIG.core;
    const dx = dodge.home.x + wander.x - dodge.pointer.x, dy = dodge.home.y + wander.y - dodge.pointer.y;
    const d = Math.hypot(dx, dy);
    if (d >= reach || d <= calm) return;
    // Nejsilnější uprostřed pásma; u samotného tlačítka klesne na nulu.
    const strength = maxShift * Math.sin(Math.PI * (reach - d) / (reach - calm));
    dodge.tx = dx / d * strength; dodge.ty = dy / d * strength;
  }
  function stepWander(dt) {
    const { amp, fade } = CONFIG.core.wander;
    const on = lit && near && !reduced.matches;
    wander.k += ((on ? 1 : 0) - wander.k) * (1 - Math.exp(-dt / fade));
    if (!on && wander.k < 0.002) wander.k = 0;
    wander.t += dt / 1000;
    const t = wander.t + 0.8 * Math.sin(wander.t * 0.29);   // proměnlivé tempo
    const a = amp * Math.min(W, H) * wander.k;
    wander.x = a * (0.55 * Math.sin(t * 0.53 + 1.3) + 0.3 * Math.sin(t * 1.17 + 4.1) + 0.15 * Math.sin(t * 2.31 + 0.7));
    wander.y = a * (0.55 * Math.sin(t * 0.61 + 2.9) + 0.3 * Math.sin(t * 1.39 + 0.4) + 0.15 * Math.sin(t * 2.07 + 5.2));
    return wander.k > 0;
  }
  function stepDodge(dt) {
    dodgeTarget();
    const wandering = stepWander(dt);
    const k = 1 - Math.exp(-dt / CONFIG.core.smoothing);
    dodge.x += (dodge.tx - dodge.x) * k;
    dodge.y += (dodge.ty - dodge.y) * k;
    if (Math.abs(dodge.tx - dodge.x) < 0.05 && Math.abs(dodge.ty - dodge.y) < 0.05) { dodge.x = dodge.tx; dodge.y = dodge.ty; }
    const x = dodge.x + wander.x, y = dodge.y + wander.y;
    core.style.translate = x || y ? `${x.toFixed(2)}px ${y.toFixed(2)}px` : '';
    return wandering || dodge.x !== dodge.tx || dodge.y !== dodge.ty;
  }

  // ── Pád pod vodou (3D scéna v reálném čase, fall-scene.bundle.js) ──────────
  // Za textem služeb je voda: člověk jednou (za načtení stránky) těsně pod ledem začne padat, jakmile se scéna
  // začne objevovat, velmi pomalu propadne a zmizí dole ze záběru; voda pak žije dál. Stahuje se s předstihem během věty
  // nad službami; kreslí se jen v sekci služeb. Bez WebGL2 zůstane tmavé pozadí.
  function loadFall() {
    if (!fall || fallLoading) return;
    if (!window.WebGL2RenderingContext) { fallShown(); return; }
    fallLoading = true;
    import('./fall-scene.bundle.js?v=49')
      .then(module => module.mountFallScene({ host: fall, stage }))
      .then(scene => { fallScene = scene; updateFall(); })
      .catch(error => { fallShown(); console.warn('Pád pod vodou: zůstává tmavé pozadí služeb.', error); });
  }
  function updateFall() {
    if (!fall || !fallScene || !root.classList.contains('is-ice-gone')) return;
    root.classList.add('is-fall');
    // Při skoku přes služby voda stojí – grafika patří pohybu. Při odjezdu služeb scrollem běží dál (uživatel 30. 12. 2026).
    fallScene.setActive(near && !jumping && !root.classList.contains('is-past-services'));
    if (near && root.getBoundingClientRect().top <= H * CONFIG.fallAt) fallScene.start();   // scéna načtená až po příjezdu
  }

  // ── Jediná smyčka ────────────────────────────────────────────────────────
  function tick(now) {
    frame = 0;
    const dt = Math.min(64, last ? now - last : 16);
    last = now;
    const turning = stepTurn(dt), glides = stepGlide(dt);
    if (scrollDirty) { scrollDirty = false; render(); }
    // Po kliknutí kolečko přestane uhýbat a zůstane přesně tam, kde je (dotkne se ho ruka).
    const moving = !activated && !activating && stepDodge(dt);
    if (moving || turning || glides) request(); else last = 0;
  }
  function request() { if (!frame) frame = requestAnimationFrame(tick); }

  const UNLOCKED_KEY = 'danek-seq-unlocked';
  // ── Aktivace ─────────────────────────────────────────────────────────────
  // Jedno kliknutí na kolečko spustí celou sekvenci: ruka z temnoty pod ledem se dotkne
  // kolečka a v tu chvíli kolečko zhasne a s ním celá obrazovka – ledová scéna (led,
  // ruka, světlo) se rozplyne stejně rychle (is-ice-gone). Po zhasnutí se odhalí služby.
  // Bez ledové scény (bez WebGL2, ještě nenačtená) zmizí kolečko hned jako dřív.
  function activate() {
    if (activated || activating) return;
    activating = true;
    dodge.pointer = null;
    const hand = !reduced.matches && typeof root.iceHandTouch === 'function' ? root.iceHandTouch() : null;
    const vanish = () => {
      root.classList.add('is-activating', 'is-ice-gone');
      updateFall();
      setTimeout(reveal, reduced.matches ? 0 : CONFIG.revealDelay);
    };
    if (!hand) { vanish(); return; }
    Promise.race([hand.touched, new Promise(resolve => setTimeout(resolve, CONFIG.hand.touchMax))]).then(vanish);
  }
  // Příchod shora (i opakovaný): text nastoupí, až je voda celá vidět. Při skoku kotvou / návratu historií je tu hned.
  function arrive() {
    if (arriving || root.classList.contains('is-revealed')) return;
    if (jumping) { root.classList.add('is-revealed'); unlock(); startFloat(); return; }
    if (!activated) { if (activating) return; activating = true; }
    arriving = true;
    Promise.race([fallSeen, new Promise(resolve => setTimeout(resolve, CONFIG.fallWait))])
      .then(() => setTimeout(() => {
        if (!arriving) return;
        arriving = false;
        reveal();
      }, ms(CONFIG.revealDelay)));
  }
  // passed: uživatel už ve službách byl nebo se dotkl stránky (do té doby odemčení kotvou / historií platí – poloha se teprve obnovuje);
  // turnNo: číslo nástupu – konec a pojistka staršího nástupu nesmí odemknout scroll, když se uživatel mezitím vrátil nahoru.
  let entrance = [], passed = false, turnNo = 0;
  window.addEventListener('touchstart', () => { passed = true; }, { once: true, passive: true });
  function conceal() {
    arriving = false;
    if (!activated) activating = false;
    if (root.classList.contains('is-revealed')) {
      turnNo++;
      root.classList.remove('is-revealed');
      entrance.forEach(animation => animation.cancel());
      entrance = [];
      stopFloat();
    }
    // Dotyk: i při dalším příchodu stránka končí na službách, dokud se jejich text celý neobjeví (zámek jako poprvé, bez brzdění prstu).
    if (!touch.matches || !activated || !passed || window.DanekNavigation?.restoring) return;
    activated = false;
    root.classList.remove('is-activated');
    root.classList.add('is-locked');
    html.classList.add('seq-locked');
    timeline();
  }
  function reveal() {
    if (root.classList.contains('is-revealed')) return; // kotva (#projekty, #kontakt) už sekvenci odemkla
    root.classList.add('is-revealed');
    // Kolečko zmizelo → nadpis po slovech → podnadpis → postupně čtyři tlačítka.
    // Stejný posun jako vstupy ve zbytku webu, výraznější ease-out (WAAPI, fill: backwards).
    const { wordStagger, lead, services, duration, ease } = CONFIG.reveal;
    const timing = delay => ({ duration: ms(duration), delay: ms(delay), easing: ease, fill: 'backwards' });
    const items = [...list.children];
    entrance = [
      ...introWords.map((word, i) => word.animate([{ transform: 'translateY(135%)' }, { transform: 'none' }], timing(i * wordStagger))),
      ...(introLead ? [introLead.animate(up, timing(lead))] : []),
      ...items.map((item, i) => item.animate(up, timing(services + i * motion.stagger)))
    ];
    // Vznášení navazuje na konec odhalení každého tlačítka (z výchozí polohy, bez skoku).
    stopFloat();
    startFloat(items.map((_, i) => ms(services + i * motion.stagger + duration)));
    const end = services + (items.length - 1) * motion.stagger + duration;
    if (activated) return;
    // Scroll se odemkne až po doběhnutí celé sekvence.
    const turn = turnNo, open = () => { if (turn === turnNo) unlock(); };
    Promise.all(entrance.map(animation => animation.finished.catch(() => {}))).then(open);
    setTimeout(open, ms(end) + 2000); // pojistka, kdyby animace neproběhla
  }
  function unlock() {
    if (activated) return;
    try { sessionStorage.setItem(UNLOCKED_KEY, '1'); } catch (_) { /* bez úložiště */ }
    activating = false;
    activated = true;
    root.classList.remove('is-locked', 'is-activating');
    root.classList.add('is-activated', 'is-ice-gone');
    updateFall();
    html.classList.remove('seq-locked');
    if (root.classList.contains('is-revealed')) startFloat();
    core.style.translate = '';
    stage.focus({ preventScroll: true });
    timeline();
    scrollDirty = true;
    request();
  }

  // Odkazy na portfolio (#projekty) a kontakt (#kontakt), např. tlačítka v hero:
  // před aktivací centrálního tlačítka je zbytek stránky zamčený (kontakt skrytý,
  // kotva portfolia na začátku služeb). Odkaz proto sekvenci rovnou odemkne – stejný
  // stav jako po aktivaci – a teprve pak plynule posune přesně na cíl.
  document.addEventListener('click', event => {
    const link = event.target.closest?.('a[href="#projekty"], a[href="#kontakt"]');
    if (!link || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = document.querySelector(link.hash);
    if (!target) return;
    event.preventDefault();
    jumpTo(target);
  });
  // Posun na kotvu řídí DanekScroll (smooth-scroll.js): konec skoku je přesně onComplete / onCancel.
  // Dřív nativní smooth scroll + konec po 150 ms bez scrollu – jeden dlouhý snímek uprostřed skoku
  // (načtení vody, první vykreslení portfolia) skok ukončil a brána vstupu portfolia ho zastavila na kartě.
  // Cíl se měří z rozložení (offsetTop), ne z obrazovky: otevřená navigace stránku posouvá a natáčí
  // a getBoundingClientRect by to započítal – Kontakt z navigace pak dojel až k patičce.
  function layoutTop(node) {
    let y = 0;
    for (; node; node = node.offsetParent) y += node.offsetTop;
    return y;
  }
  function jumpTo(target) {
    if (!activated) { root.classList.add('is-revealed'); unlock(); }
    const y = layoutTop(target);
    // Skok smí přerušit jen uživatel; jinak stránka vždy skončí přesně na cíli (rozložení se během skoku mohlo změnit).
    // endJump až chvíli po dojezdu – iPhone hlásí polohu se zpožděním a služby by se ze staré polohy znovu zamkly.
    const done = cause => {
      jumpDriven = false;
      if (/^(pointerdown|touchstart|wheel|keydown|click)$/.test(cause)) { endJump(); return; }
      window.scrollTo({ top: layoutTop(target), behavior: 'instant' });
      clearTimeout(jumpTimer);
      jumpTimer = setTimeout(endJump, 300);
    };
    jumping = jumpDriven = true;
    clearTimeout(jumpTimer);
    releaseScroll();
    if (window.DanekScroll?.to(y, { duration: 1600, onComplete: done, onCancel: done })) return;
    done();   // omezený pohyb / načítání / už na místě
    render();
  }

  // ── Podmíněný scroll (vstup portfolia) ────────────────────────────────────
  // Nahoru jde vždy; dolů jen do bodu gateY. Kolečko, touchpad, klávesy i dotyk.
  let gateY = null;
  const holdScroll = y => {
    gateY = y;
    if (window.scrollY > y) window.scrollTo({ top: y, behavior: 'instant' });
  };
  const releaseScroll = () => { gateY = null; };
  const atGate = () => gateY !== null && window.scrollY >= gateY - 2;
  const DOWN_KEYS = new Set(['ArrowDown', 'PageDown', 'End', ' ', 'Spacebar']);
  document.addEventListener('wheel', event => { if (event.deltaY > 0 && atGate()) event.preventDefault(); }, { passive: false, capture: true });
  document.addEventListener('keydown', event => {
    if (!atGate() || !DOWN_KEYS.has(event.key) || (event.key === ' ' && event.shiftKey)) return;
    if (event.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
    event.preventDefault();
  }, true);
  // Skok na kotvu na téže stránce (např. „Zahájit spolupráci“ → #kontakt) není
  // scrollování uživatele: během plynulého posunu se brána nezavře (jinak by ho
  // zastavila u vstupu portfolia). Skok končí, jakmile se scroll zastaví.
  // jumpDriven: skok řídí jumpTo – scrollend (Chrome ho posílá po každém kroku) ani pauza ve scrollu ho neukončí.
  let jumping = false, jumpTimer = 0, jumpDriven = false;
  const endJump = () => { if (jumpDriven) return; const was = jumping; jumping = false; clearTimeout(jumpTimer); if (was) updateFall(); };
  document.addEventListener('click', event => {
    const link = event.target.closest?.('a[href*="#"]');
    if (!link || event.button || !link.hash || link.origin !== location.origin || link.pathname !== location.pathname) return;
    jumping = true;
    releaseScroll();
    clearTimeout(jumpTimer);
    jumpTimer = setTimeout(endJump, 1500); // pojistka, když se stránka vůbec nepohne
  }, true);
  window.addEventListener('scrollend', endJump);
  // Telefon a tablet bránu nemají (setPortfolio) – bez posluchače, který by brzdil každý scroll prstem.
  if (!touch.matches) {
    let touchY = 0;
    document.addEventListener('touchstart', event => { touchY = event.touches[0]?.clientY ?? 0; }, { passive: true });
    document.addEventListener('touchmove', event => {
      const y = event.touches[0]?.clientY ?? touchY;
      if (y < touchY && atGate()) event.preventDefault();
      touchY = y;
    }, { passive: false });
  }

  // ── Klávesa Tab ───────────────────────────────────────────────────────────
  // Služby, karty, poptávka i patička jsou do příjezdu skryté a skryté prvky prohlížeč při Tab přeskočí (z hero se nešlo dál).
  // Sekcí proto vede fokus skript: nejdřív stránku posune tam, kde je další prvek vidět, a pak ho zaměří.
  const stops = [...(list ? list.querySelectorAll('a') : []), ...cards.map(({ card }) => card), all.querySelector('a')];
  const reachable = node => !node.disabled && node.tabIndex >= 0 && !root.contains(node) && !node.closest('[inert]')
    && node.getClientRects().length > 0 && getComputedStyle(node).visibility !== 'hidden';
  // Kde na časové ose je zastávka vidět (obrazovky scrollu / K); už viditelné služby a „Všechny projekty“ stránku neposouvají.
  function stopAt(node, u) {
    const { rotate, hold } = CONFIG.scroll, i = cards.findIndex(({ card }) => card === node);
    if (list?.contains(node)) return u >= 0 && u <= T.exit ? u : T.exit / 2;
    if (i < 0 && introOn && u <= total) return u;
    if (touch.matches) return (T.trigger + total) / 2;
    const k = i < 0 ? cards.length - 1 : i;
    return T.rotStart + k * rotate + (k - 0.5) * hold;
  }
  document.addEventListener('keydown', event => {
    if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey || html.classList.contains('is-page-loading') || root.closest('[inert]')) return;
    const back = event.shiftKey, active = document.activeElement, at = stops.indexOf(active);
    let next = stops[at + (back ? -1 : 1)];
    if (at < 0) {
      // Vstup do sekce: fokus je na posledním prvku před ní, zpět na prvním za ní (skupina voleb = jeden prvek).
      const side = back ? Node.DOCUMENT_POSITION_FOLLOWING : Node.DOCUMENT_POSITION_PRECEDING;
      const outside = [...document.querySelectorAll('a[href], button, input, select, textarea')].filter(node => root.compareDocumentPosition(node) & side && reachable(node));
      const edge = outside.at(back ? 0 : -1);
      if (!edge || (edge !== active && !(edge.type === 'radio' && edge.name === active.name))) return;
      next = stops.at(back ? -1 : 0);
    }
    if (!next) return;   // ven ze sekce vede prohlížeč
    event.preventDefault();
    if (!activated) unlock();
    near = true;
    root.classList.remove('is-far');   // vzdálená sekce je uspaná (content-visibility) a nešla by zaměřit
    jumping = true;
    releaseScroll();
    const u = -root.getBoundingClientRect().top / (H * K), to = stopAt(next, u);
    if (to !== u) window.scrollTo({ top: Math.ceil(layoutTop(root) + to * H * K), behavior: 'instant' });
    glideAt = null;   // na dotyku žádný dojezd – karta musí být vidět hned
    render();
    jumping = false;
    next.focus({ preventScroll: true });
  });

  core?.addEventListener('click', activate);
  window.addEventListener('scroll', () => {
    if (jumping) { clearTimeout(jumpTimer); jumpTimer = setTimeout(endJump, 150); }
    else if (gateY !== null && window.scrollY > gateY + 1) window.scrollTo({ top: gateY, behavior: 'instant' });
    if (!near) return;
    scrollDirty = true; dodge.home = null; request();
  }, { passive: true });
  // Zářící podklad tlačítek (stíny + přechod) si prohlížeč při prvním kreslení připravuje až 0,8 s a obraz stojí – místo při nástupu
  // tlačítek se jedno neviditelně nakreslí hned po otevření stránky, pod loaderem (jako cookie lišta).
  if (list?.children.length) {
    const warm = Object.assign(document.createElement('span'), { className: 'seq-service', innerHTML: '<span class="glow-edge__fx"></span>' });
    warm.dataset.glowEdge = 'static'; warm.setAttribute('aria-hidden', 'true');
    warm.style.cssText = 'position: fixed; left: 2em; top: 2em; width: 6em; translate: none; opacity: .002; pointer-events: none;';
    root.append(warm);
    requestAnimationFrame(() => setTimeout(() => warm.remove(), 6000));   // odpočet až od prvního snímku (stránka otevřená na pozadí nekreslí)
  }
  if ('IntersectionObserver' in window) {
    // Mimo sekci se nepočítá ani nezapisuje; při odchodu i návratu proběhne
    // jedno vykreslení, takže stav odpovídá aktuální pozici bez probliknutí.
    new IntersectionObserver(([entry]) => {
      near = entry.isIntersecting;
      updateFall();
      root.classList.toggle('is-far', !near);
      scrollDirty = true;
      request();
    }, { rootMargin: '20% 0px' }).observe(root);
    // Voda se stáhne a připraví v klidu po načtení, až dojede nástup hero (nejpozději během věty) – po kouscích, takže
    // stránka nestojí, a při příjezdu služeb už běží.
    const early = () => setTimeout(() => (window.requestIdleCallback || setTimeout)(loadFall), CONFIG.fallLead);
    if (html.classList.contains('is-page-loading')) window.addEventListener('danek:loader-finished', early, { once: true });
    else window.addEventListener('danek:hero-ready', early, { once: true });   // bez loaderu: až se připraví hero (hero-scene.js) – dvě scény naráz by ho zpomalily
    const prefetch = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { prefetch.disconnect(); loadFall(); }
    }, { rootMargin: '200% 0px' });
    prefetch.observe(root);
  } else loadFall();
  // Návrat historií: portfolio převezme stav obnovené pozice hned (karta, nadpis,
  // název, štítky), bez opakování vstupu a bez brány scrollu.
  window.addEventListener('danek:history-restore', () => {
    jumping = true;
    render();
    jumping = false;
    if (!introOn) return;
    releaseScroll();
    triggered.forEach(play => play.animation.finish());
    infoNodes().forEach(node => node.getAnimations().forEach(animation => animation.finish()));
  });
  // Lišta mobilního prohlížeče při scrollu mění jen výšku okna, ne scénu (100lvh) – pak není co přeměřovat.
  window.addEventListener('resize', () => { if (stage.clientWidth !== W || stage.clientHeight !== H) measure(); }, { passive: true });
  window.addEventListener('pointermove', event => {
    if (activated || !lit || !near || event.pointerType !== 'mouse') return;
    dodge.pointer = { x: event.clientX, y: event.clientY };
    request();
  }, { passive: true });
  document.addEventListener('pointerleave', () => { dodge.pointer = null; request(); });
  window.addEventListener('blur', () => { dodge.pointer = null; request(); });
  reduced.addEventListener('change', () => { if (reduced.matches) stopFloat(); measure(); });
  mobile.addEventListener('change', measure);
  touch.addEventListener('change', measure);
  stacked.addEventListener('change', measure);
  document.fonts?.ready.then(measure);
  measure();

  // Příchod odkazem na #projekty / #kontakt (např. tlačítko Zpět z podstránky) nebo
  // návrat v historii po odemčení: sekvence se odemkne hned, aby cíl i obnovená
  // pozice existovaly (zamčená stránka končí na službách).
  // Při návratu historií pozici obnovuje page-navigation.js, kotva ji nesmí přepsat.
  const hashTarget = ['#projekty', '#kontakt'].includes(window.location.hash) && !window.DanekNavigation?.restoring ? document.querySelector(window.location.hash) : null;
  let wasUnlocked = false;
  try { wasUnlocked = sessionStorage.getItem(UNLOCKED_KEY) === '1'; } catch (_) { wasUnlocked = false; }
  const navigation = performance.getEntriesByType?.('navigation')[0]?.type;
  if (hashTarget || (navigation === 'back_forward' && wasUnlocked)) {
    root.classList.add('is-revealed');
    unlock();
    if (hashTarget) {
      const go = () => requestAnimationFrame(() => jumpTo(hashTarget));
      if (window.DanekNavigation?.arriving) {
        // Příchod přechodem z podstránky: cíl se nastaví ještě pod krytím, bez viditelného posunu.
        jumping = true;
        hashTarget.scrollIntoView({ block: 'start', behavior: 'instant' });
        render();
        jumping = false;
      } else if (document.documentElement.classList.contains('is-page-loading')) window.addEventListener('danek:loader-finished', go, { once: true });
      else go();
    }
  }
})();

// Věta mezi hero a službami (homepage, services-portfolio.css .statement): scroll ji odhaluje
// po řádcích z 5 % – vepředu jede modrá přesně se scrollem, bílá těsně za ní a vždy ji do 0,8 s
// dožene a překryje (i když scroll stojí). Další řádek začne, až modrá dojede předchozí. Při scrollu
// zpět k hero se vše vrací stejnou cestou: bílá ustupuje se scrollem a modrá ji do 0,8 s dožene.
// Po odhalení chvíli drží, pak se od středu obrazovky měkce rozpustí a otevře se pod ní stojící voda služeb.
(() => {
  'use strict';
  const section = document.querySelector('[data-statement]');
  const text = section?.querySelector('[data-statement-text]');
  if (!text) return;
  // Polohy v obrazovkách od začátku připnutí (S = délka připnutí): řádky jedou rovnoměrně od start
  // do reveal × S (PC 2,08 obrazovky), zbytek připnutí celá bílá věta drží.
  // sweep = podíl úseku řádku, za který jím modrá projede (zbytek stojí na konci, aby ji bílá dohnala
  // dřív, než začne další řádek); catchUp = za kolik ms druhá barva vždy dožene tu vepředu (expo.out,
  // stejně jako gsap.quickTo – při pohybu jede těsně za ní, po zastavení dojede přesně za catchUp).
  const CONFIG = { start: -0.25, reveal: 0.832, sweep: 0.75, catchUp: 800 };
  // Přechod na služby (.seq hned za větou; services-portfolio.css .statement + .seq) přes poslední obrazovku věty, jen se
  // scrollem (podle videa „voda“): věta i se svou tmou leží nad stojící vodou a uprostřed se v ní otevře měkká díra
  // nepravidelná jako mrak, která roste do krajů; věta se rozpouští stejnou cestou. Tmu s dírou kreslí malý canvas (cells = počet
  // bodů delší strany, prohlížeč ho zvětší – okraje jsou měkké), soft = šířka měkkého okraje, noise = síla nepravidelnosti (podíly
  // cesty střed → roh), ahead = o kolik mizí text dřív než tma pod ním.
  const OPEN = { cells: 160, soft: 0.42, noise: 0.34, ahead: 0.12 };
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp01 = v => Math.min(1, Math.max(0, v));
  const expoOut = v => (v >= 1 ? 1 : 1 - 2 ** (-10 * v));
  const words = text.textContent.trim().split(/\s+/);
  const stage = section.firstElementChild;
  const seq = section.nextElementSibling?.matches('[data-seq]') ? section.nextElementSibling : null;
  const cover = seq ? 1 : 0;   // obrazovka, během které se otevírá voda služeb
  let openOn = null, openV = -1, textV = '';
  const texts = seq ? [...seq.querySelectorAll('.seq-services__intro, .seq-services__list')] : [];
  // Dotahování k cíli (jako gsap.quickTo): každá změna cíle začne nový tween z aktuální hodnoty.
  const chase = () => ({ value: 0, from: 0, to: 0, t0: 0 });
  // trail = druhá barva (poloha v řádcích, cíl = poloha scrollu).
  const trail = chase();
  let lines = [], near = true, frame = 0, width = 0;

  // Posune c k cíli to; vrátí true, dokud ještě nedojelo.
  function step(c, to, now, snap) {
    if (snap) c.from = c.value = to;
    // nový cíl: tween začal o snímek dřív – jinak by se při každém snímku scrollu restartoval z nuly a stál
    if (to !== c.to) { c.from = c.value; c.to = to; c.t0 = now - 1000 / 60; }
    const k = expoOut((now - c.t0) / CONFIG.catchUp);
    c.value = k === 1 ? c.to : c.from + (c.to - c.from) * k;   // přesně na cíl, ať smyčka skončí
    return c.value !== c.to;
  }

  // Rozdělí větu na řádky podle skutečného zalomení (znovu při změně šířky).
  function split() {
    width = text.clientWidth;
    const spans = words.map(word => Object.assign(document.createElement('span'), { textContent: word }));
    text.replaceChildren(...spans.flatMap((span, i) => (i ? [' ', span] : [span])));
    const groups = [];
    spans.forEach(span => {
      const group = groups[groups.length - 1];
      if (group && group.top === span.offsetTop) group.words.push(span.textContent);
      else groups.push({ top: span.offsetTop, words: [span.textContent] });
    });
    lines = groups.map(group => ({
      el: Object.assign(document.createElement('span'), { className: 'statement__line', textContent: group.words.join(' ') }),
      w: '', b: '',
    }));
    text.replaceChildren(...lines.flatMap((line, i) => (i ? [' ', line.el] : [line.el])));
  }

  // Tma věty nad vodou. arrive = kdy se v daném bodě otevře (0 střed … 1 poslední roh): vzdálenost od středu + plynulý šum.
  const veil = seq && Object.assign(document.createElement('canvas'), { className: 'statement__veil' });
  const veilContext = veil?.getContext('2d');
  let arrive = [], pixels = null, reach = [1, 1], low = 0, span = 1;
  if (veil) { veil.setAttribute('aria-hidden', 'true'); stage.prepend(veil); }
  const noiseAt = (x, y) => {
    const hash = (i, j) => { const n = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return n - Math.floor(n); };
    const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
    return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
  };
  function sizeVeil(W, H) {
    const cell = Math.max(W, H) / OPEN.cells, w = Math.ceil(W / cell), h = Math.ceil(H / cell);
    if (veil.width === w && veil.height === h && pixels) return;
    veil.width = w; veil.height = h;
    pixels = veilContext.createImageData(w, h);
    // Díra je mezi kruhem a tvarem okna, takže dojde ke všem krajům podobně.
    reach = [Math.sqrt(w * Math.hypot(w, h)) / 2, Math.sqrt(h * Math.hypot(w, h)) / 2];
    const lump = Math.min(w, h) / 2.6;   // velikost „mraků“
    arrive = Float32Array.from({ length: w * h }, (_, n) => {
      const x = n % w, y = Math.floor(n / w);
      const cloud = noiseAt(x / lump + 7, y / lump + 3) * 0.62 + noiseAt(x / lump * 2.3, y / lump * 2.3 + 11) * 0.28 + noiseAt(x / lump * 5, y / lump * 5) * 0.1;
      return Math.hypot((x + 0.5 - w / 2) / reach[0], (y + 0.5 - h / 2) / reach[1]) + (cloud - 0.5) * OPEN.noise;
    });
    low = arrive.reduce((a, b) => Math.min(a, b));
    span = arrive.reduce((a, b) => Math.max(a, b)) - low;
    arrive = arrive.map(a => (a - low) / span);
    for (let n = 0; n < arrive.length; n++) pixels.data.set([0, 6, 9], n * 4);   // --color-black
    openV = -1;
  }
  // p: 0 = celá věta, 1 = celé služby. Věta je obrazovku před přechodem i během něj nad scénou služeb (is-over); jinak se uklidí.
  function openRender(H) {
    const p = 1 - seq.getBoundingClientRect().top / H, over = p > -1 && p < 0.999, open = over && p > 0;
    if (over !== openOn) { openOn = over; section.classList.toggle('is-over', over); }
    section.classList.toggle('is-open', open);
    // Zpět k větě: texty služeb zmizí hned na začátku, aby se s vracející se větou nepřekrývaly.
    const shown = over && seq.classList.contains('is-revealed') ? clamp01((p - 0.75) / 0.25).toFixed(3) : '';
    if (shown !== textV) { textV = shown; texts.forEach(node => { node.style.opacity = shown; node.style.visibility = shown === '0.000' ? 'hidden' : ''; }); }   // neviditelná tlačítka nejdou ani kliknout
    const v = open ? +p.toFixed(4) : 0;
    if (open) sizeVeil(stage.clientWidth, H);
    if (v === openV) return;
    openV = v;
    if (!v) { text.style.maskImage = text.style.webkitMaskImage = ''; return; }
    const front = v * (1 + OPEN.soft), { data } = pixels;
    for (let n = 0; n < arrive.length; n++) {
      const k = clamp01((front - arrive[n]) / OPEN.soft);
      data[n * 4 + 3] = 255 * (1 - k * k * (3 - 2 * k));
    }
    veilContext.putImageData(pixels, 0, 0);
    const cell = stage.clientWidth / veil.width, edge = front + OPEN.ahead - (OPEN.ahead + low / span) * Math.max(0, 1 - v / 0.15);   // náskok textu roste od nuly, ať nezačne skokem
    const at = a => `${(Math.max(0, a * span + low) * 100).toFixed(1)}%`;
    const mask = `radial-gradient(${(reach[0] * cell).toFixed(0)}px ${(reach[1] * cell).toFixed(0)}px at `
      + `${(stage.clientWidth / 2 - text.offsetLeft).toFixed(0)}px ${(H / 2 - text.offsetTop).toFixed(0)}px, `
      + `transparent ${at(edge - OPEN.soft)}, #000 ${at(edge)})`;
    text.style.maskImage = text.style.webkitMaskImage = mask;
  }

  // blue / white = poloha hrany barvy v řádku: 0 = začátek (5 %), 1 = konec řádku.
  function paint(line, blue, white) {
    const b = `${(clamp01(blue) * 100).toFixed(2)}%`, w = `${(clamp01(white) * 100).toFixed(2)}%`;
    if (w !== line.w) { line.w = w; line.el.style.setProperty('--w', w); }
    if (b !== line.b) { line.b = b; line.el.style.setProperty('--b', b); }
  }

  function render(now = performance.now()) {
    frame = 0;
    const snap = text.clientWidth !== width;   // nové řádky (i první vykreslení): bez dotahování
    if (snap) split();
    const H = stage.offsetHeight || window.innerHeight;
    if (seq) openRender(H);
    const S = Math.max(1, section.offsetHeight / H - 1 - cover);
    const u = -section.getBoundingClientRect().top / H;
    const x = clamp01((u - CONFIG.start) / (S * CONFIG.reveal - CONFIG.start)) * lines.length;
    const line = Math.floor(x);
    const head = Math.min(lines.length, line + Math.min(1, (x - line) / CONFIG.sweep));
    const moving = step(trail, head, now, snap || reduce);
    // Dopředu vede modrá a bílá ji dotahuje; zpět ustupuje bílá a modrá ji dotahuje.
    const blue = Math.max(head, trail.value), white = Math.min(head, trail.value);
    lines.forEach((item, i) => paint(item, blue - i, white - i));
    if (moving) request();
  }
  // force: jedno vykreslení i mimo větu (při odchodu uklidí přechod, i po skoku kotvou přes něj).
  const request = force => { if ((near || force === true) && !frame) frame = requestAnimationFrame(render); };
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => { near = entry.isIntersecting; request(true); }).observe(section);
  }
  window.addEventListener('scroll', request, { passive: true });
  window.addEventListener('resize', request, { passive: true });
  document.fonts?.ready.then(() => { width = 0; request(); });   // zalomení podle načteného písma
  render();
})();

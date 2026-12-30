/* Služby → maska loga → 3D portfolio (homepage). Stránky služeb mají jen 3D portfolio
   (sekce bez služeb a masky, data-seq-projects = výběr projektů).
   Scroll-driven: maska loga, odhalení světlého pozadí, rotace hranolu (jen myš), připnutí.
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
      servicesDwell: 0.1,  // krátké zastavení na službách před maskou
      mask: 2.0,           // zmenšování masky loga až po celé logo
      logoFade: 0.4,       // zmenšení loga z celé šířky na konečnou velikost (konec masky)
      cardTrigger: 1,      // kdy během „logoFade“ se spustí dokončení přechodu (1 = na jeho konci)
      // Carousel: rotace je lineární (rovnoměrná) vůči scrollu. Každý ze čtyř
      // projektů má stejně krátké zastavení v čelní pozici, všechny tři rotace
      // stejnou délku. Celkem ~3,95 obrazovky (dříve ~6,5).
      hold: 0.2,           // zastavení v čelní pozici (≈ jedno krátké potažení kolečkem)
      rotate: 1.05,        // jedna rotace o 90° na další projekt
      endHold: 0.2,        // zastavení posledního projektu před uvolněním sekce
      touchHold: 2.2,    // dotyk: jak dlouho scéna po příjezdu karty stojí, než scroll pokračuje (homepage) – karta, název i tlačítko se stihnou objevit
      mobileScale: 0.75    // mobil (≤ 600 px): všechny výše uvedené délky scrollu × 0,75
    },
    mask: {
      endWidth: 0.56,        // šířka celého loga / šířka viewportu (desktop)
      endWidthMobile: 0.82,  // totéž na mobilu
      fadeEndScale: 0.53,    // konečná velikost loga vůči celému logu (≈ 30 % šířky okna)
      endAlpha: 0.18,        // síla loga v konečném bodě; pak se samo dozmizí
      coverMargin: 1.15,     // rezerva počáteční velikosti (logo kryje celý viewport)
      logoFadeFrom: 0.4,     // od jaké části maskové fáze logo slábne (0–1)
      glowOut: [0.08, 0.38], // záře služeb zmizí v této části maskové fáze
      servicesOut: [0.18, 0.55] // samotná tlačítka služeb zmizí zde
    },
    // Společné hodnoty motion systému webu (page-motion v index.html)
    // wordStagger: název projektu vyjíždí po slovech (pohyby se překrývají), štítky po něm.
    motion: { duration: 1500, shift: '3rem', stagger: 180, wordStagger: 110, outDuration: 500, reverseRate: 2 },
    // Tažení na dotyku: step = kolik šířek karty prst ujede na jednu otočku (karta drží u prstu), flick = o kolik ms
    // dopředu se počítá švih, settle = časová konstanta dojezdu (rychlý nájezd, pomalý dojezd).
    drag: { step: 0.8, min: 0.12, flick: 180, settle: 170 },
    // logoOut: automatické dozmizení loga (ms); karta vyjede ve chvíli, kdy je logo
    // díky křivce už prakticky neviditelné (delay), takže mezi nimi není prázdno.
    card: { startScale: 0.06, duration: 1600, delay: 250, logoOut: 450, logoOutScale: 0.9 },
    // Zpoždění (ms) od spuštění příjezdu karty: nadpis → název → štítky → tlačítko
    // touchInfo: na dotyku dřív, ať je hned vidět název i „Všechny projekty“.
    sequence: { headline: 680, headlineStagger: 110, info: 980, touchInfo: 620, all: 180 },
    cutFollow: 70,   // dotyk: vyhlazení výřezu loga za scrollem (časová konstanta, ms)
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
    // (fallAt × výška okna = FADE.scene[0] ve skriptu věty).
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
    va: { title: 'Výdejní-Automaty.com', categories: ['Brand design', 'UX/UI design', 'Redesign'], image: 'homapage-work-01', video: '', url: 'va.html' },
    florian: { title: 'Florián & partneři', categories: ['UX/UI design', 'Redesign'], image: 'homapage-work-02', video: '', url: 'florian.html' },
    hame: { title: 'Hamé džem', categories: ['Brand design', 'Redesign', 'Ilustrace'], image: 'homapage-work-03', video: '', url: 'hame.html' },
    medusa: { title: 'Medusa', categories: ['Brand design', 'UX/UI design', 'AI vizualizace', 'Motion design'], image: 'homapage-work-04', video: '', url: 'medusa.html' },
    // Dočasné fotky z podstránek projektů (fotky karet dodá autor).
    zd: { title: 'ZD Autoservis', categories: ['Brand design', 'Redesign', 'AI vizualizace'], image: 'zd-case-hero-01', dir: 'images/zd/hero', video: '', url: 'zd.html' },
    jw: { title: 'Jwood Design', categories: ['Brand design', 'Redesign'], src: 'images/jw01.avif', video: '', url: 'jw.html' },
    babit: { title: 'Babit', categories: ['UX/UI design'], src: 'images/projects/projects-babit-01.avif', video: '', url: 'babit.html' },
    tokio: { title: 'Tokio', categories: ['Motion design'], video: 'video/video0001.mp4', url: 'tokio.html' },
    byci: { title: 'Býci nesnáší červenou barvu?', categories: ['Motion design'], video: 'video/video0002.mp4', url: 'byci.html' }
  };
  // Stránky služeb (body[data-nav-key]) mají vlastní fotky / videa karet (jeden soubor 1600 × 2320) místo fotky z CATALOG.
  const PAGE_MEDIA = {
    branding: { va: 'images/branding/branding-work-01.avif', medusa: 'images/branding/branding-work-02.avif', zd: 'images/branding/branding-work-03.avif', jw: 'images/branding/branding-work-04.avif' },
    web: { florian: 'images/uxui/ui-work-01.avif', babit: 'images/uxui/ui-work-02.avif', va: 'images/uxui/ui-work-03.avif', medusa: 'images/uxui/ui-work-04.avif' },
    motion: { va: 'images/motion/motion-carousel-03-4X.mp4', medusa: 'images/motion/motion-carousel-04-4X.mp4' }
  };
  // Šířka karty podle breakpointů v services-portfolio.css (--seq-card-w); na výšku do 1400 px svislá kompozice homepage.
  const IMAGE_SIZES = '(max-width: 600px) min(calc((100vw - 16px) / 1.26), calc(61.6vh - 138px)), (max-width: 1024px) min(calc(100vw - 32px), calc(61.6vh - 138px)), (max-width: 1400px) and (orientation: portrait) min(calc(100vw - 48px), calc(61.6vh - 138px)), (max-width: 1400px) and (max-aspect-ratio: 3 / 2) 59.2vh, (max-width: 1650px) min(44.6vw, 59.2vh), min(29.7vw, 59.2vh)';
  // Stránka se všemi projekty (prace.html).
  const ALL_PROJECTS_URL = 'prace.html';

  // Geometrie loga (viewBox 0 0 197.78 48.24): střed loga a bod uvnitř
  // šikmého tahu „N“, kolem kterého maska začíná (kryje celý viewport).
  const LOGO_W = 197.78, CENTER = { x: 98.89, y: 24.12 }, FOCUS = { x: 93.74, y: 29.05 }, FOCUS_HALF = 2.62;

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
  const svg = root.querySelector('[data-seq-mask]');       // maska loga (jen homepage)
  const logo = svg?.querySelector('[data-seq-logo]');
  const logoFade = svg?.querySelector('[data-seq-logo-fade]');
  const fill = svg?.querySelector('.seq-mask__fill');
  const tone = svg?.querySelector('#seq-tone');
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
  const smooth = t => t * t * (3 - 2 * t);
  const easeOut = t => 1 - (1 - t) ** 3;
  const range = (v, [a, b]) => clamp01((v - a) / (b - a));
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
  ], { duration: CONFIG.card.duration, delay: CONFIG.card.delay });
  // Po konečném bodě masky se logo samo mírně zmenší a zmizí (střed loga, CSS transform-box).
  const logoOut = logoFade && reversible(logoFade, [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: `scale(${CONFIG.card.logoOutScale})` }], { duration: CONFIG.card.logoOut });
  const triggered = [
    cardIn,
    // Slovo se schová celé i s diakritikou (háčky, čárky) pod spodní hranu masky.
    ...[...headline.querySelectorAll('.seq-word__inner')].map((word, i) => reversible(word,
      [{ transform: 'translateY(135%)' }, { transform: 'none' }],
      { delay: sequence.headline + i * sequence.headlineStagger })),
    reversible(all, up, { delay: sequence.info + sequence.all + 3 * motion.stagger })
  ];

  // Název a štítky: přerušitelná změna. Odchod z aktuální polohy, výměna
  // obsahu, příchod názvu a postupně štítků. Rychlé změny se nehromadí.
  // Konečný stav se po každé animaci zapíše přímo do stylu a animace se zruší.
  // Viditelnost tak nikdy nezávisí na „fill“ staré nebo přerušené animace.
  let infoShown = null, infoTarget = null, infoVersion = 0, infoBusy = false, infoHeights = [];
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
  // Svislá kompozice: výška zobrazeného názvu se štítky, podle ní se blok vystředí (services-portfolio.css).
  function centerInfo() {
    if (infoHeights.length) root.style.setProperty('--seq-info-now', `${infoHeights[infoShown ?? 0]}px`);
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
    centerInfo();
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

  // Výřez loga na dotyku kreslí canvas: maska SVG přes celou obrazovku se na telefonu při každém kroku počítá znovu celá a seká.
  // Stejný vzhled jako SVG: bílá plocha s tónem z levého dolního rohu a otvor ve tvaru loga.
  const cut = svg && (() => {
    const canvas = Object.assign(document.createElement('canvas'), { className: 'seq-mask seq-mask--cut' });
    canvas.setAttribute('aria-hidden', 'true');
    svg.after(canvas);
    const context = canvas.getContext('2d');
    const shapes = [...logo.children].map(node => {
      if (node.tagName === 'path') return new Path2D(node.getAttribute('d'));
      if (node.tagName === 'polygon') return new Path2D(`M${node.getAttribute('points')}Z`);
      const path = new Path2D(), n = name => parseFloat(node.getAttribute(name)) || 0;
      path.rect(n('x'), n('y'), n('width'), n('height'));
      return path;
    });
    let k = 1, plane = '#FBFEFF';
    return {
      canvas,
      size() {
        k = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2.2e6 / (W * H)));
        canvas.width = Math.round(W * k); canvas.height = Math.round(H * k);
        plane = context.createRadialGradient(0, canvas.height, 0, 0, canvas.height, 0.85 * Math.hypot(canvas.width, canvas.height) / Math.SQRT2);
        [[0, '#E9EEF1'], [0.4, '#F1F5F7'], [1, '#FBFEFF']].forEach(([at, color]) => plane.addColorStop(at, color));
      },
      // s, x, y = měřítko a posun loga (px scény), alpha = síla otvoru
      draw(s, x, y, alpha) {
        const fillPlane = (mode, a) => { context.globalCompositeOperation = mode; context.globalAlpha = a; context.fillStyle = plane; context.fillRect(0, 0, canvas.width, canvas.height); };
        context.setTransform(1, 0, 0, 1, 0, 0);
        fillPlane('copy', 1);
        if (alpha <= 0) return;
        context.globalCompositeOperation = 'destination-out';
        context.setTransform(k * s, 0, 0, k * s, k * x, k * y);
        shapes.forEach(shape => context.fill(shape));
        context.setTransform(1, 0, 0, 1, 0, 0);
        if (alpha < 1) fillPlane('destination-over', 1 - alpha);
      }
    };
  })();
  const cutOn = () => Boolean(cut) && touch.matches && !reduced.matches;
  // Poloha výřezu na dotyku: plynule dojíždí za scrollem (větší skok – kotva, návrat – převezme hned).
  let cutAt = null, cutBusy = false;   // busy: výřez se právě hýbe (voda zatím stojí)
  function stepCut(dt) {
    if (!cutOn() || !near) { cutAt = null; cutBusy = false; return false; }
    const u = -root.getBoundingClientRect().top / (H * K), gap = u - (cutAt ?? u);
    const to = cutAt === null || Math.abs(gap) > 1 ? u : cutAt + gap * (1 - Math.exp(-dt / CONFIG.cutFollow));
    const moving = Math.abs(u - to) > 0.0004;
    if (to !== cutAt) scrollDirty = true;
    cutAt = moving ? to : u;
    const busy = moving && cutAt > T.maskStart;
    if (busy !== cutBusy) { cutBusy = busy; updateFall(); }
    return moving || logoOut.animation.playState === 'running' && (scrollDirty = true);
  }

  // ── Stav ─────────────────────────────────────────────────────────────────
  const written = new Map();
  const put = (key, value, apply) => { if (written.get(key) !== value) { written.set(key, value); apply(value); } };
  let near = true; // sekce v blízkosti viewportu; jinde se nic nepočítá
  let activated = false, activating = false, arriving = false, lit = false, introOn = false;
  let H = 1, W = 1, s0 = 1, s1 = 1, P = { x: 0, y: 0 }, T = {}, total = 0;
  let K = 1; // obrazovky scrollu na jednotku časové osy (mobil zkracuje všechny úseky)
  let frame = 0, scrollDirty = true, last = 0;
  const dodge = { x: 0, y: 0, tx: 0, ty: 0, home: null, pointer: null };
  const wander = { t: 0, k: 0, x: 0, y: 0 };

  root.classList.add('is-ready');
  if (portfolioOnly) activated = true;   // bez služeb: nic se neodemyká, portfolio přijede po dosednutí sekce
  // Ledová scéna na homepage není (kolečko je skryté): voda služeb běží hned, bez kliknutí.
  else { root.classList.add('is-locked', 'is-ice-gone'); html.classList.add('seq-locked'); }

  function timeline() {
    const s = CONFIG.scroll;
    if (portfolioOnly) T.maskStart = T.maskEnd = T.fadeEnd = T.trigger = T.logoFadeStart = 0;
    else {
      T.maskStart = s.servicesDwell;
      T.maskEnd = T.maskStart + s.mask;
      T.fadeEnd = T.maskEnd + s.logoFade;
      T.trigger = T.maskEnd + s.logoFade * s.cardTrigger;
      T.logoFadeStart = T.maskStart + s.mask * CONFIG.mask.logoFadeFrom;
    }
    T.rotStart = T.trigger + s.hold;
    total = touch.matches ? (portfolioOnly ? 0 : T.trigger + s.touchHold) : T.rotStart + 3 * s.rotate + 2 * s.hold + s.endHold;
    K = mobile.matches ? s.mobileScale : 1;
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
    const parts = [infoBox, prismWrap, all];
    let lead = Math.min(...parts.map(top));
    let tail = H - Math.max(...parts.map(node => top(node) + node.offsetHeight));
    if (stacked.matches) lead = tail = (lead + tail) / 2;   // blok je na středu (posun .seq-portfolio offsetTop nezná)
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
    infoHeights = PROJECTS.map((_, index) => { fillInfo(index, probeTitle, probeTags); return probe.offsetHeight; });
    probe.remove();
    root.style.setProperty('--seq-info-h', `${Math.max(...infoHeights)}px`);
    centerInfo();
    root.style.setProperty('--seq-all-h', `${Math.ceil(all.offsetHeight)}px`);
  }

  function measure() {
    if (intro) root.style.setProperty('--seq-intro-h', `${intro.offsetHeight}px`);
    W = stage.clientWidth || window.innerWidth;
    H = stage.clientHeight || window.innerHeight;
    if (svg) {
      // Maska přesahuje scénu o 2 px na každé straně (services-portfolio.css, scéna ji ořízne): hrana SVG
      // na zlomku pixelu by jinak u okraje odkryla tmu pod ní (tenká čára). Souřadnice zůstávají 0…W × 0…H.
      svg.setAttribute('viewBox', `-2 -2 ${W + 4} ${H + 4}`);
      tone.setAttribute('cy', H); // střed tónu v levém dolním rohu scény (100 % by bylo o 4 px níž)
      s1 = (mobile.matches ? CONFIG.mask.endWidthMobile : CONFIG.mask.endWidth) * W / LOGO_W;
      // Bod FOCUS zůstává na místě, takže na konci je logo přesně uprostřed.
      P = { x: W / 2 - s1 * (CENTER.x - FOCUS.x), y: H / 2 - s1 * (CENTER.y - FOCUS.y) };
      s0 = (Math.hypot(W, H) / 2 + Math.hypot(P.x - W / 2, P.y - H / 2)) / FOCUS_HALF * CONFIG.mask.coverMargin;
      if (cutOn()) cut.size();
      ['svg', 'cut', 'logo', 'alpha', 'mask', 'fill'].forEach(key => written.delete(key));   // po změně velikosti i přepnutí dotyk / myš znovu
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
  const turn = { at: 0, to: 0, from: 0, x: 0, y: 0, v: 0, time: 0, id: null, down: false, moved: false };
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
      Object.assign(turn, { x: event.clientX, from: turn.at, time: event.timeStamp });   // od místa, kde se tah poznal – karta neposkočí ani za dojezdu
      portfolio.setPointerCapture(event.pointerId);
      return;
    }
    const at = turn.from - dx / turnStep(), dt = event.timeStamp - turn.time;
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
      const start = Math.round(turn.from), moved = turn.at - start;
      let aim = Math.round(turn.at + v * CONFIG.drag.flick);
      if (aim === start && Math.abs(moved) > CONFIG.drag.min && v * moved >= 0) aim += Math.sign(moved);
      // Švih = nejvýš o jednu kartu; o víc jen tam, kam ji prst opravdu dotáhl.
      turn.to = Math.max(Math.min(start - 1, Math.floor(turn.at)), Math.min(Math.max(start + 1, Math.ceil(turn.at)), aim));
      request();
    });
  }

  function render() {
    const top = root.getBoundingClientRect().top;
    const u = cutOn() && cutAt !== null ? cutAt : -top / (H * K);

    // Příjezd na služby: nejdřív celá scéna i s vodou, pak postupně text a pak se odemkne scroll.
    if (core && top <= H * CONFIG.revealAt) { passed = true; arrive(); }
    else if (core && !jumping && layoutTop(root) - window.scrollY >= H * CONFIG.fallAt) conceal();
    if (fallScene && top <= H * CONFIG.fallAt) fallScene.start();

    // Maska loga a slábnutí služeb (scroll-driven, jen homepage). Zapisuje se jen změna.
    if (svg) {
      const m = clamp01((u - T.maskStart) / CONFIG.scroll.mask);
      const f = clamp01((u - T.maskEnd) / CONFIG.scroll.logoFade);
      put('svg', m > 0 ? 'visible' : 'hidden', v => { svg.style.visibility = cutOn() ? 'hidden' : v; cut.canvas.style.visibility = cutOn() ? v : 'hidden'; });
      // Společný header (site-header.css) se nad světlou plochou masky a portfolia invertuje.
      put('bar', near && m > 0, v => html.classList.toggle('site-bar-blend', v));
      put('past', f >= 1, v => { root.classList.toggle('is-past-services', v); updateFall(); });
      put('list', (1 - smooth(range(m, CONFIG.mask.servicesOut))).toFixed(3), v => { list.style.opacity = v; list.style.visibility = +v ? '' : 'hidden'; if (intro) intro.style.opacity = v; });
      put('glow', (1 - smooth(range(m, CONFIG.mask.glowOut))).toFixed(3), v => list.style.setProperty('--seq-service-glow', v));
      // Vznášení běží jen u viditelných služeb (mimo sekci a za maskou se pozastaví).
      if (floats) put('float', near && f < 1, v => floats.forEach(animation => (v ? animation.play() : animation.pause())));
      if (m > 0) {
        const alpha = 1 - (1 - CONFIG.mask.endAlpha) * smooth(clamp01((u - T.logoFadeStart) / (T.trigger - T.logoFadeStart)));
        if (reduced.matches) {
          put('mask', false, () => fill.removeAttribute('mask'));
          put('fill', m.toFixed(3), v => { fill.style.opacity = v; });
        } else {
          // Neviditelné logo se už nepřepočítává (maska se nepřekresluje).
          const out = cutOn() ? logoOut.animation.effect.getComputedTiming().progress ?? 0 : 0;   // dozmizení loga (na SVG ho animuje CSS)
          if (alpha > 0) {
            let s, x, y;
            if (f <= 0) {
              s = Math.exp(Math.log(s0) + (Math.log(s1) - Math.log(s0)) * smooth(m));
              x = P.x - s * FOCUS.x; y = P.y - s * FOCUS.y;
            } else {
              s = s1 * (1 + (CONFIG.mask.fadeEndScale - 1) * easeOut(f));
              x = W / 2 - s * CENTER.x; y = H / 2 - s * CENTER.y;
            }
            if (cutOn()) {
              const shrink = s * (1 - CONFIG.card.logoOutScale) * out;
              s -= shrink; x += shrink * CENTER.x; y += shrink * CENTER.y;
              put('cut', [s.toFixed(4), x.toFixed(2), y.toFixed(2), (alpha * (1 - out)).toFixed(3)].join(' '), () => cut.draw(s, x, y, alpha * (1 - out)));
            } else put('logo', `matrix(${s.toFixed(4)} 0 0 ${s.toFixed(4)} ${x.toFixed(2)} ${y.toFixed(2)})`, v => logo.setAttribute('transform', v));
            if (!cutOn()) put('alpha', alpha.toFixed(3), v => logo.setAttribute('opacity', v));
          }
          if (!cutOn()) put('mask', alpha > 0, v => (v ? fill.setAttribute('mask', 'url(#seq-logo-mask)') : fill.removeAttribute('mask')));
          put('fill', '', v => { fill.style.opacity = v; });
        }
      }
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
    setInfo(on ? index : null, infoShown === null ? sequence.info : 0);
    checkInfo();
  }

  // Dopředu: logo dozmizí a hned roste karta, texty až po zmizení loga.
  // Zpět: nejdřív se celé portfolio schová, teprve potom se vrátí logo.
  let phase = 0;
  function setPortfolio(on, top) {
    const version = ++phase;
    if (on) {
      root.classList.add('is-portfolio');
      logoOut?.(true);
      triggered.forEach(play => play(true));
      // Dokud logo nezmizí a karta se neobjeví, nejde pokračovat dolů (scroll se
      // nehromadí, carousel začne přesně na prvním projektu). Carousel je pak hned
      // ovladatelný – nečeká na nadpis, název, štítky ani tlačítko, ty doběhnou samy.
      // Na dotyku se scroll nedrží: carousel na něm nezávisí a setrvačnost prstu by se s bránou přetahovala.
      if (!touch.matches && !jumping && -top / (H * K) < total) {
        holdScroll(Math.ceil(window.scrollY + top + (T.trigger + 0.01) * H * K));
        // Karta je díky zpomalující křivce vizuálně na místě už po ~35 % příjezdu;
        // zbytek je jen dosednutí, na které se nečeká.
        const { delay = 0, duration = 0 } = cardIn.animation.effect?.getTiming?.() || {};
        const appeared = new Promise(resolve => setTimeout(resolve, (+delay || 0) + (+duration || 0) * 0.35));
        Promise.all([logoOut?.animation.finished, appeared])
          .then(() => { if (version === phase) releaseScroll(); });
        // Pojistka proti trvalému zablokování (např. pozastavené animace na pozadí).
        setTimeout(() => { if (version === phase) releaseScroll(); }, CONFIG.introLockMax);
      }
      return;
    }
    releaseScroll();
    triggered.forEach(play => play(false));
    cardIn.animation.finished.then(() => {
      if (version !== phase) return;
      root.classList.remove('is-portfolio');
      logoOut?.(false);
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
    import('./fall-scene.bundle.js?v=48')
      .then(module => module.mountFallScene({ host: fall, stage }))
      .then(scene => { fallScene = scene; updateFall(); })
      .catch(error => { fallShown(); console.warn('Pád pod vodou: zůstává tmavé pozadí služeb.', error); });
  }
  function updateFall() {
    if (!fall || !fallScene || !root.classList.contains('is-ice-gone')) return;
    root.classList.add('is-fall');
    // Při skoku přes služby a dokud se na dotyku hýbe výřez loga, voda stojí – grafika telefonu patří pohybu.
    fallScene.setActive(near && !jumping && !cutBusy && !root.classList.contains('is-past-services'));
    if (near && root.getBoundingClientRect().top <= H * CONFIG.fallAt) fallScene.start();   // scéna načtená až po příjezdu
  }

  // ── Jediná smyčka ────────────────────────────────────────────────────────
  function tick(now) {
    frame = 0;
    const dt = Math.min(64, last ? now - last : 16);
    last = now;
    const turning = stepTurn(dt), cutting = stepCut(dt);
    if (scrollDirty) { scrollDirty = false; render(); }
    // Po kliknutí kolečko přestane uhýbat a zůstane přesně tam, kde je (dotkne se ho ruka).
    const moving = !activated && !activating && stepDodge(dt);
    if (moving || turning || cutting) request(); else last = 0;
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
  let entrance = [], passed = false;   // passed: uživatel už ve službách byl (ne jen odemčení kotvou / historií na začátku stránky)
  function conceal() {
    if (arriving) { arriving = false; if (!activated) activating = false; }
    if (!root.classList.contains('is-revealed')) return;
    root.classList.remove('is-revealed');
    entrance.forEach(animation => animation.cancel());
    entrance = [];
    stopFloat();
    // Dotyk: i při dalším příchodu stránka končí na službách, dokud se jejich text celý neobjeví (zámek jako poprvé, bez brzdění prstu).
    if (!touch.matches || !activated || !passed) return;
    activated = passed = false;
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
    Promise.all(entrance.map(animation => animation.finished.catch(() => {}))).then(unlock);
    setTimeout(unlock, ms(end) + 2000); // pojistka, kdyby animace neproběhla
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
    [logoOut, ...triggered].filter(Boolean).forEach(play => play.animation.finish());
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
// Po odhalení chvíli drží, pak se rozostří a zmizí a stojící služby se objeví z průhlednosti.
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
  // Přechod na služby (.seq hned za větou; services-portfolio.css .statement + .seq) přes poslední obrazovku
  // věty, jen se scrollem (p = 0 začátek, 1 = celé služby): věta se rozostří a zmizí během text [od, do],
  // stojící scéna služeb se objeví z průhlednosti během scene [od, do]; blur = rozostření věty na konci (em –
  // písmo 64 px = 10 px).
  const FADE = { text: [0, 0.6], scene: [0.2, 1], blur: 0.15625 };
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp01 = v => Math.min(1, Math.max(0, v));
  const expoOut = v => (v >= 1 ? 1 : 1 - 2 ** (-10 * v));
  const words = text.textContent.trim().split(/\s+/);
  const stage = section.firstElementChild;
  const seq = section.nextElementSibling?.matches('[data-seq]') ? section.nextElementSibling : null;
  const seqStage = seq?.querySelector('[data-seq-stage]');
  const cover = seqStage ? 1 : 0;   // obrazovka, během které služby najedou přes stojící větu
  let fadeOn = false, fadeV = '';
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

  // Přechod na služby: věta se rozostří a zmizí, stojící scéna služeb se objeví z průhlednosti. Platí i obrazovku
  // před přechodem (scéna už stojí pod větou, ale nesmí být vidět); jinak se uklidí (i po skoku kotvou).
  function fadeRender(H) {
    const p = 1 - seq.getBoundingClientRect().top / H;
    const on = p > -1 && p < 0.999;
    if (on !== fadeOn) { fadeOn = on; seq.classList.toggle('is-rising', on); }
    const range = ([from, to]) => (on ? clamp01((p - from) / (to - from)) : 0);
    const out = range(FADE.text), v = `${out.toFixed(3)} ${range(FADE.scene).toFixed(3)}`;
    if (v === fadeV) return;
    fadeV = v;
    seqStage.style.setProperty('--rise', v.split(' ')[1]);
    text.style.opacity = out ? (1 - out).toFixed(3) : '';
    text.style.filter = out ? `blur(${(out * FADE.blur).toFixed(4)}em)` : '';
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
    if (seq) fadeRender(H);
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

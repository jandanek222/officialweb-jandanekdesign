/* Stránka služby (brand-design.html). Animace přes GSAP (vendor/gsap: gsap + ScrollTrigger),
   všechny vstupy s výrazným ease-out (rychlý nájezd, pomalý dojezd).
   1) Nástup hero: header → nadpis po slovech z masek → perex naráz; video se ukáže hned, bez nástupu.
   2) Přechod gradientem podle reference „Gradient Reveal“: sekce je připnutá (CSS sticky),
      scroll zvedá zespodu tmu ve tvaru zvonu s modrým okrajem (barvy z návrhu). Cestou se
      úzký vysoký zvon rozšiřuje a zplošťuje. Kreslí se do canvasu přes celou scénu: bílá
      s jemnými tóny + okraj; tma je průhledná (pozadí stránky, plynule navazují další sekce).
      Text hero mizí po slovech maskou ze stejného tvaru, text o AI leží pod canvasem.
      Telefon a tablet (html.svc-rise): hero i text o AI jsou běžné sekce pod sebou, přes ně zespodu vyjede zvon
      rychleji než stránka, cestou se narovná a zmizí, než sekce s textem dosedne (CONFIG.rise). Zvon je hotový
      obrázek nakreslený jednou; při scrollu se jen posouvá a roztahuje (transform), nic se nekreslí ani nemaskuje.
   3) Text o AI: slova z masek, pak odstavec; při scrollu nahoru hned zmizí. Na telefonu a tabletu stránka
      do dokončení textu končí (lockPage), takže dál jde scrollovat až potom.
   4) Spolupráce: nadpis, pak karty po jedné; technologie: nadpis, pak ikony.
      Karty mají na telefonu a tabletu vodorovný carousel s tečkami.
   Statický vzhled (bez JS, omezený pohyb) a rozměry jsou v service-page.css. */
(() => {
  'use strict';
  const html = document.documentElement;
  const { gsap, ScrollTrigger } = window;
  if (!gsap || !ScrollTrigger) { html.classList.remove('svc-live', 'svc-entering'); return; }
  gsap.registerPlugin(ScrollTrigger);
  window.DanekServicePage = true;

  // ── Nastavení ─────────────────────────────────────────────────────────────
  const CONFIG = {
    // Délky scrollu v obrazovkách: přechod, pak zastavení na textu před uvolněním.
    scroll: { sweep: 1.6, hold: 0, mobileScale: 0.75 },   // hold 0: po textu o AI se hned pokračuje dolů
    // Telefon a tablet: přechod trvá jednu obrazovku scrollu; gone = kdy je okraj celý pryč (dřív než 1 = rychlejší než stránka),
    // claimAt = kdy se začne odhalovat text o AI (sekce už je zespodu vidět), hideAt = pod čím se při návratu schová (text leží nad
    // zvonem, musí zmizet dřív, než pod ním zesvětlá), follow = dojezd za scrollem v s (vyhladí nepravidelné události scrollu),
    // tvar jako shape, na konci roztažený do šířky stretch×.
    rise: { gone: 0.85, claimAt: 0.55, hideAt: 0.45, follow: 0.2, resolution: 0.5,
      landscape: { sigma: 0.16, drop: 0.6, edge: 0.3, flank: 1.6, stretch: 3.4 }, portrait: { sigma: 0.3, drop: 0.46, edge: 0.26, flank: 1.5, stretch: 3.3 } },
    peek: 0,        // kolik přechodu je dole vidět na začátku (podíl výšky okna); 0 = vůbec, vyjede až se scrollem
    // Tvar zvonu na začátku (from) a na konci (to) přechodu: sigma = šířka (šířky okna),
    // drop = výška špičky nad boky, edge = šíře barevného okraje (obojí výšky okna),
    // flank = o kolik je okraj na bocích měkčí. Na výšku je zvon širší a nižší.
    shape: {
      landscape: { from: { sigma: 0.15, drop: 0.6, edge: 0.36 }, to: { sigma: 0.55, drop: 0.16, edge: 0.44 }, flank: 0.6 },
      portrait: { from: { sigma: 0.42, drop: 0.3, edge: 0.28 }, to: { sigma: 0.95, drop: 0.1, edge: 0.34 }, flank: 0.6 }
    },
    resolution: { desktop: 0.25, mobile: 0.5 },   // rozlišení canvasu (jen měkké přechody)
    // Jemné tóny bílé (o kousek tmavší bílá --tone-light): střed a poloosy v podílech
    // scény, síla. Do okraje přechodu plynule odezní.
    tones: [{ x: 1, y: 0, rx: 0.75, ry: 0.65, a: 1 }, { x: 0, y: 0.75, rx: 0.55, ry: 0.45, a: 0.6 }],
    claimAt: 1,     // text o AI se odhalí, až celý přechod (i modrý okraj) odjede nad horní hranu
    release: 1200,  // ms: během odhalení scroll dolů počká (myš)
    settled: 0.5,   // dotyk: stránka se odemkne tolik s před koncem animace textu (expo.out je tou dobou už na místě)
    ease: 'expo.out',
    claim: { duration: 1.3, stagger: 0.05, text: 0.45, hide: 0.35 },
    enter: { duration: 1.4, bar: 1.0, title: 0.12, stagger: 0.05, lead: 0.24, shift: '3rem' },
    reveal: { duration: 1.4, shift: '3rem', start: 'top 80%', cards: 0.4, stagger: 0.16, icons: 0.07 }
  };
  // Barvy okraje změřené z návrhu (u = 0 bílá, 1 tma #000609).
  const STOPS = [
    [0, 'fbfeff'], [0.04, 'f7fdff'], [0.08, 'ebfafc'], [0.12, 'daf4fe'], [0.15, 'c3e9fa'], [0.19, 'a2def5'],
    [0.23, '7cceec'], [0.27, '58bbe2'], [0.31, '38aad3'], [0.35, '2199c5'], [0.38, '0f89b7'], [0.42, '037ba9'],
    [0.46, '007097'], [0.5, '016489'], [0.54, '005978'], [0.58, '014e6b'], [0.62, '00465e'], [0.65, '003a4f'],
    [0.69, '013244'], [0.73, '012c3b'], [0.81, '031d27'], [0.88, '021117'], [0.92, '000d0f'], [1, '000609']
  ];
  const WHITE = [251, 254, 255];   // --color-white
  const BASE = [0, 6, 9];          // pozadí stránky #000609 (prosvítá pod okrajem)
  const TONE = [-18, -16, -14];    // --tone-light (233 238 241) minus bílá (251 254 255)
  const TONE_FADE = 0.15;          // tón bílé odezní do této části okraje

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = window.matchMedia('(max-width: 600px)');
  const touch = window.matchMedia('(pointer: coarse)');   // telefon a tablet
  const clamp01 = v => Math.max(0, Math.min(1, v));
  const smooth = t => t * t * (3 - 2 * t);
  const lerp = (a, b, t) => a + (b - a) * t;

  // Slova textu do samostatných prvků (make = obal slova, vrací [obal, prvek s textem]).
  // Slova ve zvýraznění dostanou přechod sama (background-clip: text nefunguje přes obaly).
  function splitWords(element, make) {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const nodes = [], words = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(node => {
      const gradient = node.parentElement.closest('.text-gradient');
      node.replaceWith(...node.textContent.split(/(\s+)/).filter(Boolean).map(part => {
        if (/^\s+$/.test(part)) return document.createTextNode(part);
        const [outer, inner] = make();
        inner.textContent = part;
        if (gradient) inner.classList.add('text-gradient');
        words.push(inner);
        return outer;
      }));
    });
    element.querySelectorAll('.text-gradient').forEach(node => { if (!words.includes(node)) node.classList.remove('text-gradient'); });
    return words;
  }

  // ── Karty spolupráce: tečky carouselu (telefon a tablet) ─────────────────────────
  const track = document.querySelector('[data-svc-steps]');
  const dots = [...document.querySelectorAll('[data-svc-dot]')];
  if (track && dots.length) {
    const steps = [...track.children];
    const offset = step => step.offsetLeft + (step.offsetWidth - track.clientWidth) / 2;   // karta na středu
    let dotFrame = 0, active = 0;
    const setDot = () => {
      dotFrame = 0;
      let index = 0;
      steps.forEach((step, i) => { if (Math.abs(offset(step) - track.scrollLeft) < Math.abs(offset(steps[index]) - track.scrollLeft)) index = i; });
      if (index === active) return;
      dots.forEach((dot, i) => dot.setAttribute('aria-current', String(i === index)));
      const row = dots[0].parentElement.style;
      row.setProperty('--dot-from', active);
      row.setProperty('--dot-i', active = index);
    };
    track.addEventListener('scroll', () => { if (!dotFrame) dotFrame = requestAnimationFrame(setDot); }, { passive: true });
    dots.forEach((dot, i) => dot.addEventListener('click', () => {
      track.scrollTo({ left: offset(steps[i]), behavior: reduced.matches ? 'auto' : 'smooth' });
    }));
    new ResizeObserver(setDot).observe(track);   // hned a pak při změně mřížky na řadu (otočení tabletu)
  }

  const media = document.querySelector('[data-svc-media]');
  if (reduced.matches) { media?.querySelector('video')?.pause(); html.classList.remove('svc-live', 'svc-entering'); return; }   // statický vzhled
  gsap.defaults({ ease: CONFIG.ease });

  // ── Nástup hero (pořadí a časy jako enterHero na homepage) ────────────────
  const section = document.querySelector('[data-svc-intro]');
  const live = Boolean(section) && html.classList.contains('svc-live');
  const rising = live && touch.matches;   // telefon a tablet; platí do konce stránky
  if (rising) html.classList.add('svc-rise');
  const hero = section?.querySelector('[data-svc-hero]');
  const titleWords = [];
  const heroWords = live ? [...hero.querySelectorAll('[data-svc-enter]')].flatMap(node => splitWords(node, () => {
    const word = document.createElement('span');
    word.className = 'svc-w';
    if (node.tagName !== 'H1') return [word, word];
    const mask = document.createElement('span');   // nadpis: slovo vyjíždí z masky (jako text o AI)
    mask.className = 'seq-word';
    mask.append(word);
    titleWords.push(word);
    return [mask, word];
  })) : [];
  // Interpunkce hned za zvýrazněným slovem („tvář,“ „život.“) jde do jeho masky: samostatná
  // maska je vložený blok a mohla by se zalomit na další řádek.
  if (live) hero.querySelectorAll('h1 .seq-word').forEach(mask => {
    const prev = mask.previousSibling;
    const host = prev?.nodeType === 1 && (prev.matches('.seq-word') ? prev : prev.querySelector('.seq-word:last-child'));
    if (host) { host.append(...mask.childNodes); mask.remove(); }
  });
  const bar = document.querySelector('[data-site-bar]');
  function enterHero() {
    if (window.scrollY < window.innerHeight / 2 && document.visibilityState === 'visible') {
      const { duration, bar: barTime, title, stagger, lead, shift } = CONFIG.enter;
      const text = hero.querySelector('p[data-svc-enter]');
      const done = 'transform,opacity,visibility';
      const timeline = gsap.timeline()
        .from(bar, { yPercent: -100, autoAlpha: 0, duration: barTime, clearProps: done }, 0)
        .from(titleWords, { yPercent: 135, duration, stagger, clearProps: 'transform' }, title);
      if (text) timeline.from(text, { y: shift, autoAlpha: 0, duration, clearProps: done }, lead);   // perex nemusí být
    }
    html.classList.remove('svc-entering');   // ve stejné úloze: skryté prvky neproblikne
  }
  if (window.DanekNavigation?.arriving) window.addEventListener('danek:navigation-reveal', enterHero, { once: true });
  else enterHero();

  // ── Spolupráce a technologie: nadpis, pak položky po jedné ─────────────────
  function revealGroup(trigger, heading, items, at, stagger) {
    if (!trigger || !heading) return;
    const { duration, shift, start } = CONFIG.reveal;
    gsap.set([heading, ...items], { y: shift, autoAlpha: 0 });
    gsap.timeline({ scrollTrigger: { trigger, start, once: true } })
      .to(heading, { y: 0, autoAlpha: 1, duration, clearProps: 'transform' }, 0)
      .to(items, { y: 0, autoAlpha: 1, duration, stagger, clearProps: 'transform' }, at);
  }
  const stepsSection = document.querySelector('.svc-steps-section');
  revealGroup(stepsSection, stepsSection?.querySelector('.svc-heading'),
    [...(track?.children || []), ...stepsSection?.querySelectorAll('.svc-dots') || []], CONFIG.reveal.cards, CONFIG.reveal.stagger);
  const toolsSection = document.querySelector('.svc-tools-section');
  revealGroup(toolsSection, toolsSection?.querySelector('.svc-tools__title'),
    [...toolsSection?.querySelectorAll('.svc-tools > li') || []], CONFIG.reveal.cards, CONFIG.reveal.icons);

  // ── Přechod gradientem ───────────────────────────────────────────────────
  if (!live) { html.classList.remove('svc-live'); return; }
  const stage = section.querySelector('[data-svc-stage]');
  const claimBox = section.querySelector('.svc-claim');
  const claimTitle = section.querySelector('[data-svc-claim-title]');
  const claimText = section.querySelector('[data-svc-claim-text]');

  const canvas = document.createElement('canvas');
  canvas.className = 'svc-intro__canvas';
  canvas.setAttribute('aria-hidden', 'true');
  let riseBox = null;
  if (rising) {   // připnuté okno přes celou obrazovku, zvon v něm vyjíždí zespodu
    riseBox = document.createElement('div');
    riseBox.className = 'svc-intro__rise';
    riseBox.setAttribute('aria-hidden', 'true');
    riseBox.append(canvas);
  }
  stage.prepend(riseBox || canvas);
  const context = canvas.getContext('2d');

  // Tabulka barev okraje: barva a průhlednost tak, aby složení přes pozadí stránky dalo
  // barvu z návrhu; tmavá polovina je průhledná (tma = skutečné pozadí). LUM = jas výsledku,
  // průhlednost tabulky = tma okraje.
  const LUT = new Uint8ClampedArray(256 * 4), LUM = new Float32Array(256);
  const LUT32 = new Uint32Array(LUT.buffer);
  {
    const stops = STOPS.map(([u, hex]) => [u, [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16))]);
    for (let i = 0; i < 256; i++) {
      const u = i / 255;
      let k = 1;
      while (k < stops.length - 1 && stops[k][0] < u) k++;
      const [u0, c0] = stops[k - 1], [u1, c1] = stops[k];
      const f = clamp01((u - u0) / (u1 - u0));
      const color = c0.map((v, c) => v + (c1[c] - v) * f);
      const alpha = u <= 0.5 ? 1 : 1 - smooth((u - 0.5) / 0.5);
      if (rising) {   // leží nad bílým hero i jeho textem: nejmenší krytí, které přes bílou dá barvu z návrhu (tma kryje úplně)
        const cover = Math.max(...color.map((v, c) => (WHITE[c] - v) / WHITE[c]));
        for (let c = 0; c < 3; c++) LUT[i * 4 + c] = cover > 0.004 ? (color[c] - (1 - cover) * WHITE[c]) / cover : WHITE[c];
        LUT[i * 4 + 3] = i === 255 ? 255 : Math.round(cover * 255);
      } else {
        for (let c = 0; c < 3; c++) LUT[i * 4 + c] = alpha > 0.004 ? (color[c] - (1 - alpha) * BASE[c]) / alpha : 0;
        LUT[i * 4 + 3] = Math.round(alpha * 255);
      }
      LUM[i] = (0.2126 * color[0] + 0.7152 * color[1] + 0.0722 * color[2]) / 255;
    }
  }

  // Rozměry scény a tvar zvonu (v px scény; y od horní hrany scény).
  let W = 1, H = 1, K = 1, scale = 1, image = null, data32 = null, toneT = null, white32 = null;
  let from = null, to = null, flank = 0, apex0 = 0, apex1 = 0;
  let sigma = 1, drop = 0, band = 1, apex = 0, lastP = -1;
  const slant = rising ? 0 : 1;   // šíře okraje kolmo na něj; obrázek, který se roztahuje, ji má svisle (jinak by zvonu narostly rohy)
  let ink = [], words = [], mediaBox = null;

  function shapeAt(p) {
    const m = smooth(p);
    sigma = lerp(from.sigma, to.sigma, m) * W;
    drop = lerp(from.drop, to.drop, m) * H;
    band = lerp(from.edge, to.edge, m) * H;
    apex = lerp(apex0, apex1, p);   // osa okraje uprostřed; posun rovnoměrně se scrollem
  }
  // u (0 bílá → 1 tma) bez ořezu: kolmá vzdálenost od osy okraje / šíře okraje.
  function raw(x, y) {
    const dx = x - W / 2, g = Math.exp(-0.5 * (dx / sigma) ** 2);
    const slope = drop * g * dx / (sigma * sigma);
    return 0.5 + (y - apex - drop * (1 - g)) / (Math.sqrt(1 + slant * slope * slope) * band * (1 + flank * (1 - g)));
  }

  function draw() {
    const cw = canvas.width, ch = canvas.height, data = image.data;
    for (let px = 0; px < cw; px++) {
      const x = (px + 0.5) / scale, dx = x - W / 2, g = Math.exp(-0.5 * (dx / sigma) ** 2);
      const yb = apex + drop * (1 - g), slope = drop * g * dx / (sigma * sigma);
      const k = 1 / (Math.sqrt(1 + slope * slope) * band * (1 + flank * (1 - g)));
      // Nad okrajem bílá s tóny, pod ním průhledno; počítá se jen pás okraje.
      const top = Math.max(0, Math.min(ch, Math.floor((yb - 0.5 / k) * scale - 0.5)));
      const bottom = Math.max(top, Math.min(ch, Math.ceil((yb + 0.5 / k) * scale + 0.5)));
      let o = px;
      for (let py = 0; py < top; py++, o += cw) data32[o] = white32[o];
      for (let py = top; py < bottom; py++, o += cw) {
        const u = clamp01(0.5 + ((py + 0.5) / scale - yb) * k);
        const i = (u * 255 + 0.5) | 0;
        const t = u < TONE_FADE ? toneT[o] * (1 - u / TONE_FADE) : 0;
        if (t > 0.002) {
          const b = o * 4;
          data[b] = LUT[i * 4] + TONE[0] * t; data[b + 1] = LUT[i * 4 + 1] + TONE[1] * t;
          data[b + 2] = LUT[i * 4 + 2] + TONE[2] * t; data[b + 3] = 255;
        } else data32[o] = LUT32[i];
      }
      for (let py = bottom; py < ch; py++, o += cw) data32[o] = 0;
    }
    context.putImageData(image, 0, 0);
  }

  // Text hero mizí po slovech: maska je lineární přechod kolmo na okraj (tvar okraje je
  // v rozsahu slova prakticky rovný). Mizí v první půlce tmavnutí okraje (u 0,5 → 0,75),
  // aby světlý perex ani barevné slovo nezůstaly vidět nad tmou.
  const TEXT_END = 0.75;
  const MASK_U = [0.5, 0.5625, 0.625, 0.6875, 0.75];
  const textAlpha = u => (u <= 0.5 ? 1 : u >= TEXT_END ? 0 : 1 - smooth((u - 0.5) / (TEXT_END - 0.5)));
  function maskWords() {
    let visible = false;
    words.forEach(word => {
      const cx = word.x + word.w / 2, cy = word.y + word.h / 2;
      const u = raw(cx, cy);
      const gx = (raw(cx + 6, cy) - raw(cx - 6, cy)) / 12, gy = (raw(cx, cy + 6) - raw(cx, cy - 6)) / 12;
      const reach = Math.abs(gx) * word.w / 2 + Math.abs(gy) * word.h / 2;   // rozptyl u přes slovo
      let state;
      if (u + reach <= 0.5) state = '';
      else if (u - reach >= TEXT_END) state = 'off';
      else {
        const n = Math.hypot(gx, gy) || 1e-6;
        const angle = Math.atan2(gx, -gy) * 180 / Math.PI;
        state = `linear-gradient(${angle.toFixed(1)}deg, ${MASK_U.map(stop =>
          `rgb(0 0 0 / ${textAlpha(stop).toFixed(3)}) calc(50% + ${((stop - u) / n).toFixed(1)}px)`).join(', ')})`;
      }
      if (state !== 'off') visible = true;
      if (state === word.state) return;
      word.state = state;
      word.node.style.visibility = state === 'off' ? 'hidden' : '';
      const mask = state === 'off' ? '' : state;
      word.node.style.webkitMaskImage = mask;
      word.node.style.maskImage = mask;
    });
    if (maskMedia()) visible = true;
    put('hero', visible, v => { hero.style.visibility = v ? '' : 'hidden'; });
  }
  // Video je velké a okraj přes jeho šířku zakřivený: maska po svislých pruzích (~16 px),
  // v každém svislý přechod přesně podle okraje v jeho středu (u je ve svislém směru lineární).
  function maskMedia() {
    if (!mediaBox) return false;
    const { x, y, w, h } = mediaBox, n = Math.max(8, Math.min(64, Math.round(w / 16)));
    let above = 0, below = 0;
    const layers = [];
    for (let i = 0; i < n; i++) {
      const left = Math.round(i * w / n), width = Math.round((i + 1) * w / n) - left, cx = x + left + width / 2;
      const u0 = raw(cx, y), k = raw(cx, y + 1) - u0;   // u na horní hraně videa a jeho přírůstek na 1 px
      if (u0 + k * h <= 0.5) above++;
      else if (u0 >= TEXT_END) below++;
      layers.push(`linear-gradient(${MASK_U.map(stop => `rgb(0 0 0 / ${textAlpha(stop).toFixed(3)}) ${((stop - u0) / k).toFixed(1)}px`).join(', ')}) ${left}px 0 / ${width}px 100% no-repeat`);
    }
    const state = above === n ? '' : below === n ? 'off' : layers.join(', ');
    if (state !== mediaBox.state) {
      mediaBox.state = state;
      media.style.visibility = state === 'off' ? 'hidden' : '';
      const mask = state === 'off' ? '' : state;
      media.style.webkitMask = mask;
      media.style.mask = mask;
    }
    return state !== 'off';
  }

  // ── Telefon a tablet: zvon jako hotový obrázek ────────────────────────────
  // Plátno = zvon a pod ním tma vysoká jako obrazovka. Souřadnice kresby začínají jeho horní hranou, takže raw() platí i tady.
  let depth = 0, stretch = 1, risen = '';
  function paintRise() {
    const shape = H > W ? CONFIG.rise.portrait : CONFIG.rise.landscape;
    if (risen === `${W}x${H}`) return;
    risen = `${W}x${H}`;
    ({ flank, stretch } = shape);
    sigma = shape.sigma * W; drop = shape.drop * H; band = shape.edge * H; apex = band / 2;
    depth = 0;   // kam až sahá barva v části, která je po roztažení ještě vidět
    for (let i = 0; i <= 32; i++) {
      const x = W / 2 + W / 2 / stretch * i / 32, y = raw(x, 0);
      depth = Math.max(depth, (1 - y) / (raw(x, 1) - y));
    }
    depth = Math.ceil(depth) + 2;
    const s = CONFIG.rise.resolution, cw = canvas.width = Math.ceil(W * s), ch = canvas.height = Math.ceil((depth + H) * s);
    canvas.style.height = `${ch / s}px`;
    const picture = context.createImageData(cw, ch), pixels = new Uint32Array(picture.data.buffer);
    for (let px = 0; px < cw; px++) {
      const u0 = raw((px + 0.5) / s, 0), k = raw((px + 0.5) / s, 1) - u0;   // ve svislém směru je u lineární
      for (let py = 0, o = px; py < ch; py++, o += cw) pixels[o] = LUT32[(clamp01(u0 + k * (py + 0.5) / s) * 255 + 0.5) | 0];
    }
    context.putImageData(picture, 0, 0);
  }
  const follow = { p: 0 };
  const riseTo = rising && gsap.quickTo(follow, 'p', { duration: CONFIG.rise.follow, ease: 'power2.out', onUpdate: placeRise });
  function placeRise() {
    const t = Math.min(1, follow.p / CONFIG.rise.gone), y = lerp(H, -depth, t), sx = lerp(1, stretch, smooth(t));
    canvas.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0) scaleX(${sx.toFixed(4)})`;
    inkBar((px, py) => raw(W / 2 + (px - W / 2) / sx, py - y));
  }

  // Header se nad bílou invertuje (tmavé logo, zvuk a menu), každý prvek podle barvy pod ním.
  function inkBar(shade) {
    ink.forEach(({ key, x, y }) => {
      const lum = LUM[Math.round(clamp01(shade(x, y)) * 255)];
      put(`ink-${key}`, smooth(clamp01((lum - 0.25) / 0.25)).toFixed(3), v => bar.style.setProperty(`--svc-ink-${key}`, v));
    });
  }

  const written = new Map();
  const put = (key, value, apply) => { if (written.get(key) !== value) { written.set(key, value); apply(value); } };

  function measure() {
    W = (riseBox || stage).clientWidth || window.innerWidth;
    H = (riseBox || stage).clientHeight || window.innerHeight;
    // Středy prvků headeru (bez transformací) pro jejich přebarvení.
    const barY = bar ? bar.offsetHeight / 2 : 0;
    ink = [['l', '.site-sound'], ['c', '.site-bar__home'], ['r', '.site-menu-toggle']]
      .map(([key, selector]) => {
        const node = bar?.querySelector(selector);
        return node && { key, x: node.offsetLeft + node.offsetWidth / 2, y: barY };
      }).filter(Boolean);
    written.clear();
    lastP = -1;
    if (rising) { paintRise(); if (locked) setLock(); return; }   // po otočení má i zamčená stránka novou výšku
    K = mobile.matches ? CONFIG.scroll.mobileScale : 1;
    const shape = H > W ? CONFIG.shape.portrait : CONFIG.shape.landscape;
    ({ from, to, flank } = shape);
    // Start: špička okraje vykukuje nad spodní hranou. Konec: celý okraj nad horní hranou
    // (největší hloubka okraje přes šířku scény, včetně šikmých boků).
    apex0 = H * (1 - CONFIG.peek) + from.edge * H / 2;
    let depth = 0;
    for (let i = 0; i <= 32; i++) {
      const dx = W / 2 * i / 32, s = to.sigma * W, d = to.drop * H, g = Math.exp(-0.5 * (dx / s) ** 2);
      const slope = d * g * dx / (s * s);
      depth = Math.max(depth, d * (1 - g) + to.edge * H * (1 + flank * (1 - g)) / 2 * Math.sqrt(1 + slope * slope));
    }
    apex1 = -depth - 2;
    section.style.setProperty('--svc-screens', ((CONFIG.scroll.sweep + CONFIG.scroll.hold) * K).toFixed(4));

    // Canvas a tóny bílé (počítá se jednou na velikost scény).
    scale = mobile.matches ? CONFIG.resolution.mobile : CONFIG.resolution.desktop;
    const cw = Math.max(2, Math.ceil(W * scale)), ch = Math.max(2, Math.ceil(H * scale));
    if (canvas.width !== cw || canvas.height !== ch || !image) {
      canvas.width = cw; canvas.height = ch;
      image = context.createImageData(cw, ch);
      data32 = new Uint32Array(image.data.buffer);
    }
    const pixel = new Uint8ClampedArray(4), pixel32 = new Uint32Array(pixel.buffer);
    toneT = new Float32Array(cw * ch);
    white32 = new Uint32Array(cw * ch);
    for (let py = 0; py < ch; py++) {
      for (let px = 0; px < cw; px++) {
        const x = (px + 0.5) / cw, y = (py + 0.5) / ch;
        let t = 0;
        CONFIG.tones.forEach(spot => { t += spot.a * smooth(clamp01(1 - Math.hypot((x - spot.x) / spot.rx, (y - spot.y) / spot.ry))); });
        t = Math.min(1, t);
        for (let c = 0; c < 3; c++) pixel[c] = LUT[c] + TONE[c] * t;
        pixel[3] = 255;
        toneT[py * cw + px] = t;
        white32[py * cw + px] = pixel32[0];
      }
    }

    // Slova hero v souřadnicích scény: součet offsetů až ke scéně (nezávisí na transformacích
    // nástupu; během nástupu je offsetParent slova nadpis/perex, potom až hero).
    words = heroWords.map(node => {
      let x = 0, y = 0;
      for (let n = node; n && n !== stage; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
      return { node, state: undefined, x, y, w: node.offsetWidth, h: node.offsetHeight };
    });
    words.forEach(word => { word.node.style.visibility = ''; word.node.style.webkitMaskImage = ''; word.node.style.maskImage = ''; });
    if (media) {
      let x = 0, y = 0;
      for (let n = media; n && n !== stage; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
      mediaBox = { x, y, w: media.offsetWidth, h: media.offsetHeight, state: undefined };
      media.style.visibility = ''; media.style.webkitMask = ''; media.style.mask = '';
    }
  }

  // ── Text o AI (GSAP): slova z masek, pak odstavec; schování rychle a bez obrácení ──
  const claimWords = splitWords(claimTitle, () => {
    const mask = document.createElement('span');
    mask.className = 'seq-word';
    const inner = document.createElement('span');
    inner.className = 'seq-word__inner';
    mask.append(inner);
    return [mask, inner];
  });
  gsap.set(claimWords, { y: 0, yPercent: 135 });
  gsap.set(claimText, { y: CONFIG.enter.shift, autoAlpha: 0 });
  gsap.set(claimBox, { autoAlpha: 0 });
  section.classList.add('is-ready');
  let claimOn = false, claimTimeline = null, claimHide = null;
  // Dotyk: dokud se text o AI celý neobjeví, stránka za ním končí (main uříznuté na konci této sekce, patička skrytá) – prst i jeho
  // setrvačnost se zastaví samy, bez cukání. Polohy sekcí pod ním se nemění. Při běžném otevření stránky se zamkne hned
  // (přepočet rozložení až při prvním tahu by scroll zadrhl), po návratu nebo obnovení až dotykem, aby zůstala obnovená pozice.
  const main = section.parentElement;
  let locked = false, unlockTimer = 0;
  const setLock = () => main.style.setProperty('--svc-lock', `${section.offsetTop + section.offsetHeight - main.offsetTop}px`);
  function lockPage() {
    if (locked || claimOn || !rising || window.scrollY > section.offsetTop + section.offsetHeight - window.innerHeight) return;
    locked = true;
    setLock();
    html.classList.add('svc-locked');
  }
  function unlockPage() {
    clearTimeout(unlockTimer);
    if (!locked) return;
    locked = false;
    html.classList.remove('svc-locked');
  }
  function showClaim(instant) {
    claimOn = true;
    section.classList.add('is-claim');
    clearTimeout(unlockTimer);
    unlockTimer = setTimeout(unlockPage, 4000);   // pojistka, kdyby animace neproběhla
    claimHide?.kill();
    claimTimeline?.kill();
    const { duration, stagger, text } = CONFIG.claim;
    gsap.set(claimBox, { autoAlpha: 1 });
    claimTimeline = gsap.timeline()
      .fromTo(claimWords, { yPercent: 135 }, { yPercent: 0, duration, stagger }, 0)
      .fromTo(claimText, { y: CONFIG.enter.shift, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration }, text);
    claimTimeline.call(unlockPage, null, Math.max(0, claimTimeline.duration() - CONFIG.settled));
    if (instant) { claimTimeline.progress(1); unlockPage(); }
  }
  function hideClaim() {
    claimOn = false;
    section.classList.remove('is-claim');
    clearTimeout(unlockTimer);
    lockPage();
    claimTimeline?.kill();
    claimTimeline = null;
    claimHide = gsap.to(claimBox, { autoAlpha: 0, duration: CONFIG.claim.hide, ease: 'power3.out' });
  }

  // ── Podmíněný scroll během odhalení textu ────────────────────────────────
  // Nahoru jde vždy; dolů jen do bodu gateY. Drží se jen po vlastním scrollu uživatele
  // (ne po skoku na kotvu, obnovení pozice historií apod.).
  let gateY = null, gateTimer = 0, lastInput = -1e9;
  const holdScroll = (y, time) => {
    gateY = y;
    clearTimeout(gateTimer);
    gateTimer = setTimeout(releaseScroll, time);
  };
  const releaseScroll = () => { gateY = null; clearTimeout(gateTimer); };
  const atGate = () => gateY !== null && window.scrollY >= gateY - 2;
  const input = () => { lastInput = performance.now(); };
  document.addEventListener('touchstart', lockPage, { passive: true });
  // Klávesnice u tabletu: Tab vede fokus až za text o AI (services-portfolio.js), stránka tam nesmí končit.
  document.addEventListener('keydown', event => { if (event.key === 'Tab') unlockPage(); }, true);
  const DOWN_KEYS = new Set(['ArrowDown', 'PageDown', 'End', ' ', 'Spacebar']);
  document.addEventListener('wheel', event => { input(); if (event.deltaY > 0 && atGate()) event.preventDefault(); }, { passive: false, capture: true });
  document.addEventListener('keydown', event => {
    if (event.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
    input();
    if (atGate() && DOWN_KEYS.has(event.key) && !(event.key === ' ' && event.shiftKey)) event.preventDefault();
  }, true);
  let touchY = 0;
  document.addEventListener('touchstart', event => { input(); touchY = event.touches[0]?.clientY ?? 0; }, { passive: true });
  // Na dotyku drží lockPage: posluchač, který smí scroll zastavit, by na telefonu brzdil každý tah prstem.
  document.addEventListener('touchmove', event => {
    input();
    if (rising) return;
    const y = event.touches[0]?.clientY ?? touchY;
    if (y < touchY && atGate()) event.preventDefault();
    touchY = y;
  }, { passive: rising });
  // Odkaz na kotvu téže stránky (např. Kontaktovat) bránu hned otevře.
  document.addEventListener('click', event => {
    const link = event.target.closest?.('a[href*="#"]');
    if (link && link.pathname === location.pathname) { unlockPage(); releaseScroll(); lastInput = -1e9; }
  }, true);
  window.addEventListener('scroll', () => {
    if (gateY !== null && window.scrollY > gateY + 1) window.scrollTo({ top: gateY, behavior: 'instant' });
  }, { passive: true });

  const start = performance.now();
  function updateClaim(p, direction, trigger) {
    const held = gateY !== null && window.scrollY >= gateY - 2;   // návrat k bráně není scroll nahoru
    const { claimAt, hideAt } = rising ? CONFIG.rise : { claimAt: CONFIG.claimAt, hideAt: CONFIG.claimAt - 0.2 };
    if (claimOn && (p < hideAt || (direction < 0 && !held && !rising))) { hideClaim(); releaseScroll(); return; }
    if (claimOn || p < claimAt - 0.004 || direction < 0) return;
    const user = performance.now() - lastInput < 1200;   // včetně dojezdu plynulého scrollu
    // Příchod na stránku už za přechodem (obnovená pozice): text je rovnou hotový.
    showClaim(!user && performance.now() - start < 2500);
    const gate = Math.ceil(trigger.start + claimAt * CONFIG.scroll.sweep * K * H);
    if (user && !rising && window.scrollY <= gate + 40) holdScroll(gate, CONFIG.release);
  }

  // ── Vykreslení podle scrollu (ScrollTrigger; zapisuje se jen změna) ───────
  function render(self) {
    let p = clamp01(rising ? (self.scroll() - self.start) / H : self.progress * (CONFIG.scroll.sweep + CONFIG.scroll.hold) / CONFIG.scroll.sweep);
    // Přiblížení dvěma prsty: posouvání po zvětšené animaci mění i scroll – přechod přitom nezačne, dokud uživatel opravdu neodjede dolů.
    if (window.visualViewport?.scale > 1.02 && lastP <= 0.02 && p < 0.9) p = 0;
    if (p !== lastP) {
      const first = lastP < 0;   // po načtení a změně velikosti rovnou na místo
      lastP = p;
      if (rising) {
        if (first) { follow.p = p; placeRise(); riseTo(p, p); } else riseTo(p);
      } else {
        shapeAt(p);
        draw();
        maskWords();
        inkBar(raw);
      }
    }
    updateClaim(p, self.direction, self);
  }
  ScrollTrigger.addEventListener('refreshInit', measure);
  measure();
  const trigger = ScrollTrigger.create({ trigger: section, start: 'top top', end: 'bottom bottom', onUpdate: render, onRefresh: render });
  if (performance.getEntriesByType('navigation')[0]?.type === 'navigate' && !location.hash) lockPage();
  window.visualViewport?.addEventListener('resize', () => { if (window.visualViewport.scale <= 1.02 && lastP === 0) render(trigger); });   // po oddálení převezme skutečnou polohu
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
  mobile.addEventListener('change', () => ScrollTrigger.refresh());
})();

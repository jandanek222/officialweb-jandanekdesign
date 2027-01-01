/* Všechny práce: oblouk karet (projekty.html, prace.css). Každá práce je v kruhu jen jednou.
   Karta nahoře je největší, k bokům se karty zmenšují a houstnou; na spodku (pod přechodem)
   karta přeskočí z jednoho konce oblouku na druhý. Nástup podle reference: karty se po jedné
   vynoří ze středu (zúžené) a letí na místo, oblouk se přitom rozpíná; pak se pomalu nonstop
   otáčí, jde táhnout myší / prstem se setrvačností a při tažení se karty natočí ve 3D
   (podle rychlosti). Název, obory a popis patří kartě nahoře. */
(() => {
  const ring = document.querySelector('[data-works-ring]');
  if (!ring) return;

  const P = 'images/projects/projects-';
  const CATALOG = [
    { title: 'Medusa', tags: ['Brand design', 'UX/UI design', 'AI vizualizace', 'Motion design'], url: '/medusa', logo: `${P}medusa-03.svg`, bg: '#ce2e99', media: [`${P}medusa-01.avif`, `${P}medusa-02.avif`],
      desc: 'Medusa je zahraniční značka zaměřená na prémiovou filtrovanou vodu pocházející z oblasti Havajských ostrovů.' },
    { title: 'Florián & partneři', tags: ['UX/UI design', 'Redesign'], url: '/florian', media: [1, 2, 3, 4].map(i => `${P}florian-0${i}.avif`),
      desc: 'Florián & partneři je česká realitní a finanční společnost, která se zaměřuje na prodej a nákup nemovitostí, zprostředkování hypoték, pojištění a investiční poradenství.' },
    { title: 'Výdejní-Automaty.com', tags: ['Brand design', 'UX/UI design', 'Redesign', 'Motion design'], url: '/vydejni-automaty', logo: 'images/projects/valogo.svg', bg: '#2a2d42', media: [1, 2, 3, 4, 5].map(i => `${P}va-0${i}.avif`),
      desc: 'Výdejní-Automaty.com je česká společnost specializující se na prodej, pronájem a servis výdejních a prodejních automatů.' },
    { title: 'THE OFF.', tags: ['Brand design', 'UX/UI design', 'AI vizualizace'], url: '/the-off', logo: `${P}theoff-01.svg`, bg: '#000000', media: [2, 3, 4, 5].map(i => `${P}theoff-0${i}.avif`),
      desc: 'THE OFF. je můj autorský koncept streetwear značky.' },
    { title: 'Tokio', tags: ['Motion design'], url: '/tokio', video: 'video/video0001.mp4',
      desc: 'Informační animace o Tokiu vznikla jako školní projekt.' },
    { title: 'Jwood Design', tags: ['Brand design', 'Redesign'], url: '/jwood-design', logo: `${P}jwood-05.svg`, bg: '#332f31', media: [1, 2, 3, 4].map(i => `${P}jwood-0${i}.avif`),
      desc: 'Tato nezávislá designová studie zkoumá možnosti vizuální identity značky Jwood Design z pohledu jejího vztahu k přírodnímu materiálu.' },
    { title: 'Babit', tags: ['UX/UI design'], url: '/babit', media: [1, 2, 3].map(i => `${P}babit-0${i}.avif`),
      desc: 'Komunitní péče Babit s.r.o. je registrované zdravotnické zařízení poskytující individuální péči porodní asistentky a podporu ženám v průběhu mateřství.' },
    { title: 'Hamé džem — Jahoda', tags: ['Brand design', 'Redesign', 'Ilustrace'], url: '/hame', media: [`${P}hame-01.avif`],
      desc: 'Tato nezávislá studie obalového designu představuje autorské pojetí etikety jahodového džemu značky Hamé.' },
    { title: 'Býci nesnáší červenou barvu?', tags: ['Motion design'], url: '/byci', video: 'video/video0002.mp4',
      desc: 'Proč se při představě býka každému vybaví červená látka? Touto otázkou začíná krátká informační animace.' },
    { title: 'ZD Autoservis', tags: ['Brand design', 'Redesign', 'AI vizualizace'], url: '/zd-autoservis', logo: `${P}zd-01.svg`, bg: '#0e0111', media: [2, 3, 4, 5].map(i => `${P}zd-0${i}.avif`),
      desc: 'Tato nezávislá designová studie představuje autorské pojetí vizuální identity společnosti Žák Autoservis, která později změnila svůj název na ZD Autoservis.' }
  ];

  const CONFIG = {
    arc: 1.92,          // konce oblouku (rad od vrcholu, 110°) – přeskok karty je skrytý pod přechodem
    // Velikost karet podle polohy: min = karta dole vůči kartě nahoře, focus = jak rychle se od vrcholu
    // zmenšují (víc = karta nahoře výrazně větší než sousední); compact = tablet a telefon.
    shape: { wide: { min: 0.4, focus: 3 }, compact: { min: 0.3, focus: 4 } },
    spread: 0.9,        // rozestupy podle velikosti^spread (< 1: zmenšené karty k bokům nesplývají)
    gap: 0.06,          // mezera mezi kartami nahoře (× šířka karty)
    show: 0.12,         // kolik kruhu pod středem je ještě vidět (× poloměr), zbytek zakryje přechod
    speed: -0.05,       // samovolné otáčení (rad/s, záporné = práce jdou popořadě)
    settle: 0.9,        // jak rychle se tempo po tažení vrací k samovolnému (1/s)
    follow: 22,         // jak těsně oblouk sleduje prst / myš (1/s) – vyhlazuje nerovnoměrné události
    tilt: { gain: 0.42, max: 1.05, ease: 9 },   // 3D natočení karet při tažení (rad na rad/s, strop, vyhlazení 1/s)
    intro: { delay: 0.25, stagger: 0.12, duration: 1.1, grow: 2.4, from: 0.35 },
    outro: { stagger: 0.09, duration: 0.6, hidden: 1.5 }   // odjezd při třídění: po jedné od krajů ke kartě nahoře (s); karty za úhlem hidden (rad, pod přechodem) hned
  };

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const html = document.documentElement;
  const head = document.querySelector('.works__head');
  const N = CATALOG.length;
  const TAU = Math.PI * 2;
  const expoOut = t => (t >= 1 ? 1 : 1 - 2 ** (-10 * t));
  const clamp01 = t => Math.min(1, Math.max(0, t));
  const smooth = t => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);   // odjezd: rychlý, ale bez trhnutí na začátku a konci
  const wrap = u => u - TAU * Math.round(u / TAU);   // do (−π, π]
  // Velikost podle polohy (u = úhel v pravidelném kruhu) a úhel na oblouku = integrál velikosti^spread
  // (tabulka), takže se menší karty k sobě přiblíží a rozestupy zůstanou úměrné velikosti.
  const compact = window.matchMedia('(max-width: 1400px)');
  const STEPS = 512;
  const table = new Float64Array(STEPS + 1);
  let shape = null, K = 1;
  const size = u => shape.min + (1 - shape.min) * ((1 + Math.cos(u)) / 2) ** shape.focus;
  function setShape() {
    const next = compact.matches ? CONFIG.shape.compact : CONFIG.shape.wide;
    if (next === shape) return;
    shape = next;
    const du = Math.PI / STEPS;
    for (let i = 1; i <= STEPS; i++) table[i] = table[i - 1] + (size((i - 1) * du) ** CONFIG.spread + size(i * du) ** CONFIG.spread) / 2 * du;
    K = CONFIG.arc / table[STEPS];
  }
  setShape();
  const F = x => {
    const p = x / Math.PI * STEPS, i = Math.min(STEPS - 1, Math.floor(p));
    return table[i] + (table[i + 1] - table[i]) * (p - i);
  };
  const place = u => Math.sign(u) * K * F(Math.abs(u));

  function makeCard(item) {
    const card = document.createElement('a');
    card.className = 'works-card';
    card.href = item.url;
    card.dataset.pageTransition = '';
    card.draggable = false;
    card.setAttribute('aria-label', item.title);
    let inner = '';
    if (item.logo) {
      card.classList.add('is-split');
      card.style.setProperty('--logo-bg', item.bg);
      inner = `<span class="works-card__logo"><img src="${item.logo}" alt="" draggable="false" decoding="async"></span>`;
    }
    inner += item.video
      ? `<video class="works-card__media" src="${item.video}#t=0.001" muted loop playsinline ${reduce ? '' : 'autoplay'} preload="metadata" disablepictureinpicture tabindex="-1"></video>`
      : `<img class="works-card__media" src="${item.media[0]}" alt="" draggable="false" decoding="async">`;
    card.innerHTML = inner;
    ring.append(card);
    return card;
  }

  // Kruh má vždy aspoň tolik míst jako všech prací, aby po třídění nezůstaly mezery: méně prací
  // se v kruhu opakuje (počet míst = násobek počtu prací). Nástup: nejdřív karta nahoře,
  // pak střídavě vpravo a vlevo k okrajům.
  let slots = [], leaving = [], pending = null, step = TAU / N, introEnd = 0, outEnd = 0, tOut = 0;
  let phi = 0;
  function build(list) {
    const n = list.length;
    const M = n * Math.ceil(N / n);
    step = TAU / M;
    slots = Array.from({ length: M }, (_, k) => ({ el: makeCard(list[k % n]), item: list[k % n], theta: k * step - phi, start: 0, p: 0 }));
    const order = slots.map((s, k) => k).sort((a, b) => Math.min(a, M - a) - Math.min(b, M - b) || a - b);
    order.forEach((k, i) => { slots[k].start = CONFIG.intro.delay + i * CONFIG.intro.stagger; });
    introEnd = reduce ? 0 : slots[order[M - 1]].start + CONFIG.intro.duration;
  }

  // Název, obory a popis karty nahoře; slova názvu vyjíždí z masek (rychle, pomalý dojezd).
  const title = document.querySelector('[data-works-title]');
  const tags = document.querySelector('[data-works-tags]');
  const desc = document.querySelector('[data-works-desc]');
  const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';
  function fill(item) {
    title.innerHTML = item.title.split(' ').map(word => `<span class="works__word"><span>${word}</span></span>`).join(' ');
    tags.innerHTML = item.tags.map(tag => `<li class="works__tag">${tag}</li>`).join('');
    desc.textContent = item.desc;
  }
  // Při změně karty nahoře texty nejdřív zmizí stejně, jak se objevily (slova zajedou zpět do masek,
  // obory a popis klesnou a vyprchají), jen rychleji; pak se objeví texty nové karty.
  const EASE_OUT = 'cubic-bezier(0.7, 0, 0.84, 0)';
  let current = CATALOG[0], swapping = 0;
  function show(item) {
    if (item === current) return;
    current = item;
    if (reduce) { fill(item); return; }
    const token = ++swapping;
    const out = [];
    title.querySelectorAll('.works__word > span').forEach((word, i) => out.push(word.animate(
      [{ transform: 'translateY(110%)' }], { duration: 380, delay: i * 30, easing: EASE_OUT, fill: 'forwards' })));
    [...tags.children, desc].forEach((node, i) => out.push(node.animate(
      [{ opacity: 0, transform: 'translateY(0.75rem)' }], { duration: 380, delay: i * 20, easing: EASE_OUT, fill: 'forwards' })));
    Promise.all(out.map(animation => animation.finished)).then(() => {
      if (token !== swapping) return;   // mezitím přišla další karta – ta texty vymění sama
      desc.getAnimations().forEach(animation => animation.cancel());
      fill(current);
      reveal();
    }, () => {});
  }
  // descDelay: popis může přijít později (nástup stránky: až po tlačítkách třídění).
  function reveal(delay = 0, descDelay = delay + 80 + tags.children.length * 40) {
    title.querySelectorAll('.works__word > span').forEach((word, i) => word.animate(
      [{ transform: 'translateY(110%)' }, { transform: 'none' }],
      { duration: 900, delay: delay + i * 50, easing: EASE, fill: 'backwards' }));
    [...tags.children, desc].forEach((node, i) => node.animate(
      [{ opacity: 0, transform: 'translateY(0.75rem)' }, { opacity: 1, transform: 'none' }],
      { duration: 900, delay: node === desc ? descDelay : delay + 80 + i * 40, easing: EASE, fill: 'backwards' }));
  }

  // Geometrie: poloměr tak, aby karty nahoře měly mezeru CONFIG.gap. Hlavička má výšku
  // nejvyšší ze všech prací, takže delší název ani víc štítků oblouk neposunou.
  let w = 0, h = 0, R = 0, cx = 0, cy = 0;
  function measure() {
    setShape();   // tablet / telefon mají výraznější rozdíl velikostí než PC
    head.style.minHeight = '';
    let tallest = 0;
    // Zobrazené texty se po měření vrátí jako tytéž prvky – jejich běžící animace (nástup, výměna) pokračují.
    const kept = [[...title.childNodes], [...tags.childNodes], desc.textContent];
    for (const item of CATALOG) { fill(item); tallest = Math.max(tallest, head.offsetHeight); }
    title.replaceChildren(...kept[0]);
    tags.replaceChildren(...kept[1]);
    desc.textContent = kept[2];
    head.style.minHeight = `${tallest}px`;
    w = slots[0].el.offsetWidth;
    h = slots[0].el.offsetHeight;
    R = (w * (1 + CONFIG.gap)) / (K * step);
    cx = ring.clientWidth / 2;
    cy = h * 0.6 + R;
    ring.style.setProperty('--works-ring-h', `${Math.round(cy + R * CONFIG.show)}px`);
  }

  // Otáčení, tažení se setrvačností a 3D natočení podle rychlosti tažení.
  let target = 0, velocity = 0, tilt = 0, base = reduce ? 0 : CONFIG.speed;
  let drag = null, moved = 0, t0 = performance.now(), last = t0;
  let front = null;   // karta nahoře – jen na ni jde kliknout

  ring.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, axis: event.pointerType === 'mouse' ? 'x' : null };
    target = phi;
    moved = 0;
    wake();
  });
  window.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x;
    if (!drag.axis) {   // dotyk: vodorovně = otáčení, svisle = scroll stránky
      if (Math.abs(dx) + Math.abs(event.clientY - drag.y) < 6) return;
      drag.axis = Math.abs(dx) > Math.abs(event.clientY - drag.y) ? 'x' : 'y';
      if (drag.axis === 'y') { drag = null; return; }
    }
    if (!ring.hasPointerCapture(drag.id)) { ring.setPointerCapture(drag.id); ring.classList.add('is-dragging'); }
    target += dx / (R * K);   // karta nahoře jede přesně s prstem
    moved += Math.abs(dx);
    drag.x = event.clientX; drag.y = event.clientY; drag.moved = event.timeStamp;
  });
  const release = event => {
    if (!drag || event.pointerId !== drag.id) return;
    if (event.timeStamp - (drag.moved || 0) > 90) velocity = 0;   // pustil po zastavení → bez setrvačnosti
    if (velocity && !reduce) base = Math.sign(velocity) * Math.abs(CONFIG.speed);
    drag = null;
    ring.classList.remove('is-dragging');
  };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  // Tažení není kliknutí na kartu a boční karty jdou jen táhnout (zachytí se dřív než přechod stránky).
  // Klávesnice (Enter, detail 0) otevře i boční kartu.
  ring.addEventListener('click', event => {
    if (moved > 6 || (event.detail && event.target.closest('.works-card') !== front?.el)) { event.preventDefault(); event.stopPropagation(); }
  }, true);

  // Kreslí jen viditelný oblouk ve viditelné záložce a ne pod navigací.
  let visible = true, frame = 0, started = false;   // kreslí se až od nástupu stránky (enter)
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; wake(); }).observe(ring);
  document.addEventListener('visibilitychange', wake);
  function wake() { if (!frame && started && visible && !document.hidden) { last = performance.now(); frame = requestAnimationFrame(tick); } }

  // Po odjezdu starých karet postaví kruh vybraného oboru a spustí jeho nástup.
  function swap() {
    leaving.forEach(card => card.el.remove());
    leaving = [];
    build(pending);
    pending = null;
    measure();
    t0 = performance.now();
    velocity = base = reduce ? 0 : CONFIG.speed;
  }

  function tick(now) {
    frame = 0;
    if (!visible || document.hidden) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    if (pending && (now - tOut) / 1000 >= outEnd) swap();
    const t = (now - t0) / 1000;
    const busy = leaving.length > 0 || t < introEnd;   // během odjezdu a nástupu kruh stojí
    if (drag) {
      const prev = phi;
      phi += (target - phi) * (1 - Math.exp(-dt * CONFIG.follow));
      velocity += ((phi - prev) / dt - velocity) * (1 - Math.exp(-dt * 12));
    } else if (!busy) {
      velocity += (base - velocity) * (1 - Math.exp(-dt * CONFIG.settle));
      phi += velocity * dt;
    }
    // Natočení jen od tažení / setrvačnosti, ne od samovolného otáčení.
    const want = reduce ? 0 : Math.max(-CONFIG.tilt.max, Math.min(CONFIG.tilt.max, (velocity - base) * CONFIG.tilt.gain));
    tilt += (want - tilt) * (1 - Math.exp(-dt * CONFIG.tilt.ease));
    // Během rychlého točení se název nepřepisuje každou chvíli – změní se, až se oblouk zklidní.
    const calm = Math.abs(velocity - base) < 0.35;
    if (!html.classList.contains('site-nav-covered')) render(t, calm, (now - tOut) / 1000);
    if (!reduce || busy || pending || drag || Math.abs(velocity) > 1e-4 || Math.abs(tilt) > 1e-3) frame = requestAnimationFrame(tick);
  }

  // Karta: p = 0 ve středu kruhu (zúžená), 1 na svém místě. Odjezd je nástup pozpátku (stejná křivka).
  function draw(card, p, opacity, scale) {
    const u = wrap(card.theta + phi);
    const a = place(u);
    const r = R * scale * p;
    const s = size(u);
    card.el.style.transform = `translate3d(${(cx + Math.sin(a) * r).toFixed(1)}px, ${(cy - Math.cos(a) * r).toFixed(1)}px, 0) rotate(${a.toFixed(4)}rad) scale(${(s * (0.08 + 0.92 * p)).toFixed(4)}, ${s.toFixed(4)}) perspective(${(w * 5).toFixed(0)}px) rotateY(${tilt.toFixed(4)}rad)`;
    card.el.style.opacity = opacity.toFixed(3);
    card.el.style.zIndex = Math.round((u + Math.PI) * 10);   // pevné pořadí: každá karta leží na své levé sousedce (mění se jen v přeskoku pod přechodem)
    return u;
  }

  function render(t, calm = true, tLeave = 0) {
    const { delay, duration, grow, from } = CONFIG.intro;
    for (const card of leaving) {
      const raw = clamp01((tLeave - card.start) / CONFIG.outro.duration);
      draw(card, card.p * (1 - smooth(raw)), card.o * clamp01((1 - raw) * 2), card.scale);
    }
    const scale = reduce ? 1 : from + (1 - from) * expoOut(Math.max(0, t - delay) / grow);
    let top = null, best = Infinity;
    for (const card of slots) {
      const raw = reduce ? 1 : clamp01((t - card.start) / duration);
      card.p = expoOut(raw);
      card.o = Math.min(1, raw * 6);
      card.scale = scale;
      const u = Math.abs(draw(card, card.p, card.o, scale));
      if (u < best) { best = u; top = card; }
    }
    if (top !== front) { front?.el.classList.remove('is-front'); top?.el.classList.add('is-front'); front = top; }
    if (calm && top) show(top.item);
  }

  // Třídění podle oboru: aktuální karty odjedou do středu kruhu (od krajů, karta nahoře poslední)
  // a karty oboru naletí stejně jako při načtení stránky.
  const filters = document.querySelectorAll('[data-works-filters] [data-filter]');
  filters.forEach(button => {
    const tag = button.dataset.filter;
    button.addEventListener('click', () => {
      if (button.getAttribute('aria-pressed') === 'true') return;
      filters.forEach(other => other.setAttribute('aria-pressed', String(other === button)));
      pending = CATALOG.filter(item => !tag || item.tags.includes(tag));
      if (slots.length) {
        const out = slots.sort((a, b) => Math.abs(wrap(b.theta + phi)) - Math.abs(wrap(a.theta + phi)));
        let k = 0;   // viditelné karty jedna po druhé (krajní první, karta nahoře poslední), skryté pod přechodem hned
        out.forEach(card => { card.start = Math.abs(place(wrap(card.theta + phi))) > CONFIG.outro.hidden ? 0 : k++ * CONFIG.outro.stagger; });
        leaving = leaving.concat(out);
        slots = [];
        tOut = performance.now();
        outEnd = reduce ? 0 : Math.max(0, k - 1) * CONFIG.outro.stagger + CONFIG.outro.duration;
      }
      if (reduce) { swap(); render(1); return; }
      wake();
    });
  });

  // Směrová výplň tlačítek třídění: jen myš, kruh z bodu vstupu / výstupu.
  const finePointer = window.matchMedia('(any-hover: hover) and (any-pointer: fine)');
  function origin(face, event) {
    const r = face.getBoundingClientRect();
    const x = Math.max(0, Math.min(r.width, event.clientX - r.left));
    const y = Math.max(0, Math.min(r.height, event.clientY - r.top));
    face.style.setProperty('--choice-x', `${x}px`);
    face.style.setProperty('--choice-y', `${y}px`);
    face.style.setProperty('--choice-diameter', `${Math.ceil(Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y)) * 2) + 2}px`);
  }
  filters.forEach(face => {
    face.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'mouse' || event.buttons || !finePointer.matches) return;
      origin(face, event);
      face.classList.add('is-hovered');
    }, { passive: true });
    face.addEventListener('pointerleave', event => {
      if (!face.classList.contains('is-hovered')) return;
      origin(face, event);
      face.classList.remove('is-hovered');
    }, { passive: true });
  });

  // Nástup stránky (jako hero homepage): header shora → tlačítka třídění po jednom → název po slovech,
  // obory a popis; karty letí podle CONFIG.intro. Do té doby prvky skrývá html.works-entering (projekty.html).
  // Příchod přechodem z jiné stránky začne, až odjedou modré pásy.
  function enter() {
    if (!reduce && document.visibilityState === 'visible') {
      const play = (nodes, from, delay, step = 0, duration = 1500) => nodes.forEach((node, i) => node.animate(
        [{ transform: from, opacity: 0 }, { transform: 'none', opacity: 1 }],
        { duration, delay: delay + i * step, easing: EASE, fill: 'backwards' }));
      play(document.querySelectorAll('[data-site-bar]'), 'translateY(-100%)', 0, 0, 1100);
      // Spolu s první kartou carouselu stejně jako tlačítka: slova názvu z masek → obory po jednom zdola →
      // tlačítka třídění po jednom → popis.
      const at = CONFIG.intro.delay * 1000, tagsAt = at + 200, buttonsAt = tagsAt + 200;
      play(title.querySelectorAll('.works__word > span'), 'translateY(110%)', at, 60);
      play([...tags.children], 'translateY(3rem)', tagsAt, 90);
      play(filters, 'translateY(3rem)', buttonsAt, 90);
      play([desc], 'translateY(3rem)', buttonsAt + filters.length * 90);
    }
    html.classList.remove('works-entering');   // ve stejné úloze: skryté prvky neproblikne
    t0 = last = performance.now();
    started = true;
    wake();
  }

  build(CATALOG);
  fill(current);   // slova názvu v maskách (measure zachová zobrazené prvky)
  measure();
  render(reduce ? 1 : 0);
  if (window.DanekNavigation?.arriving) window.addEventListener('danek:navigation-reveal', enter, { once: true });
  else enter();
  new ResizeObserver(() => { if (slots.length) { measure(); render((performance.now() - t0) / 1000); } }).observe(ring);
  document.fonts?.ready.then(() => { if (slots.length) { measure(); render((performance.now() - t0) / 1000); } });
})();

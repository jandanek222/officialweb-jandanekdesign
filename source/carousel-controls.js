(() => {
  'use strict';

  const carousel = document.querySelector('.project-carousel');
  if (!carousel) return;
  const viewport = carousel.querySelector('.carousel-viewport');
  const showcase = carousel.parentElement;
  const intro = showcase?.querySelector('.showcase-intro');
  const cards = Array.from(carousel.querySelectorAll('.carousel-card'));
  const logoPanels = cards.map(card => card.querySelector('.carousel-card__logo'));
  const status = carousel.querySelector('[data-carousel-status]');
  let order = cards.map((_, index) => index);
  const slots = [...order];
  let total = order.length;
  if (!viewport || total < 2) return;
  const filters = showcase?.querySelector('[data-carousel-filters]');
  const filterButtons = Array.from(filters?.querySelectorAll('[data-carousel-filter]') || []);
  const categoryKeys = new Map([
    ['Branding', 'branding'], ['Web design', 'web'], ['Motion design', 'motion'],
    ['Publication design', 'branding']
  ]);
  const projectFilters = cards.map(card => new Set((card.dataset.projectCategories || '')
    .split('|').map(category => categoryKeys.get(category.trim())).filter(Boolean)));
  let activeFilter = 'all', filterLabel = 'Všechno';

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const media = window.createPortfolioMedia?.(carousel, cards, reducedMotion);
  const title = intro?.querySelector('.showcase-title');
  const explore = intro?.querySelector('.showcase-button');
  explore?.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const href = explore.getAttribute('href');
    if (href && window.DanekNavigation?.go(href)) event.preventDefault();
  });
  for (const event of ['pointerenter', 'focus', 'touchstart']) {
    explore?.addEventListener(event, () => {
      const href = explore.getAttribute('href');
      if (href) window.DanekNavigation?.warm(href);
    }, { passive: true });
  }
  const categories = intro?.querySelector('.showcase-categories');
  let displayedIndex = -1;
  const clamp = (value, minimum, maximum) => Math.min(maximum, Math.max(minimum, value));
  const wrap = value => ((value % total) + total) % total;
  const shortest = value => wrap(value + total / 2) - total / 2;
  const visibleRadius = 2.85;
  const easeOut = window.DanekMotionCurve?.value || (p => 1 - (1 - p) ** 4);
  const frameInterval = 1000 / 60;
  const geometry = { width: 1, gap: 8, radius: 32, blurUnit: 1.7, scale: 1, perspective: 960, step: 1 };
  const cardState = cards.map(() => ({ visible: null, centered: null, active: null, styles: {} }));
  let measuredWidth = 0, measuredViewport = 0;
  let position = 0;
  let target = 0;
  let frame = 0;
  let nextRender = 0;
  let needsMeasure = true;
  let drag = null;
  let announcedIndex = 0;
  let lastCaptionPosition = 0;
  let entranceHandle = null;
  let entranceState = 'done', entranceStart = 0, entranceElapsed = 0;
  const centerDuration = 1350, fanStart = 900, fanDuration = 1600, fanStagger = 240;
  const entranceDuration = fanStart + fanStagger + fanDuration;
  const exitDuration = 1200;
  let entranceOrigin = 0, pendingFilter = null, motion = null;
  function lockEntrance(locked) {
    viewport.classList.toggle('is-entering', locked);
    viewport.setAttribute('aria-busy', String(locked));
    filterButtons.forEach(button => {
      if (locked) button.setAttribute('aria-disabled', 'true');
      else button.removeAttribute('aria-disabled');
    });
  }
  let gpu = window.createPortfolioRenderer?.(viewport, () => {
    gpu = null;
    media?.setOnChange(null);
    requestFrame();
  }) || null;
  if (gpu) media?.setOnChange(requestFrame);
  const backgrounds = logoPanels.map(panel => {
    const hex = panel?.getAttribute('style')?.match(/#([0-9a-f]{6})/i)?.[1] || '000609';
    return [0,2,4].map(start => parseInt(hex.slice(start,start+2),16)/255);
  });

  // Jediná společná křivka ve výsledných souřadnicích obrazovky.
  // Uprostřed je hladká parabola, po stranách plynule přechází v přímku.
  function bandHalfHeight(x) {
    const width = geometry.width;
    const transition = width * 0.75;
    const distance = Math.abs(x);
    const rise = distance <= transition
      ? 0.21 * distance * distance / (2 * transition)
      : 0.21 * (distance - transition / 2);
    return width * 0.715 + rise;
  }

  function bandSlope(x) {
    return 0.21 * clamp(x / (geometry.width * 0.75), -1, 1);
  }

  const uiStyles = new Map();
  function uiStyle(name, value) {
    if (!showcase || uiStyles.get(name) === value) return;
    uiStyles.set(name, value);
    showcase.style.setProperty(name, value);
  }

  function readUI() {
    return {
      introHeight: intro?.offsetHeight || 136,
      filtersHeight: filters?.offsetHeight || 64,
      width: Math.max(intro?.offsetWidth || 0, filters?.offsetWidth || 0)
    };
  }

  function placeUI(size) {
    const halfWidth = Math.min(size.width, measuredViewport) / 2;
    const rise = Math.max(0, bandHalfHeight(halfWidth) - bandHalfHeight(0));
    uiStyle('--showcase-intro-height', `${size.introHeight}px`);
    uiStyle('--carousel-filters-height', `${size.filtersHeight}px`);
    // Stejná mezera nad i pod pásem; široké filtry nesmí narazit do jeho boků.
    uiStyle('--carousel-ui-rise', `${rise.toFixed(3)}px`);
  }

  function measure() {
    const cardStyle = getComputedStyle(cards[0]);
    const width = parseFloat(cardStyle.width) || cards[0].offsetWidth;
    // column-gap se i u absolutní karty vrací jako použitá délka v px.
    // Tím JS sdílí skutečné měřítko rem z CSS, včetně UHD a zvětšení písma.
    const gap = parseFloat(cardStyle.columnGap) || 8;
    const scale = gap / 8;
    const viewportWidth = viewport.clientWidth || viewport.offsetWidth || width * 4.8;
    const ui = readUI();
    if (width > 0 && (width !== measuredWidth || viewportWidth !== measuredViewport || gap !== geometry.gap)) {
      measuredWidth = width; measuredViewport = viewportWidth;
      geometry.width = width;
      geometry.gap = gap;
      geometry.scale = scale;
      geometry.radius = 32 * scale;
      geometry.blurUnit = 1.7 * scale;
      geometry.perspective = width * 2.4;
      geometry.step = width + geometry.gap;
      geometry.curveStep = width / 16;
      // Jednotná výška podkladů se mění pouze při resize, nikoliv při tažení.
      let halfFrame = width * 0.75;
      for (let sample = 0; sample <= 285; sample++) {
        const pose = cardGeometry(sample / 100);
        const angle = -pose.angle * Math.PI / 180;
        for (let column = 0; column <= 12; column++) {
          const u = (column / 12 - 0.5) * width;
          const scale = geometry.perspective / (geometry.perspective - pose.z + u * Math.sin(angle));
          const x = pose.x + u * Math.cos(angle) * scale;
          halfFrame = Math.max(halfFrame, bandHalfHeight(x) / scale);
        }
      }
      geometry.clipHeight = Math.ceil(halfFrame * 2) + 8 * scale;
      const halfViewport = viewportWidth / 2;
      const frameHeight = Math.ceil(bandHalfHeight(halfViewport) * 2) + 32 * scale;
      geometry.frameHeight = frameHeight;
      const headroom = frameHeight / 2 - bandHalfHeight(0);
      viewport.style.setProperty('--card-frame-height', `${geometry.clipHeight}px`);
      viewport.style.setProperty('--carousel-height', `${frameHeight}px`);
      viewport.classList.add('is-band-ready');
      if (showcase) {
        showcase.style.setProperty('--carousel-headroom', `${headroom}px`);

      }
    }
    // Rozvinutí roste ze středu uvnitř původního plátna; žádné vyšší GPU buffery.
    geometry.entryRoom = 0;
    viewport.style.setProperty('--carousel-entry-room', '0px');
    gpu?.resize(viewportWidth, geometry.frameHeight);
    placeUI(ui);
    needsMeasure = false;
  }

  function bandOutline(pose, direction) {
    const { width, perspective, clipHeight, curveStep } = geometry;
    const angle = -direction * pose.angle * Math.PI / 180;
    const sine = Math.sin(angle), cosine = Math.cos(angle);
    const center = direction * pose.x;
    const projectX = u => center + u * cosine * perspective / (perspective - pose.z + u * sine);
    const left = projectX(-width / 2), right = projectX(width / 2);
    const radius = Math.min(geometry.radius, width * 0.08, (right - left) / 4);
    const first = left + radius, last = right - radius;
    const points = [];
    const point = (x, y) => {
      // Zpětná projekce společného obrysu do lokální roviny každé 3D karty.
      const delta = x - center;
      const u = delta * (perspective - pose.z) / (perspective * cosine - delta * sine);
      const scale = perspective / (perspective - pose.z + u * sine);
      points.push([u / width + 0.5, y / scale / clipHeight + 0.5]);
    };
    const corner = (ax, ay, bx, by, cx, cy) => {
      for (let step = 1; step <= 8; step++) {
        const t = step / 8, inverse = 1 - t;
        point(inverse * inverse * ax + 2 * inverse * t * bx + t * t * cx,
          inverse * inverse * ay + 2 * inverse * t * by + t * t * cy);
      }
    };
    // Přímé části obrysu potřebují jen koncové body; další vzorky mají
    // význam pouze ve středovém oblouku. Tvar ani návaznost se tím nemění.
    const curveStart = Math.max(first, -width * 0.75);
    const curveEnd = Math.min(last, width * 0.75);
    point(first, -bandHalfHeight(first));
    for (let x = Math.ceil(curveStart / curveStep) * curveStep; x <= curveEnd; x += curveStep) {
      if (x > first && x < last) point(x, -bandHalfHeight(x));
    }
    point(last, -bandHalfHeight(last));
    corner(last, -bandHalfHeight(last), right, -bandHalfHeight(last) - bandSlope(last) * radius,
      right, -bandHalfHeight(right) + radius);
    point(right, bandHalfHeight(right) - radius);
    corner(right, bandHalfHeight(right) - radius, right, bandHalfHeight(last) + bandSlope(last) * radius,
      last, bandHalfHeight(last));
    for (let x = Math.floor(curveEnd / curveStep) * curveStep; x >= curveStart; x -= curveStep) {
      if (x > first && x < last) point(x, bandHalfHeight(x));
    }
    point(first, bandHalfHeight(first));
    corner(first, bandHalfHeight(first), left, bandHalfHeight(first) - bandSlope(first) * radius,
      left, bandHalfHeight(left) - radius);
    point(left, -bandHalfHeight(left) + radius);
    corner(left, -bandHalfHeight(left) + radius, left, -bandHalfHeight(first) + bandSlope(first) * radius,
      first, -bandHalfHeight(first));
    return points;
  }

  function cardGeometry(distance) {
    const { width, gap, perspective } = geometry;
    const angle = Math.min(distance, 1) * 28
      + clamp(distance - 1, 0, 1) * 4
      + clamp(distance - 2, 0, 1) * 4;
    const radians = angle * Math.PI / 180;
    const sine = Math.sin(radians);
    const cosine = Math.cos(radians);
    let previous = null;
    let depth = 0;
    if (distance > 1) {
      previous = cardGeometry(distance - 1);
      // Pás je prohnutý dovnitř: krajní karty se přibližují k divákovi.
      // Horní i spodní hrana navazují přes mezeru na předchozí kartu.
      const scaleGrowthAcrossGap = gap * (previous.outerScale - previous.innerScale)
        / (previous.inner + previous.outer);
      const innerScale = previous.outerScale + scaleGrowthAcrossGap;
      depth = perspective * (1 - 1 / innerScale);
    }
    const z = width * sine / 2 + depth;
    const innerScale = perspective / (perspective - depth);
    const outerScale = perspective / (perspective - depth - width * sine);
    const inner = width * cosine / 2 * innerScale;
    const outer = width * cosine / 2 * outerScale;

    // Vzdálenější karta navazuje na skutečně promítnutý okraj předchozí.
    // Díky tomu zůstává mezera malá i při pohybu a karty se neprotínají.
    let x;
    if (distance <= 1) {
      // Dorovnat dvojici po stranách středu: 8 px v základním měřítku i při tažení.
      const oppositeCosine = Math.cos((1 - distance) * 28 * Math.PI / 180);
      const extraGap = width / 2 * (1 - (1 - distance) * cosine - distance * oppositeCosine);
      x = distance * (width * (1 + cosine) / 2 + gap - extraGap);
    } else {
      x = previous.x + previous.outer + gap + inner;
    }
    return { angle, x, z, inner, outer, innerScale, outerScale };
  }

  function centerLogo(panel, pose, direction, write = true) {
    const { width, perspective, clipHeight } = geometry;
    const angle = -direction * pose.angle * Math.PI / 180;
    const sine = Math.sin(angle), cosine = Math.cos(angle);
    const center = direction * pose.x;
    const projectX = u => center + u * cosine * perspective / (perspective - pose.z + u * sine);
    // Střed skutečně viditelné horní poloviny, po zakřivení a perspektivě.
    const x = (projectX(-width / 2) + projectX(width / 2)) / 2;
    const delta = x - center;
    const u = delta * (perspective - pose.z) / (perspective * cosine - delta * sine);
    const scale = perspective / (perspective - pose.z + u * sine);
    const y = -bandHalfHeight(x) / 2 / scale;
    if (write) {
      panel.style.setProperty('--logo-center-x', `${((u / width + 0.5) * 100).toFixed(4)}%`);
      panel.style.setProperty('--logo-center-y', `${((y / (clipHeight / 2) + 1) * 100).toFixed(4)}%`);
    }
    return [u / width + 0.5, y / clipHeight + 0.5];
  }

  // Stejná plynulá námraza v GPU i HTML, také během tažení.
  function frostStrength(distance) {
    const progress = clamp((distance - 1.15) / 0.85, 0, 1);
    return progress * progress * (3 - 2 * progress);
  }

  function entryAmount(distance) {
    if (entranceState === 'done') return 1;
    if (entranceState === 'waiting') return 0;
    const group = Math.min(2, Math.round(distance));
    const delay = group ? fanStart + (group - 1) * fanStagger : 0;
    // Odchod používá přesně stejnou dráhu pozpátku, v kratším čase.
    const timeline = entranceState === 'exiting'
      ? entranceDuration * (1 - clamp(entranceElapsed / exitDuration, 0, 1))
      : entranceElapsed;
    return easeOut(clamp((timeline - delay) / (group ? fanDuration : centerDuration), 0, 1));
  }

  function completeExit(interrupted = false) {
    // Nejdřív zmizí všechny staré karty. Teprve potom se změní množina projektů.
    entranceElapsed = exitDuration;
    if (!interrupted) render();
    entranceState = 'done'; motion = null;
    entranceHandle?.complete();
    lockEntrance(false);
    const pending = pendingFilter; pendingFilter = null;
    if (pending) commitFilter(...pending, !interrupted);
    else settle();
  }

  function completeEntrance() {
    position = target = entranceOrigin;
    entranceState = 'done'; motion = null;
    lockEntrance(false);
    entranceHandle?.complete();
    const pending = pendingFilter; pendingFilter = null;
    settle();
    if (pending) applyFilter(...pending);
  }

  function style(index, name, value) {
    const cached = cardState[index].styles;
    if (cached[name] === value) return;
    cached[name] = value;
    if (name.startsWith('--')) cards[index].style.setProperty(name, value);
    else cards[index].style[name] = value;
  }

  function render() {
    if (needsMeasure) measure();
    const paint = [];
    // Při rozvinutí zůstává vybraná karta a její titulek na místě.
    const current = order[wrap(Math.round(entranceState === 'running' || entranceState === 'exiting' ? entranceOrigin : position))];
    // Pět projektů v Motion designu musí u švu nejprve zmizet, až pak se přemístit.
    const radius = Math.min(visibleRadius, total / 2);
    const fadeStart = Math.min(2, radius * 0.8);
    if (current !== displayedIndex) {
      const project = cards[current].dataset;
      if (explore) {
        if (/^[a-z0-9-]+\.html$/.test(project.projectUrl)) {
          explore.setAttribute('href', project.projectUrl);
          explore.removeAttribute('aria-disabled');
        } else {
          explore.removeAttribute('href');
          explore.setAttribute('aria-disabled', 'true');
        }
      }
      if (title && categories && window.DanekMotion) {
        window.DanekMotion.changeCaption(title, categories, project, Math.sign(position - lastCaptionPosition) || 1);
      } else {
        if (title) title.textContent = project.projectTitle;
        if (categories) categories.textContent = project.projectCategories;
      }
      displayedIndex = current;
      // Výšku po změně textu přečte ResizeObserver, bez vynuceného layoutu uprostřed snímku.
      if (!('ResizeObserver' in window)) needsMeasure = true;
    }
    lastCaptionPosition = position;

    cards.forEach((card, index) => {
      const slot = slots[index];
      const offset = slot < 0 ? Infinity : shortest(slot - position);
      const distance = Math.abs(offset);
      const visible = slot >= 0 && distance < radius;
      const cached = cardState[index];
      if (cached.visible !== visible) {
        style(index, 'visibility', visible ? 'visible' : 'hidden');
        card.classList.toggle('is-visible', visible);
        media?.setVisible(index, visible);
        cached.visible = visible;
      }
      const centered = visible && distance < 0.000001;
      if (cached.centered !== centered) {
        card.classList.toggle('is-centered', centered);
        cached.centered = centered;
      }
      const active = index === current;
      if (cached.active !== active) {
        card.setAttribute('aria-hidden', String(!active));
        cached.active = active;
      }
      if (active && visible) media?.prime(index);
      if (!gpu) style(index, '--card-frost', visible ? frostStrength(distance).toFixed(4) : '0');
      if (!visible) {
        style(index, 'opacity', '0');
        return;
      }

      // Nejdříve střed, potom dvojice z jeho zadní vrstvy. Finální obrys se nemění.
      const pose = cardGeometry(distance);
      const logoCenter = logoPanels[index] ? centerLogo(logoPanels[index], pose, Math.sign(offset) || 1, !gpu) : [0.5,0.25];
      const reveal = entryAmount(distance);
      const angle = -Math.sign(offset) * pose.angle * reveal;
      const x = Math.sign(offset) * pose.x * reveal;
      const z = pose.z * reveal;
      const drawPose = { ...pose, z };
      const edgeFade = distance <= fadeStart ? 1 : clamp((radius - distance) / (radius - fadeStart), 0, 1);
      const y = (1 - reveal) * 32 * geometry.scale;
      const opacity = clamp(1 - distance * 0.28, 0, 1) * edgeFade * reveal;
      const scale = reveal;

      const outline = bandOutline(pose, Math.sign(offset) || 1);
      if (gpu) {
        paint.push({ index, pose: drawPose, x, y, angle: angle * Math.PI / 180, outline, logoCenter, scale, depth: distance,
          frame: media?.frame(index), split: !!logoPanels[index], background: backgrounds[index],
          opacity, blur: Math.min(distance, visibleRadius) * geometry.blurUnit,
          frost: frostStrength(distance) });
        return;
      }
      style(index, 'transform', `translate(-50%, -50%) translate3d(${x.toFixed(3)}px, ${y.toFixed(3)}px, 0) perspective(${geometry.perspective.toFixed(3)}px) translateZ(${z.toFixed(3)}px) rotateY(${angle.toFixed(3)}deg) scale(${scale.toFixed(5)})`);
      style(index, 'clipPath', `polygon(${outline.map(point => `${(point[0]*100).toFixed(4)}% ${(point[1]*100).toFixed(4)}%`).join(', ')})`);
      style(index, 'opacity', opacity.toFixed(4));
      style(index, 'zIndex', String(10 - Math.round(distance * 4)));
      style(index, '--card-blur', `${(Math.min(distance, visibleRadius) * geometry.blurUnit).toFixed(3)}px`);
    });
    // Hloubkové pořadí odpovídá HTML z-indexu také během tažení.
    paint.sort((a, b) => b.depth - a.depth);
    gpu?.draw(paint, geometry);
  }

  function announce() {
    const current = wrap(Math.round(position));
    if (status && current !== announcedIndex) {
      const prefix = activeFilter === 'all' ? '' : `${filterLabel} — `;
      status.textContent = `${prefix}Karta ${current + 1} z ${total}`;
      announcedIndex = current;
    }
  }

  function requestFrame() {
    if (!frame) frame = requestAnimationFrame(tick);
  }

  function settle() {
    position = target = wrap(Math.round(target));
    motion = null;
    render();
    announce();
    if (entranceState === 'done') media?.activate(order[wrap(Math.round(position))]);
  }

  function tick(time) {
    frame = 0;
    if (nextRender && time < nextRender - 0.1) { requestFrame(); return; }
    if (!nextRender) nextRender = time + frameInterval;
    else nextRender += frameInterval * Math.max(1, Math.floor((time - nextRender) / frameInterval) + 1);
    if (entranceState === 'exiting') {
      entranceElapsed = Math.max(0, time - entranceStart);
      if (entranceElapsed >= exitDuration || reducedMotion.matches) completeExit(reducedMotion.matches);
      else { render(); requestFrame(); }
      return;
    }
    if (entranceState === 'running') {
      entranceElapsed = Math.max(0, time - entranceStart);
      if (entranceElapsed >= entranceDuration || reducedMotion.matches) {
        completeEntrance();
      } else {
        render(); requestFrame();
      }
      return;
    }
    if (drag) { render(); return; }
    if (reducedMotion.matches) { settle(); return; }
    if (!motion) { render(); return; }
    const progress = clamp((time - motion.started) / motion.duration, 0, 1);
    position = motion.from + (target - motion.from) * easeOut(progress);
    if (progress >= 1) { settle(); return; }
    render(); requestFrame();
  }

  function clearDrag() {
    const ended = drag;
    drag = null;
    viewport.classList.remove('is-dragging');
    if (ended && viewport.hasPointerCapture(ended.id)) {
      viewport.releasePointerCapture(ended.id);
    }
    return ended;
  }

  function startMotion() {
    if (entranceState === 'running' || entranceState === 'exiting') return;
    entranceHandle?.finish();
    media?.suspend();
    motion = { from: position, started: performance.now(), duration: 1350 + Math.min(360, Math.abs(target - position) * 120) };
    if (reducedMotion.matches) {
      cancelAnimationFrame(frame);
      frame = 0;
      settle();
    } else {
      requestFrame();
    }
  }

  function select(index) {
    if (entranceState === 'running' || entranceState === 'exiting') return;
    entranceHandle?.finish();
    clearDrag();
    const nearest = Math.round(position);
    target = nearest + shortest(wrap(index) - wrap(nearest));
    startMotion();
  }

  function applyFilter(key, label) {
    if (entranceState === 'running' || entranceState === 'exiting') { pendingFilter = [key, label]; return; }
    if (key === activeFilter) return;
    if (key !== 'all' && !projectFilters.some(categories => categories.has(key))) return;
    pendingFilter = [key, label];
    if (entranceState === 'done' && entranceHandle?.exit()) return;
    pendingFilter = null;
    commitFilter(key, label);
  }

  function commitFilter(key, label, animate = true) {
    const next = cards.map((_, index) => index).filter(index => key === 'all' || projectFilters[index].has(key));
    if (!next.length) return;
    // Volba kategorie před prvním zobrazením zachová plánovaný úvod.
    const current = order[wrap(Math.round(position))];
    clearDrag();
    media?.suspend();
    cancelAnimationFrame(frame);
    frame = 0; nextRender = 0;
    order = next;
    total = order.length;
    slots.fill(-1);
    order.forEach((index, slot) => {
      slots[index] = slot;
      cards[index].setAttribute('aria-label', `${cards[index].dataset.projectTitle}, ${slot + 1} z ${total}`);
    });
    position = target = Math.max(0, order.indexOf(current));
    activeFilter = key;
    filterLabel = label;
    announcedIndex = -1;
    filterButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.carouselFilter === key)));
    viewport.setAttribute('aria-label', `Karty projektů — ${filterLabel}, ${total} projektů`);
    // Stejné rozvinutí jako při prvním vstupu, ale pouze z nové množiny projektů.
    // Textury zůstávají v cache; skryté projekty se do animace vůbec nekreslí.
    if (animate && entranceHandle?.replay()) render();
    else { entranceState = 'done'; lockEntrance(false); settle(); }
  }

  filterButtons.forEach(button => {
    button.addEventListener('click', () => applyFilter(button.dataset.carouselFilter, button.textContent.trim()));
  });
  // Odkazy v patičce používají stejné filtry a běžný posun na #projekty.
  document.querySelectorAll('[data-project-filter]').forEach(link => {
    link.addEventListener('click', event => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const button = filterButtons.find(item => item.dataset.carouselFilter === link.dataset.projectFilter);
      if (button) applyFilter(button.dataset.carouselFilter, button.textContent.trim());
    });
  });

  // Doskok podle spodní hrany popisu: na obrazovce zůstane i název a Prozkoumat.
  document.querySelectorAll('[data-scroll-projects]').forEach(link => {
    link.addEventListener('click', event => {
      if (event.defaultPrevented || event.button > 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !intro) return;
      event.preventDefault();
      if (needsMeasure) measure();
      const height = window.innerHeight || document.documentElement.clientHeight;
      const inset = 24 * geometry.scale;
      const bottom = intro.getBoundingClientRect().bottom + (window.scrollY || 0);
      const maxTop = Math.max(0, document.documentElement.scrollHeight - height);
      const destination = window.DanekHeroTransition?.destination();
      const top = Math.min(maxTop, Math.max(0, destination ?? (bottom - height + inset)));
      try {
        if (window.location.hash !== '#projekty') window.history.pushState(null, '', '#projekty');
      } catch (_) { /* Plynulý posun funguje i při omezení historie v místním náhledu. */ }
      if (!window.DanekHeroTransition) showcase?.focus({ preventScroll: true });
      window.scrollTo({ top, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
    });
  });

  function finishDrag(momentum) {
    const ended = clearDrag();
    if (!ended) return;
    const recent = performance.now() - ended.lastTime < 120;
    const speed = momentum && ended.moved && recent ? ended.velocity : 0;
    target = Math.round(position + clamp(speed * 0.18, -2, 2));
    startMotion();
  }

  viewport.addEventListener('pointerdown', event => {
    if (entranceState === 'running' || entranceState === 'exiting' || drag || event.isPrimary === false || event.button !== 0) return;
    entranceHandle?.finish();
    media?.suspend();
    if (needsMeasure) measure();
    cancelAnimationFrame(frame);
    frame = 0;
    motion = null;
    drag = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startPosition: position,
      lastTime: performance.now(),
      velocity: 0,
      moved: false
    };
    viewport.setPointerCapture(event.pointerId);
  });

  viewport.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved) {
      // Svislé gesto zůstává běžným scrollováním stránky na mobilu.
      if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) {
        finishDrag(false);
        return;
      }
      if (Math.abs(dx) < 6) return;
      drag.moved = true;
      viewport.classList.add('is-dragging');
    }

    if (event.cancelable) event.preventDefault();
    const now = performance.now();
    const next = drag.startPosition - dx / geometry.step;
    const seconds = Math.max(8, now - drag.lastTime) / 1000;
    const instantVelocity = (next - position) / seconds;
    drag.velocity = instantVelocity * 0.7 + drag.velocity * 0.3;
    drag.lastTime = now;
    position = target = next;
    requestFrame();
  });

  viewport.addEventListener('pointerup', event => {
    if (drag?.id === event.pointerId) finishDrag(true);
  });
  viewport.addEventListener('pointercancel', event => {
    if (drag?.id === event.pointerId) finishDrag(false);
  });
  viewport.addEventListener('lostpointercapture', event => {
    if (drag?.id === event.pointerId) finishDrag(false);
  });
  viewport.addEventListener('dragstart', event => event.preventDefault());

  carousel.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    let next;
    if (event.key === 'ArrowRight') next = Math.round(target) + 1;
    else if (event.key === 'ArrowLeft') next = Math.round(target) - 1;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = total - 1;
    else return;
    event.preventDefault();
    select(next);
  });

  function resize() {
    if (drag) finishDrag(false);
    needsMeasure = true;
    requestFrame();
  }

  function pause() {
    if (entranceState === 'running' || entranceState === 'exiting') entranceHandle?.finish();
    clearDrag();
    nextRender = 0;
    cancelAnimationFrame(frame);
    frame = 0;
    settle();
  }

  window.addEventListener('resize', resize, { passive: true });
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(resize);
    observer.observe(viewport);
    if (showcase) {
      const uiObserver = new ResizeObserver(() => placeUI(readUI()));
      if (intro) uiObserver.observe(intro);
      if (filters) uiObserver.observe(filters);
    }
  }
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches && !drag) pause();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') pause();
  });
  window.addEventListener('pagehide', event => {
    pause();
    if (!event.persisted) { media?.setOnChange(null); gpu?.dispose(); gpu = null; }
  });
  window.addEventListener('pageshow', resize);
  // Pod částicovou maskou jsou karty už v konečné poloze; vstup patří jen textu.
  entranceHandle = window.DanekMotion?.registerCarousel(viewport, {
    skipEntrance: !!showcase?.closest('[data-landscape-hero]'),
    prepare() { entranceState = 'waiting'; needsMeasure = true; },
    exit() {
      clearDrag();
      entranceOrigin = wrap(Math.round(position));
      entranceState = 'exiting'; entranceStart = performance.now(); entranceElapsed = 0;
      // Případný rozjetý drag/listování nezpůsobí skok geometrie do jiného snímku.
      target = position; motion = null; lockEntrance(true);
      media?.suspend(); nextRender = 0; requestFrame();
    },
    start() {
      entranceOrigin = wrap(Math.round(position));
      entranceState = 'running'; entranceStart = performance.now(); entranceElapsed = 0;
      motion = null; lockEntrance(true);
      media?.suspend(); nextRender = 0; requestFrame();
    },
    finish() {
      if (entranceState === 'exiting') completeExit(true);
      else if (entranceState === 'running') completeEntrance();
      else { entranceState = 'done'; lockEntrance(false); requestFrame(); }
    }
  }) || null;
  render();
  if (entranceState === 'done') media?.activate(order[0]);
})();

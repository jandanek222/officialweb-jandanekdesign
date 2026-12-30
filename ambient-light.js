/* Světlo projektů dál ovládá scroll. Patička homepage má společný obrys
   bílé hrany a modré záře; odlesk pod myší nebo prstem je samostatná vrstva. */
(() => {
  'use strict';
  const lights = Array.from(document.querySelectorAll('[data-ambient-light]'));
  if (!lights.length) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const coarse = window.matchMedia('(pointer: coarse)');
  const footer = lights.find(light => light.matches('.carousel-page .ambient-light--footer'));
  const inView = new Set();
  const awake = () => !suspended && !document.hidden && !reduced.matches;
  const canFollow = () => awake() && !unsupported && inView.has(footer);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const ease = window.DanekMotionCurve?.value ?? (t => 1 - (1 - t) ** 4);
  let suspended = false, observer = null, frame = 0, pointer = null, checked = false, unsupported = false;

  // Všechny délky kresby používají stejnou jednotku pro obě osy.
  const height = 400, edgeY = 376, padding = 224;
  const whiteDepth = height - edgeY, maxRise = 140;
  const haloBlur = 54, haloSpread = 52;
  let field, spot, art, base, baseCtx, artCtx, shape, shapeCtx;
  let k = 1; // pixely canvasu na jednotku kresby
  let width = 0, radius = 0, drawnRise = -1, pixel = 1;
  let spotRadius = 0, contactRise = 0;
  let rise = 0, fromRise = 0, targetRise = 0, started = 0;
  // Vodorovné sledování kurzoru: posun pole v px, stejná křivka a délka (1200 ms)
  // jako dřívější CSS transition, ale řízeno z jedné smyčky rAF bez restartů přechodů.
  const shiftDuration = 1200;
  let shift = null, fromShift = 0, targetShift = 0, shiftStarted = 0, shownShift = null;

  function mountField() {
    // Rozmazaný tvar se kreslí do canvasu ve čtvrtinovém rozlišení (pod rozmazáním
    // rozdíl není vidět) a jen při změně tvaru. Dříve se při každém rozpínání
    // znovu počítalo Gaussovo rozmazání velkých SVG vrstev na GPU – měřením to byla
    // hlavní příčina sekání footeru. Odlesk dostane kopii hotového obrazu
    // (drawImage), takže se rozmazání nepočítá podruhé. Odlesk je malé okno
    // s pevnou maskou posouvané jen transformem; obsah v něm jede opačně.
    footer.insertAdjacentHTML('beforeend', `
      <div class="footer-glow__field" aria-hidden="true">
        <canvas class="footer-glow__layer"></canvas>
        <div class="footer-glow__spot"><canvas class="footer-glow__art"></canvas></div>
      </div>`);
    field = footer.querySelector('.footer-glow__field');
    base = field.querySelector('.footer-glow__layer');
    spot = field.querySelector('.footer-glow__spot');
    art = spot.firstElementChild;
    baseCtx = base.getContext('2d');
    artCtx = art.getContext('2d');
    shape = document.createElement('canvas');
    shapeCtx = shape.getContext('2d');
  }

  function placeSpot(x, y, size) {
    // Odlesk zesílí vykreslené barvy pod kurzorem, včetně přechodu mezi nimi.
    if (spotRadius !== size) {
      spotRadius = size;
      spot.style.width = spot.style.height = 2 * size + 'px';
    }
    const left = x - size, top = y - size;
    spot.style.transform = `translate3d(${left}px, ${top}px, 0)`;
    art.style.transform = `translate3d(${-left}px, ${-top}px, 0)`;
  }

  // Rozmazání: tvar se nakreslí ostře mimo plátno a do plátna dopadne jen jeho
  // stín (shadowBlur = 2σ) – stejné Gaussovo rozmazání jako dřív filtr SVG.
  function blurInto(path, color, sigma, stroke) {
    shapeCtx.setTransform(1, 0, 0, 1, 0, 0);
    shapeCtx.clearRect(0, 0, shape.width, shape.height);
    shapeCtx.setTransform(k, 0, 0, k, padding * k, 0);
    shapeCtx.fill(path);
    if (stroke) { shapeCtx.lineWidth = stroke; shapeCtx.lineJoin = 'round'; shapeCtx.stroke(path); }
    const away = shape.width + base.width + 100;
    baseCtx.shadowColor = color;
    baseCtx.shadowBlur = 2 * sigma * k;
    baseCtx.shadowOffsetX = away;
    baseCtx.drawImage(shape, -padding * k - away, 0);
  }

  function draw() {
    // Změna pod 0,4 px je pod rozmazáním neviditelná. Cílová a nulová poloha se vykreslí vždy přesně.
    if (Math.abs(rise - drawnRise) < .4 * pixel && rise !== 0 && rise !== targetRise) return;
    if (rise === drawnRise) return;
    const center = width / 2, left = center - radius, right = center + radius;
    const handle = radius / 3, top = edgeY - rise;
    // Vodorovná část i výplň pokračují za výřez o celý dosah rozostření.
    // Modrá používá tutéž cestu s širším tahem pod bílým jádrem.
    const path = new Path2D(`M ${-padding} ${edgeY} H ${left}
      C ${left + handle} ${edgeY} ${center - handle} ${top} ${center} ${top}
      C ${center + handle} ${top} ${right - handle} ${edgeY} ${right} ${edgeY}
      H ${width + padding} V ${height + padding} H ${-padding} Z`);
    baseCtx.clearRect(0, 0, base.width, base.height);
    blurInto(path, '#01bafe', haloBlur, 2 * haloSpread);
    blurInto(path, '#fbfeff', 13, 0);
    artCtx.clearRect(0, 0, art.width, art.height);
    artCtx.drawImage(base, 0, 0);
    drawnRise = rise;
  }

  function paint(now) {
    frame = 0;
    if (!canFollow()) return;
    const rect = footer.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    if (!field) mountField();
    const units = height / rect.height;
    pixel = units;
    const nextWidth = 2 * rect.width * units;
    if (nextWidth !== width) {
      width = nextWidth;
      radius = Math.min(width * .2, Math.max(coarse.matches ? 120 : 72, width * .067));   // telefon a tablet: ne tak úzká špička
      // Čtvrtinové rozlišení vůči CSS px (na HiDPI polovina CSS px). Měřením bylo
      // opakované rozmazání canvasu při svislém pohybu myši hlavní příčinou sekání;
      // pod rozmazáním (σ ≥ 30 px) je rozdíl proti polovičnímu rozlišení neviditelný.
      k = .25 * Math.min(window.devicePixelRatio || 1, 2) / units;
      base.width = art.width = Math.round(width * k);
      base.height = art.height = Math.round(height * k);
      shape.width = Math.ceil((width + 2 * padding) * k);
      shape.height = Math.ceil((height + padding) * k);
      art.style.width = 2 * rect.width + 'px';
      art.style.height = rect.height + 'px';
      drawnRise = -1;
    }
    footer.classList.add('has-footer-field');

    // Klidová poloha = dřívějších −11,5 % pole, které je 200 % šířky patičky.
    const rest = -.23 * rect.width;
    if (shift === null) shift = fromShift = targetShift = rest;
    if (shift !== targetShift) {
      const t = Math.min(1, (now - shiftStarted) / shiftDuration);
      shift = t === 1 ? targetShift : fromShift + (targetShift - fromShift) * ease(t);
    }

    if (rise !== targetRise) {
      const t = Math.min(1, (now - started) / 700);
      rise = t === 1 ? targetRise : fromRise + (targetRise - fromRise) * ease(t);
    }

    let nextRise = 0, nextShift = rest;
    if (pointer) {
      const x = pointer.x - rect.left, y = pointer.y - rect.top;
      const distance = (rect.bottom - pointer.y) * units;
      const aboveBase = Math.max(0, distance - whiteDepth);
      const axis = rect.left + rect.width / 2 + shift;
      const t = clamp(Math.abs(pointer.x - axis) * units / radius, 0, 1);
      // Přesná výška téže kubické křivky pod ukazatelem, včetně dojezdu v ose X.
      const localRise = rise * (1 - t * t * (3 - 2 * t));
      const inside = x >= 0 && x <= rect.width && y >= 0 && y <= rect.height;
      const onWhite = inside && distance <= whiteDepth + localRise;
      const ratio = clamp(x / rect.width, 0, 1);

      if (onWhite) {
        // Zastavit i právě probíhající vodorovný dojezd v jeho skutečné poloze.
        nextShift = shift;
        rise = Math.min(rise, 2 * aboveBase);
        nextRise = contactRise = rise;
      } else {
        nextShift = (ratio - .5) * rect.width;
        // Tah začíná přímo na opuštěné bílé hraně, i když je vrchol už zvednutý.
        const start = Math.min(contactRise, aboveBase);
        nextRise = Math.min(maxRise, start + .68 * (aboveBase - start));
      }

      if (inside && distance <= whiteDepth + rise + haloSpread + 3 * haloBlur) {
        placeSpot(pointer.x - (rect.left - rect.width / 2 + shift), y, clamp(rect.width * .065, 56, 144));
        spot.classList.add('is-lit');
      } else {
        spot.classList.remove('is-lit');
      }
    } else {
      contactRise = 0;
      spot.classList.remove('is-lit');
    }

    if (nextRise !== targetRise) {
      fromRise = rise;
      targetRise = nextRise;
      started = now;
    }
    if (nextShift !== targetShift) {
      fromShift = shift;
      targetShift = nextShift;
      shiftStarted = now;
    }
    if (shift !== shownShift) {
      field.style.transform = `translate3d(${shift}px, 0, 0)`;
      shownShift = shift;
    }
    draw();
    // Prohlížeč, který stín obrázku mimo plátno nekreslí, by nechal patičku tmavou – zůstane původní přechod z CSS.
    if (!checked && coarse.matches) {
      checked = true;
      if (!baseCtx.getImageData(base.width >> 1, base.height - 1, 1, 1).data[3]) { unsupported = true; update(); return; }
    }
    if (rise !== targetRise || shift !== targetShift) requestPaint();
  }

  function requestPaint() {
    if (!frame && canFollow()) frame = requestAnimationFrame(paint);
  }

  function clearPointer() {
    pointer = null;
    requestPaint();
  }

  function update() {
    lights.forEach(light => light.classList.toggle('is-active', awake() && inView.has(light)));
    if (!awake()) pointer = null;
    if (canFollow()) { requestPaint(); return; }
    cancelAnimationFrame(frame);
    frame = 0;
    if (field && footer.classList.contains('has-footer-field')) {
      footer.classList.remove('has-footer-field');
      field.style.transform = '';
      shift = shownShift = null;
      spot.classList.remove('is-lit');
      rise = fromRise = targetRise = contactRise = 0;
      drawnRise = -1;
    }
  }

  function refresh() {
    if (!observer) {
      lights.forEach(light => {
        const rect = light.getBoundingClientRect();
        if (rect.bottom > 0 && rect.top < window.innerHeight && rect.width > 0) inView.add(light);
        else inView.delete(light);
      });
    }
    update();
  }

  if ('IntersectionObserver' in window) {
    try {
      observer = new IntersectionObserver(entries => {
        entries.forEach(entry => entry.isIntersecting ? inView.add(entry.target) : inView.delete(entry.target));
        update();
      });
      lights.forEach(light => observer.observe(light));
    } catch (_) { observer?.disconnect(); observer = null; }
  }
  if (footer) {
    const follow = ({ clientX, clientY }) => {
      if (!awake()) { clearPointer(); return; }
      pointer = { x: clientX, y: clientY };
      requestPaint();
    };
    const byMouse = event => !event.pointerType || event.pointerType === 'mouse';
    window.addEventListener('pointermove', event => { if (byMouse(event)) follow(event); }, { passive: true });
    document.addEventListener('pointerleave', event => { if (byMouse(event)) clearPointer(); }, { passive: true });
    window.addEventListener('blur', clearPointer);
    // Prst (telefon, tablet): záře se protáhne k němu a jede s ním i při scrollu (touch události na rozdíl od pointer
    // běží dál, i když prohlížeč převezme posun stránky); po zvednutí chvíli zůstane, aby bylo vidět i krátké ťuknutí.
    let release = 0;
    const touch = event => { clearTimeout(release); follow(event.touches[0]); };
    const lift = event => { clearTimeout(release); if (!event.touches.length) release = setTimeout(clearPointer, 1100); };
    window.addEventListener('touchstart', touch, { passive: true });
    window.addEventListener('touchmove', touch, { passive: true });
    window.addEventListener('touchend', lift, { passive: true });
    window.addEventListener('touchcancel', lift, { passive: true });
    if ('ResizeObserver' in window) new ResizeObserver(requestPaint).observe(footer);
  }
  window.addEventListener('scroll', refresh, { passive: true });
  window.addEventListener('resize', refresh, { passive: true });
  document.addEventListener('visibilitychange', refresh);
  reduced.addEventListener('change', refresh);
  window.addEventListener('pagehide', () => { suspended = true; update(); });
  window.addEventListener('pageshow', () => { suspended = false; refresh(); });
  refresh();
})();

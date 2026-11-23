/* Světlo projektů dál ovládá scroll. Patička homepage má společný obrys
   bílé hrany a modré záře; odlesk pod myší je samostatná vrstva. */
(() => {
  'use strict';
  const lights = Array.from(document.querySelectorAll('[data-ambient-light]'));
  if (!lights.length) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fine = window.matchMedia('(any-hover: hover) and (any-pointer: fine)');
  const footer = lights.find(light => light.matches('.carousel-page .ambient-light--footer'));
  const inView = new Set();
  const awake = () => !suspended && !document.hidden && !reduced.matches;
  const canFollow = () => awake() && fine.matches && inView.has(footer);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const ease = window.DanekMotionCurve?.value ?? (t => 1 - (1 - t) ** 4);
  let suspended = false, observer = null, frame = 0, pointer = null;

  // Všechny délky kresby používají stejnou jednotku pro obě osy.
  const height = 400, edgeY = 376, padding = 224;
  const whiteDepth = height - edgeY, maxRise = 140;
  const haloBlur = 54, haloSpread = 52;
  let field, profile, spot, art, layers, filters;
  let width = 0, radius = 0, drawnRise = -1;
  let spotRadius = 0, contactRise = 0;
  let rise = 0, fromRise = 0, targetRise = 0, started = 0;
  // Vodorovné sledování kurzoru: posun pole v px, stejná křivka a délka (1200 ms)
  // jako dřívější CSS transition, ale řízeno z jedné smyčky rAF bez restartů přechodů.
  const shiftDuration = 1200;
  let shift = null, fromShift = 0, targetShift = 0, shiftStarted = 0, shownShift = null;

  function mountField() {
    // Základ se kreslí jen při změně tvaru. Odlesk je malé okno s pevnou maskou,
    // které se jen posouvá (transform); kresba v něm se posouvá opačně, takže
    // zůstává přesně nad základem a rozostřený obsah se znovu nekreslí.
    footer.insertAdjacentHTML('beforeend', `
      <div class="footer-glow__field" aria-hidden="true">
        <svg class="footer-glow__layer" aria-hidden="true" focusable="false" preserveAspectRatio="none">
          <defs>
            <path id="footer-glow-profile"/>
            <filter id="footer-glow-halo" filterUnits="userSpaceOnUse" x="${-padding}" y="0" height="${height + padding}" color-interpolation-filters="sRGB">
              <feGaussianBlur stdDeviation="${haloBlur}"/>
            </filter>
            <filter id="footer-glow-core" filterUnits="userSpaceOnUse" x="${-padding}" y="0" height="${height + padding}" color-interpolation-filters="sRGB">
              <feGaussianBlur stdDeviation="13"/>
            </filter>
            <g id="footer-glow-surface">
              <use href="#footer-glow-profile" fill="#01bafe" stroke="#01bafe" stroke-width="${2 * haloSpread}" stroke-linejoin="round" filter="url(#footer-glow-halo)"/>
              <use href="#footer-glow-profile" fill="#fbfeff" filter="url(#footer-glow-core)"/>
            </g>
          </defs>
          <use href="#footer-glow-surface"/>
        </svg>
        <div class="footer-glow__spot">
          <svg class="footer-glow__art" aria-hidden="true" focusable="false" preserveAspectRatio="none"><use href="#footer-glow-surface"/></svg>
        </div>
      </div>`);
    field = footer.querySelector('.footer-glow__field');
    layers = field.querySelectorAll('svg');
    profile = field.querySelector('path');
    filters = field.querySelectorAll('filter');
    spot = field.querySelector('.footer-glow__spot');
    art = spot.firstElementChild;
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

  function draw() {
    if (Math.abs(rise - drawnRise) < .03 && rise !== 0 && rise !== targetRise) return;
    if (rise === drawnRise) return;
    const center = width / 2, left = center - radius, right = center + radius;
    const handle = radius / 3, top = edgeY - rise;
    // Vodorovná část i výplň pokračují za výřez o celý dosah rozostření.
    // Modrá používá tutéž cestu s širším tahem pod bílým jádrem.
    profile.setAttribute('d', `M ${-padding} ${edgeY} H ${left}
      C ${left + handle} ${edgeY} ${center - handle} ${top} ${center} ${top}
      C ${center + handle} ${top} ${right - handle} ${edgeY} ${right} ${edgeY}
      H ${width + padding} V ${height + padding} H ${-padding} Z`);
    drawnRise = rise;
  }

  function paint(now) {
    frame = 0;
    if (!canFollow()) return;
    const rect = footer.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    if (!field) mountField();
    const units = height / rect.height;
    const nextWidth = 2 * rect.width * units;
    if (nextWidth !== width) {
      width = nextWidth;
      radius = Math.min(width * .2, Math.max(72, width * .067));
      layers.forEach(layer => layer.setAttribute('viewBox', `0 0 ${width} ${height}`));
      art.style.width = 2 * rect.width + 'px';
      art.style.height = rect.height + 'px';
      filters.forEach(filter => filter.setAttribute('width', width + 2 * padding));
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
    if (!awake() || !fine.matches) pointer = null;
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
    window.addEventListener('pointermove', event => {
      if ((event.pointerType && event.pointerType !== 'mouse') || !fine.matches || !awake()) {
        clearPointer(); return;
      }
      pointer = { x: event.clientX, y: event.clientY };
      requestPaint();
    }, { passive: true });
    document.addEventListener('pointerleave', clearPointer, { passive: true });
    window.addEventListener('pointercancel', clearPointer, { passive: true });
    window.addEventListener('blur', clearPointer);
    fine.addEventListener('change', update);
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

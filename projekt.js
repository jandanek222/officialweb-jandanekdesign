/* Florián & partneři — bez knihoven, importů a požadavků na projektová média. */
(() => {
  'use strict';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const ease = window.DanekMotionCurve?.css || 'cubic-bezier(0.16, 1, 0.3, 1)';
  const easeOut = window.DanekMotionCurve?.value || (p => 1 - (1 - p) ** 4);
  const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
  const visible = () => document.visibilityState !== 'hidden';
  const listen = (target, type, handler, options) => target.addEventListener(type, handler, options);
  // Lišta mobilního prohlížeče při scrollu mění jen výšku okna: rozložení zůstává (svh / lvh), nic se nepřeměřuje ani neposkočí.
  const coarse = window.matchMedia('(pointer: coarse)');
  const onResize = handler => {
    let width = window.innerWidth;
    listen(window, 'resize', () => {
      if (coarse.matches && window.innerWidth === width) return;
      width = window.innerWidth;
      handler();
    }, { passive: true });
  };

  function createReveals() {
    const records = [], groups = new Map();
    let observer;
    const finish = record => {
      record.state = 'done';
      if (record.animation) { record.animation.onfinish = null; record.animation.cancel(); }
      record.animation = null;
      record.node.style.opacity = record.opacity;
      record.node.style.transform = record.transform;
      record.node.style.willChange = record.willChange;
    };
    const finishWithin = parent => records.forEach(record => {
      if (parent.contains(record.node)) finish(record);
    });
    const showAll = () => { records.forEach(finish); observer?.disconnect(); };
    if (reduced.matches || !('IntersectionObserver' in window) || !document.documentElement.animate) return { finishWithin };
    try {
      const play = record => {
        if (record.state !== 'waiting' || !visible() || window.DanekNavigation?.arriving) return;
        record.state = 'running';
        try {
          record.node.style.transform = record.transform;
          record.node.style.willChange = 'transform, opacity';
          record.animation = record.node.animate([
            { opacity: 0, transform: record.from },
            { opacity: 1, transform: record.transform || 'none' }
          ], { duration: record.scale ? 2200 : 1800, delay: record.delay, easing: ease, fill: 'both' });
          record.animation.onfinish = () => finish(record);
        } catch (_) { finish(record); }
      };
      observer = new IntersectionObserver(entries => {
        for (const entry of entries) for (const record of groups.get(entry.target) || []) {
          record.visible = entry.isIntersecting;
          if (record.visible) play(record);
          else if (record.state === 'running') finish(record);
        }
      }, { rootMargin: '0px 0px -4% 0px', threshold: 0 });
      document.querySelectorAll('[data-reveal]').forEach(node => {
        const anchor = node.parentElement.closest('[data-reveal-anchor]') || node.parentElement;
        const scale = node.dataset.reveal === 'scale';
        const record = {
          node, anchor, scale, delay: Math.min(2200, (Number(node.dataset.revealDelay) || 0) * 1.25),
          from: scale ? 'scale(0)' : 'translateY(3rem)', state: 'waiting', visible: false,
          opacity: node.style.opacity || '', transform: node.style.transform || '',
          willChange: node.style.willChange || '', animation: null
        };
        records.push(record);
        // Observer měří obálku. Neviditelný obrázek má nadále skutečnou velikost.
        node.style.opacity = '0';
        node.style.transform = scale ? 'none' : record.from;
        if (!groups.has(anchor)) { groups.set(anchor, []); observer.observe(anchor); }
        groups.get(anchor).push(record);
      });
      listen(document, 'focusin', event => records.forEach(record => {
        if (record.node === event.target || record.node.contains(event.target)) finish(record);
      }));
      listen(document, 'visibilitychange', () => {
        records.forEach(record => {
          if (!visible() && record.state === 'running') finish(record);
          else if (visible() && record.visible) play(record);
        });
      });
      listen(window, 'pagehide', () => records.forEach(record => { if (record.state === 'running') finish(record); }));
      listen(window, 'pageshow', event => { if (event.persisted) showAll(); });
      listen(window, 'danek:navigation-reveal', () => records.forEach(record => { if (record.visible) play(record); }));
      listen(reduced, 'change', () => { if (reduced.matches) showAll(); });
    } catch (_) { showAll(); }
    return { finishWithin };
  }

  function createGalleries() {
    const roots = Array.from(document.querySelectorAll('[data-project-gallery]'));
    if (!roots.length) return;
    const mobile = window.matchMedia('(max-width: 600px)');
    if (mobile.matches || reduced.matches || !document.documentElement.animate) {
      roots.forEach(root => { root.dataset.galleryState = 'visible'; });
      return;
    }
    // Jedna časová animace při prvním příchodu, nikdy scrub podle scrollu.
    // Nejdřív dorovnat rám, potom současně odhalit pozadí a zvětšit jednotlivé fotky.
    const duration = 1800;
    const records = [];
    let frame = 0, dirty = true, disabled = false, suspended = false;
    let lastY = window.scrollY, resizeObserver;
    const finish = record => {
      if (record.state === 'done') return;
      record.state = 'done'; record.root.dataset.galleryState = 'visible';
      record.animations.forEach(animation => { animation.onfinish = null; animation.cancel(); });
      record.animations = [];
      record.items.forEach(item => Object.assign(item.node.style, item.saved));
      if (records.every(item => item.state === 'done')) {
        disabled = true; cancelAnimationFrame(frame); frame = 0;
        resizeObserver?.disconnect();
      }
    };
    const showAll = () => {
      disabled = true; cancelAnimationFrame(frame); frame = 0;
      resizeObserver?.disconnect(); records.forEach(finish);
    };
    const request = (measure = false) => {
      dirty ||= measure;
      if (!frame && !disabled && !suspended && visible()) frame = requestAnimationFrame(check);
    };
    function measure() {
      records.forEach(record => {
        const rect = record.root.getBoundingClientRect();
        record.start = rect.top + window.scrollY;
        record.height = rect.height || window.innerHeight;
      });
      dirty = false;
    }
    function play(record) {
      if (record.state !== 'waiting' && record.state !== 'aligning') return;
      const rect = record.root.getBoundingClientRect();
      if (mobile.matches || reduced.matches || suspended || !visible() || rect.bottom <= 0 || rect.top >= window.innerHeight) {
        finish(record); return;
      }
      record.state = 'running'; record.root.dataset.galleryState = 'revealing';
      try {
        let pending = record.items.length;
        record.items.forEach(item => {
          item.node.style.willChange = item.property;
          const animation = item.node.animate([
            { [item.property]: item.from },
            { [item.property]: item.to }
          ], { duration, easing: ease, fill: 'both' });
          record.animations.push(animation);
          animation.onfinish = () => { if (--pending === 0) finish(record); };
        });
      } catch (_) { finish(record); }
    }
    function enter(record, align) {
      if (mobile.matches) { finish(record); return; }
      if (record.state !== 'waiting') return;
      record.state = 'aligning'; record.root.dataset.galleryState = 'aligning';
      try {
        // Při běžném příjezdu dolů dorovnat horní hranu skutečné sekce na okraj okna.
        // Další impulsy dolů tento jediný přesun nepřeruší. Změna směru má přednost.
        const moving = align && window.DanekScroll?.to?.(record.start, {
          duration: 450, easing: easeOut, keepDirection: true,
          onComplete: () => play(record), onCancel: () => play(record)
        });
        if (!moving) play(record);
      } catch (_) { finish(record); }
    }
    function check() {
      frame = 0;
      if (disabled || suspended || !visible()) return;
      if (mobile.matches) { showAll(); return; }
      try {
        if (dirty) measure();
        const y = window.scrollY, forward = y > lastY;
        lastY = y;
        records.forEach(record => {
          const top = record.start - y, bottom = top + record.height;
          if (record.state === 'running') {
            if (bottom <= 0 || top >= window.innerHeight) finish(record);
            return;
          }
          if (record.state !== 'waiting') return;
          // Skok přes sekci nebo obnova historie nesmějí ponechat skrytý obsah.
          if (bottom <= 0) { finish(record); return; }
          // V pozici reference zbývá nad výřezem přibližně třetina obrazovky.
          if (top > window.innerHeight * 0.36) return;
          enter(record, forward && top > 1);
        });
      } catch (_) { showAll(); }
    }
    try {
      roots.forEach(root => {
        const pin = root.querySelector('[data-gallery-pin]');
        const tiles = Array.from(root.querySelectorAll('.project-gallery__tile'));
        if (!pin || !tiles.length) return;
        const items = [
          { node: pin, property: 'opacity', from: '0', to: pin.style.opacity || '1' },
          ...tiles.map(node => ({ node, property: 'transform', from: 'scale(0.92)', to: node.style.transform || 'scale(1)' }))
        ];
        items.forEach(item => { item.saved = {
          opacity: item.node.style.opacity || '', transform: item.node.style.transform || '',
          willChange: item.node.style.willChange || ''
        }; });
        const record = { root, items, animations: [], state: 'waiting' };
        records.push(record);
        items.forEach(item => { item.node.style[item.property] = item.from; });
        root.dataset.galleryState = 'waiting';
        listen(root, 'focusin', () => finish(record));
      });
      if (!records.length) return;
      measure(); check();
      listen(window, 'scroll', () => request(), { passive: true });
      onResize(() => {
        if (mobile.matches) { showAll(); return; }
        records.forEach(record => { if (record.state !== 'waiting') finish(record); }); request(true);
      });
      listen(mobile, 'change', () => { if (mobile.matches) showAll(); });
      listen(document, 'visibilitychange', () => {
        lastY = window.scrollY;
        if (!visible()) {
          cancelAnimationFrame(frame); frame = 0;
          records.forEach(record => { if (record.state !== 'waiting') finish(record); });
        } else request(true);
      });
      listen(window, 'pagehide', () => {
        suspended = true; cancelAnimationFrame(frame); frame = 0;
        records.forEach(record => { if (record.state !== 'waiting') finish(record); });
      });
      listen(window, 'pageshow', event => {
        suspended = false; lastY = window.scrollY;
        if (event.persisted) showAll();
        else request(true);
      });
      listen(reduced, 'change', () => { if (reduced.matches) showAll(); });
      if (!disabled && 'ResizeObserver' in window) {
        resizeObserver = new ResizeObserver(() => request(true));
        if (document.body) resizeObserver.observe(document.body);
        records.forEach(record => resizeObserver.observe(record.root));
      }
      document.fonts?.ready.then(() => request(true));
    } catch (_) { showAll(); }
  }

  function createTags() {
    const fine = window.matchMedia('(any-hover: hover) and (any-pointer: fine)');
    const tags = Array.from(document.querySelectorAll('.project-tag'));
    const reset = () => tags.forEach(tag => tag.classList.remove('is-hovered'));
    const origin = (tag, event) => {
      const r = tag.getBoundingClientRect();
      const x = clamp(event.clientX - r.left, 0, r.width), y = clamp(event.clientY - r.top, 0, r.height);
      const diameter = Math.ceil(2 * Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y))) + 2;
      tag.style.setProperty('--choice-x', `${x}px`);
      tag.style.setProperty('--choice-y', `${y}px`);
      tag.style.setProperty('--choice-diameter', `${diameter}px`);
    };
    tags.forEach(tag => {
      listen(tag, 'pointerenter', event => {
        if (event.pointerType !== 'mouse' || event.buttons || !fine.matches) return;
        origin(tag, event); tag.classList.add('is-hovered');
      }, { passive: true });
      listen(tag, 'pointerleave', event => {
        if (!tag.classList.contains('is-hovered')) return;
        origin(tag, event); tag.classList.remove('is-hovered');
      }, { passive: true });
    });
    listen(window, 'blur', reset);
    listen(window, 'pagehide', reset);
    listen(fine, 'change', reset);
  }

  function createBands() {
    const rows = Array.from(document.querySelectorAll('[data-band]')).map((node, index) => {
      const track = node.querySelector('[data-band-track]'), group = node.querySelector('[data-band-group]');
      const copy = group.cloneNode(true);
      copy.removeAttribute('data-band-group');
      copy.setAttribute('data-band-copy', ''); copy.setAttribute('aria-hidden', 'true'); copy.setAttribute('inert', '');
      copy.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'));
      track.append(copy);
      return { node, track, group, period: 1, phase: index ? 0.065 : 0.04, direction: Number(node.dataset.direction) < 0 ? -1 : 1, visible: false };
    });
    if (!rows.length) return;
    let frame = 0, lastTime = 0, boost = 0, unit = 16, suspended = false;
    let lastScrollY = window.scrollY, lastScrollTime = performance.now();
    const running = () => !suspended && visible() && !reduced.matches && rows.some(row => row.visible);
    const paint = row => {
      const x = row.direction < 0 ? -row.phase * row.period : (row.phase - 1) * row.period;
      row.track.style.transform = `translate3d(${x.toFixed(3)}px, 0, 0)`;
    };
    const stop = () => {
      cancelAnimationFrame(frame); frame = 0; lastTime = 0; boost = 0;
      rows.forEach(row => { row.track.style.willChange = ''; });
    };
    const request = () => { if (!frame && running()) frame = requestAnimationFrame(tick); };
    function tick(now) {
      frame = 0;
      if (!running()) { stop(); return; }
      const dt = lastTime ? Math.min(50, now - lastTime) / 1000 : 0;
      lastTime = now;
      // Žádné zrychlené doznívání po scrollu. Záloha pro prohlížeče bez scrollend.
      if (now - lastScrollTime > 64) boost = 0;
      const distance = 3.75 * unit * (1 + boost) * dt;
      for (const row of rows) if (row.visible) {
        row.track.style.willChange = 'transform';
        row.phase = (row.phase + distance / row.period) % 1;
        paint(row);
      }
      request();
    }
    function measure() {
      unit = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const widths = rows.map(row => row.group.getBoundingClientRect().width);
      rows.forEach((row, index) => { row.period = Math.max(1, widths[index]); paint(row); });
      request();
    }
    measure();
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          const row = rows.find(item => item.node === entry.target);
          if (!row) continue;
          row.visible = entry.isIntersecting;
          if (!row.visible) row.track.style.willChange = '';
        }
        if (running()) request(); else stop();
      });
      rows.forEach(row => observer.observe(row.node));
    } else { rows.forEach(row => { row.visible = true; }); request(); }
    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(measure);
      rows.forEach(row => observer.observe(row.group));
    }
    onResize(measure);
    // Jen měření již provedeného svislého scrollu, bez zachytávání wheel/touch.
    listen(window, 'scroll', () => {
      const now = performance.now(), y = window.scrollY;
      const speed = Math.abs(y - lastScrollY) / clamp(now - lastScrollTime, 16, 100);
      lastScrollY = y; lastScrollTime = now;
      if (!running()) return;
      boost = Math.min(10, speed * 3 * 16 / unit);
      request();
    }, { passive: true });
    listen(window, 'danek:scroll-stop', () => { boost = 0; });
    listen(document, 'scrollend', event => {
      if ((event.target === document || event.target === document.documentElement) && !window.DanekScroll?.active) boost = 0;
    }, { passive: true });
    listen(document, 'visibilitychange', () => { if (visible()) request(); else stop(); });
    listen(window, 'pagehide', () => { suspended = true; stop(); });
    listen(window, 'pageshow', () => { suspended = false; lastScrollY = window.scrollY; measure(); });
    listen(reduced, 'change', () => { if (reduced.matches) stop(); else measure(); });
  }

  // Pásy a galerie obrázky ořezávají a posouvají, takže by je loading="lazy" stáhlo až při vjezdu do výřezu
  // (na telefonu prázdné karty). Stáhnou se proto naráz, když je sekce o obrazovku a půl daleko.
  function createMedia() {
    if (!('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(entries => entries.forEach(({ isIntersecting, target }) => {
      if (!isIntersecting) return;
      observer.unobserve(target);
      target.querySelectorAll('img[loading="lazy"]').forEach(image => { image.loading = 'eager'; });
    }), { rootMargin: '150% 0px' });
    document.querySelectorAll('main section').forEach(section => observer.observe(section));
  }

  function createCarousel(reveals) {
    const root = document.querySelector('[data-project-carousel]');
    if (!root) return;
    const viewport = root.querySelector('.project-carousel__viewport');
    const slides = Array.from(root.querySelectorAll('.project-carousel__slide'));
    const controls = root.querySelector('.project-carousel__controls');
    const previous = root.querySelector('[data-carousel-previous]'), next = root.querySelector('[data-carousel-next]');
    const status = root.querySelector('[data-carousel-status]');
    let starts = [], widths = [], stops = [], maximum = 0, planned = null, dragging = null;
    let scrollFrame = 0, settleTimer = 0, clickTimer = 0, suppressClick = false;
    let travelFrame = 0, travel = null;
    function stopTravel() {
      cancelAnimationFrame(travelFrame); travelFrame = 0;
      if (travel) viewport.style.scrollSnapType = travel.snap;
      travel = null; planned = null;
    }
    function travelTick(time) {
      travelFrame = 0;
      if (!travel) return;
      const progress = clamp((time - travel.started) / 1450);
      viewport.scrollLeft = travel.from + (travel.to - travel.from) * easeOut(progress);
      if (progress < 1) travelFrame = requestAnimationFrame(travelTick);
      else { stopTravel(); paint(); announce(); }
    }
    const position = () => clamp(viewport.scrollLeft, 0, maximum);
    function paint() {
      scrollFrame = 0;
      const x = position();
      previous.setAttribute('aria-disabled', String(x <= 1));
      next.setAttribute('aria-disabled', String(x >= maximum - 1));
    }
    function announce() {
      if (!travel) planned = null;
      const x = position(), right = x + viewport.clientWidth;
      const shown = starts.map((start, i) => start + widths[i] > x + 1 && start < right - 1 ? i + 1 : 0).filter(Boolean);
      if (shown.length) status.textContent = `Zobrazené náhledy ${shown[0]}–${shown[shown.length - 1]} ze ${slides.length}`;
    }
    function measure() {
      stopTravel();
      const left = viewport.getBoundingClientRect().left, x = viewport.scrollLeft;
      const rects = slides.map(slide => slide.getBoundingClientRect());
      starts = rects.map(rect => rect.left - left + x); widths = rects.map(rect => rect.width);
      const padding = parseFloat(getComputedStyle(viewport).scrollPaddingInlineStart) || starts[0] || 0;
      maximum = Math.max(0, viewport.scrollWidth - viewport.clientWidth);
      stops = [...new Set([0, ...starts.map(start => clamp(start - padding, 0, maximum)), maximum])].sort((a, b) => a - b);
      controls.hidden = maximum <= 1;
      paint(); announce();
    }
    function goTo(x) {
      reveals.finishWithin(root);
      stopTravel();
      planned = clamp(x, 0, maximum);
      if (reduced.matches) {
        viewport.scrollTo({ left: planned, behavior: 'instant' }); paint(); announce(); return;
      }
      travel = { from: position(), to: planned, started: performance.now(), snap: viewport.style.scrollSnapType || '' };
      viewport.style.scrollSnapType = 'none';
      travelFrame = requestAnimationFrame(travelTick);
    }
    function move(direction) {
      const x = planned ?? position();
      const target = direction > 0 ? stops.find(stop => stop > x + 1) ?? maximum : [...stops].reverse().find(stop => stop < x - 1) ?? 0;
      goTo(target);
    }
    listen(previous, 'click', () => { if (previous.getAttribute('aria-disabled') !== 'true') move(-1); });
    listen(next, 'click', () => { if (next.getAttribute('aria-disabled') !== 'true') move(1); });
    listen(viewport, 'keydown', event => {
      if (event.target !== viewport || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      if (event.key === 'Home') goTo(0);
      else if (event.key === 'End') goTo(maximum);
      else move(event.key === 'ArrowRight' ? 1 : -1);
    });
    function endDrag(snap) {
      if (!dragging) return;
      const drag = dragging; dragging = null;
      viewport.classList.remove('is-dragging');
      if (viewport.hasPointerCapture(drag.id)) viewport.releasePointerCapture(drag.id);
      if (drag.active) {
        clearTimeout(clickTimer); suppressClick = true;
        clickTimer = setTimeout(() => { suppressClick = false; }, 0);
        if (snap) goTo(stops.reduce((a, b) => Math.abs(b - position()) < Math.abs(a - position()) ? b : a, 0));
      }
    }
    listen(viewport, 'pointerdown', event => {
      reveals.finishWithin(root);
      stopTravel();
      if (event.pointerType !== 'mouse' || event.button !== 0 || event.isPrimary === false) return;
      if (event.target.closest('a, button, input, textarea, select')) return;
      viewport.scrollTo({ left: position(), behavior: 'instant' });
      dragging = { id: event.pointerId, x: event.clientX, y: event.clientY, start: position(), active: false };
    });
    listen(viewport, 'pointermove', event => {
      if (!dragging || dragging.id !== event.pointerId) return;
      const dx = event.clientX - dragging.x, dy = event.clientY - dragging.y;
      if (!dragging.active) {
        if (Math.abs(dx) < 6 || Math.abs(dx) <= Math.abs(dy)) return;
        dragging.active = true; viewport.classList.add('is-dragging'); viewport.setPointerCapture(event.pointerId);
      }
      event.preventDefault(); viewport.scrollLeft = clamp(dragging.start - dx, 0, maximum);
    });
    listen(viewport, 'pointerup', () => endDrag(true));
    listen(viewport, 'pointercancel', () => endDrag(false));
    listen(viewport, 'lostpointercapture', () => endDrag(false));
    listen(viewport, 'pointerleave', () => { if (dragging && !dragging.active) endDrag(false); });
    listen(viewport, 'click', event => { if (suppressClick) { event.preventDefault(); event.stopPropagation(); } }, true);
    listen(viewport, 'scroll', () => {
      if (!scrollFrame) scrollFrame = requestAnimationFrame(paint);
      clearTimeout(settleTimer); settleTimer = setTimeout(announce, 160);
    }, { passive: true });
    onResize(() => { endDrag(false); measure(); });
    listen(viewport, 'wheel', stopTravel, { passive: true });
    listen(viewport, 'touchstart', stopTravel, { passive: true });
    listen(window, 'blur', () => { endDrag(false); stopTravel(); });
    listen(document, 'visibilitychange', () => { if (!visible()) stopTravel(); });
    listen(window, 'pagehide', () => {
      endDrag(false); stopTravel(); cancelAnimationFrame(scrollFrame); scrollFrame = 0;
      clearTimeout(settleTimer); clearTimeout(clickTimer); suppressClick = false;
    });
    listen(window, 'pageshow', measure);
    listen(reduced, 'change', () => {
      if (reduced.matches) { stopTravel(); viewport.scrollTo({ left: position(), behavior: 'instant' }); planned = null; }
    });
    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(measure);
      observer.observe(viewport); slides.forEach(slide => observer.observe(slide));
    }
    document.fonts?.ready.then(measure);
    measure();
  }

  function createNextProject(reveals) {
    const section = document.querySelector('[data-next-project]');
    if (!section) return;
    const pin = section.querySelector('.project-next__pin'), progress = section.querySelector('[data-next-progress]');
    const ending = section.closest('.project-ending');
    const endingPin = section.closest('.project-ending__pin');
    const content = section.querySelector('.project-next__content');
    const light = section.querySelector('.ambient-light--project');
    const glow = light?.querySelector('.ambient-light__orb');
    const logoFill = progress.querySelector('.project-next__logo-fill');
    let frame = 0, start = 0, end = 0, distance = 1, lastY = window.scrollY, scrollPending = false;
    let armed = false, navigating = false, warmed = false, previousValue = -1;
    let entranceSettled = false, paintedValue = -1, paintedReduced = null;
    let shown = null, paintedAt = 0;   // dotyk: kruh i výplň loga plynule dojíždí za scrollem (vyhladí nepravidelné snímky telefonu)
    // Největší výška okna (lišta prohlížeče schovaná): na ni se závěr vycentruje a konec dráhy je dosažitelný v obou stavech lišty.
    const tall = document.createElement('div');
    tall.style.cssText = 'position: fixed; top: 0; width: 0; height: 100vh; height: 100lvh; visibility: hidden; pointer-events: none;';
    document.body.append(tall);
    const configured = section.dataset.nextUrl?.trim();
    let nextURL = null;
    // Cizí URL ani náhradní # se nesmějí stát nečekaným přesměrováním.
    if (configured && /^[a-z0-9][a-z0-9._/-]*\.html(?:[?#].*)?$/i.test(configured)) {
      const url = new URL(configured, window.location.href);
      if (url.origin === window.location.origin && url.href !== window.location.href) nextURL = url;
    }
    function paint(now) {
      frame = 0;
      const y = window.scrollY;
      const physicalProgress = clamp((y - start) / distance);
      const dt = Math.min(64, now - paintedAt || 16);
      paintedAt = now;
      const gap = physicalProgress - (shown ?? physicalProgress);
      const easing = coarse.matches && !reduced.matches && Math.abs(gap) > 0.0004;
      shown = easing ? shown + gap * (1 - Math.exp(-dt / 90)) : physicalProgress;
      const value = reduced.matches ? 1 : shown;
      if (!entranceSettled && y >= start) {
        reveals.finishWithin(endingPin); entranceSettled = true;
      }
      if (value !== paintedValue || reduced.matches !== paintedReduced) {
        // Zápisy pouze do pohyblivé vrstvy a výplně loga, ne do děděných
        // proměnných celé sekce. Statické SVG a blur se při scrollu nemění.
        if (logoFill) logoFill.style.clipPath = `inset(0 ${(100 - value * 100).toFixed(3)}% 0 0)`;
        if (glow) {
          light.classList.toggle('is-active', !reduced.matches && physicalProgress > 0 && physicalProgress < 1);
          glow.style.setProperty('--glow-progress', reduced.matches ? '0' : shown.toFixed(5));
        }
        paintedValue = value; paintedReduced = reduced.matches;
      }
      const rounded = Math.round(value * 100);
      if (rounded !== previousValue) { progress.setAttribute('aria-valuenow', String(rounded)); previousValue = rounded; }
      // Vrstva kruhu i další stránka se připraví dvě obrazovky předem, ne až za jeho pohybu (stahování a čtení stránky ho zaseklo).
      const near = y > start - 2 * window.innerHeight;
      light?.classList.toggle('is-near', near);
      if (nextURL && !warmed && near) {
        window.DanekNavigation?.warm(nextURL.href); warmed = true;
      }
      const movingDown = scrollPending && y > lastY;
      // Platí i pro rychlé tažení scrollbarů / End. Samotné načtení, změna
      // velikosti nebo návrat historií na konec stránky navigaci nespustí.
      if (movingDown && lastY < end - 1 && y >= start) armed = true;
      if (nextURL && armed && movingDown && y >= end - 1 && !navigating) {
        navigating = true;
        if (!window.DanekNavigation?.go(nextURL.href)) window.location.assign(nextURL.href);
      }
      scrollPending = false; lastY = y;
      if (easing) request();
    }
    const request = () => { if (!frame && visible()) frame = requestAnimationFrame(paint); };
    const measure = () => {
      const viewport = tall.offsetHeight || window.innerHeight;
      // Původní odstup: text se připne uprostřed, záře je pod předchozím obsahem.
      const inset = Math.max(0, (viewport - content.getBoundingClientRect().height) / 2);
      section.style.setProperty('--next-viewport-height', `${viewport}px`);
      section.style.setProperty('--next-pin-inset', `${inset.toFixed(3)}px`);
      const offset = section.offsetTop;
      ending.style.setProperty('--ending-pin-top', `${inset - offset}px`); // dědí připnutí i tma pod ním
      start = ending.getBoundingClientRect().top + window.scrollY + offset - inset;
      end = Math.max(0, (document.scrollingElement || document.documentElement).scrollHeight - viewport);
      distance = Math.max(1, end - start);
      armed = false; scrollPending = false; lastY = window.scrollY;
      request();
    };
    listen(window, 'scroll', () => { scrollPending = true; request(); }, { passive: true });
    onResize(measure);
    listen(document, 'visibilitychange', () => {
      if (visible()) { scrollPending = false; measure(); }
      else { cancelAnimationFrame(frame); frame = 0; }
    });
    listen(window, 'pagehide', () => { cancelAnimationFrame(frame); frame = 0; scrollPending = false; });
    listen(window, 'pageshow', () => { armed = false; navigating = false; scrollPending = false; lastY = window.scrollY; measure(); });
    listen(reduced, 'change', () => { armed = false; scrollPending = false; measure(); });
    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(measure);
      observer.observe(document.querySelector('main'));
      observer.observe(ending); observer.observe(endingPin);
      observer.observe(section); observer.observe(pin); observer.observe(content);
    }
    document.fonts?.ready.then(measure);
    measure();
  }

  // Nezávislé části: případná chyba jedné nezablokuje čtení ani posouvání stránky.
  const reveals = createReveals();
  for (const setup of [createTags, createGalleries, createBands, createMedia, () => createCarousel(reveals), () => createNextProject(reveals)]) {
    try { setup(); } catch (error) { console.warn('Projekt: doplňková animace není dostupná.', error); }
  }
})();

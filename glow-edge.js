/* Světelný obrys: doplní vrstvy a posouvá světelný bod k nejbližšímu místu
   obrysu u kurzoru. Jen pro myš a jen nad aktivní komponentou; žádná trvalá
   smyčka (nejvýš jeden rAF na snímek během pohybu). Vzhled je v glow-edge.css.
   data-glow-edge="static" = jen statický obrys bez reakce na kurzor (CTA). */
(() => {
  'use strict';
  const all = [...document.querySelectorAll('[data-glow-edge]')];
  if (!all.length) return;
  all.forEach(item => item.insertAdjacentHTML('afterbegin', item.dataset.glowEdge === 'static'
    ? '<span class="glow-edge__fx" aria-hidden="true"></span>'
    : '<span class="glow-edge__spot" aria-hidden="true"></span><span class="glow-edge__fx" aria-hidden="true"></span>'));
  const items = all.filter(item => item.dataset.glowEdge !== 'static');
  const fine = window.matchMedia('(any-hover: hover) and (any-pointer: fine)');
  let active = null, spot = null, point = null, frame = 0;

  // Nejbližší bod obrysu zaobleného obdélníku (lokální souřadnice).
  function nearest(x, y, w, h, r) {
    let px = Math.max(0, Math.min(w, x)), py = Math.max(0, Math.min(h, y));
    if (px === x && py === y) {
      const d = [x, w - x, y, h - y], m = Math.min(...d);
      if (m === d[0]) px = 0; else if (m === d[1]) px = w; else if (m === d[2]) py = 0; else py = h;
    }
    const cx = Math.max(r, Math.min(w - r, px)), cy = Math.max(r, Math.min(h - r, py));
    if (r > 0 && (cx !== px || cy !== py)) {
      const dx = x - cx, dy = y - cy, len = Math.hypot(dx, dy) || 1;
      px = cx + dx / len * r; py = cy + dy / len * r;
    }
    return [px, py];
  }

  function place() {
    frame = 0;
    if (!active || !point) return;
    const box = active.getBoundingClientRect();
    const r = Math.min(parseFloat(getComputedStyle(active).borderTopLeftRadius) || 0, box.width / 2, box.height / 2);
    const [x, y] = nearest(point.x - box.left, point.y - box.top, box.width, box.height, r);
    // Komponenta může být škálovaná (odhalení služeb); převod do jejích CSS px.
    const sx = box.width / (active.offsetWidth || box.width), sy = box.height / (active.offsetHeight || box.height);
    spot.style.transform = `translate3d(${(x / sx).toFixed(1)}px, ${(y / sy).toFixed(1)}px, 0)`;
  }

  function leave() {
    if (!active) return;
    active.classList.remove('is-edge-lit');
    active = spot = point = null;
  }

  items.forEach(item => {
    item.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'mouse' || !fine.matches) return;
      active = item; spot = item.querySelector('.glow-edge__spot');
      point = { x: event.clientX, y: event.clientY };
      place();
      item.classList.add('is-edge-lit');
    });
    item.addEventListener('pointermove', event => {
      if (active !== item) return;
      point = { x: event.clientX, y: event.clientY };
      if (!frame) frame = requestAnimationFrame(place);
    }, { passive: true });
    item.addEventListener('pointerleave', () => { if (active === item) leave(); });
  });
  window.addEventListener('blur', leave);
})();

// Barevná optika jen v úzkých krajích; původní fotografie se nepřebarvují.
const SVG_NS = 'http://www.w3.org/2000/svg';
let serial = 0;
const wrap = (value, limit) => ((value % limit) + limit) % limit;
export function windStrength(seconds) {
  const phase = wrap(seconds - 8, 19);
  return phase < 4.5 ? Math.sin(phase / 4.5 * Math.PI) ** 2 : 0;
}
export function atmosphereBudget(width, height, dpr, mobile) {
  return {
    count: mobile ? 34 : Math.min(100, Math.max(54, Math.round(width / 24))),
    ratio: Math.min(dpr || 1, 1.5, Math.sqrt(2400000 / Math.max(1, width * height)))
  };
}
export function createHeroAtmosphere(stage) {
  const scene = stage.querySelector('[data-landscape-scene]');
  if (!scene) return null;
  const originals = [...scene.querySelectorAll('[data-hero-layer]')];
  const nodes = [], copies = [];
  function mount(tag, className) {
    const node = document.createElement(tag);
    node.className = className; node.setAttribute('aria-hidden', 'true');
    stage.appendChild(node); nodes.push(node); return node;
  }
  const filterId = `hero-edge-optics-${++serial}`;
  const definitions = document.createElementNS(SVG_NS, 'svg');
  definitions.setAttribute('width', '0'); definitions.setAttribute('height', '0');
  definitions.setAttribute('aria-hidden', 'true'); definitions.style.position = 'absolute';
  definitions.innerHTML = `<defs><filter id="${filterId}" x="-15%" y="-5%" width="130%" height="110%" color-interpolation-filters="sRGB">
    <feGaussianBlur in="SourceGraphic" stdDeviation="1.6" result="soft"/>
    <feColorMatrix in="soft" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r"/>
    <feOffset in="r" dx="2.5" dy="0.3" result="red"/>
    <feColorMatrix in="soft" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="green"/>
    <feColorMatrix in="soft" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="b"/>
    <feOffset in="b" dx="-2.5" dy="-0.3" result="blue"/>
    <feBlend in="red" in2="green" mode="screen" result="rg"/>
    <feBlend in="rg" in2="blue" mode="screen"/>
  </filter></defs>`;
  stage.appendChild(definitions); nodes.push(definitions);
  for (const side of ['left', 'right']) {
    const edge = mount('div', `hero-optics hero-optics--${side}`);
    const aperture = document.createElement('div');
    aperture.className = 'hero-optics__aperture'; aperture.style.filter = `url(#${filterId})`;
    const copy = scene.cloneNode(true);
    copy.removeAttribute('data-landscape-scene'); copy.classList.add('hero-optics__scene');
    for (const layer of copy.querySelectorAll('[data-hero-layer]')) {
      layer.removeAttribute('fetchpriority'); layer.setAttribute('alt', '');
    }
    copies.push([...copy.querySelectorAll('[data-hero-layer]')]);
    aperture.appendChild(copy); edge.appendChild(aperture);
  }
  mount('div', 'hero-grain');
  const canvas = mount('canvas', 'hero-atmosphere');
  let ctx = null;
  try { ctx = canvas.getContext('2d', { alpha: true }); } catch { /* Krajina funguje i bez canvasu. */ }
  let width = 1, height = 1, ratio = 1, particles = [], elapsed = 0;
  let last = null, painted = false, active = false;
  const sprite = document.createElement('canvas'); sprite.width = sprite.height = 32;
  const spriteCtx = ctx ? sprite.getContext('2d') : null;
  if (spriteCtx) {
    const glow = spriteCtx.createRadialGradient(16,16,0,16,16,16);
    glow.addColorStop(0,'rgba(244,249,255,.95)'); glow.addColorStop(.22,'rgba(244,249,255,.7)');
    glow.addColorStop(1,'rgba(244,249,255,0)');
    spriteCtx.fillStyle = glow; spriteCtx.fillRect(0,0,32,32);
  }
  let seed = 8217;
  const random = () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296);
  function resize(w, h, mobile) {
    const budget = atmosphereBudget(w, h, window.devicePixelRatio, mobile);
    width = w; height = h; ratio = budget.ratio;
    stage.style.setProperty('--hero-scene-width', `${width}px`);
    stage.style.setProperty('--hero-scene-height', `${height}px`);
    if (!ctx) return;
    const bw = Math.max(1, Math.round(width * ratio)), bh = Math.max(1, Math.round(height * ratio));
    if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
    if (particles.length !== budget.count) {
      particles = Array.from({ length: budget.count }, (_, i) => ({
        x: random(), y: random(), depth: i % 7 === 0 ? .95 : .15 + random() * .5,
        phase: random() * Math.PI * 2
      }));
    }
    last = null; painted = false;
  }
  function pose() {
    for (const layers of copies) layers.forEach((layer, i) => {
      layer.style.transform = originals[i].style.transform; layer.hidden = originals[i].hidden;
    });
  }
  function suspend() { last = null; active = false; }
  function render(time, animate) {
    if (!ctx || !spriteCtx) return false;
    if (!animate) { suspend(); if (painted) return false; }
    if (animate && !active) { last = null; active = true; }
    if (last !== null && time - last < 1000 / 30) return animate;
    const dt = animate && last !== null ? Math.min((time - last) / 1000, .067) : 0;
    last = animate ? time : null; elapsed += dt;
    const gust = animate ? windStrength(elapsed) : 0;
    ctx.setTransform(ratio,0,0,ratio,0,0); ctx.clearRect(0,0,width,height);
    for (const p of particles) {
      p.x = wrap(p.x + dt * (3 + p.depth * 8 + gust * (24 + p.depth * 54)) / width, 1);
      p.y = wrap(p.y + dt * (1.5 + p.depth * 3 + Math.sin(elapsed * .3 + p.phase) - gust * 7) / height, 1);
      const x = p.x * width, y = p.y * height, radius = .65 + p.depth ** 2 * 3.4;
      ctx.globalAlpha = (.2 + p.depth * .27) * (.78 + .22 * Math.sin(elapsed * .45 + p.phase));
      ctx.drawImage(sprite, x-radius, y-radius, radius*2, radius*2);
      if (gust > .05 && p.depth < .6) {
        ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x-6-gust*14,y+gust*2);
        ctx.lineWidth = .45; ctx.strokeStyle = `rgba(232,243,255,${gust * .14})`; ctx.stroke();
      }
    }
    ctx.globalAlpha = 1; painted = true; return animate;
  }
  return { resize, pose, render, suspend, destroy() {
    suspend(); nodes.forEach(node => node.remove());
    stage.style.removeProperty('--hero-scene-width'); stage.style.removeProperty('--hero-scene-height');
    canvas.width = canvas.height = sprite.width = sprite.height = 1; particles = [];
  } };
}

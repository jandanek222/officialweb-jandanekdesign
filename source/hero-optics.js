// Okraje vzorkují skutečnou scénu přes nativní backdrop-filter.
// Žádné klony 18 fotografií, SVG displacement ani synchronizace kopií při pohybu.
export function opticsSettings(width, height, mobile) {
  return { band: width * (mobile ? .10 : .12), height };
}

export function createHeroOptics(stage) {
  if (!stage.querySelector('[data-landscape-scene]')) return null;
  const nodes = [];
  for (const side of ['left', 'right']) {
    const edge = document.createElement('div');
    edge.className = `hero-optics hero-optics--${side}`;
    edge.setAttribute('aria-hidden', 'true');
    stage.appendChild(edge);
    nodes.push(edge);
  }
  const grain = document.createElement('div');
  grain.className = 'hero-grain';
  grain.setAttribute('aria-hidden', 'true');
  stage.appendChild(grain);
  nodes.push(grain);
  return {
    resize(width, height, mobile) {
      stage.style.setProperty('--hero-optics-width', `${opticsSettings(width, height, mobile).band}px`);
    },
    destroy() {
      nodes.forEach(node => node.remove());
      stage.style.removeProperty('--hero-optics-width');
    }
  };
}

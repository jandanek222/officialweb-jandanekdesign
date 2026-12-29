// Jedna statická alfa maska pro celé hero. Při scrollu měníme jen její polohu;
// fotografie se nekopírují do canvasu a nevzniká další běžící částicová smyčka.
export function dissolveMask(width, height) {
  const step = Math.max(5, width / 240);
  const band = Math.max(step * 12, Math.min(height * 0.30, width * 0.55));
  const total = height + band + step * 2;
  const shapes = [`<rect width="${width}" height="${height + step}" fill="white"/>`];
  let seed = 94;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  for (let row = 0, y = height; y <= total; row++, y += step * .86) {
    for (let x = -step + (row % 2) * step / 2; x < width + step; x += step) {
      const wave = Math.sin(x / width * 12) * .055 + Math.sin(x / width * 31) * .025;
      const fade = Math.max(0, Math.min(1, (y - height) / band + wave + (random() - .5) * .16));
      const radius = step * .77 * (1 - fade * fade * (3 - 2 * fade));
      if (radius > .12) shapes.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${radius.toFixed(2)}" fill="white"/>`);
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${total}" viewBox="0 0 ${width} ${total}">${shapes.join('')}</svg>`;
  return { image: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`, travel: total };
}

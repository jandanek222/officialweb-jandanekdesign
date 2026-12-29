export const FRAME_INTERVAL = 1000 / 60;

// UHD dostane alespoň nativní rozlišení do 8 MP. Menší plochy si ponechají
// původní 2MP rozpočet; 8K ani vysoké DPR nemohou neomezeně zvětšovat buffer.
// Rozpočet závisí jen na rozměrech, nikoli na okamžité rychlosti snímků.
export function renderPixelRatio(width, height, devicePixelRatio, mobile) {
  const area = Math.max(1, width * height);
  const budget = mobile ? 2000000 : Math.max(2000000, Math.min(8000000, area));
  return Math.min(devicePixelRatio || 1, mobile ? 2 : 1.75, Math.sqrt(budget / area));
}

// Stejný poměr stran jako scéna. Kvantování omezuje obnovování textury při resize;
// limity chrání i nezvykle vysoká nebo velmi široká okna.
export function textTextureSize(width, height, ratio, mobile, maxSize = 4096) {
  const base = mobile ? 1288 : 2048;
  const target = Math.max(base, Math.ceil(width * ratio / 256) * 256);
  const aspect = width / Math.max(1, height);
  const factor = Math.min(1, maxSize / target, maxSize / (target / aspect));
  return {
    width: Math.max(1, Math.floor(target * factor)),
    height: Math.max(1, Math.floor(target / aspect * factor))
  };
}

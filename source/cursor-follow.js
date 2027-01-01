/* Kamera za kurzorem – společná pro 3D hero (hero-scene.entry.js) a vodu ve službách (fall-scene.entry.js; na dotyku tam kamera stojí), aby se
   perspektiva na obou místech měnila stejně. Cíl: poloha myši v okně, na dotyku místo, kam uživatel v prvku area ťukne nebo kde drží
   a vede prst – stejný rozsah jako myš, po puštění tam kamera zůstane (jako kurzor) → −1…1 vodorovně i svisle (nahoře +1), uprostřed
   klidnější: x · (1 − curve + curve · x²); myš mimo okno = zpět doprostřed. Svislý tah posouvá stránku (touch-action v CSS) a kamerou
   nesmí ani cuknout: cíl se nastaví až ťuknutím, podržením HOLD ms nebo vodorovným tahem, a když prst převezme scroll, kamera jen dobrzdí.
   K cíli jede kriticky tlumená pružina (damping 1): plynulý rozjezd a dojezd bez překmitu. freq 0,85 Hz = polovina pohybu
   za ~0,3 s, 90 % za ~0,7 s (20. 12. 2026 zjemněno z 1,1 Hz s překmitem – kamera za myší neskáče). Každá scéna si cam
   (−1…1) promítne do své kamery (posun a natočení). */
import { Vector2 } from 'three';

export const FOLLOW = { curve: 0.45, freq: 0.85, damping: 1 };
const HOLD = 140;   // ms: prst, který do té doby neodjel, na místě drží (není to začátek scrollu)

export function cursorFollow(area) {
  const aim = new Vector2(), cam = new Vector2(), vel = new Vector2();
  const c = FOLLOW.curve, curve = v => { v = Math.max(-1, Math.min(1, v)); return v * (1 - c + c * v * v); };
  const point = event => aim.set(curve(event.clientX / window.innerWidth * 2 - 1), curve(1 - event.clientY / window.innerHeight * 2));
  window.addEventListener('pointermove', event => { if (event.pointerType === 'mouse') point(event); }, { passive: true });
  document.documentElement.addEventListener('mouseleave', () => aim.set(0, 0));
  let finger = null, x0 = 0, y0 = 0, led = false, hold = 0;   // led: prst vede kameru
  area.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse' || finger !== null || event.target.closest?.('a, button')) return;
    finger = event.pointerId; x0 = event.clientX; y0 = event.clientY; led = false;
    hold = setTimeout(() => { led = true; point(event); }, HOLD);
  }, { passive: true });
  area.addEventListener('pointermove', event => {
    if (event.pointerId !== finger) return;
    const dx = Math.abs(event.clientX - x0), dy = Math.abs(event.clientY - y0);
    if (!led && dy > 8 && dy >= dx) clearTimeout(hold);   // začíná scroll
    if (led ||= dx > 10 && dx > dy) { clearTimeout(hold); point(event); }
  }, { passive: true });
  // Puštění platí i mimo area (prst mohl sjet vedle)
  window.addEventListener('pointerup', event => {
    if (event.pointerId !== finger) return;
    finger = null; clearTimeout(hold);
    if (led || Math.hypot(event.clientX - x0, event.clientY - y0) < 10) point(event);
  }, { passive: true });
  window.addEventListener('pointercancel', event => {
    if (event.pointerId !== finger) return;
    finger = null; clearTimeout(hold);
    if (led) aim.copy(cam);
  }, { passive: true });
  return {
    cam,
    step(dt) {                                   // dt (s); malé kroky – stabilní i při trhaném snímkování
      const w = 2 * Math.PI * FOLLOW.freq, z = FOLLOW.damping, n = Math.ceil(dt / 0.008), h = n ? dt / n : 0;
      for (let i = 0; i < n; i++) {
        vel.x += (w * w * (aim.x - cam.x) - 2 * z * w * vel.x) * h; vel.y += (w * w * (aim.y - cam.y) - 2 * z * w * vel.y) * h;
        cam.x += vel.x * h; cam.y += vel.y * h;
      }
      return cam;
    },
    reset() { cam.set(0, 0); vel.set(0, 0); return cam; }   // omezený pohyb: kamera stojí uprostřed
  };
}

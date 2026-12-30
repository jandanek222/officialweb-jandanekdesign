/* Sníh ve 3D hero (23. 12. 2026): padající vločky ve třech hloubkách a prašan unášený větrem těsně nad sněhem.
   Všechny částice počítá grafika ve vertex shaderu z jednoho společného proudění vzduchu (wind + víry), každá má ale vlastní
   velikost, rychlost pádu, třepotání, rotaci a odezvu na vítr. Pohyb je ze šumu (ne ze sinusovek) a nic se neopakuje.
   Vločky světlo jen odrážejí: berou barvu a jas místa, kde jsou (rozmazaný obraz scény), a kreslí se přes pozadí, ne přičítáním.
   Ve stínu a před tmavou oblohou zůstávají vidět (light.dark), aby sníh měl hloubku (29. 12. 2026).
   Volá ho hero-scene.entry.js. */
import {
  BufferGeometry, BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, DataTexture, DataUtils, HalfFloatType, UnsignedByteType, RGBAFormat,
  RepeatWrapping, ClampToEdgeWrapping, LinearFilter, LinearMipmapLinearFilter, CustomBlending, OneFactor, ZeroFactor, OneMinusSrcAlphaFactor,
  Vector2, Vector3, Vector4, DoubleSide
} from 'three';
import { RIDGES } from './hero-ridges.js';

export const SNOW = {
  // Vrstvy: hloubka (m), počet na celý záběr 1920 × 1740, px = velikost na obrazovce v dálce (px při 1920; jinak size = skutečná, m),
  // pád (m/s), krytí. Dohromady méně vloček než dřív (18 tis.), ale každá má svou hloubku, světlo a pohyb.
  layers: [
    { depth: [17, 190], count: 8200, px: [0.9, 2.7], fall: [0.8, 1.6], cover: [0.42, 0.85], min: 1.8, veil: 0.55 },   // pozadí: drobné husté sněžení jako jemný závoj; na PC všechny ve viditelném výřezu (uFar)
    { depth: [2.8, 17], count: 2930, size: [0.014, 0.06], fall: [0.5, 1.2], cover: [0.85, 1], min: 2.6, veil: 0.65 },   // střed: zřetelné, různě velké
    { depth: [0.8, 2.6], count: 26, size: [0.012, 0.042], fall: [0.6, 1.1], cover: [0.45, 0.75] }   // popředí: pár velkých rozostřených u kamery
  ],
  mobile: 0.7,                                       // podíl vloček na dotyku (menší plocha, slabší grafika)
  // Vítr doprava (m/s): vánek base se pomalu mění, poryvy gust chodí nepravidelně (every s), rychle zesílí (rise) a dlouho doznívají (decay).
  // spread: o kolik s se poryv na různých místech opozdí (nepřijde všude naráz).
  wind: { base: 0.42, gust: 2.1, every: [7, 17], rise: [0.7, 1.9], hold: [0.2, 1.6], decay: [2.4, 5], power: [0.55, 1], spread: 4.2 },
  // Víry unášené větrem [velikost m, výchylka m]; flutter: vlastní třepotání vločky (m)
  eddies: [[4.6, 0.62], [1.5, 0.17]], flutter: [0.012, 0.05],
  focus: 22, aperture: 0.013, shutter: 1 / 95,       // hloubka ostrosti (m) a doba závěrky (s) – rozmazání pohybem
  // Světlo na sníh (lineárně): cool = studené světlo oblohy, env = podíl světla z okolí místa v záběru
  // (rozmazaný obraz), dark = kolik zbude ve stínu, logo = tyrkysové (/ d²), warm = rozptyl světla
  // světlého nebe vpravo; limit = strop jasu. 27. 12. 2026 vše do modra.
  light: { cool: [1, 1.32, 1.85], env: 6.5, dark: 0.72, logo: [1.2, 9, 12.5], warm: [0.16, 0.34, 0.55], warmSigma: 0.42, limit: 2 },
  // Prašan: jen v poryvech silnějších než from, rate proudů za s. Úzké proudy (streams) zrnek (grains) délky length a šířky width (m)
  // letí speed × rychleji než vločky těsně nad ledem (height), vinou se (meander) a místy je vítr zvedne (lift).
  drift: {
    streams: 28, grains: 1100, mobile: 0.45, from: 0.2, rate: 12, life: [1.8, 4.6], length: [3, 12], width: [0.07, 0.3], speed: 2.5,
    range: [4.6, 52], slant: 0.1, meander: 0.75, height: 0.035, lift: 0.42, cover: 0.9
  },
  // Sníh z hřebenů vzdálených dun (RIDGES): v poryvu se zvedne pás vysoký height[0] + height[1] × vzdálenost (m) a táhne se po větru speed × rychleji
  // než vločky. Kde hřeben klesá, letí dál z jeho vrcholu, padá se sklonem sink a po trail výškách pásu se rozplyne.
  ridge: { height: [2.4, 0.0135], speed: 3.4, sink: 0.16, trail: 11, cover: 0.95 }
};

const STEP = 0.25, HISTORY = 26;                     // historie větru pro shader: odstup (s) a počet vzorků
const pick = ([a, b]) => a + Math.random() * (b - a);
const vec = v => `vec3(${v.map(x => x.toFixed(4)).join(', ')})`;
const fl = v => v.toFixed(4);
const smooth = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

/** Vytvoří sníh. add/material/mesh: pomocníci scény, uniforms: sdílené (kamera, obraz scény tPaint, světla), stones: [Vector4(x, y, poloměr)],
 *  coarse: dotykové zařízení (méně částic). Vrací { uniforms, update(čas s, stojí?), layout(viditelný výřez, px na tan) }. */
export function createSnow({ add, material, mesh, uniforms: shared, stones, coarse }) {
  // ── Šum proudění: hladký, opakuje se po 64 buňkách, 4 nezávislé kanály (poloviční přesnost – 8 bitů by vločkami cukalo) ──
  const flow = (() => {
    const N = 64, data = new Uint16Array(N * N * 4);
    let s = 9301; const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
    for (let i = 0; i < data.length; i++) data[i] = DataUtils.toHalfFloat(rnd() * 2 - 1);
    const t = new DataTexture(data, N, N, RGBAFormat, HalfFloatType);
    t.wrapS = t.wrapT = RepeatWrapping; t.minFilter = t.magFilter = LinearFilter; t.needsUpdate = true;
    return t;
  })();
  // ── Tvary vloček: 8 nepravidelných chomáčů krystalků (R = krytí, G = hustota); vyšší úroveň mipmap = rozostření ──
  const flakes = (() => {
    const S = 64, W = 4 * S, H = 2 * S, data = new Uint8Array(W * H * 4);
    let s = 4711; const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
    for (let c = 0; c < 8; c++) {
      const crystals = Array.from({ length: 5 + Math.floor(rnd() * 5) }, () => {
        const a = rnd() * 6.283, r = 0.46 * Math.sqrt(rnd());
        return { x: r * Math.cos(a), y: 0.8 * r * Math.sin(a), size: 0.2 + 0.24 * rnd(), turn: rnd() * 1.047, flat: 0.5 + 0.5 * rnd(), lean: rnd() * 3.14 };
      });
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const px = (x + 0.5) / S * 2 - 1, py = (y + 0.5) / S * 2 - 1;
        let sum = 0;
        for (const k of crystals) {
          let dx = px - k.x, dy = py - k.y;
          const ca = Math.cos(k.lean), sa = Math.sin(k.lean), u = dx * ca + dy * sa, v = (dy * ca - dx * sa) / k.flat;   // krystalek natočený v prostoru
          const r = Math.hypot(u, v) / k.size; if (r > 1.3) continue;
          const a = Math.atan2(v, u) + k.turn, arm = Math.abs(((a / 1.0472 + 0.5) % 1 + 1) % 1 - 0.5) * 1.0472 * r;       // odstup od nejbližšího ze šesti ramen
          sum += Math.exp(-((arm / 0.17) ** 2)) * Math.max(0, 1 - r) ** 0.6 + 0.8 * Math.exp(-((r / 0.42) ** 2));
        }
        const edge = 1 - Math.min(1, Math.max(0, (Math.hypot(px, py) - 0.78) / 0.18)), i = ((Math.floor(c / 4) * S + y) * W + (c % 4) * S + x) * 4;
        data[i] = 255 * edge * (1 - Math.exp(-1.5 * sum)); data[i + 1] = 255 * Math.min(1, 0.45 + 0.35 * sum); data[i + 3] = 255;
      }
    }
    const t = new DataTexture(data, W, H, RGBAFormat, UnsignedByteType);
    t.wrapS = t.wrapT = ClampToEdgeWrapping; t.generateMipmaps = true; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.needsUpdate = true;
    return t;
  })();

  const D = SNOW.drift, W = SNOW.wind, li = SNOW.light;
  const NST = Math.max(1, stones.length), NS = Math.round(D.streams * (coarse ? D.mobile : 1));
  const uniforms = {
    ...shared, tFlow: { value: flow }, tFlake: { value: flakes },
    uTime: { value: 0 }, uWind: { value: Array.from({ length: HISTORY }, () => new Vector2()) }, uDense: { value: 1 }, uDrift: { value: D.cover },
    uCool: { value: new Vector3(...li.cool) }, uLogoC: { value: new Vector3(...li.logo) }, uEnv: { value: new Vector3(li.env, li.dark, li.limit) },
    uFar: { value: new Vector4() }, uShutter: { value: SNOW.shutter }, uFocal: { value: 1 }, uWin: { value: new Vector4(-0.5, -0.5, 1, 1) },
    uStones: { value: stones.length ? stones : [new Vector4(0, -1e6, 0.1, 0)] },
    uStreamA: { value: Array.from({ length: NS }, () => new Vector4(0, 0, -1e4, 1)) },   // začátek x, vzdálenost y, vznik (s), trvání (s)
    uStreamB: { value: Array.from({ length: NS }, () => new Vector4(1, 0.1, 0, 0)) },     // délka, šířka (m), síla, náhoda
    uStreamC: { value: new Array(NS).fill(0) }                                             // posun větru při vzniku (m)
  };

  // ── Společné proudění a světlo ──
  const AIR = /* glsl */`
    uniform sampler2D tFlow, tPaint;
    uniform float uTime, uFocal, uShutter; uniform vec2 uWind[${HISTORY}], uCamT, uCamR; uniform vec4 uWin;
    uniform vec3 uRight, uUp, uFwd, uC0, uLogoA, uLogoB, uWarm, uSun, uCool, uLogoC, uEnv;
    vec4 cellAt(ivec2 i) { return texelFetch(tFlow, i & 63, 0); }
    vec4 flow(vec2 p) {                  // hladký šum −1…1, p v buňkách; prolnutí počítané přesně (textura míchá jen v 256 krocích – cukalo by)
      vec2 i = floor(p), f = p - i; f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); ivec2 c = ivec2(i);
      return mix(mix(cellAt(c), cellAt(c + ivec2(1, 0)), f.x), mix(cellAt(c + ivec2(0, 1)), cellAt(c + 1), f.x), f.y);
    }
    vec2 windAt(float ago) {             // (posun větru m, síla poryvu 0–1) před ago sekundami
      float x = clamp(ago / ${fl(STEP)}, 0.0, ${fl(HISTORY - 1.001)}); int i = int(x);
      return mix(uWind[i], uWind[i + 1], x - float(i));
    }
    // Světlo dopadající na sníh v bodě p: barva místa v záběru (rozmazaná), studená obloha, logo a světlé nebe vpravo
    vec3 snowLight(vec3 p, float dark) {
      vec2 at = viewToIpx((uView0 * vec4(p, 1.0)).xyz), q = vec2(at.x / uImage.x, 1.0 - at.y / uImage.y);   // obraz scény je vykreslený zdola nahoru
      vec3 env = textureLod(tPaint, q, 5.0).rgb, spot = textureLod(tPaint, q, 3.0).rgb;
      vec3 c = (uEnv.x * env + uCool) * mix(dark, 1.0, smoothstep(0.002, 0.035, dot(spot, vec3(0.2126, 0.7152, 0.0722))));   // ve stínu sníh o něco tmavší
      vec2 d = (at - uSun.xy) / uSun.z;
      c += uWarm * exp(-0.5 * dot(d, d));
      vec3 ld = uLogoB - uLogoA, lp = uLogoA + clamp(dot(p - uLogoA, ld) / dot(ld, ld), 0.0, 1.0) * ld - p;
      c += uK * uLogoC / (dot(lp, lp) + 1.6);
      float m = max(c.r, max(c.g, c.b)), h = 0.5 * uEnv.z;
      return m > h ? c * (h + (m - h) / (1.0 + (m - h) / h)) / m : c;                      // měkký strop
    }`;
  const over = { transparent: false, depthTest: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneMinusSrcAlphaFactor };
  const quad = () => {
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    return g;
  };
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(6.2832 * rnd());

  // ── Padající vločky ──
  const share = coarse ? SNOW.mobile : 1;
  const fallGeo = quad();
  {
    const list = [];
    SNOW.layers.forEach((l, li) => {
      const [z0, z1] = l.depth, n = Math.round(l.count * (li === 2 ? 1 : share));
      for (let j = 0; j < n; j++) {
        // dál víc vloček (víc prostoru), pozadí rovnoměrněji v měřítku, aby nesplynulo do jedné vzdálenosti
        const z = l.px ? z0 * (z1 / z0) ** rnd() : Math.cbrt(z0 ** 3 + rnd() * (z1 ** 3 - z0 ** 3)) * 0.55 + (z0 + rnd() * (z1 - z0)) * 0.45;
        const big = rnd() ** 2.2;                        // většina drobná, málo velkých
        const size = l.px ? (l.px[0] + big * (l.px[1] - l.px[0])) * z / 1860 : l.size[0] + big * (l.size[1] - l.size[0]);
        const fall = (l.fall[0] + (0.55 * big + 0.45 * rnd()) * (l.fall[1] - l.fall[0])) * (l.px ? 1 + z / 160 : 1);
        list.push([rnd(), rnd(), z, li, size, fall, 1.05 - 0.35 * big + 0.12 * (rnd() - 0.5), l.cover[0] + rnd() ** 1.6 * (l.cover[1] - l.cover[0]), rnd(), rnd(), rnd() * 2 - 1, rnd()]);
      }
    });
    const pos = new Float32Array(list.length * 4), flake = new Float32Array(list.length * 4), rand = new Float32Array(list.length * 4);
    list.forEach((v, i) => { pos.set(v.slice(0, 4), 4 * i); flake.set(v.slice(4, 8), 4 * i); rand.set(v.slice(8, 12), 4 * i); });
    fallGeo.setAttribute('aPos', new InstancedBufferAttribute(pos, 4));       // poloha 0–1 v okně, hloubka (m), vrstva
    fallGeo.setAttribute('aFlake', new InstancedBufferAttribute(flake, 4));   // velikost (m), pád (m/s), odezva na vítr, krytí
    fallGeo.setAttribute('aRnd', new InstancedBufferAttribute(rand, 4));
    fallGeo.instanceCount = list.length;
  }
  const [[L1, A1], [L2, A2]] = SNOW.eddies;
  const fallMesh = add(mesh(fallGeo, material(AIR + /* glsl */`
    attribute vec4 aPos, aFlake, aRnd; uniform float uDense; uniform vec4 uFar;
    varying vec2 vQ; varying vec4 vShape, vCol; varying vec3 vTurn;
    float z;
    // výchylka z víru v místě P (m; sousední vločky se stáčejí spolu) + vlastní třepotání vločky, čas t, síla poryvu g
    vec2 stray(vec2 P, float S, float t, float g) {
      vec2 a = (P - vec2(0.72 * S, 0.0)) / ${fl(L1)} + z * vec2(0.23, 0.41) + vec2(0.0, 0.03 * t);
      vec2 b = (P - vec2(0.85 * S, 0.0)) / ${fl(L2)} + z * vec2(0.71, 0.53) + vec2(0.11, -0.17) * t;
      float near = min(1.0, z / 7.0);                                           // u kamery proletí dřív, než ji vír stihne stočit
      vec2 own = flow(vec2(t * (0.9 + 1.7 * aRnd.w) + 64.0 * aRnd.x, 64.0 * aRnd.y)).xy;
      return near * (${fl(A1)} * (1.0 + 0.9 * g) * flow(a).xy + ${fl(A2)} * (1.0 + 1.6 * g) * flow(b).zw) + mix(${fl(SNOW.flutter[0])}, ${fl(SNOW.flutter[1])}, aRnd.y) * own * min(1.0, z / 2.5);
    }
    void main() {
      z = aPos.z;
      float t = uTime, late = ${fl(W.spread)} * (0.5 + 0.5 * flow(64.0 * aPos.xy * vec2(0.06, 0.03) + 3.7 * aPos.w).x);   // poryv dorazí všude jindy
      vec2 w = windAt(late), w1 = windAt(late + uShutter);
      vec2 S = vec2(w.x, w1.x) * aFlake.z;
      // celý záběr dokola: okraj navíc = největší výchylka z větru, takže se vločka vrací mimo obraz a pokaždé jinde. Okno se nemění
      // s velikostí stránky – jinak by po skrytí adresního řádku na telefonu všechny vločky přeskočily jinam.
      float M = 0.03 + 1.4 * min(1.0, z / 7.0) / z;
      vec4 box = aPos.w < 0.5 && uFar.y > uFar.x ? uFar : uFrustum;                 // vzdálené vločky na PC jen ve viditelném výřezu – hustší závoj ze stejného počtu
      vec2 cam = uCamT / z + uCamR, span = vec2(box.y - box.x, box.w - box.z) + 2.0 * M, win = box.xz - M + cam;
      float vy = aPos.y * span.y - aFlake.y * t * uUp.z / z - win.y, lap = floor(vy / span.y);
      vec2 s = win + vec2(mod(fract(aPos.x + 0.618034 * lap) * span.x + S.x / z - win.x, span.x), vy - lap * span.y);
      vQ = vec2(0.0); vShape = vCol = vec4(0.0); vTurn = vec3(0.0); gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      if (any(greaterThan(abs(s - cam - uWin.xy - 0.5 * uWin.zw), 0.5 * uWin.zw + M))) return;   // mimo viditelný výřez
      vec2 P = s * z, back = P - vec2(S.x - S.y, -aFlake.y * uShutter);          // kde je (m doprava, nahoru od osy) a kde byla na začátku expozice
      vec2 p1 = P + stray(P, w.x, t, w.y), p0 = back + stray(back, w1.x, t - uShutter, w1.y);
      vec3 p = uC0 + uFwd * z + uRight * p1.x + uUp * p1.y;
      // velikost (px): skutečná, rozostření mimo ostrou rovinu, nejméně min px (menší zůstane jen slabší)
      float px = aFlake.x * uFocal / z, coc = ${fl(SNOW.aperture)} * uFocal * abs(1.0 / z - ${fl(1 / SNOW.focus)});
      float least = z > ${fl(SNOW.layers[1].depth[1])} ? ${fl(SNOW.layers[0].min)} : ${fl(SNOW.layers[1].min)}, d = max(sqrt(px * px + coc * coc), least);
      vec2 blur = (p1 - p0) / z * uFocal; float lb = length(blur); vec2 e = lb > 0.02 ? blur / lb : vec2(0.0, -1.0);
      vec2 q = position.xy * vec2(0.5 * (d + lb) + 0.8, 0.5 * d + 0.8);
      vec2 off = q.x * e + q.y * vec2(-e.y, e.x);
      // převracení: vločka se kolébá a otáčí nepravidelně, z hrany je tenčí
      vec4 r = flow(vec2(0.35 * t * (0.5 + aRnd.w) + 64.0 * aRnd.w, 64.0 * aRnd.x + 0.5));
      float spin = 6.2832 * aRnd.x + aRnd.z * (1.1 * t + 2.6 * r.x) + atan(e.y, e.x), tilt = mix(0.38, 1.0, abs(sin(6.2832 * aRnd.y + (0.5 + 1.1 * aRnd.w) * t + 2.2 * r.y)));
      vQ = q; vShape = vec4(0.5 * d, 0.5 * lb, floor(aRnd.w * 7.999), coc / (px + coc + 1e-4)); vTurn = vec3(cos(spin), sin(spin), tilt);
      // hustota se mění: závoje unášené větrem i celkově v čase
      float veil = 0.5 + 0.5 * flow((vec2(P.x - 0.9 * w.x, P.y) / (4.0 + 0.28 * z)) + z * vec2(0.013, 0.37)).z;
      float a = aFlake.w * mix(z > ${fl(SNOW.layers[1].depth[1])} ? ${fl(SNOW.layers[0].veil)} : ${fl(SNOW.layers[1].veil)}, 1.0, smoothstep(0.3, 0.8, veil * uDense)) * mix(0.6, 1.0, tilt);
      a *= min(px * px / (d * d), 1.0) * d / (d + lb); if (a <= 0.0) return;
      vCol = vec4(snowLight(p, uEnv.y) * (0.82 + 0.36 * aRnd.y), a);
      gl_Position = projectionMatrix * viewMatrix * vec4(p + (uRight * off.x + uUp * off.y) / uFocal * z, 1.0);
    }`, /* glsl */`
    uniform sampler2D tFlake;
    varying vec2 vQ; varying vec4 vShape, vCol; varying vec3 vTurn;
    void main() {
      float f = 0.0, thick = 1.0;
      if (vShape.x > 1.4) {                                                             // od ~3 px je vidět nepravidelný tvar
        float id = floor(vShape.z + 0.5); vec2 cell = vec2(mod(id, 4.0), floor(id / 4.0));
        float lod = min(clamp(log2(32.0 / vShape.x) + 0.3, 0.0, 4.0) + 2.4 * vShape.w, 4.6), g = 0.0;
        for (int i = -2; i <= 2; i++) {                                                 // rozmazání pohybem: vločka sečtená podél dráhy
          vec2 q = vec2(vQ.x - 0.5 * float(i) * vShape.y, vQ.y) / vShape.x;
          vec2 u = vec2(vTurn.x * q.x - vTurn.y * q.y, (vTurn.y * q.x + vTurn.x * q.y) / vTurn.z);
          vec4 s = textureLod(tFlake, (cell + clamp(0.5 + 0.5 * u, 0.02, 0.98)) / vec2(4.0, 2.0), lod);
          float disc = 1.0 - smoothstep(0.35, 1.0, length(q));                           // rozostřená = měkký kotouč
          f += 0.2 * mix(s.r * step(max(abs(u.x), abs(u.y)), 1.0), disc, 0.75 * vShape.w); g += 0.2 * s.g;
        }
        f *= 1.0 + vShape.y / vShape.x; thick = mix(0.8 + 0.4 * g, 1.0, vShape.w);         // vCol.a už počítá s delší stopou
      } else {
        float x = max(abs(vQ.x) - 0.6 * vShape.y, 0.0) / (vShape.x + 0.4 * vShape.y); f = 1.0 - smoothstep(0.1, 1.0, length(vec2(x, vQ.y / vShape.x)));
      }
      float a = min(f * vCol.a, 1.0);
      gl_FragColor = vec4(vCol.rgb * thick * a, a);
    }`, uniforms, over)), 50);

  // ── Prašan nad ledem: zrnka v úzkých proudech, které vznikají jen v poryvu, vinou se po větru, obtékají kameny a mizí ──
  const driftGeo = quad();
  {
    const n = NS * D.grains, grain = new Float32Array(n * 4), rand = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      grain.set([i % NS, rnd(), Math.max(-2.6, Math.min(2.6, gauss())), -Math.log(1 - 0.98 * rnd())], 4 * i);   // proud, místo v něm 0–1, do strany (σ), výška (exp.)
      rand.set([rnd(), rnd(), rnd(), rnd()], 4 * i);
    }
    driftGeo.setAttribute('aGrain', new InstancedBufferAttribute(grain, 4)); driftGeo.setAttribute('aRnd', new InstancedBufferAttribute(rand, 4));
    driftGeo.instanceCount = n;
  }
  const driftMesh = add(mesh(driftGeo, material(AIR + /* glsl */`
    attribute vec4 aGrain, aRnd;
    uniform vec4 uStreamA[NS], uStreamB[NS], uStones[NST]; uniform float uStreamC[NS], uDrift; uniform sampler2D tGround; uniform vec4 uGround; const vec2 groundSize = vec2(145.0, 117.0);
    varying vec2 vQ; varying vec4 vCol; varying vec2 vShape;
    vec4 A, B; float born, wake, stop, along, above;                                        // above: výška zrnka nad sněhem
    // zrnko proudu před ago sekundami (svět, m)
    vec3 grain(float ago) {
      vec2 w = windAt(ago); float run = ${fl(D.speed)} * (w.x - born), t = uTime - ago;
      along = fract(aGrain.y + (aRnd.x - 0.35) * 0.8 * run / B.x);                        // zrnka proudem procházejí různě rychle
      vec2 p = vec2(A.x + 0.82 * run + (along - 0.5) * B.x, A.y);
      p.y += ${fl(D.slant)} * (p.x - A.x) * (0.4 + B.w);
      // had: proud se vine podle nerovností proudění nad ledem
      vec2 u = vec2(p.x * 0.16, p.y * 0.21 + 0.12 * t);
      p.y += ${fl(D.meander)} * (flow(u).x + 0.45 * flow(u * 2.9 + 7.3).y) * min(1.0, p.y / 14.0) + B.y * aGrain.z * (0.45 + 0.55 * (0.5 + 0.5 * flow(vec2(p.x * 0.5 - 0.2 * t, B.w * 60.0)).z));
      float gust = smoothstep(0.1, 0.7, w.y);
      // místy ho vítr zvedne a rozptýlí
      float up = smoothstep(0.25, 0.85, flow(vec2(p.x * 0.34 - 0.5 * t, p.y * 0.3 + 40.0 * B.w)).w) * gust;
      float h = aGrain.w * (${fl(D.height)} + ${fl(D.lift)} * up * aRnd.w * aRnd.w);
      h += 0.05 * aRnd.z * abs(flow(vec2(3.1 * t + 64.0 * aRnd.x, 64.0 * aRnd.z)).x);      // poskoky zrnka
      // obtékání kamenů: proudnice kolem válce, před kamenem nahoru, za ním závětří s drobnými víry
      wake = stop = 0.0;
      for (int i = 0; i < NST; i++) {
        vec4 s = uStones[i]; vec2 d = p - s.xy; float r2 = s.z * s.z;
        if (abs(d.x) > 7.0 * s.z || abs(d.y) > 3.0 * s.z) continue;
        float y0 = d.y + 0.02 * s.z, y = y0;
        // proud mířící přímo doprostřed se o kámen rozbije – jinak by zrnka letěla skrz
        stop = max(stop, (1.0 - smoothstep(0.12, 0.3, abs(y0) / s.z)) * smoothstep(-1.05, -0.7, d.x / s.z) * (1.0 - smoothstep(3.0, 6.5, d.x / s.z)));
        for (int k = 0; k < 4; k++) y = y0 + y * r2 / max(d.x * d.x + y * y, r2);
        // odklon i nadzvednutí vyznívají plynule – na hranici vlivu kamene zrnko neposkočí
        p.y += (s.y + y - p.y) * (1.0 - smoothstep(1.6, 3.0, abs(d.y) / s.z)) * (1.0 - smoothstep(4.0, 7.0, abs(d.x) / s.z)); d = p - s.xy;
        float front = (1.0 - smoothstep(1.0, 2.4, length(d) / s.z)) * (1.0 - smoothstep(-0.4, 0.8, d.x / s.z));
        h += front * 0.22 * s.z * aRnd.w * aRnd.y;
        float lee = smoothstep(0.2, 1.1, d.x / s.z) * (1.0 - smoothstep(2.5, 6.5, d.x / s.z)) * (1.0 - smoothstep(0.7, 1.5, abs(d.y) / s.z));
        wake = max(wake, lee);
        vec4 c = flow(vec2(1.4 * t + 9.0 * aRnd.x, 1.1 * d.x / s.z + 23.0 * aRnd.z));
        p += lee * s.z * vec2(0.22, 0.3) * c.xy; h += lee * 0.2 * s.z * aRnd.w * (0.5 + 0.5 * c.z);
      }
      above = 0.008 + h; return vec3(p, above + textureLod(tGround, ((p - uGround.xy) / uGround.zw * (groundSize - 1.0) + 0.5) / groundSize, 0.0).r);   // kopíruje terén
    }
    void main() {
      int id = int(aGrain.x + 0.5); A = uStreamA[id]; B = uStreamB[id]; born = uStreamC[id];
      float age = (uTime - A.z) / A.w;
      vQ = vec2(0.0); vCol = vec4(0.0); vShape = vec2(1.0, 0.0); gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      if (age <= 0.0 || age >= 1.0) return;
      vec3 p0 = grain(uShutter), p = grain(0.0);
      vec3 v = p - uC0; float z = dot(v, uFwd); if (z < 1.5) return;
      vec3 b = p0 - uC0; vec2 m = vec2(dot(v, uRight), dot(v, uUp)) / z - vec2(dot(b, uRight), dot(b, uUp)) / max(dot(b, uFwd), 1.0);
      m *= uFocal * (0.45 + 0.9 * aRnd.z); float lb = min(length(m), 90.0); vec2 e = lb > 0.02 ? normalize(m) : vec2(1.0, 0.0);
      bool haze = aRnd.y > 0.93;                                                            // pár měkkých šmouh spojí zrnka v poloprůhledný proud
      float px = haze ? 0.05 * uFocal / z : (0.0011 + 0.0021 * aRnd.x * aRnd.x) * uFocal / z, d = max(px, 1.15);
      if (haze) lb += 0.5 * uFocal / z;
      vec2 q = position.xy * vec2(0.5 * (d + lb) + 0.7, 0.5 * d + 0.7), off = q.x * e + q.y * vec2(-e.y, e.x);
      vQ = q; vShape = vec2(0.5 * d, 0.5 * lb);
      // síla: proud naběhne a pozvolna zmizí, ke koncům řídne, uvnitř nepravidelné chomáče; výš a v dálce slabší, v závětří řídký
      float a = B.z * smoothstep(0.0, 0.2, age) * (1.0 - smoothstep(0.5, 1.0, age)) * pow(max(sin(3.14159 * along), 0.0), 0.8);
      a *= smoothstep(-0.35, 0.55, flow(vec2(along * B.x * 0.55 + 20.0 * B.w, aGrain.z * 0.7 + 0.5 * uTime)).y);
      a *= exp(-3.2 * above) * (1.0 - 0.72 * wake) * (1.0 - stop) * smoothstep(3.6, 6.5, p.y) * (1.0 - smoothstep(30.0, 60.0, p.y));
      a *= haze ? 0.075 : (0.12 + 0.88 * aRnd.w * aRnd.w * aRnd.w) * mix(1.0, 0.5, smoothstep(8.0, 34.0, p.y)) * d / (d + 0.12 * lb);
      if (a <= 0.0) return;
      vCol = vec4(snowLight(p, 0.45), min(uDrift * a, 0.9));
      gl_Position = projectionMatrix * viewMatrix * vec4(p + (uRight * off.x + uUp * off.y) / uFocal * z, 1.0);
    }`, /* glsl */`
    varying vec2 vQ; varying vec4 vCol; varying vec2 vShape;
    void main() {
      float x = max(abs(vQ.x) - vShape.y, 0.0), r = length(vec2(x, vQ.y)) / vShape.x, tail = 1.0 - smoothstep(0.35, 1.0, abs(vQ.x) / (vShape.y + vShape.x));
      float a = (1.0 - smoothstep(0.2, 1.0, r)) * tail * vCol.a;
      gl_FragColor = vec4(vCol.rgb * a, a);
    }`, uniforms, { ...over, defines: { NST, NS } })), 45);

  // ── Sníh z hřebenů dun: pás nad skutečným hřebenem, uvnitř ho kreslí proudění natažené po větru – žádné částice, ty by v dálce byly menší než pixel ──
  const G = SNOW.ridge, ridgeGeo = new BufferGeometry();
  {
    const base = [], info = [], run = [], index = [];
    RIDGES.forEach((line, id) => {
      // s: cesta po větru (m) v hloubce hřebenu, podle polohy na obrazovce – x ve světě by se u šikmých hřebenů místy vracelo zpět
      const far = line.reduce((sum, v, k) => sum + (k % 3 === 1 ? v : 0), 0) * 3 / line.length, at = k => line[k] / line[k + 1] * far, s0 = at(0), s1 = at(line.length - 3), fade = Math.min(0.22 * far, 0.4 * (s1 - s0));
      const tall = G.height[0] + G.height[1] * far;
      let crest = -Infinity, away = 0, lift = 0, last = null, deep = line[1];            // crest: výška, ve které letí sníh z posledního vrcholu, away: jak daleko od něj, lift: jak silně se tu odtrhává
      for (let k = 0; k + 5 < line.length; k += 3) {
        const from = at(k), to = at(k + 3), n = Math.max(1, Math.round((to - from) / (0.009 * far))), rise = (line[k + 5] - line[k + 2]) / Math.max(1, to - from);   // sloupec po ~17 px
        for (let i = k ? 1 : 0; i <= n; i++) {
          const t = i / n, s = from + (to - from) * t, step = last === null ? 0 : s - last, [x0, y0, z0] = [0, 1, 2].map(c => line[k + c] + (line[k + 3 + c] - line[k + c]) * t);
          deep += (y0 - deep) * (1 - Math.exp(-step / (4 * tall))); const x = x0 / y0 * deep, y = deep, z = 2.2 + (z0 - 2.2) / y0 * deep;   // na obrazovce stejné místo, jen hloubka bez skoků (kde hřeben zakryje bližší duna) – jinak se proud ve vzduchu zlomí do špičky
          crest -= G.sink * step; away += step; if (z >= crest) { crest = z; away *= Math.exp(-step / (1.5 * tall)); }
          lift += (1 - 0.9 * smooth((rise - 0.02) / 0.2) - lift) * (1 - Math.exp(-step / (1.6 * tall))) * (1 - smooth((crest - z) / (0.3 * tall)));   // do svahu sníh jen klouže, odtrhne se až na vrcholu a sílí postupně; co už letí nad terénem, svah pod tím nemění (jinak svislá hrana)
          const v = base.length / 3; if (last !== null) index.push(v - 2, v, v - 1, v - 1, v, v + 1);
          for (const edge of [0, 1]) { base.push(x, y, z); info.push(crest - z, away, id + 1, edge); run.push(s, lift * smooth((s - s0) / fade) * smooth((s1 - s) / fade)); }   // konce hřebenu do ztracena
          last = s;
        }
      }
    });
    ridgeGeo.setAttribute('position', new BufferAttribute(new Float32Array(base), 3)); ridgeGeo.setAttribute('aInfo', new BufferAttribute(new Float32Array(info), 4)); ridgeGeo.setAttribute('aRun', new BufferAttribute(new Float32Array(run), 2)); ridgeGeo.setIndex(index);
  }
  const ridgeMesh = add(mesh(ridgeGeo, material(AIR + /* glsl */`
    attribute vec4 aInfo; attribute vec2 aRun; varying vec4 vAt, vCol; varying vec3 vWind; varying float vRise;
    void main() {
      float H = ${fl(G.height[0])} + ${fl(G.height[1])} * position.y;
      vec2 w = windAt(${fl(W.spread)} * (0.5 + 0.5 * flow(vec2(aRun.x / 210.0 + 7.3 * aInfo.z, 3.1 * aInfo.z)).x));   // poryv dorazí na každý hřeben jindy
      vWind = vec3(w.x * ${fl(G.speed)}, smoothstep(0.14, 0.75, w.y), aInfo.z); 
      float h = mix(-0.12 * H, aInfo.x + 1.5 * H, aInfo.w); vec3 p = position + vec3(0.0, 0.0, h);
      vAt = vec4(aRun.x, h, aInfo.x, aInfo.y) / H;                                            // vše v násobcích výšky pásu
      vRise = p.z / H;
      vCol = vec4(0.95 * snowLight(p, 1.0) * mix(vec3(1.0), vec3(0.79, 0.99, 1.14), smoothstep(100.0, 320.0, position.y)), ${fl(G.cover)} * aRun.y * smoothstep(130.0, 230.0, position.y) * mix(0.5, 1.7, smoothstep(300.0, 560.0, position.y)));   // nejsilněji z vysokých hřebenů proti obloze, bližší duna za logem jen slabě
      vec4 v = viewMatrix * vec4(p, 1.0), near = projectionMatrix * vec4(0.94 * v.xyz, 1.0);
      gl_Position = projectionMatrix * v; gl_Position.z = near.z / near.w * gl_Position.w;     // v hloubce o kousek blíž – hrubší síť dun pás u hřebenu neuřízne
    }`, /* glsl */`
    uniform sampler2D tFlow; uniform float uTime; varying vec4 vAt, vCol; varying vec3 vWind; varying float vRise;
    vec4 cellAt(ivec2 i) { return texelFetch(tFlow, i & 63, 0); }
    vec4 flow(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); ivec2 c = ivec2(i); return mix(mix(cellAt(c), cellAt(c + ivec2(1, 0)), f.x), mix(cellAt(c + ivec2(0, 1)), cellAt(c + 1), f.x), f.y); }
    void main() {
      float v = vAt.y - vAt.z, a = vCol.a * vWind.y * smoothstep(-0.12, 0.04, vAt.y) * exp(-vAt.w / ${fl(G.trail)});   // v: výška nad proudem z vrcholu
      a *= v > 0.0 ? exp(-4.6 * v / (1.0 + 0.3 * min(vAt.w, 8.0))) * (1.0 - smoothstep(0.9, 1.5, v)) : mix(0.34, 1.0, exp(5.0 * v / (1.0 + 0.16 * vAt.w)));   // dál od vrcholu se proud rozšiřuje, pod ním řídký padající závoj
      if (a < 0.004) discard;
      float x = vAt.x - vWind.x / 9.0; vec2 bend = flow(vec2(x * 0.16 + 5.0 * vWind.z, 0.1 * uTime)).xy;                // proud se vlní nahoru a dolů
      float y = vRise + ${fl(0.6 * G.sink)} * vAt.x + 0.22 * bend.x;                                                       // vlákna jdou po větru, ne podél svahu
      float puff = smoothstep(-0.15, 0.55, flow(vec2(x * 0.11 + 9.7 * vWind.z, 3.3 * vWind.z)).w);                        // zvedá se jen místy
      float thread = 0.68 * flow(vec2(x * 0.24, y * 2.3 + 11.0 * vWind.z)).y + 0.32 * flow(vec2(x * 0.7, y * 6.5)).z;   // jemná vlákna po větru
      a *= 2.4 * puff * smoothstep(-0.55, 0.55, thread); a = 0.62 * (1.0 - exp(-a / 0.62));                              // měkký strop – nikdy neprůhledný pruh
      gl_FragColor = vec4(vCol.rgb * a, a);
    }`, uniforms, over)), 44);

  // ── Vítr a prašan v čase (procesor: jen pár čísel za snímek) ──
  const salt = Math.random() * 1000, hash = n => { const s = Math.sin(n * 12.9898 + salt) * 43758.5453; return s - Math.floor(s); };
  const noise = (x, ch) => { const i = Math.floor(x), f = x - i, k = f * f * (3 - 2 * f), a = hash(i + 311.7 * ch), b = hash(i + 1 + 311.7 * ch); return 2 * (a + (b - a) * k) - 1; };   // −1…1 bez periody
  const gusts = []; let next = 3.5 + 3 * Math.random(), shift = 0, clock = -1, history = [], budget = 0, warm = 4;   // warm: první snímky (pod loaderem) se prašan kreslí naprázdno, aby se první poryv nezasekl
  function strength(t) {                              // síla poryvu 0–1; poryvy se mohou překrývat a uvnitř nejsou hladké
    let g = 0;
    for (const p of gusts) { const a = t - p.at; g += p.power * smooth(a / p.rise) * (1 - smooth((a - p.rise - p.hold) / p.decay)); }
    return Math.min(1, g) * (0.8 + 0.2 * noise(1.3 * t, 4));
  }
  function record(t, g) { history.push([t, shift, g]); while (history.length > 2 && history[1][0] < t - STEP * HISTORY) history.shift(); }
  function spawn(t, g) {
    const i = uniforms.uStreamA.value.findIndex(s => t - s.z >= s.w); if (i < 0) return;        // všechny proudy ještě žijí
    const y = D.range[0] * (D.range[1] / D.range[0]) ** (Math.random() ** 0.85), long = pick(D.length) * (0.6 + y / 40), win = uniforms.uWin.value;   // blíž častěji
    uniforms.uStreamA.value[i].set((win.x + win.z * Math.random()) * y - 0.4 * long - 1.5 + 3 * (Math.random() - 0.5), y, t, pick(D.life));   // v záběru, vítr ho nese doprava
    uniforms.uStreamB.value[i].set(long, pick(D.width) * (0.7 + y / 40), (0.45 + 0.55 * Math.random()) * (0.5 + 0.5 * g), Math.random());
    uniforms.uStreamC.value[i] = shift;
  }
  function update(t, still) {
    uniforms.uTime.value = still ? 0 : t;
    if (still) { uniforms.uWind.value.forEach(v => v.set(0, 0)); driftMesh.visible = ridgeMesh.visible = false; return; }
    if (clock < 0) { for (let i = HISTORY + 1; i > 0; i--) history.push([t - i * STEP, -i * STEP * W.base, 0]); clock = t; }
    const dt = Math.min(0.12, Math.max(0, t - clock)); clock = t;
    if (t > next) {
      const p = { at: t, power: pick(W.power), rise: pick(W.rise), hold: pick(W.hold), decay: pick(W.decay) };
      gusts.push(p); next = t + p.rise + p.hold + pick(W.every); while (gusts.length > 3) gusts.shift();
      if (Math.random() < 0.35) gusts.push({ ...p, at: t + p.rise + 1.2 * Math.random() + 0.6, power: 0.7 * p.power });   // občas dvojitý
    }
    const g = strength(t), breeze = W.base * (1 + 0.5 * noise(0.09 * t, 1) + 0.28 * noise(0.37 * t, 2));
    shift += (breeze + W.gust * g) * dt; record(t, g);
    let k = history.length - 1;
    uniforms.uWind.value.forEach((v, i) => {
      const at = t - i * STEP; while (k > 0 && history[k][0] > at) k--;
      const a = history[k], b = history[Math.min(k + 1, history.length - 1)], f = b[0] > a[0] ? Math.min(1, Math.max(0, (at - a[0]) / (b[0] - a[0]))) : 0;
      v.set(a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f);
    });
    uniforms.uDense.value = 1 + 0.32 * noise(0.045 * t, 5) + 0.12 * noise(0.17 * t, 6);     // sněží chvíli víc, chvíli míň
    budget = g > D.from ? Math.min(3, budget + D.rate * (coarse ? D.mobile : 1) * (g - D.from) * dt) : 0;
    while (budget >= 1) { budget--; spawn(t, g); }
    ridgeMesh.visible = warm > 0 || uniforms.uWind.value.some(v => v.y > 0.14);
    driftMesh.visible = warm-- > 0 || uniforms.uStreamA.value.some(s => t - s.z < s.w);
  }
  // Viditelný výřez záběru (tan: vlevo, dole, šířka, výška) a měřítko (px na tan)
  function layout(left, bottom, width, height, focal) {
    uniforms.uWin.value.set(left, bottom, width, height); uniforms.uFocal.value = focal;
    if (!coarse) uniforms.uFar.value.set(left, left + width, bottom, bottom + height);   // na dotyku ne – skrytí adresního řádku by vločky přeházelo
  }
  return { uniforms, update, layout };
}

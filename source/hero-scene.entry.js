/* Hero homepage – zasněžená pláň jako 3D v three.js (27. 12. 2026): kolosální hladký monolit a u loga dva plné kvádry, duny k obzoru, dvě antické
   hlavy zabořené ve sněhu a svítící logo. Vše do modra. Od 29. 12. 2026 je stránka ukazuje ZRCADLOVĚ (obrací je až finalMat): stavba a velká hlava
   jsou na stránce vpravo, malá hlava vlevo; „vlevo / vpravo“ v kódu a datech níž znamená strany ve světě, tedy na stránce opačně.
   – Zem je rozdělená na pásy podle vzdálenosti (meta.layers), každý vyrenderovaný v Cycles zvlášť i s tím, co zakrývá bližší pás.
     Obraz pásu je promítnutý z původní kamery na síť podle jeho skutečné hloubky, takže se kamera může hýbat a nic se nepropadá.
   – Hlavy jsou 3D sítě s vlastní UV mapou a vypečeným světlem.
   – Živě se počítá obloha s mraky, logo (neon, vznášení, digitální pohyb), jeho světlo na sněhu, sníh (hero-snow.js) a postprocess
     (záře, viněta, Filmic jako 3D LUT).
   Data: Documents/Blender/hero-zima/skripty-duna/{bl-duna-web,duna-web}.py → images/homepage/hero/duna/.
   Souřadnice „ipx“ = pixely celého renderu i s přesahem (meta.image 2400 × 2130); původní záběr 1920 × 1740 (náhradní obrázek,
   zarámování v CSS) začíná na meta.pad.
   Sestavení: source/ → npm run build → ../hero-scene.bundle.js (načítá hero-scene.js). */
import {
  WebGLRenderer, WebGLRenderTarget, HalfFloatType, Scene, Camera, Mesh, BufferGeometry, BufferAttribute, PlaneGeometry,
  ShaderMaterial, Texture, NoColorSpace, LinearFilter, LinearMipmapLinearFilter, Matrix4, Vector2, Vector3, Vector4,
  Quaternion, Euler, CustomBlending, OneFactor, OneMinusSrcAlphaFactor, DoubleSide, AlwaysDepth, RepeatWrapping, MirroredRepeatWrapping, DataTexture, RedFormat
} from 'three';
import { LUT_GLSL } from './scene-glsl.js';
import { cursorFollow } from './cursor-follow.js';
import { nextFrame, gpuTurns } from './gpu-turn.js';
import { SNOW, createSnow } from './hero-snow.js';

const DIR = 'images/homepage/hero/duna/homapage-hero-duna-';
const ASSETS = '?v=4';
const LUT = 'images/homepage/hero/3d/homapage-hero-3d-lut.png?v=12';   // společné s vodou ve službách
const MAX_PIXELS = { fine: 4.2e6, coarse: 1.6e6 };   // strop pixelů vykreslované plochy (výřez + okraj) – 1920 × 1080 celé v plném rozlišení
const MARGIN = 140;                                  // ipx kolem výřezu: dosah záře
const FPS = 30;                                      // scéně stačí ~30 snímků (uživatel 22. 12. 2026) – grafika má rezervu pro zbytek stránky
// Úvodní loader skončí, až scéna běží plynule: frames snímků po sobě ve stejném rytmu (žádný odstup není o víc než spread × delší
// než běžný odstup – jeden dva delší se jen nezapočítají, viditelný zásek nad 50 ms začne počítat znovu) a běžný odstup je kratší
// než slow ms. Pomalá grafika (běžný odstup z aspoň lag snímků ≥ slow, nebo z 15 odstupů aspoň rough nepravidelných)
// si do té doby snižuje rozlišení; na nejnižším už stačí, že běží. Nejdéle max ms od prvního snímku.
const WARM = { frames: 24, spread: 1.6, rough: 4, slow: 36, lag: 8, max: 8000 };
const MOTION = {
  logo: { lift: 0.035, period: 5.2, tilt: 0.4 },      // vznášení loga: m, s, ° (běží pořád)
  // Digitální pohyb loga (22. 12. 2026, místo vlnění): písmena jsou rozřezaná na rows vodorovných řádků, které po krocích uskakují jen
  // o pár px do stran – vnitřek písmen stojí, hýbou se jen jejich hrany (přání uživatele: opravdu jemně a bez RGB). live: podíl kroků
  // (délka tick s), ve kterých pár řádků uskočí o jitter (m); scan: pruh, který občas projede písmeny; burst: jemný glitch každých every s –
  // steps kroků po step s, řádky uskočí až o shift (m). Najetí na logo i odjetí ho spustí.
  // Uživatel 22. 12. 2026: glitch rychlejší – kroky skoro každý snímek a glitch častěji.
  digital: {
    rows: 24, tick: [0.03, 0.07], live: 0.5, jitter: 0.03,
    scan: { every: [1.2, 2.8], length: 0.4, size: 3, shift: 0.03 },
    burst: { every: [1.6, 3.8], steps: [5, 8], step: [0.02, 0.045], shift: 0.075 }
  },
  // Záře loga jako živý neon: breath = pomalé dýchání (± podíl, periody s), drift = nepravidelné kolísání, sag = občasné pohasnutí
  // (každých every s, o depth, trvá length s) a po něm rozjasnění (surge); ripple = vlny světla, které běží po písmenech.
  // limit: nejslabší a nejsilnější záře – nad 1,2 by místo modré začala bělat. Pohasnutí jsou pozvolná a nejvýš jedno za every.
  neon: { breath: 0.14, periods: [4.7, 7.3], drift: 0.2, sag: { every: [3.5, 8], depth: [0.25, 0.5], length: [0.5, 1.1] }, surge: 0.15, ripple: 0.14, limit: [0.45, 1.2] },
  // Problikávání neonu (29. 12. 2026): občas lehce (soft) a jednou za čas výrazněji (hard) – dips rychlých poklesů o depth, každý trvá length s.
  // gap: odstup začátků poklesů – nejvýš tři za sekundu (fotosenzitivita), ani mezi dvěma problikáními jich nesmí být víc.
  flicker: { soft: { every: [2.2, 5.5], dips: [1, 2], depth: [0.16, 0.32] }, hard: { every: [10, 17], dips: [2, 3], depth: [0.6, 0.76] }, length: [0.09, 0.22], gap: [0.36, 0.8] }
};
// Najetí myší na logo (na dotyku ťuknutí, další ťuknutí vypne): zpomalí se čas – logo a mraky na scene ×, sníh na snow ×.
// time: rychlost zpomalení / návratu (1/s), pad: okraj loga pro najetí / prst (ipx, nejméně 44 px na výšku).
const SLOW = { scene: 0.07, snow: 0.02, time: [9, 5], pad: [16, 26] };
// S najetím / ťuknutím na logo se kolem něj obraz rozloží do RGB a paprskovitě od něj rozmaže; logo zůstane ostré (30. 12. 2026 na všech
// zařízeních). view: střední velikost výřezu na telefonu (ipx) – na tabletu a PC je záběr širší a efekt o to silnější, ať vypadá stejně.
// rgb: rozklad pozadí kolem loga (ipx; dál od loga slábne na far), halo: rozklad jeho modré záře (ipx), blur: rozmazání u okrajů (ipx),
// speed: nástup / odchod – dva dojezdy za sebou (1/s), tedy měkký rozjezd i dojezd.
const TAP = { rgb: 7, far: 0.45, halo: 16, blur: 26, view: 1130, speed: [[11, 7], [10, 6]] };
// Mraky: vodorovné vrstvy nad plání ve výškách decks (m) – perspektiva je u obzoru zploští do pruhů; cover: práh hustoty, soft: jak
// měkké mají okraje, wind: posun doprava (m/s; vyšší vrstvy o trochu rychleji), seed: které místo oblohy je nad plání při startu
const CLOUDS = { decks: [250, 310, 380, 470, 580], cover: 0.49, soft: 0.17, wind: 9, seed: [3.1, 7.7] };
// Perspektiva podle kurzoru (reference mdx.so): kamera se skutečně posouvá do stran a nahoru / dolů – hlava vlevo a sníh u spodní hrany
// ujíždějí nejvíc, logo méně, stavba a obloha skoro stojí – a jemně se natočí za kurzorem; horizont zůstává vodorovný.
// shift: posun kamery (m) [do strany, nahoru], turn: natočení (°) [do strany, nahoru]; odezva na kurzor a dojezd (pružina)
// jsou společné s vodou ve službách – FOLLOW v cursor-follow.js. Data počítají s tímto rozsahem (přesah renderu, viditelné části hlav).
const CAMERA = { shift: [0.85, 0.64], turn: [0.3, 0.2] };

// ── Sdílené GLSL ───────────────────────────────────────────────────────────────
const COMMON = /* glsl */`
#define ROWS ${MOTION.digital.rows}
uniform vec2 uImage;
uniform vec4 uFrustum;   // tan: levá, pravá, spodní, horní hrana záběru
uniform vec4 uR;         // vykreslovaná plocha v ipx (x, y, š, v)
uniform float uK;        // síla světla loga (živý neon kolem 1)
uniform float uLife;     // čas loga (s)
float lampK() { return max(uK, 0.45); }   // písmena svítí vždy aspoň tolik, aby se poznala od světlého sněhu za nimi; při probliknutí je ztmaví finalMat
float ripple(float x) { return 1.0 + ${MOTION.neon.ripple.toFixed(2)} * (0.6 * sin(1.1 * x - 1.7 * uLife) + 0.4 * sin(2.3 * x + 1.1 * uLife + 1.9)); }   // světlo běží po písmenech; x (m od středu loga)
uniform float uCut[ROWS]; // posun řádků písmen do strany (m) – digitální pohyb loga
uniform mat4 uView0;     // pohled původní kamery – v jejím záběru jsou vypečené obrazy
vec3 decU(vec3 e, float m) { return m * pow(e, vec3(2.2)); }
vec2 viewToIpx(vec3 v) {
  vec2 t = v.xy / -v.z;
  return vec2((t.x - uFrustum.x) / (uFrustum.y - uFrustum.x), (uFrustum.w - t.y) / (uFrustum.w - uFrustum.z)) * uImage;
}
vec2 rtUv(vec2 ipx) { return vec2((ipx.x - uR.x) / uR.z, 1.0 - (ipx.y - uR.y) / uR.w); }
float inside(vec2 uv) { return step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0); }
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
`;
const QUAD_VS = /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const pick = ([a, b]) => a + Math.random() * (b - a);
const loadBitmap = src => fetch(src)
  .then(r => (r.ok ? r.blob() : Promise.reject(new Error(src))))
  .then(blob => createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
function texture(image, mip = false) {
  const t = new Texture(image);
  t.colorSpace = NoColorSpace; t.flipY = false;
  t.generateMipmaps = mip; t.minFilter = mip ? LinearMipmapLinearFilter : LinearFilter; t.magFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
}
const rowMatrix = rows => new Matrix4().set(...rows.flat());
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export async function mountHeroScene({ track, stage, scene: host, image, onReady, onProgress }) {
  const progress = value => { onProgress?.(value); };   // průběh přípravy pro úvodní loader (0…1)
  const coarse = window.matchMedia('(hover: none), (pointer: coarse)');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const tier = !coarse.matches && image.offsetWidth * Math.min(window.devicePixelRatio || 1, 1.5) > 1200 ? '2x' : '1x';
  const get = (url, as) => fetch(url).then(r => (r.ok ? r[as]() : Promise.reject(new Error(url))));
  const meta = await get(DIR + 'meta.json' + ASSETS, 'json');
  // telefon s jemným displejem: krajina od loga k obzoru v plném rozlišení (jen 0,2 MB), velké popředí, skála a hlavy v polovičním
  const fine = tier === '1x' && window.devicePixelRatio >= 2, names = [...meta.layers, ...meta.heads].map(m => DIR + m.name + (fine && /^[b-g]$/.test(m.name) ? '-2x' : `-${tier}`) + '.webp' + ASSETS);
  let loaded = 0;
  const [bin, lutImg, logoImg, glowImg, ...images] = await Promise.all(
    [get(DIR + 'data.bin' + ASSETS, 'arrayBuffer'), ...[LUT, DIR + 'logo.webp' + ASSETS, DIR + 'zare.webp' + ASSETS, ...names].map(loadBitmap)]
      .map((file, i, all) => file.then(data => { progress(0.05 + 0.3 * ++loaded / all.length); return data; })));
  const [W, H] = meta.image, [PX, PY] = meta.pad, [IW, IH] = meta.frame;
  const [FL, FR, FB, FT] = meta.camera.frustum, P = meta.post;
  const rectV = r => new Vector4(...r);

  // ── Renderer ───────────────────────────────────────────────────────────────
  const renderer = new WebGLRenderer({ antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'default' });
  if (!renderer.extensions.has('EXT_color_buffer_float') && !renderer.extensions.has('EXT_color_buffer_half_float')) {
    renderer.dispose(); throw new Error('bez HDR render targetů');
  }
  renderer.autoClear = false;
  renderer.debug.checkShaderErrors = false;   // dotaz na chyby shaderu čeká na celou frontu grafiky a zastavil by stránku (loader)
  const canvas = renderer.domElement;
  canvas.className = 'hero-landscape__canvas';
  canvas.setAttribute('aria-hidden', 'true');

  // ── Kamera = kamera z Cycles (svět Blenderu, osa Z nahoru) ─────────────────
  const camera = new Camera();
  rowMatrix(meta.camera.matrix).decompose(camera.position, camera.quaternion, camera.scale);
  camera.updateMatrixWorld(true);
  const view = camera.matrixWorldInverse, view0 = view.clone();   // aktuální kamera (hýbe se s kurzorem) / původní (vypečené obrazy)
  const C0 = camera.position.clone(), Q0 = camera.quaternion.clone();
  const camRight = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
  const camUp = new Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
  const camFwd = new Vector3().setFromMatrixColumn(camera.matrixWorld, 2).negate();
  const tmp = new Vector3();
  function toIpx(p, out = new Vector2(), m = view0) {
    const v = tmp.copy(p).applyMatrix4(m);
    return out.set(((v.x / -v.z) - FL) / (FR - FL) * W, (FT - v.y / -v.z) / (FT - FB) * H);
  }

  // ── Textury a sdílené uniformy ─────────────────────────────────────────────
  const tex = { lut: texture(lutImg), logo: texture(logoImg, true), glow: texture(glowImg) };
  const maps = images.map(img => { const t = texture(img, true); t.wrapS = MirroredRepeatWrapping; t.onUpdate = () => { img.close?.(); t.onUpdate = null; }; return t; });   // dekódovaný obrázek se po nahrání zahodí
  const U = {
    uImage: { value: new Vector2(W, H) }, uFrustum: { value: new Vector4(FL, FR, FB, FT) }, uR: { value: new Vector4(0, 0, W, H) },
    uK: { value: 1 }, uLife: { value: 0 }, uCut: { value: new Array(MOTION.digital.rows).fill(0) }, uView0: { value: view0 }
  };
  const material = (vs, fs, own = {}, extra = {}) => new ShaderMaterial({
    uniforms: { ...U, ...own }, vertexShader: COMMON + vs, fragmentShader: COMMON + fs, depthTest: false, depthWrite: false, ...extra
  });
  const target = (samples = 0, depth = false) => new WebGLRenderTarget(1, 1, {
    type: HalfFloatType, depthBuffer: depth, stencilBuffer: false, samples, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false
  });

  // ── Geometrie z Blenderu ───────────────────────────────────────────────────
  function decode(g) {
    const q = new Uint16Array(bin, g.pos, g.verts * 3), pos = new Float32Array(g.verts * 3);
    for (let i = 0; i < pos.length; i++) pos[i] = g.min[i % 3] + q[i] / 65535 * g.size[i % 3];
    return { pos, index: new Uint16Array(bin, g.idx, g.tris * 3) };
  }
  function geometry(attrs, index) {
    const geo = new BufferGeometry();
    for (const [name, [array, size]] of Object.entries(attrs)) geo.setAttribute(name, new BufferAttribute(array, size));
    if (index) geo.setIndex(new BufferAttribute(index, 1));
    return geo;
  }
  const mesh = (geo, mat) => { const m = new Mesh(geo, mat); m.frustumCulled = false; return m; };
  // Celá scéna = jedno vykreslení (jedno převzorkování MSAA za snímek); pořadí vrstev určuje renderOrder.
  const world = new Scene();
  const add = (m, order) => { m.renderOrder = order; world.add(m); return m; };
  const over = { side: DoubleSide, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor };   // barva násobená krytím

  // 1) Obloha: tmavá nahoře, u obzoru svítící opar, mraky ve vrstvách a měkké pruhy světla zprava.
  //    Mraky jsou měkké → kreslí se v třetinovém rozlišení do vlastního cíle. Šum pro ně (hladký, bez švů, 16 buněk) připraví grafika při startu.
  const noiseRT = new WebGLRenderTarget(512, 512, { type: HalfFloatType, depthBuffer: false, stencilBuffer: false, wrapS: RepeatWrapping, wrapT: RepeatWrapping, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter });
  const noiseMat = material(QUAD_VS, /* glsl */`
    varying vec2 vUv;
    float cell(vec2 i, float p, float c) { i = mod(i, p) + c * 7.31; vec3 q = fract(vec3(i.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float vn(vec2 x, float p, float c) { vec2 i = floor(x), f = x - i; f = f * f * (3.0 - 2.0 * f); return mix(mix(cell(i, p, c), cell(i + vec2(1.0, 0.0), p, c), f.x), mix(cell(i + vec2(0.0, 1.0), p, c), cell(i + 1.0, p, c), f.x), f.y); }
    float fbm(vec2 u, float c) { float s = 0.0, a = 1.0, n = 0.0, p = 16.0; for (int i = 0; i < 5; i++) { s += a * vn(u * p, p, c + 5.0 * float(i)); n += a; a *= 0.56; p *= 2.0; } return s / n; }
    void main() { gl_FragColor = vec4(fbm(vUv, 1.0), fbm(vUv, 31.0), fbm(vUv, 61.0), 1.0); }`);
  const skyRT = target();
  const f1 = v => v.toFixed(1), f4 = v => v.toFixed(4);
  const skyMat = material(QUAD_VS, /* glsl */`
    uniform sampler2D tNoise; uniform mat4 uCamW; uniform float uWind; varying vec2 vUv;
    const float DECK[${CLOUDS.decks.length}] = float[](${CLOUDS.decks.map(f1).join(', ')}), COVER = ${f4(CLOUDS.cover)}, SOFT = ${f4(CLOUDS.soft)}; const vec2 SEED = vec2(${CLOUDS.seed.map(f1).join(', ')});
    float sq(float x) { return x * x; }   // ne pow(x, 2.0) – pro záporné x není v GLSL definované (Metal na iPhonu a Macu vrátí NaN)
    vec3 air(float e, float right) {
      vec3 lo = vec3(0.036, 0.092, 0.165), hi = vec3(0.0030, 0.0095, 0.0230), sun = vec3(1.60, 2.64, 3.68);
      return hi * (0.7 + 0.9 * right) + (lo - hi) * exp(-e / 0.105) * (0.55 + 0.9 * right) + sun * 0.30 * exp(-pow(e / 0.085, 1.25)) * pow(right, 1.6);
    }
    void main() {
      vec2 ipx = uR.xy + vec2(vUv.x, 1.0 - vUv.y) * uR.zw, t = vec2(mix(uFrustum.x, uFrustum.y, ipx.x / uImage.x), mix(uFrustum.w, uFrustum.z, ipx.y / uImage.y));
      vec3 d = normalize(mat3(uCamW) * vec3(t, -1.0)); float tx = d.x / d.y, up = d.z / d.y, e = max(up, 0.0), right = exp(-sq((tx - 0.42) / 0.46));
      vec3 c = 2.1 * air(e, right), acc = vec3(0.0); float T = 1.0, uz = max(d.z, 1e-3);
      if (d.z > 0.003) for (int i = 0; i < ${CLOUDS.decks.length}; i++) {   // zdola nahoru = od nejbližší vrstvy
        float n = float(i), s = (DECK[i] - 2.2) / uz; vec2 p = d.xy * s, u = (vec2((p.x - uWind * (1.0 + 0.12 * n)) / 620.0, p.y / 900.0) + SEED) / 16.0 + n * vec2(0.13, 0.21);
        float base = texture(tNoise, u).r, low = textureLod(tNoise, u + vec2(0.0081, 0.0035), 3.0).r;
        float a = smoothstep(COVER, COVER + SOFT, base + 0.10 * (texture(tNoise, u * 3.7 + 0.4).g - 0.5)) * (1.0 - exp(-0.62 / uz)) * 0.8, side = p.x / max(p.y, 1.0) - 0.5, far = exp(-s / 5200.0);
        vec3 k = 2.4 * (vec3(0.040, 0.088, 0.150) * (0.40 + 2.6 * exp(-side * side / 0.3025)) * clamp(0.5 + 2.6 * (base - low), 0.12, 1.4) + vec3(0.0060, 0.0165, 0.0340));   // strana ke světlu vpravo jasnější
        acc += T * a * mix(air(e, right), k, far); T *= 1.0 - a;
      }
      float veil = 0.55;          // mezery mezi mraky zakrývá tenký závoj – nebe za věžemi ani mezi nimi nikdy není černé
      acc += T * veil * 2.4 * (vec3(0.040, 0.088, 0.150) * (0.40 + 2.6 * exp(-sq(tx - 0.5) / 0.3025)) * 0.32 + vec3(0.0060, 0.0165, 0.0340)); T *= 1.0 - veil;
      c = c * T + acc;
      c += vec3(0.230, 0.510, 0.840) * exp(-sq((tx + 0.46) / 0.24)) * smoothstep(-0.02, 0.03, up) * exp(-sq(e / 0.50));   // opar za věžemi, ať je vidět celý jejich obrys
      // opar u obzoru: nejvzdálenější duny se ztrácejí přesně do téhle barvy nebe (tabulka nebe.npz pro duna-web.py se měří z tohoto shaderu)
      vec3 haze = air(0.012, max(right, 0.42)) * vec3(0.92, 1.22, 1.52);
      c = mix(c, haze, 0.88 * exp(-sq(e / 0.080)));
      // pruhy světla ze zdroje mimo záběr vpravo nahoře, pomalu se přelévají
      vec2 v = vec2(tx - 1.62, up - 0.449); float ph = atan(v.y, v.x); if (ph < 0.0) ph += 6.2832;
      float ray = smoothstep(0.44, 0.74, textureLod(tNoise, vec2(ph * 1.625, length(v) * 0.034 + 0.00012 * uWind), 1.0).g);
      c += ray * exp(-sq((tx - 0.35) / 0.55)) * smoothstep(-0.02, 0.05, up) * exp(-sq(e / 0.19)) * 0.085 * vec3(0.50, 0.78, 1.05);
      c *= 1.0 - 0.50 * smoothstep(0.075, 0.150, up) * smoothstep(-0.02, 0.16, -tx) - 0.12 * smoothstep(0.13, 0.22, up);   // tmavší nebe za stavbou a nahoře
      gl_FragColor = vec4(c, 1.0);
    }`, { tNoise: { value: noiseRT.texture }, uCamW: { value: camera.matrixWorld }, uWind: { value: 0 } });
  add(mesh(new PlaneGeometry(2, 2), material(QUAD_VS, 'uniform sampler2D tSky; varying vec2 vUv; void main() { gl_FragColor = vec4(texture(tSky, vUv).rgb, 1.0); }', { tSky: { value: skyRT.texture } })), 0);

  const GLINT = { rare: '0.82', power: '9.0', lit: ['0.85', '1.45'] };   // třpyt krystalků: kolik políček 6 × 6 px svítí, síla, od jakého jasu sněhu
  // 2) Stavba a pásy země od nejvzdálenějšího. Panely textury pod sebou: barva, krytí, světlo loga (žije s neonem).
  const LAMP = '(uK * vec3(0.05, 0.50, 1.0))', tan = (x, y) => [FL + (FR - FL) * x / W, FT - (FT - FB) * y / H];
  for (const [i, m] of meta.layers.entries()) {
    const [x, y, w, h] = m.rect, [nx, ny] = m.grid, inv = new Uint16Array(bin, m.at, nx * ny), side = nx > 2 ? 9 : 0, cols = nx + 2 * side;   // side: pár sloupců za okrajem renderu (zrcadlený obraz) – rezerva pro krajní polohy kamery
    const pos = new Float32Array(cols * ny * 3), uv = new Float32Array(cols * ny * 2), index = [];
    for (let r = 0; r < ny; r++) for (let c = 0; c < cols; c++) {
      const n = r * cols + c, u = (c - side) / (nx - 1), v = r / (ny - 1), k = Math.min(nx - 1, Math.max(0, c - side));
      const z = 1 / (m.inv[0] + (m.inv[1] - m.inv[0]) * inv[r * nx + k] / 65535), [tx, ty] = tan(x + u * w, y + v * h);
      tmp.copy(C0).addScaledVector(camRight, tx * z).addScaledVector(camUp, ty * z).addScaledVector(camFwd, z).toArray(pos, 3 * n);
      uv.set([u, v], 2 * n);
      if (r && c) index.push(n - cols - 1, n - 1, n, n - cols - 1, n, n - cols);
    }
    add(mesh(geometry({ position: [pos, 3], uv: [uv, 2] }, Uint16Array.from(index)), material(/* glsl */`
      varying vec3 vP, vW;
      void main() { float z = -(uView0 * vec4(position, 1.0)).z; vP = vec3(uv, 1.0) * z; vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`, /* glsl */`
      uniform sampler2D tMap; uniform vec3 uScale, uSize; varying vec3 vP, vW;
      // Krystalky: řídké body pevně na sněhu, zablesknou se jen na osvětlených místech proti slunci a mění se s pohybem kamery (ne časem)
      float glint(vec2 u, float lit) {
        vec2 p = u * uSize.xy; float f = max(length(dFdx(p)), length(dFdy(p))), r = 1.15 * clamp(f, 1.0, 1.8);   // tečka nikdy menší než bod obrazovky – neproblikává
        float sun = smoothstep(0.10, 0.62, dot(normalize(vW - cameraPosition), vec3(0.963, 0.170, -0.208))) * lit; if (sun < 0.01) return 0.0;
        vec2 g = p / 6.0, id = floor(g) + uSize.y; vec3 h = fract(vec3(id.xyx) * vec3(0.1031, 0.1030, 0.0973)); h += dot(h, h.yxz + 33.33); h = fract((h.xxy + h.yzz) * h.zyx);
        float d = length((fract(g) - 0.35 - 0.3 * h.xy) * 6.0), near = (1.0 - smoothstep(1.6, 2.0, f)) / max(f * f, 1.0);
        near *= smoothstep(-0.1, 0.7, sin(id.x * 0.13 + 2.1 * sin(id.y * 0.21)) * sin(id.y * 0.29 + 1.7 * sin(id.x * 0.071)));   // ve shlucích, mezi nimi prázdno
        return sun * near * (0.08 + 0.92 * h.y * h.y * h.y * h.y) * (1.0 - smoothstep(0.22 * r, r, d)) * step(${GLINT.rare}, h.z) * smoothstep(0.55, 1.0, sin(6.2832 * (h.x * 5.0 + dot(cameraPosition.xz, h.yx - 0.5) * 1.6)));
      }
      vec3 panel(vec2 u, float i) { return texture(tMap, vec2(u.x, (u.y + i) / 3.0)).rgb; }
      void main() {   // vP: místo v obraze pásu promítnuté z původní kamery
        vec2 u = vP.xy / vP.z; u.y = clamp(u.y, uScale.z, 1.0 - uScale.z);
        float a = panel(u, 1.0).g; if (a < 0.02) discard;
        vec3 c = decU(panel(u, 0.0), uScale.x);
        ${'abc'.includes(m.name) ? `c += vec3(0.72, 0.90, 1.0) * ${GLINT.power} * glint(u, smoothstep(${GLINT.lit[0]}, ${GLINT.lit[1]}, c.b));` : ''}
        gl_FragColor = vec4((c + ${LAMP} * decU(panel(u, 2.0), uScale.y).g) * a, a);${'abc'.includes(m.name) ? '' : `
        gl_FragDepth = a < 0.95 && vP.z < uSize.z ? 1.0 : gl_FragCoord.z;`}   // měkký okraj vzdálené duny nesmí uříznout sníh, který vítr zvedá za ní (zůstala by tmavá čárka); od uSize.z pás přechází do dalšího
      }`, { tMap: { value: maps[i] }, uScale: { value: new Vector3(m.scale, m.light, 2.5 / h) }, uSize: { value: new Vector3(w, h, { d: 138, e: 312, f: 920 }[m.name] ?? 1e6) } }, { ...over, depthTest: true, depthWrite: true, depthFunc: AlwaysDepth })), 1 + i);   // malířovo pořadí: bližší pás vždy přes vzdálenější, hloubka jen pro hlavy, logo a vločky
    await nextFrame();
  }

  // 3) Hlavy: v místě, kde se noří do sněhu, končí plynule podle výšky nad zemí (uložená ve vrcholech), nerozhoduje přesnost sítě země
  for (const [i, m] of meta.heads.entries()) {
    const q = new Uint16Array(bin, m.pos, m.verts * 4), pos = new Float32Array(m.verts * 3), cut = new Float32Array(m.verts);
    for (let n = 0; n < m.verts; n++) { for (let k = 0; k < 3; k++) pos[3 * n + k] = m.min[k] + q[4 * n + k] / 65535 * m.size[k]; cut[n] = q[4 * n + 3] / 32767.5 - 1; }
    const uv = Float32Array.from(new Uint16Array(bin, m.uv, m.verts * 2), v => v / 65535);
    add(mesh(geometry({ position: [pos, 3], uv: [uv, 2], aCut: [cut, 1] }, new Uint16Array(bin, m.idx, m.tris * 3)), material(/* glsl */`
      attribute float aCut; varying vec2 vUv; varying float vCut;
      void main() {
        vUv = uv; vCut = aCut; vec4 v = viewMatrix * vec4(position, 1.0), near = projectionMatrix * (v + vec4(0.0, 0.0, 0.25, 0.0));
        gl_Position = projectionMatrix * v; gl_Position.z = near.z / near.w * gl_Position.w;   // v hloubce o 25 cm blíž – hrubší síť země hlavu neokusuje
      }`, /* glsl */`
      uniform sampler2D tMap; uniform vec2 uScale; varying vec2 vUv; varying float vCut;
      void main() {
        float a = smoothstep(0.0, 0.024, vCut); if (a < 0.02) discard;
        gl_FragColor = vec4((decU(texture(tMap, vec2(0.5 * vUv.x, vUv.y)).rgb, uScale.x) + ${LAMP} * decU(texture(tMap, vec2(0.5 * vUv.x + 0.5, vUv.y)).rgb, uScale.y).g) * a, a);
      }`, { tMap: { value: maps[meta.layers.length + i] }, uScale: { value: new Vector2(m.scale, m.light) } }, { ...over, depthTest: true, depthWrite: true })), 20 + i);
  }
  await nextFrame();

  // 4) Logo: plochá 3D písmena, bílá uvnitř, k hranám přechod do modré (vzhled promítnutý z klidové polohy), pohyb živě
  const logoA = new Vector3(), logoB = new Vector3();   // osa svítící trubice loga (svět), aktualizuje update()
  // Písmena rozřezaná na vodorovné řádky: každý trojúhelník leží celý v jednom a řádek se pohybuje sám (uCut). Řezy se počítají vždy
  // z původních hran, takže sousední řádky na sebe přesně navazují.
  function sliceRows({ pos, index }, y0, height, rows) {
    const out = [], row = [], at = i => [pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]];
    const cross = (p, q, y) => { if (p[1] > q[1]) [p, q] = [q, p]; const t = (y - p[1]) / (q[1] - p[1]); return [p[0] + (q[0] - p[0]) * t, y, p[2] + (q[2] - p[2]) * t]; };
    const rowOf = y => Math.min(rows - 1, Math.max(0, Math.floor((y - y0) / height * rows)));
    for (let i = 0; i < index.length; i += 3) {
      const tri = [at(index[i]), at(index[i + 1]), at(index[i + 2])], ys = tri.map(p => p[1]);
      for (let r = rowOf(Math.min(...ys)); r <= rowOf(Math.max(...ys)); r++) {
        const lo = r ? y0 + height * r / rows : -Infinity, hi = r < rows - 1 ? y0 + height * (r + 1) / rows : Infinity, poly = [];
        tri.forEach((p, k) => {
          const q = tri[(k + 1) % 3], up = q[1] > p[1];
          if (p[1] >= lo && p[1] <= hi) poly.push(p);
          for (const y of up ? [lo, hi] : [hi, lo]) if ((p[1] - y) * (q[1] - y) < 0) poly.push(cross(p, q, y));
        });
        for (let k = 2; k < poly.length; k++) { out.push(...poly[0], ...poly[k - 1], ...poly[k]); row.push(r, r, r); }
      }
    }
    return geometry({ position: [new Float32Array(out), 3], aRow: [new Float32Array(row), 1] });
  }
  const ROW = /* glsl */`
    attribute float aRow;
    vec3 shifted(vec3 p) { return vec3(uCut[int(aRow + 0.5)] - p.x, p.yz); }`;   // písmena zrcadlově (střed má x = 0) – na zrcadlené stránce se čtou správně
  const logoGroup = meta.logo, logoRest = rowMatrix(logoGroup.matrix), logoNow = logoRest.clone();
  const logoCenter = new Vector3(logoGroup.min[0] + logoGroup.size[0] / 2, logoGroup.min[1] + logoGroup.size[1] / 2, 0).applyMatrix4(logoRest);
  const PXM = (W / (FR - FL)) / logoCenter.y;            // ipx na metr v místě loga
  add(mesh(sliceRows(decode(logoGroup), logoGroup.min[1], logoGroup.size[1], MOTION.digital.rows), material(ROW + /* glsl */`
    uniform mat4 uRest, uNow; varying vec3 vRest; varying float vX;
    void main() {
      vRest = (uView0 * uRest * vec4(position, 1.0)).xyz; vX = -position.x;
      gl_Position = projectionMatrix * viewMatrix * uNow * vec4(shifted(position), 1.0);
    }`, /* glsl */`
    uniform sampler2D tLogo; uniform vec4 uRect; uniform float uScale; varying vec3 vRest; varying float vX;
    void main() { gl_FragColor = vec4(lampK() * ripple(vX) * decU(texture(tLogo, (viewToIpx(vRest) - uRect.xy) / uRect.zw).rgb, uScale), 1.0); }`, {
    uRest: { value: logoRest }, uNow: { value: logoNow }, tLogo: { value: tex.logo }, uRect: { value: rectV(logoGroup.rect) }, uScale: { value: logoGroup.scale }
  }, { depthTest: true, depthWrite: true, side: DoubleSide })), 30);

  // 5) Sníh: padající vločky a prašan v poryvech (hero-snow.js). Světlo bere ze zmenšeného obrazu scény a od loga.
  const paintRT = new WebGLRenderTarget(W / 4, Math.round(H / 4), { type: HalfFloatType, depthBuffer: true, stencilBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter });
  const groundTex = new DataTexture(new Uint16Array(bin, meta.ground.at, meta.ground.grid[0] * meta.ground.grid[1]), ...meta.ground.grid, RedFormat, HalfFloatType);   // výška sněhu (m) pro prašan
  groundTex.magFilter = groundTex.minFilter = LinearFilter; groundTex.needsUpdate = true;
  const snowfall = createSnow({
    add, material, mesh, stones: meta.stones.map(s => new Vector4(s[0], s[1], s[2], 0)), coarse: coarse.matches,   // hlavy: střed (x, y), poloměr (m) – prašan je obtéká
    uniforms: {
      tPaint: { value: paintRT.texture }, uRight: { value: camRight }, uUp: { value: camUp }, uFwd: { value: camFwd }, uC0: { value: C0 }, uCamT: { value: new Vector2() }, uCamR: { value: new Vector2() },
      uLogoA: { value: logoA }, uLogoB: { value: logoB }, tGround: { value: groundTex }, uGround: { value: rectV(meta.ground.rect) },
      uWarm: { value: new Vector3(...SNOW.light.warm) }, uSun: { value: new Vector3(PX + 1500, PY + 800, SNOW.light.warmSigma * IW) }
    }
  });
  const snowUniforms = snowfall.uniforms;
  await nextFrame();

  // ── Postprocess (kompozitor z Blenderu) ────────────────────────────────────
  const sceneRT = target(4, true);
  sceneRT.resolveDepthBuffer = false;   // hloubka se jen testuje, do textury se nepřevádí
  const downRT = Array.from({ length: 6 }, () => target());          // 1/2 … 1/64, nad prahem záře
  const glare = P.glare.gauss.filter(([s]) => s > 1).map(([sigma, w]) => ({ sigma, w, tmp: target(), out: target(), level: 1, px: 1 }));
  const glareCenter = P.glare.center + P.glare.gauss.filter(([s]) => s <= 1).reduce((a, [, w]) => a + w, 0);   // σ 1 px ≈ střed
  const quad = mesh(new PlaneGeometry(2, 2));
  const postScene = new Scene().add(quad);
  const pass = (mat, rt) => { quad.material = mat; renderer.setRenderTarget(rt); renderer.render(postScene, camera); };

  const downMat = material(QUAD_VS, /* glsl */`
    uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThr; varying vec2 vUv;
    vec3 f(vec2 o) { return max(texture(tSrc, vUv + o * uTexel).rgb - uThr, 0.0); }
    void main() { gl_FragColor = vec4(0.25 * (f(vec2(-0.5)) + f(vec2(0.5, -0.5)) + f(vec2(-0.5, 0.5)) + f(vec2(0.5))), 1.0); }`,
  { tSrc: { value: null }, uTexel: { value: new Vector2() }, uThr: { value: 0 } });
  const blurMat = material(QUAD_VS, /* glsl */`
    uniform sampler2D tSrc; uniform vec2 uDir; uniform float uSigma; varying vec2 vUv;
    void main() {   // souměrně od středu; break místo continue – jinak GPU vždy projde a nasčítá všech 25 vzorků
      vec3 s = texture(tSrc, vUv).rgb; float ws = 1.0, r = ceil(3.0 * uSigma);
      for (int i = 1; i <= 12; i++) {
        float x = float(i);
        if (x > r) break;
        float w = exp(-x * x / (2.0 * uSigma * uSigma));
        s += w * (texture(tSrc, vUv + x * uDir).rgb + texture(tSrc, vUv - x * uDir).rgb); ws += 2.0 * w;
      }
      gl_FragColor = vec4(s / ws, 1.0);
    }`, { tSrc: { value: null }, uDir: { value: new Vector2() }, uSigma: { value: 1 } });
  const logoShift = new Vector2(), logoAt = new Vector2();   // posun loga proti vypečené poloze, jeho střed teď (ipx)
  const finalMat = material(QUAD_VS, /* glsl */`
    uniform sampler2D tScene, tG0, tG1, tG2, tG3, tG4, tG5, tGlow;
    uniform float uW[6], uCenter, uThr, uMix, uSat, uGlowScale; uniform vec3 uOffset; uniform vec4 uGlowRect, uV, uFx; uniform vec2 uLogoShift, uLogoAt, uPad;
    varying vec2 vUv;
    ${LUT_GLSL}
    // hrany písmen: písmena jsou mnohem jasnější než bílá, takže i pixel pokrytý z čtvrtiny by byl bílý (zubatá hrana, která při pohybu
    // poskakuje) → jas nad okolím podle pokrytí, hrana je pak na obrazovce plynulá
    vec3 crisp(vec3 c, float k) { float low = min(c.g, 1.1); return c * (low + (c.g - low) * pow(clamp(c.g / (6.0 * k), 0.0, 1.0), 1.8)) / max(c.g, 1e-4); }
    void main() {
      vec2 ipx = uV.xy + (1.0 - vUv) * uV.zw, at = rtUv(ipx), lb = abs(ipx - uLogoAt);   // zrcadlově: pravá strana záběru je na stránce vlevo
      vec3 c = texture(tScene, at).rgb;
      // najetí / ťuknutí na logo (uFx: síla, RGB ipx, čas, měřítko podle výřezu): od loga ven rozklad barev a k okrajům radiální blur; samotná písmena ostrá
      vec2 fd = ipx - uLogoAt, dir = fd / max(length(fd), 1.0);
      if (uFx.x > 0.003) {
        float far = length(max(lb - vec2(200.0, 60.0), 0.0)), ang = atan(fd.y, fd.x + 0.001);
        float live = 0.8 + 0.25 * sin(5.0 * ang + 0.9 * uFx.z) + 0.2 * sin(11.0 * ang - 0.7 * uFx.z);   // paprsky různě dlouhé, pomalu se přelévají
        float blur = ${f1(TAP.blur)} * smoothstep(0.45, 1.35, length(2.0 * fd / uV.zw)) * live * uFx.w, rgb = uFx.y * uFx.w * mix(1.0, ${TAP.far.toFixed(2)}, smoothstep(80.0, 620.0, far));
        float len = uFx.x * smoothstep(6.0, 110.0, far) * (rgb + blur), part = rgb / max(rgb + blur, 0.01);   // part: kolik z délky je rozklad barev
        vec3 acc = vec3(0.0), ws = vec3(0.0);
        for (int i = 0; i < 16; i++) {
          float s = (float(i) + ign(gl_FragCoord.xy)) / 8.0 - 1.0;
          vec3 w = max(1.0 - (1.0 + 0.4 * part) * abs(s - 0.6 * part * vec3(1.0, 0.0, -1.0)), 0.0);
          acc += w * texture(tScene, rtUv(ipx + dir * s * len)).rgb; ws += w;
        }
        c = acc / ws;
      }
      float wave = ripple((ipx.x - uLogoAt.x) / ${f1(PXM)}), k = uK * wave, kl = lampK() * wave;   // síla neonu v tomto místě loga: záře / písmena
      c = mix(c, crisp(c, kl), (1.0 - smoothstep(196.0, 236.0, lb.x)) * (1.0 - smoothstep(50.0, 66.0, lb.y)));
      float white = inside(0.5 + (ipx - uLogoAt) / vec2(400.0, 112.0)) * c.r / kl;
      vec3 g = uCenter * max(c - uThr, 0.0) + uW[0] * texture(tG0, at).rgb + uW[1] * texture(tG1, at).rgb + uW[2] * texture(tG2, at).rgb
             + uW[3] * texture(tG3, at).rgb + uW[4] * texture(tG4, at).rgb + uW[5] * texture(tG5, at).rgb;
      c = c + uMix * g + uOffset;
      float mx = max(c.r, max(c.g, c.b));
      c = max(mx - uSat * (mx - c), 0.0);                 // sytost v HSV (odstín i jas zůstávají)
      // neonová záře loga; posouvá se s řádky písmen (dál od loga už ne), silnější svítí i dál, po písmenech v ní běží vlny světla
      float ly = clamp((uLogoAt.y - ipx.y) / ${f1(PXM * logoGroup.size[1])} + 0.5, 0.0, 1.0) * float(ROWS - 1); int row = int(ly);
      float off = ${f1(PXM)} * mix(uCut[row], uCut[min(row + 1, ROWS - 1)], fract(ly)) * (1.0 - smoothstep(60.0, 130.0, lb.y));
      vec2 gp = ipx - vec2(off, 0.0) - uLogoShift, gu = (vec2(uImage.x - gp.x, gp.y) - uGlowRect.xy) / uGlowRect.zw;   // záře je vypečená nezrcadlově
      vec3 halo = texture(tGlow, gu).rgb;
      if (uFx.x > 0.003) { vec2 split = uFx.x * uFx.w * ${f1(TAP.halo)} * vec2(-dir.x, dir.y) / uGlowRect.zw; halo.r = texture(tGlow, gu - split).r; halo.b = texture(tGlow, gu + split).b; }
      c += k * k * inside(gu) * decU(halo, uGlowScale);
      vec2 t = (ipx - uPad - vec2(${f1(IW / 2)}, 870.0)) / ${f1(W / (FR - FL))};
      c *= 1.0 - 0.26 * smoothstep(0.55, 1.15, length(t / vec2(0.514, 0.47)));                 // viněta přes původní záběr
      vec3 col = mix(lut(c), vec3(0.984, 0.996, 1.0), smoothstep(2.0, 6.5, white));             // vnitřek písmen čistě bílý (barva webu), hrany přecházejí do modré
      col = mix(col, vec3(0.50, 0.80, 0.96), (1.0 - smoothstep(0.3, 0.85, k)) * smoothstep(2.0, 3.2, white));   // když neon pohasne, písmena zmodrají (nezešednou)
      gl_FragColor = vec4(col + (ign(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
    }`, {
    tScene: { value: sceneRT.texture }, tLut: { value: tex.lut }, uLutN: { value: P.lut.size }, uLutRange: { value: new Vector2(...P.lut.log2_range) },
    ...Object.fromEntries(Array.from({ length: 6 }, (_, i) => [`tG${i}`, { value: (glare[i] || glare[0]).out.texture }])),
    uW: { value: Array.from({ length: 6 }, (_, i) => glare[i]?.w || 0) }, uCenter: { value: glareCenter }, uThr: { value: P.glare.threshold },
    uMix: { value: P.glare.mix }, uSat: { value: P.saturation }, uOffset: { value: new Vector3(...P.offset) }, uV: { value: new Vector4(0, 0, W, H) }, uPad: { value: new Vector2(PX, PY) },
    tGlow: { value: tex.glow }, uGlowRect: { value: rectV(meta.glow.rect) }, uGlowScale: { value: meta.glow.scale }, uLogoShift: { value: logoShift }, uLogoAt: { value: logoAt }, uFx: { value: new Vector4(0, TAP.rgb, 0, 1) }
  });

  // ── Velikost: kreslí se viditelný výřez záběru + okraj pro záři ────────────
  let quality = 1, density = 1, dirty = true;
  const R = U.uR.value, V = finalMat.uniforms.uV.value;
  function project() {                                    // projekce kamery jen na vykreslovanou plochu záběru
    const n = meta.camera.near, f = meta.camera.far, [xl, yt] = tan(R.x, R.y), [xr, yb] = tan(R.x + R.z, R.y + R.w);
    camera.projectionMatrix.makePerspective(xl * n, xr * n, yt * n, yb * n, n, f);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    return yt - yb;
  }
  function layout() {
    const sr = host.getBoundingClientRect(), ir = image.getBoundingClientRect();   // host přesahuje hero dolů (--hero-out)
    const cssW = host.clientWidth, cssH = host.clientHeight, s = image.offsetWidth / IW;
    if (!ir.width || !sr.width || !cssW || !cssH || !s) return false;
    const k = IW / ir.width;   // obrázek = původní záběr; v ipx leží o přesah (PX, PY) dál
    const x0 = PX + Math.max(0, (sr.left - ir.left) * k), y0 = PY + Math.max(0, (sr.top - ir.top) * k);
    V.set(x0, y0, PX + Math.min(IW, (sr.right - ir.left) * k) - x0, PY + Math.min(IH, (sr.bottom - ir.top) * k) - y0);
    V.x = W - V.x - V.z;   // stránka ukazuje záběr zrcadlově (finalMat)
    finalMat.uniforms.uFx.value.w = Math.max(1, Math.sqrt(V.z * V.w) / TAP.view);
    const rx0 = Math.max(0, V.x - MARGIN), ry0 = Math.max(0, V.y - MARGIN);
    R.set(rx0, ry0, Math.min(W, V.x + V.z + MARGIN) - rx0, Math.min(H, V.y + V.w + MARGIN) - ry0);
    const dpr = Math.min(window.devicePixelRatio || 1, coarse.matches ? 2 : 1.5) * quality;
    // nad 1 px na ipx: ostřejší logo, vločky a hrany hlav na hustých displejích (místo roztažení plátna v CSS)
    density = Math.min(s * dpr, Math.sqrt((coarse.matches ? MAX_PIXELS.coarse : MAX_PIXELS.fine) / (R.z * R.w)));
    renderer.setPixelRatio(density / s);
    renderer.setSize(cssW, cssH, false);
    const tw = Math.max(1, Math.round(R.z * density)), th = Math.max(1, Math.round(R.w * density));
    sceneRT.setSize(tw, th); skyRT.setSize(Math.ceil(tw / 3), Math.ceil(th / 3));
    let w = tw, h = th;
    const sizes = downRT.map(rt => { w = Math.max(1, Math.ceil(w / 2)); h = Math.max(1, Math.ceil(h / 2)); rt.setSize(w, h); return [w, h]; });
    for (const g of glare) {   // složka σ (ipx) na úrovni, kde má rozmazání ~2 px
      const px = g.sigma * density;
      g.level = Math.min(6, Math.max(1, Math.round(Math.log2(px / 2))));
      g.px = Math.min(4, Math.max(0.5, px / 2 ** g.level));
      g.tmp.setSize(...sizes[g.level - 1]); g.out.setSize(...sizes[g.level - 1]);
    }
    const tall = project();
    // vločky jen ve viditelném výřezu (tan), ne v okraji pro záři
    snowfall.layout(...tan(V.x, V.y + V.w), (FR - FL) * V.z / W, (FT - FB) * V.w / H, th / tall);
    dirty = false;
    return true;
  }

  // ── Pohyb ──────────────────────────────────────────────────────────────────
  const still = () => reduced.matches;
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const qx = new Quaternion(), e = new Euler(), up = new Vector3(), a = new Vector2(), b = toIpx(logoCenter), m4 = new Matrix4(), m4b = new Matrix4();
  const toCenter = new Matrix4().makeTranslation(-logoCenter.x, -logoCenter.y, -logoCenter.z);
  // hladký náhodný šum bez periody (−1…1; ch = nezávislý průběh), po načtení pokaždé jiný
  const seed = Math.random() * 1000, hash = n => { const s = Math.sin(n * 12.9898 + seed) * 43758.5453; return s - Math.floor(s); };
  const drift = (x, ch) => { const i = Math.floor(x), f = x - i, k = f * f * (3 - 2 * f), a0 = hash(i + 911.3 * ch); return 2 * (a0 + (hash(i + 1 + 911.3 * ch) - a0) * k) - 1; };
  const breath = (t, [p1, p2]) => 0.6 * Math.sin(2 * Math.PI * t / p1) + 0.4 * Math.sin(2 * Math.PI * t / p2 + 1.3);   // −1…1, nepravidelně
  // Živý neon: dýchání + nepravidelné kolísání + občasné pozvolné pohasnutí, po kterém se záře rozjasní
  const sag = { at: -99, depth: 0, length: 1 }; let nextSag = 3;
  function neon(t) {
    const ne = MOTION.neon, wave = 0.5 * drift(0.55 * t, 60) + 0.3 * drift(1.5 * t, 61) + 0.2 * drift(2.9 * t, 62);
    if (t > nextSag) { Object.assign(sag, { at: t, depth: pick(ne.sag.depth), length: pick(ne.sag.length) }); nextSag = t + sag.length + pick(ne.sag.every); }
    const p = (t - sag.at) / sag.length, dip = p > 0 && p < 1 ? Math.sin(Math.PI * p) ** 2 : 0, after = p >= 0.8 ? smooth(0.8, 1.3, p) * Math.exp(-(p - 0.8) * sag.length / 0.9) : 0;
    return Math.min(ne.limit[1], Math.max(ne.limit[0], (1 + ne.breath * breath(t, ne.periods) + ne.drift * wave + ne.surge * after) * (1 - sag.depth * dip)));
  }
  // Problikávání: poklesy naplánované dopředu, čas digi.t (při najetí na logo se zpomalí s ním, ale nezůstane zhasnuté)
  const blink = { dips: [], soft: 2, hard: 7 };
  function flicker(t, scene) {
    const F = MOTION.flicker, kind = t >= blink.hard ? 'hard' : t >= blink.soft ? 'soft' : null;
    if (kind && scene > sag.at + 1.4 * sag.length) {   // během pozvolného pohasnutí (sag) ne a sag počká – dohromady by blikaly rychleji než třikrát za sekundu
      const { dips, depth, every } = F[kind]; let at = t; blink.dips = [];
      for (let n = Math.floor(pick([dips[0], dips[1] + 1])); n--;) { blink.dips.push({ at, depth: pick(depth) * (blink.dips.length ? pick([0.35, 0.8]) : 1), length: pick(F.length) }); at += pick(F.gap); }   // první pokles nejhlubší, další nestejné
      blink[kind] = at + pick(every); blink.soft = Math.max(blink.soft, at + 1.2); blink.hard = Math.max(blink.hard, at + 1.2); nextSag = Math.max(nextSag, scene + at - t + 1.2);
    }
    return blink.dips.reduce((v, d) => { const p = (t - d.at) / d.length; return p > 0 && p < 1 ? v * (1 - d.depth * smooth(0, 0.25, p) * (1 - smooth(0.45, 1, p))) : v; }, 1);
  }
  // Najetí na logo: kurzor (nebo ťuknutí) nad logem v jeho skutečné poloze; time: jak moc je čas zpomalený (0–1, dojíždí v reálném čase)
  const mouse = { x: 0, y: 0, on: false }, focus = { on: false, tapped: false, time: 0, mid: 0, fx: 0 };   // fx: blur a RGB kolem loga (0–1), mid: jeho první dojezd
  function overLogo(x, y, pad) {
    const r = host.getBoundingClientRect(); if (!r.width || !r.height) return false;
    const k = V.z / r.width, dx = Math.abs(V.x + (r.right - x) * k - logoAt.x), dy = Math.abs(V.y + (y - r.top) * V.w / r.height - logoAt.y);
    const [w, h] = logoGroup.size;
    return dx < w * PXM / 2 + pad && dy < Math.max(h * PXM / 2 + pad, 22 * k);
  }
  const focused = () => focus.tapped || mouse.on && overLogo(mouse.x, mouse.y, SLOW.pad[0] + (focus.on ? 10 : 0));   // o kousek dál se vypíná – na hraně neproblikává
  function look(dt) {
    const was = focus.on; focus.on = !still() && focused();
    if (was !== focus.on) digi.burst = digi.tick = digi.t;                         // přepnutí spustí glitch
    focus.time += (focus.on - focus.time) * (1 - Math.exp(-dt * SLOW.time[focus.on ? 0 : 1]));
    digital(dt);
    const to = +focus.on, [s1, s2] = TAP.speed[to ? 0 : 1], F = finalMat.uniforms.uFx.value;
    focus.mid += (to - focus.mid) * (1 - Math.exp(-dt * s1)); focus.fx += (focus.mid - focus.fx) * (1 - Math.exp(-dt * s2));
    F.set(focus.fx, TAP.rgb * (1 + 0.8 * digi.power), F.z + dt, F.w);
  }
  // Digitální pohyb loga: po krocích uskakují řádky písmen, občas jimi projede pruh a občas přijde glitch (MOTION.digital)
  const digi = { t: 0, tick: 0, burst: 2.5, left: 0, all: 1, power: 0, scan: 1.2 }, base = new Float32Array(MOTION.digital.rows);
  function digital(dt) {
    const D = MOTION.digital, B = D.burst, cut = U.uCut.value, sign = () => (Math.random() < 0.5 ? -1 : 1);
    if (still()) { cut.fill(0); digi.power = 0; return; }
    const band = (rows, shift, comb) => { const from = Math.floor(Math.random() * (D.rows - rows + 1)); for (let r = 0; r < rows; r++) base[from + r] += comb && r % 2 ? -shift : shift; };
    digi.t += dt * (1 - 0.6 * focus.time);                                         // při najetí zpomalí s časem scény, ale nezamrzne v půlce glitche
    if (digi.t >= digi.tick) {
      if (!digi.left && digi.t >= digi.burst) digi.left = digi.all = Math.round(pick(B.steps));
      base.fill(0); digi.power = 0;
      if (digi.left) {
        const k = digi.left / digi.all; digi.power = k * pick([0.6, 1]);
        for (let n = 2 + Math.round(3 * k); n--;) band(1 + Math.floor(Math.random() * 3), sign() * B.shift * digi.power * (0.4 + 0.6 * Math.random()), Math.random() < 0.3);
        digi.tick = digi.t + pick(B.step);
        if (!--digi.left) digi.burst = digi.t + pick(B.every);
      } else {
        digi.tick = digi.t + pick(D.tick);
        if (Math.random() < D.live) for (let n = 1 + Math.round(Math.random()); n--;) band(1 + Math.floor(Math.random() * 3), sign() * D.jitter * (0.5 + 0.5 * Math.random()), false);
      }
    }
    const sweep = (digi.t - digi.scan) / D.scan.length, at = (1 - sweep) * (D.rows + 2 * D.scan.size) - D.scan.size;   // shora dolů
    if (sweep > 1) digi.scan = digi.t + pick(D.scan.every);
    for (let r = 0; r < D.rows; r++) cut[r] = base[r] + (sweep > 0 && sweep < 1 ? D.scan.shift * Math.max(0, 1 - Math.abs(r - at) / D.scan.size) * (r % 2 ? 1 : -1) : 0);
  }
  // Kamera za kurzorem: posun do strany (vodorovně) a nahoru (svisle ve světě) + jemné natočení bez náklonu – horizont vodorovný.
  // Dojezd = kriticky tlumená pružina (plynulý rozjezd, žádný skok rychlosti, pozvolné dobrzdění).
  const Z = new Vector3(0, 0, 1), qz = new Quaternion(), qp = new Quaternion(), fwd = new Vector3(), moved = new Vector3();
  const side = camRight.clone().setZ(0).normalize();   // doprava, vodorovně
  // Perspektiva podle polohy kurzoru (myš) nebo prstu (dotyk; touch-action v hero-landscape.css)
  const follow = cursorFollow(track), cam = follow.cam;
  let prevT = 0;
  function orbit(t) {
    const dt = prevT ? Math.min(0.1, Math.max(0, t - prevT)) : 0; prevT = t;
    if (still()) follow.reset(); else follow.step(dt);
    const deg = Math.PI / 180, x = -cam.x;   // obraz je zrcadlový – kamera jede ve světě na opačnou stranu
    camera.position.copy(C0).addScaledVector(side, x * CAMERA.shift[0]).addScaledVector(Z, cam.y * CAMERA.shift[1]);
    camera.quaternion.copy(qz.setFromAxisAngle(Z, -x * CAMERA.turn[0] * deg))
      .multiply(qp.setFromAxisAngle(side, cam.y * CAMERA.turn[1] * deg)).multiply(Q0);
    camera.updateMatrixWorld(true);
    moved.copy(camera.position).sub(C0);                                  // okno opakování vloček jede s kamerou
    snowUniforms.uCamT.value.set(moved.dot(camRight), moved.dot(camUp));
    fwd.setFromMatrixColumn(camera.matrixWorld, 2).negate();
    snowUniforms.uCamR.value.set(fwd.dot(camRight), fwd.dot(camUp));
  }
  function update(t, snow, real) {   // t: čas scény (najetím na logo se zpomalí), snow: čas sněhu (zpomalí se víc), real: skutečný čas
    orbit(real);
    const lg = MOTION.logo, deg = Math.PI / 180, k = still() ? 0 : 1;
    const lift = k * lg.lift * Math.sin(2 * Math.PI * t / lg.period);
    e.set(k * lg.tilt * deg * Math.sin(2 * Math.PI * t / 6.3 + 1), 0, k * lg.tilt * 0.7 * deg * Math.sin(2 * Math.PI * t / 7.1 + 2));
    // logo: posun nahoru a nepatrný náklon kolem vlastního středu
    m4.makeTranslation(logoCenter.x, logoCenter.y, logoCenter.z + lift).multiply(m4b.makeRotationFromQuaternion(qx.setFromEuler(e))).multiply(toCenter);
    logoNow.multiplyMatrices(m4, logoRest);
    const lg0 = logoGroup.min, lgs = logoGroup.size, r = lgs[1] / 2;   // osa trubice: střed výšky a hloubky písmen
    logoA.set(lg0[0] + r, lg0[1] + r, lg0[2] + lgs[2] / 2).applyMatrix4(logoNow);
    logoB.set(lg0[0] + lgs[0] - r, lg0[1] + r, lg0[2] + lgs[2] / 2).applyMatrix4(logoNow);
    toIpx(up.copy(logoCenter).setZ(logoCenter.z + lift), a, view);     // záře loga: kde je logo teď proti vypečené poloze
    logoShift.set(a.x - b.x, a.y - b.y); logoAt.copy(a);
    U.uK.value = k ? neon(t) * flicker(digi.t, t) : 1;
    U.uLife.value = k * t;
    skyMat.uniforms.uWind.value = k * CLOUDS.wind * t;
    snowUniforms.uShutter.value = SNOW.shutter * (1 + (SLOW.snow - 1) * focus.time);
    snowAt(snow);
  }
  let snow0 = -1;
  function snowAt(now) { if (snow0 < 0) snow0 = now; snowfall.update(now - snow0, still()); }   // čas od startu – přesnost v shaderu
  function blur(src, tmp, out, sigma) {   // vodorovně, pak svisle
    const u = blurMat.uniforms; u.uSigma.value = sigma;
    u.tSrc.value = src.texture; u.uDir.value.set(1 / src.width, 0); pass(blurMat, tmp);
    u.tSrc.value = tmp.texture; u.uDir.value.set(0, 1 / src.height); pass(blurMat, out);
  }
  function drawWorld(rt) {
    pass(skyMat, skyRT);
    renderer.setRenderTarget(rt);
    renderer.clear(true, true, false);
    renderer.render(world, camera);
  }
  function draw() {
    drawWorld(sceneRT);
    // záře: nad prahem do 1/2, další úrovně zmenšením; každá složka rozmazaná na své úrovni
    downMat.uniforms.uThr.value = P.glare.threshold;
    let src = sceneRT;
    for (const rt of downRT) {
      downMat.uniforms.tSrc.value = src.texture; downMat.uniforms.uTexel.value.set(1 / src.width, 1 / src.height);
      pass(downMat, rt); downMat.uniforms.uThr.value = 0; src = rt;
    }
    for (const g of glare) {
      const lvl = downRT[g.level - 1];
      blur(lvl, g.tmp, g.out, g.px);
    }
    pass(finalMat, null);
  }

  // ── Smyčka: logo se vznáší pořád → kreslí se, dokud je hero vidět (ne pod navigací, ve skryté záložce) ──
  let raf = 0, last = 0, clock = 0, snow = 0, real = 0, visible = true, prepared = false, ready = false, lost = false, slow = 0;   // clock: čas scény (ms) – při pauze stojí, nic neposkočí, najetím na logo se zpomalí; snow: totéž pro sníh; real: bez zpomalení
  const navOpen = () => prepared || document.documentElement.classList.contains('site-nav-open');
  const active = () => ready && visible && document.visibilityState === 'visible' && !navOpen();
  function frame(now) {
    raf = 0;
    if (!active()) return;
    if (!last || now - last >= 1000 / FPS - 8) {   // rezerva 8 ms: 30–38 fps i na 75, 120 a 144Hz displeji
      // pomalé zařízení: postupně nižší rozlišení (nejvýš na 60 %)
      if (last && now - last > 1500 / FPS && quality > 0.6 && !onReady && ++slow > 40) { quality = Math.max(0.6, quality * 0.85); slow = 0; dirty = true; }
      if (dirty && !layout()) return;
      const dt = last ? Math.min(now - last, 100) : 0;
      look(dt / 1000);
      real += dt; clock += dt * (1 + (SLOW.scene - 1) * focus.time); snow += dt * (1 + (SLOW.snow - 1) * focus.time);
      update(clock / 1000, snow / 1000, real / 1000);
      draw();
      if (onReady) steady(now, last ? now - last : 0);
      last = now;
    }
    if (!still()) raf = requestAnimationFrame(frame);
    else { last = 0; settled(); }   // omezený pohyb: jeden snímek a stojí
  }
  // Rozběhnutí pro loader: počítá snímky po sobě ve stejném rytmu (medián posledních 15 odstupů)
  const gaps = [];
  let warm = 0, first = 0;
  function steady(now, gap) {
    if (!first) first = now;
    if (gap) { gaps.push(gap); if (gaps.length > 15) gaps.shift(); }
    const usual = [...gaps].sort((x, y) => x - y)[gaps.length >> 1] || 0;   // ojedinělé výpadky ho nezmění
    const uneven = g => g >= WARM.spread * usual, rough = gaps.length === 15 && gaps.filter(uneven).length >= WARM.rough;
    if (quality > 0.6 && (rough || usual >= WARM.slow && gaps.length >= WARM.lag)) { quality = Math.max(0.6, quality * 0.85); gaps.length = 0; dirty = true; }
    if (!gap || usual >= WARM.slow && quality > 0.6 || uneven(gap) && gap > 50) warm = 0;
    else if (!uneven(gap) || quality <= 0.6) warm++;
    progress(0.92 + 0.08 * Math.min(1, warm / WARM.frames));
    if (warm >= WARM.frames || now - first >= WARM.max) settled();
  }
  function settled() { const done = onReady; onReady = null; done?.(); }
  function wake() {
    if (!raf && active()) raf = requestAnimationFrame(frame);
    else if (!raf && ready && !visible) settled();   // hero mimo obraz (obnovený scroll): loader na chod scény nečeká
  }
  window.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse') return;
    mouse.x = event.clientX; mouse.y = event.clientY; mouse.on = track.contains(event.target) && !event.target.closest('a, button');
  }, { passive: true });
  document.documentElement.addEventListener('mouseleave', () => { mouse.on = false; });
  // dotyk: ťuknutí na logo zapne, další ťuknutí kamkoli do hero vypne
  let press = 'mouse';   // click nemá pointerType ve starších prohlížečích
  track.addEventListener('pointerdown', event => { press = event.pointerType; }, { passive: true });
  track.addEventListener('mousedown', event => { if (event.detail > 1 && overLogo(event.clientX, event.clientY, SLOW.pad[0])) event.preventDefault(); });   // opakované kliknutí na logo by označilo text hero
  track.addEventListener('click', event => {
    if (press === 'mouse' || event.target.closest('a, button')) return;
    focus.tapped = !focus.tapped && overLogo(event.clientX, event.clientY, SLOW.pad[1]);
  });
  // Lišta mobilního prohlížeče při scrollu mění jen výšku okna, ne hero (100svh) – scéna se pak nepřepočítává.
  let hostW = 0, hostH = 0;
  const resize = event => {
    if (event?.type === 'resize' && host.clientWidth === hostW && host.clientHeight === hostH) return;
    hostW = host.clientWidth; hostH = host.clientHeight;
    dirty = true; last = 0; wake();
  };
  new ResizeObserver(resize).observe(host);
  window.addEventListener('resize', resize, { passive: true });
  document.addEventListener('visibilitychange', () => { last = 0; wake(); });
  window.addEventListener('pageshow', resize);
  reduced.addEventListener('change', resize);
  const hovers = window.matchMedia('(hover: hover)');
  window.addEventListener('danek:site-nav-prepare', event => { prepared = !!event.detail?.on && hovers.matches; last = 0; wake(); });   // na dotyku :hover po ťuknutí zůstává a scéna by stála
  window.addEventListener('danek:site-nav', () => { if (!document.documentElement.classList.contains('site-nav-open')) prepared = false; last = 0; wake(); });
  new IntersectionObserver(entries => { visible = entries[0].isIntersecting; if (!visible) { focus.tapped = focus.on = false; focus.time = focus.mid = focus.fx = 0; } last = 0; wake(); }, { threshold: 0 }).observe(host);
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    lost = true; ready = false; cancelAnimationFrame(raf); raf = 0;
    stage.classList.remove('is-hero-3d');
    canvas.remove();
    settled();   // zůstane obrázek – loader nečeká
  });

  // ── Start: textury do GPU po jedné za snímek, shadery asynchronně, pak první snímek ──
  const gpuTurn = gpuTurns(renderer.getContext(), () => lost);
  const uploads = [...Object.values(tex), ...maps];
  for (const [i, t] of uploads.entries()) { await gpuTurn(); renderer.initTexture(t); progress(0.35 + 0.25 * (i + 1) / uploads.length); }
  // Shadery předem a mimo hlavní vlákno – pro stejný cíl, do kterého se kreslí (textura × plátno), jinak je three.js při prvním
  // snímku přeloží znovu a stránka se zasekne.
  const bench = new Scene();
  for (const m of [noiseMat, skyMat, downMat, blurMat]) bench.add(mesh(quad.geometry, m));
  renderer.setRenderTarget(sceneRT);
  await Promise.all([renderer.compileAsync(world, camera), renderer.compileAsync(bench, camera)]);
  renderer.setRenderTarget(null);
  bench.clear(); bench.add(mesh(quad.geometry, finalMat));
  await renderer.compileAsync(bench, camera);
  progress(0.8);
  await gpuTurn();
  pass(noiseMat, noiseRT);
  // zmenšený obraz celé scény bez sněhu – z něj berou světlo vločky
  await gpuTurn();
  const flakes = world.children.filter(m => m.renderOrder >= 40);
  R.set(0, 0, W, H); project(); skyRT.setSize(W / 6, Math.round(H / 6)); update(0, 0, 0);
  flakes.forEach(m => { m.visible = false; }); drawWorld(paintRT); flakes.forEach(m => { m.visible = true; });
  await gpuTurn();
  if (!layout()) await new Promise(resolve => { const id = setInterval(() => { if (layout()) { clearInterval(id); resolve(); } }, 100); });
  progress(0.92);
  await gpuTurn(0);
  if (lost) return;   // grafika během přípravy vypadla: zůstává obrázek, loader už je uvolněný
  host.append(canvas);
  update(0, 0, 0);
  draw();
  ready = true;
  stage.classList.add('is-hero-3d');
  wake();   // onReady až po rozběhnutí (WARM)
}

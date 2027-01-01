/* Pád pod vodou – 3D scéna sekce Služby (three.js, v reálném čase).
   Voda přímo pod zasněženou plání z hera (hero-scene.entry.js), kamera 4 m pod ledem, 26 m před logem, strany zrcadlově jako
   na stránce. Strop = spodní strana ledu jako skutečná nerovná plocha (geometrie: kýl pod krami, zvlnění, vlnky) s fyzikálním
   materiálem: z vody je skoro celá plocha za Snellovým oknem, takže led odráží jako zrcadlo vodu pod sebou, zakalený led
   a sníh světlo rozptýlí a svítí; uvnitř bublinky, mikropraskliny a krystalky; pod závějemi z hera je led o něco tmavší.
   Světla: ledem prosvítá rozmazaná záře loga (dolů široké měkké světlo, které se rychle ztrácí – raymarching), slabé studené
   modré světlo zleva jako v heru a bílé světlo z hloubky; voda pohlcuje červenou nejdřív (barva se mění s hloubkou
   i vzdáleností). Ledem dolů pokračují obě sochy z hera (vousatá vlevo, velká vpravo) a směrem dolů se ztratí ve tmě. Člověk
   (póza zády napřed) je tmavá silueta, velmi pomalu klesá a vypadne dolů ze záběru, za ním stoupají bubliny – vzduchové koule
   s úplným odrazem na okraji a odleskem, podle vzdálenosti rozostřené (bokeh); scéna má jemnou hloubku ostrosti. Tónování
   jako hero (barevné vyvážení, sytost, Filmic z Blenderu – tabulka LUT hero), viněta, jemná chromatická aberace, pod kurzorem
   tekuté zkreslení a vlny (water-surface.js); kamera se za myší posouvá a natáčí stejně jako v hero (cursor-follow.js), na
   telefonu a tabletu stojí. Three Y = Blender Z.
   Sestavení: source/ → npm run build → ../fall-scene.bundle.js (načítá services-portfolio.js). */
import {
  WebGLRenderer, WebGLRenderTarget, HalfFloatType, UnsignedByteType, DepthTexture, Scene, PerspectiveCamera,
  Color, Mesh, PlaneGeometry, SphereGeometry, BufferGeometry, BufferAttribute, Points, Texture, NoColorSpace,
  ShaderMaterial, Group, Vector2, Vector3, Vector4, Matrix4, Quaternion, Euler, FogExp2,
  CustomBlending, ZeroFactor, OneFactor, OneMinusSrcAlphaFactor, BackSide, LinearFilter, LinearMipmapLinearFilter, NearestFilter
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { NOISE as ICE_NOISE, ICE_GLSL, LUT_GLSL } from './scene-glsl.js';
import { cursorFollow } from './cursor-follow.js';
import { nextFrame, gpuTurns } from './gpu-turn.js';
import { FLUID, createFluid, createWaves } from './water-surface.js';

// ── Nastavení (metry, sekundy) ───────────────────────────────────────────────
const MODEL = 'images/homepage/service/homepage-service-fall-person.glb?v=4';
// Stejné prostředí jako hero: svět Blenderu (x doprava, y od kamery hero k logu, z nahoru) → three (x, z, Y0 − y). Logo (y 45 m)
// stojí nad ENTRY, kamera pod vodou je 4 m pod ledem a 26 m před logem (Blender y ≈ 18,6; kamera hero stojí na y 0).
const Y0 = 44.6;
const LUT = 'images/homepage/hero/3d/homapage-hero-3d-lut.png?v=12';   // Filmic, stejný soubor jako hero
const POST = { lut: { size: 33, log2_range: [-12.47393, 12.5260688] }, grade: { offset: [0, 0.002, 0.0034], slope: [1.06, 1, 0.92], saturation: 1.12 } };   // tónování původního hero
const ENTRY = new Vector3(0, 0, -0.4);             // místo pod středem loga
const BEAM_FADE = [4.2, 9.2];                       // světlo loga ve vodě plně do hloubky [0], úplně končí v [1] (m pod hladinou)
// Logo = svítící čára nad ledem (střed písmen 1,84 m nad ním), sníh a led její světlo rozptýlí → pod ledem jen rozmazaná záře;
// px = šířka loga v hero při měřítku scény 1 (hero-landscape.css: --hero-s, --hero-zoom) – resize() podle ní nastaví konce a, b, aby
// záře byla na obrazovce stejně široká a na stejném místě; barva = světlo loga v hero (lineárně); falloff: jak rychle slábne
// do stran; core = podíl bílé v nejsilnějším místě; glow = síla záře v ledu; haze = barva záře rozptýlené ve vodě pod ním; soft = o kolik (m) je záře širší než čára (rozptyl)
const LOGO = { a: new Vector3(-1, 1.84, Y0 - 45), b: new Vector3(1, 1.84, Y0 - 45), px: 364, color: [0.094, 0.69, 1.0], falloff: 1.0, core: 0.85, glow: 0.16, soft: 1.1, haze: [0.05, 0.46, 1.0] };
// Studené světlo z boku (hero: slunce nízko vlevo, modré) se na ledu láme do vody šikmo (48,7° od svislice – okraj
// Snellova okna): shora zleva zepředu, čirými okny ledu padá ve slabých paprscích. color: barva (lineárně),
// rays: jas paprsků, glow: rozptyl v ledu (strop), rim: obrys postavy, part: částice
const SIDE = { azimuth: -34, elevation: 41.3, color: [0.2, 0.5, 1.0], rays: 0.006, glow: 0.05, rim: 0.9, part: 0.2 };
// Voda pohlcuje červenou nejdřív (1/m; r, g, b): světlo pod ledem s hloubkou ztrácí teplé tóny
const ABSORB = [0.14, 0.055, 0.045];
// Mapa ledu shora (jednou při startu, Blender m): R = kry původního ledu a silnější led kolem soch (sníh na nich tlumí světlo), G = čirý
// led (iceGloss), B = závěje sněhu dnešního hero, A = kolik přímého světla led propustí; plate = velikost desek ledu (m). Kry a závěje
// jsou v obrázku (bl-led.py; R = kry, G = závěje); drift = kolik světla led propustí jinde / pod závějí
const ICE_MAP = { file: 'images/homepage/service/homepage-service-ice-map.webp?v=1', x: -64, y: 16, size: 128, res: 1024, plate: 1.8, drift: [1.14, 0.8] };
// Čirá okna v ledu: práh šumu (měkký okraj), čiřejší led pod logem (poloosy m: x, z; bez hran)
const SHAFTS = { gap: [0.56, 0.7], main: [2.4, 1.5] };
// Spodní plocha ledu (m, dolů): kýl pod krami a kolem soch, zvlnění, jemné vlnky; síť stropu: velikost (m), buňky na stranu
const UNDER = { keel: 0.24, swell: 0.025, size: 260, cells: 300 };
// Sochy z hero pokračují ledem dolů (bl-sochy.py, bl-svetlo.py: stejné místo, zrcadlově jako stránka hero; velká stojí v hero za kamerou vody, proto
// je posunutá dopředu) – [velká, vousatá]. Světlo mají upečené v textuře (R = záře loga, G = měkké světlo ledu a z boku, B = bílé světlo z hloubky;
// odmocnina × k), tady jen barvy a síla. fade = výška nad spodní hranou (m; hrana v bl-svetlo.py), kde je socha úplně pryč / celá – rovný řez
// není nikdy vidět; gone = totéž podle hloubky pod ledem (m); deep = hloubka (m), do které na ni světlo dosáhne; near = o kolik (m) je velká blíž středu na úzké obrazovce
const STATUES = { file: 'images/homepage/service/homepage-service-statue', v: '?v=1', fade: [[0.0, 1.1], [0.1, 1.7]], gone: [2.6, 5.2], deep: 5.0, near: 2.4,
  logo: 1.0, soft: [0.065, 0.3, 0.62], low: [0.03, 0.14, 0.27],
  air: [[[3.6, -2.4, 12.2], [8, -0.12, 14]], [[-8.6, -2.2, 9.2], [-3.2, -0.12, 10.8]]] };   // air = kde u nich stoupá pár bublin (m)
const CAMERA = { pos: new Vector3(0, -4.0, 26), hfov: 54.4, shift: 0.05 };  // shift = posun obrazu dolů (podíl výšky)
// Kamera za kurzorem jako v hero (CAMERA v hero-scene.entry.js, dojezd FOLLOW v cursor-follow.js): posun (m) [do strany,
// nahoru], natočení (°) [do strany, nahoru]; na telefonu a tabletu kamera stojí (uživatel 31. 12. 2026)
const ORBIT = { shift: [0.85, 0.64], turn: [0.3, 0.2] };
const PERSON = {
  start: new Vector3(0.1, -1.45, -0.4), scale: 0.8, sink: 0.17, drift: new Vector3(-0.004, 0, 0.002),   // těsně pod ledem v hlavním okně (ENTRY.z, ostrá rovina LOOK.focus)
  v0: 0.6, drag: 1.2,                                 // rychlost po dopadu (m/s) a časová konstanta odporu vody (s) → ustálené klesání sink
  breath: 26,                                       // jak dlouho z něj stoupají bubliny (s)
  turn: [0, 0.3], tilt: [-0.08, 0.12], span: 40      // pomalé natáčení a naklánění během pádu
};
const FACE = new Vector3(-0.45, 0.9, 0).normalize(); // obličej k hladině (záda dolů)
// Bílé světlo z hloubky: kruhová záře se středem pod dolním okrajem obrazu (y = sklon pohledu), směrem ven bílá (white) přechází do
// modré (blue); size = poloměr do stran (v podílu šířky záběru, resize()) a nahoru
const DEEP = { blue: [0.004, 0.065, 0.165], white: [0.17, 0.36, 0.48], y: -0.32, size: [1.15, 0.27] };
const LOOK = {
  exposure: 3.73,                                  // × před tónováním hero (LUT má expozici −1,3 v sobě): 2^1,9 = o 0,6 EV světlejší (podle úpravy uživatele)
  fog: { color: 0x03102a, density: 0.02 },         // voda: barva u horizontu, zákal (1/m; červená ×1,35, modrá ×0,85 – dálka modrá)
  rays: { gain: 0.18 },                             // záře loga rozptýlená ve vodě: jas
  glow: 0.72,                                      // světlo loga rozptýlené v zakaleném ledu a sněhu (strop)
  sky: [0.14, 0.38, 0.72],                        // světlo soumračné oblohy rozptýlené v zakaleném ledu (stavba ledu je vidět i dál od loga)
  person: 0.4, key: 1.4, rim: 2.6,                  // postava: key = světlo z ledu shora, rim = jemný akcent hran ke světlu
  bloom: { strength: 0.45, radius: 0.5, threshold: 0.95 },
  grade: { contrast: 0.25, white: 0.35, vignette: 0.6, aberration: 0.0035 },   // contrast = S-křivka navíc (Filmic VHC už je kontrastní),
                                                   // white = nejjasnější místa (kořen paprsku) do bíla
  focus: 26.4, aperture: 26,                       // hloubka ostrosti: ostrá rovina (m), rozmazání částic (px při 1080 p)
  dof: 2.6                                         // rozmazání scény (strop, sochy) mimo ostrou rovinu: nejvýš px při 1080 p
};
// Kliknutí / ťuknutí = soustředné vlny od místa dotyku: nejvýš 4 naráz, život (s), rychlost čela (výšky obrazu/s),
// šíře balíku vln a vlnová délka (výšky), posun obrazu na hřebeni (výšky), držené tlačítko = další vlna po (s)
const RIPPLE = { count: 4, life: 2, speed: 0.34, width: 0.045, wave: 0.03, amp: 0.014, repeat: 0.5 };
const MAX_PIXELS = 2.4e6;
const FPS = 30;                                     // strop snímků za sekundu

// ── Sdílený GLSL ─────────────────────────────────────────────────────────────
const NOISE = /* glsl */`
float hash13(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vnoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash13(i), hash13(i + vec3(1, 0, 0)), f.x), mix(hash13(i + vec3(0, 1, 0)), hash13(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash13(i + vec3(0, 0, 1)), hash13(i + vec3(1, 0, 1)), f.x), mix(hash13(i + vec3(0, 1, 1)), hash13(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
`;
const FOG = /* glsl */`uniform vec3 uFogColor; uniform float uFogDensity;`;
// Světla prostředí jako v hero a mapa ledu (souřadnice ledu = Blender xy, m): logo nad ledem, studené světlo zleva; obě
// projdou ledem jen čirými okny (stejná okna = stejné paprsky pro obě světla, postavu, částice i strop)
const LIGHTS = /* glsl */`
uniform vec3 uLogoA, uLogoB, uLogoCol, uSideDir, uSideCol, uAbsorb, uEntry; uniform float uLogoFall; uniform vec2 uBeamFade;
uniform vec4 uIceRect; uniform sampler2D uIceMap;
vec2 toHero(vec3 p) { return vec2(p.x, ${Y0.toFixed(1)} - p.z); }
vec4 iceAt(vec3 p, float lod) {    // mapa ledu nad bodem p: r = sníh a kry, g = čirý led, b = závěje, a = propustnost; mimo mapu průměrný led
  vec2 u = (toHero(p) - uIceRect.xy) * uIceRect.z;
  float k = step(0.0, u.x) * step(u.x, 1.0) * step(0.0, u.y) * step(u.y, 1.0);
  return mix(vec4(0.0, 0.5, 0.3, 0.1875), textureLod(uIceMap, u, lod), k);
}
float logoLight(vec3 p) {          // ozáření trubicí loga nad ledem: 1 přímo pod ní, do stran měkce
  vec3 ab = uLogoB - uLogoA, c = uLogoA + ab * clamp(dot(p - uLogoA, ab) / dot(ab, ab), 0.0, 1.0);
  float h2 = (c.y - p.y) * (c.y - p.y), r2 = dot(c.xz - p.xz, c.xz - p.xz);
  return pow(h2 / (h2 + r2), uLogoFall);
}
float iceGap(vec3 q) { return iceAt(q, 0.0).a; }   // kolik přímého světla led v bodě q (na hladině) propustí
float beamFade(float d) { return 1.0 - smoothstep(uBeamFade.x, uBeamFade.y, d); }   // paprsky loga postupně končí v hloubce
vec3 absorbed(float path) { return exp(-uAbsorb * path); }                          // voda pohltí červenou nejdřív
// Světlo loga v bodě p pod ledem: rozptýlené sněhem a ledem → žádné paprsky ani hrany, s hloubkou se rozšiřuje a rychle slábne
vec3 logoTint(float e) { return mix(uLogoCol, vec3(1.0), ${LOGO.core.toFixed(2)} * smoothstep(0.3, 0.9, e)); }   // bílé jádro
float logoNear(vec3 p) { return uLogoA.y / (uLogoA.y + max(-p.y, 0.0)); }              // 1 u ledu, do hloubky slábne
vec3 logoBeam(vec3 p, out float e) {         // osvětlení věcí ve vodě (postava, částice) bez barvy světla, pohlcení vodou je v něm
  float d = max(-p.y, 0.0), n = logoNear(p);
  vec2 o = (p.xz - uEntry.xz) / (vec2(1.7, 1.5) + 0.3 * d);
  e = logoLight(p) * n;
  return e * (0.2 + 0.8 * exp(-dot(o, o))) * beamFade(d) * absorbed(d * 1.1);
}
vec3 logoShaft(vec3 p) { float e; vec3 b = logoBeam(p, e); return logoTint(e) * b; }
// Studené světlo zleva: paprsek prošel ledem nad p po směru světla (čirými okny), útlum podle barvy
vec3 sideLight(vec3 p) {
  float path = max(-p.y, 0.0) / uSideDir.y;
  return uSideCol * iceGap(p + uSideDir * path) * absorbed(path);
}
`;
// Barva vody podle směru pohledu – u horizontu barva mlhy, dolů černá hlubina, slabý tyrkysový opar kolem paprsků loga
// (vícenásobný rozptyl, široký – bez horké skvrny), modrý proti světlu vlevo. underwater() = zákal vody: útlum podle
// barvy (dálka modrá) + rozptýlené světlo vody ve směru pohledu. Potřebuje FOG a LIGHTS.
const WATER = /* glsl */`
uniform vec3 uEntryDir; uniform vec2 uDeep;
vec3 waterColor(vec3 d, vec3 fogColor) {
  vec3 c = mix(vec3(0.0, 0.001, 0.0035), fogColor, pow(smoothstep(-0.45, 0.02, d.y), 1.7));
  float a = acos(clamp(dot(d, uEntryDir), -1.0, 1.0));
  c += uLogoCol * 0.034 * exp(-a * a / 0.1);
  return c + uSideCol * 0.02 * pow(max(dot(d, uSideDir), 0.0), 4.0);
}
vec3 deepLight(vec3 d) {             // bílé světlo z hloubky; led ho neodráží (jeho kresba zůstává)
  vec2 q = (d.xy - vec2(0.0, ${DEEP.y.toFixed(2)})) * uDeep; float r = dot(q, q);
  return vec3(${DEEP.blue.join(', ')}) * exp(-1.25 * r) + vec3(${DEEP.white.join(', ')}) * exp(-3.2 * r);
}
vec3 underwater(vec3 col, float dist, vec3 V, vec3 fogColor) {
  vec3 T = exp(-uFogDensity * dist * vec3(1.35, 1.0, 0.85));
  return col * T + (waterColor(V, fogColor) + deepLight(V)) * (1.0 - T);
}
`;
const BG_FRAG = /* glsl */`
${FOG} varying vec3 vDir;
${LIGHTS}${WATER}
void main() { vec3 d = normalize(vDir); gl_FragColor = vec4(waterColor(d, uFogColor) + deepLight(d), 1.0); }`;

// ── Strop = spodní strana téhož ledu jako v hero (přírodní jezerní led zespodu, statický) ────────────────────────────
// Skutečná nerovná plocha: pod krami a kolem soch silnější led (kýl) a jen velmi mírné, široké zvlnění (pevný led, ne hladina).
// Překlad shaderu ledu dodělává ovladač grafiky na pozadí s nejnižší prioritou; dokud počítal šum a tvar ledu v každém pixelu, měl
// 2 100 instrukcí a na vytíženém procesoru se nedodělal – první kreslení na něj čekalo i 5 s a stránka stála. Co se nemění, je proto
// spočítané jednou při startu v mapách: náhoda mřížky šumu (TABLE_BAKE) a spodní plocha ledu (UNDER_BAKE).
const TABLE = { w: 512, h: 1024, x: 256, y: 896 };   // rozměr (mocniny 2) a kde se mřížka přetočí do záporu; led je na −64…64 × 16…144 m
const TABLE_SIZE = `vec2(${TABLE.w}.0, ${TABLE.h}.0)`;
const TABLE_BAKE = /* glsl */`${ICE_NOISE}
float at(vec2 c) { c = mod(c, ${TABLE_SIZE}); return hash12(c - ${TABLE_SIZE} * step(vec2(${TABLE.x}.0, ${TABLE.y}.0), c)); }
void main() { vec2 c = floor(gl_FragCoord.xy); gl_FragColor = vec4(at(c), at(c + vec2(1.0, 0.0)), at(c + vec2(0.0, 1.0)), at(c + 1.0)); }`;
// stejný šum jako v scene-glsl.js, jen náhodu čtyř rohů čte z tabulky (původní vnoise se přejmenuje a nepoužije); vnoise2 = dva naráz
const TABLE_NOISE = /* glsl */`
#define vnoise vnoiseSlow
${ICE_NOISE}
#undef vnoise
uniform sampler2D uTable;
vec2 vnoise2(vec4 p) {
  vec4 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f);
  ivec4 k = ivec4(i) & ivec4(${TABLE.w - 1}, ${TABLE.h - 1}, ${TABLE.w - 1}, ${TABLE.h - 1}); vec4 g = 1.0 - f;
  return vec2(dot(texelFetch(uTable, k.xy, 0), vec4(g.x, f.x, g.x, f.x) * vec4(g.yy, f.yy)), dot(texelFetch(uTable, k.zw, 0), vec4(g.z, f.z, g.z, f.z) * vec4(g.ww, f.ww)));
}
float vnoise(vec2 p) {
  vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); vec2 g = 1.0 - f;
  return dot(texelFetch(uTable, ivec2(i) & ivec2(${TABLE.w - 1}, ${TABLE.h - 1}), 0), vec4(g.x, f.x, g.x, f.x) * vec4(g.yy, f.yy));
}
// hrany ker jsou polygony – v šikmém pohledu by kreslily rovné čáry; posun hlavně do hloubky (tam se zkracuje)
vec2 floeWarp(vec2 b) {
  return vec2(1.0, 2.6) * (2.0 * vnoise2(vec4(b * vec2(0.3, 0.2) + 3.0, b * vec2(0.22, 0.14) + 9.0)) - 1.0)
       + vec2(0.3, 0.9) * (2.0 * vnoise2(vec4(b * vec2(1.1, 0.7) + 4.0, b * vec2(0.9, 0.5) + 7.0)) - 1.0);
}`;
// Mapa ledu, alfa: kolik přímého světla led propustí – čirá okna (nepravidelná) a čiřejší místo pod logem; sníh na krách světlo zastaví,
// zakalený led ho rozptýlí (svítí, ale paprsek nevytvoří)
const GAP_BAKE = /* glsl */`uniform sampler2D tDiffuse, tIce; uniform vec4 uRect; uniform vec3 uEntry; varying vec2 vUv;
void main() {
  vec4 m = textureLod(tDiffuse, vUv, 1.0); vec2 b = uRect.xy + vUv / uRect.z, q = vec2(b.x, ${Y0.toFixed(1)} - b.y);
  vec2 e = (q - uEntry.xz) / vec2(${SHAFTS.main[0].toFixed(2)}, ${SHAFTS.main[1].toFixed(2)});
  float main = 0.5 * exp(-dot(e, e));
  gl_FragColor = vec4(textureLod(tDiffuse, vUv, 0.0).rg, texture2D(tIce, vUv).g, clamp(m.b * (0.25 + 0.75 * m.g) + main, 0.0, 1.0) * (1.0 - 0.95 * m.r));
}`;
// Mapa spodní plochy ledu: rg = sklon, b = sníh na kře (zvlněná hrana), a = hloubka pod hladinou (m, kladně dolů)
const UNDER_BAKE = /* glsl */`uniform sampler2D uIceMap; uniform vec4 uRect; varying vec2 vUv;
${TABLE_NOISE}
vec2 under(vec2 b) {               // x = hloubka, y = sníh
  vec2 u = (b + floeWarp(b) - uRect.xy) * uRect.z, on = step(0.0, u) * step(u, vec2(1.0));
  return vec2(${UNDER.keel.toFixed(3)} * smoothstep(0.05, 0.7, textureLod(uIceMap, u, 2.0).r * on.x * on.y)
            + ${UNDER.swell.toFixed(3)} * dot(vnoise2(vec4(b * 0.2 + 1.7, b * 0.55 + 6.1)), vec2(0.6, 0.4)), textureLod(uIceMap, u, 0.0).r * on.x * on.y);
}
void main() {
  vec2 b = uRect.xy + vUv / uRect.z, h = under(b);
  gl_FragColor = vec4((under(b + vec2(0.08, 0.0)).x - h.x) / 0.08, (under(b + vec2(0.0, 0.08)).x - h.x) / 0.08, h.y, h.x);
}`;
const SURF_VERT = /* glsl */`
uniform vec4 uIceRect; uniform sampler2D uUnder; varying vec3 vWorld;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  w.y -= textureLod(uUnder, (vec2(w.x, ${Y0.toFixed(1)} - w.z) - uIceRect.xy) * uIceRect.z, 0.0).a;
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
// Materiál: z vody je skoro celý viditelný strop za kritickým úhlem (horní strana ledu → vzduch) → silná deska ledu odráží
// jako klidné zrcadlo vodu pod sebou (hladká normála – žádné vlnité odlesky). Stavba zamrzlého jezera: velké souvislé kry
// pevného ledu (5–9 m, nepravidelné tvary) s vlastní tloušťkou – silnější propustí méně světla; mezi nimi jemné lomové hrany
// (tenká tmavší čára, nesvítí); zakalený led a sníh světlo shora rozptýlí, čirý led je tmavý; krystalická stavba (zrna
// ~0,3 m – každé rozptyluje trochu jinak; v čirém ledu nad postavou natočená ke kameře propustí světlo = jemný třpyt a lom);
// uvnitř ve třech hloubkách s paralaxou bublinky, ploché vzduchové kapsy a krystalky jinovatky – samy nezáří, jen
// rozptylují a odrážejí okolní světlo. Detail menší než pixel mizí do průměru (bez mihotání). Bez času – nic se nevlní.
const SURF_FRAG = /* glsl */`
uniform float uGlow, uSideGlow, uLogoGlow; uniform vec3 uSky; uniform sampler2D uUnder; varying vec3 vWorld;
${TABLE_NOISE}${ICE_GLSL}${FOG}${LIGHTS}${WATER}
// Bublinka ve vrstvě: x = světlo, které soustředí (střed), y = tmavý lem (láme světlo pryč); řídké, různě velké
vec2 bubbles(vec2 q, float scale, float seed, float density, float fade) {
  vec2 c = q * scale, id = floor(c); vec4 h = hash42(id + seed);
  vec2 d = fract(c) - (0.22 + 0.56 * h.xy);
  float rad = 0.06 + 0.13 * h.w * h.w, l = length(d), on = step(1.0 - density, h.z) * fade;
  return on * vec2(1.0 - smoothstep(rad * 0.3, rad * 0.85, l), smoothstep(rad * 0.7, rad, l) * (1.0 - smoothstep(rad, rad * 1.5, l)));
}
// Plochá vzduchová kapsa uvnitř ledu: řídká, protáhlá, nepravidelný okraj (šum), ostrá hrana podle velikosti pixelu
float airPocket(vec2 q, vec2 b) {
  vec2 id = floor(q); vec4 h = hash42(id + 31.0);
  float a = h.w * 6.2831; vec2 d = fract(q) - (0.3 + 0.4 * h.xy);
  d = mat2(cos(a), sin(a), -sin(a), cos(a)) * d * vec2(1.0, 1.8 + 1.4 * h.z);
  float l = length(d) + 0.05 * (vnoise(b * 11.0 + h.z * 7.0) - 0.5), r = 0.07 + 0.1 * h.y, w = fwidth(l) + 1e-4;
  return step(0.8, h.z) * (1.0 - smoothstep(r - w, r + w, l));
}
float fresnel(float c) {           // voda → led (téměř stejný index), za kritickým úhlem horní strany ledu úplný odraz
  return mix(0.02 + 0.98 * pow(1.0 - c, 5.0), 1.0, smoothstep(0.52, 0.6, 1.0 - c * c));
}
void main() {
  vec3 P = vWorld, V = normalize(P - cameraPosition), Q = vec3(P.x, 0.0, P.z);
  vec2 b = toHero(P);
  float dist = length(P - cameraPosition);
  float foot = max(fwidth(b.x), fwidth(b.y));                         // velikost pixelu na ledu (m): detail v dálce mizí do průměru
  float det = 1.0 - smoothstep(0.04, 0.25, foot), lod = log2(max(foot * 8.0, 1.0));
  // (v šikmém pohledu je pixel na ledu protáhlý do hloubky – pro drobný detail rozhoduje průměr jeho šířky a délky)
  float fine = sqrt(foot * min(fwidth(b.x), fwidth(b.y)) + 1e-8);
  // tvar spodní plochy (stejná mapa jako geometrie) a sníh na krách; mimo mapu rovný led bez sněhu
  vec2 uu = (b - uIceRect.xy) * uIceRect.z, on = step(0.0, uu) * step(uu, vec2(1.0));
  vec4 m = iceAt(Q, lod), un = textureLod(uUnder, uu, lod) * on.x * on.y;
  vec3 N = -normalize(vec3(un.x, 1.0, -un.y));
  float snow = un.z, gap = iceGap(Q), E = logoLight(Q);
  // velké kry pevného ledu: tvar zvlněný šumem (žádná pravidelná mřížka), každá vlastní tloušťka a zákal
  vec2 ws = b + 1.5 * floeWarp(b * 0.8 + 13.0) + 2.4 * vnoise2(b.xyxy * 0.09 + vec4(2.0, 2.0, 8.0, 8.0)) + 0.5 * vnoise2(b.xyxy * 0.5 + vec4(5.0, 5.0, 1.0, 1.0));   // hrany ker nepravidelné i v šikmém pohledu
  vec3 sl = iceCells(ws / 7.0);
  float sfw = fwidth(sl.x) + 1e-4;
  float fracture = (1.0 - smoothstep(0.0, 0.004 + sfw, sl.x)) * min(1.0, 0.01 / sfw) * det;   // lomová hrana mezi krami
  float thick = clamp(0.35 + 0.6 * sl.y + 0.3 * (vnoise(b * 0.3 + sl.z * 9.0) - 0.5), 0.15, 1.2);  // poměrná tloušťka kry
  float trans = exp(-2.0 * (thick - 0.65));                           // silnější led propustí méně světla (průměr ≈ 1)
  N = normalize(N + vec3(sl.y - 0.5, 0.0, sl.z - 0.5) * 0.012);       // kry nepatrně jinak usazené (odraz se mezi nimi mírně mění)
  // krystalická zrna (~0,3 m): každé rozptyluje jinak; v čirém ledu natočená zrna propustí světlo shora (lom, třpyt)
  vec3 fc = iceCells(b / 0.3 + 5.3);
  float fdet = 1.0 - smoothstep(0.05, 0.16, fine);
  vec3 Nf = normalize(N + vec3(fc.y - 0.5, 0.0, fc.z - 0.5) * (0.1 + 1.5 * gap) * fdet);
  float grain = 1.0 + 0.5 * (fc.y - 0.5) * fdet;
  // zákal: mléčná místa hero (iceGloss) × kra + jemná proměnlivost
  float milky = 1.0 - m.g;
  vec2 wp = b + 0.6 * vnoise2(b.xyxy * 0.7 + vec4(3.0, 3.0, 6.0, 6.0));
  float pn = dot(vnoise2(vec4(wp * 0.75 + 12.0, wp * 2.2 + 2.0)), vec2(0.65, 0.35)), pw = fwidth(pn) + 0.01;
  float blot = smoothstep(0.56 - pw, 0.6 + pw, pn);                  // bělejší místa v kře (vrstvy zamrzlých bublin, sněhový led)
  float haze = clamp((1.0 - gap) * (0.12 + 0.55 * milky + 0.45 * (sl.z - 0.5) + 0.35 * blot + 0.1 * (vnoise(b * 2.6 + 4.0) - 0.5) * det),
                     0.0, 1.0);
  // vnitřní stavba ve třech hloubkách (paralaxa podle lomeného pohledu v ledu → objem)
  vec2 hd = normalize(V.xz + 1e-5);
  float sinI = sqrt(max(1.0 - V.y * V.y, 0.0)), tanT = sinI / sqrt(max(1.0 - sinI * sinI / 1.716, 0.05));
  vec2 along = vec2(hd.x, -hd.y) * tanT;
  vec2 bub = vec2(0.0);
  for (int k = 0; k < 4; k++) {
    float d = 0.12 + 0.315 * float(k) * float(k), sc = k == 3 ? 2.2 : 6.0 + 4.0 * float(k);   // hloubky 0,12 / 0,44 / 0,8 m, velké bubliny 0,8 m
    float fb = 1.0 - smoothstep(0.12 / sc, 0.4 / sc, fine);           // bublina menší než pixel zmizí
    bub += bubbles(b + along * min(d, 0.8), sc, 3.0 * float(k), k == 3 ? 0.12 : 0.24 + 0.14 * haze, fb) * exp(-min(d, 0.8) * 0.9);
  }
  float air = airPocket((b + along * 0.3) * 1.4, b) * (1.0 - smoothstep(0.02, 0.08, fine)) * exp(-0.27);   // ploché kapsy v 0,3 m
  float frost = pow(vnoise(b * 38.0), 9.0) * (0.3 + haze) * (1.0 - smoothstep(0.004, 0.02, foot)) * 6.0;
  float inner = (1.0 + 2.2 * bub.x - 0.7 * bub.y + frost + 1.4 * air) * grain;
  // odraz: klidné zrcadlo (hladká normála); světlo prošlé čirým ledem: zrna natočená ke kameře (lom)
  float F = fresnel(max(dot(-V, N), 0.0)), Ft = fresnel(max(dot(-V, Nf), 0.0));
  vec3 refl = waterColor(reflect(V, N), uFogColor);
  vec3 beam = logoTint(E) * E;
  // rozptýlené světlo k divákovi: logo shora, studené nebe, studené světlo zleva (rozptyl dopředu)
  float scatter = clamp(0.03 + 0.85 * haze + 0.35 * snow, 0.0, 1.0);
  float down = 0.75 / pow(1.25 - V.y, 1.5) / 6.0;    // rozptyl v ledu míří dolů (Henyey–Greenstein g 0,5, 1 = pohled svisle nahoru):
                                                     // šikmý pohled do dálky je tmavší → zhuštěná záře pod logem nekreslí vodorovný pruh
  vec3 diffuse = (uLogoCol * E * uGlow + uSky + uSideCol * uSideGlow * (0.05 + pow(max(dot(V, uSideDir), 0.0), 6.0)))
               * scatter * inner * (1.0 - 0.85 * snow) * down * trans;
  float lets = mix(${ICE_MAP.drift[0].toFixed(2)}, ${ICE_MAP.drift[1].toFixed(2)}, m.b);   // pod závějí o něco tmavší, jinde led propouští víc světla
  vec3 col = refl * F * (1.0 - scatter) + lets * (diffuse
           // čirý led, kterým světlo proniká: kra od kry jinak propustná, zrna natočená ke kameře světlo propustí (lom, třpyt),
           // bublinky, kapsy a krystalky v něm světlo soustředí
           + beam * gap * uGlow * (1.0 - snow) * trans
             * (0.18 + 1.8 * (1.0 - Ft) * fdet + 1.6 * bub.x + 0.9 * air + 0.6 * frost));
  // rozmazaná záře loga prosvítající ledem: jádro světlejší, stavba ledu je v ní jen tušit
  vec2 g = vec2(max(abs(Q.x) - uLogoB.x, 0.0) / 1.3, (Q.z - uLogoA.z) / 2.4);
  float core = exp(-dot(g, g));
  col += mix(uLogoCol, vec3(1.0), 0.4 * core) * core * uLogoGlow * (0.35 + 0.35 * inner + 0.9 * gap) * trans * (1.0 - 0.6 * snow);
  col *= 1.0 - 0.4 * fracture;                                        // lomová hrana: tenká tmavší čára
  gl_FragColor = vec4(underwater(col, dist, V, uFogColor), 1.0);
}`;

// ── Částice (bubliny, plankton, bokeh v popředí): světlo z paprsků v místě částice, velikost z perspektivy
// + rozmazání podle vzdálenosti od roviny ostrosti; energie se při rozmazání rozprostře (bokeh slábne).
const POINT_VERT = /* glsl */`
attribute float aSize, aAlpha; attribute vec4 aSeed;
uniform float uScale, uTime, uFocus, uAperture, uRiseMode, uBase, uSidePart;
${LIGHTS}
varying float vAlpha, vDist, vBlur, vEnergy, vSize, vSizeW, vSeed; varying vec3 vLogo, vSide, vLdir;
// Viditelnost mimo světlo podle svislých pásů obrazovky: střed plně, dál méně, u okrajů nic
float sideVisibility(float x) {
  x = abs(x);
  return mix(1.0, 0.62, smoothstep(0.3, 0.42, x)) * mix(1.0, 0.25, smoothstep(0.58, 0.7, x)) * (1.0 - smoothstep(0.82, 0.94, x));
}
void main() {
  vec3 p = position;
  if (uRiseMode > 0.5) {                     // okolní částice: pohyb celý v shaderu (nekonečně)
    float span = aSeed.w;
    p.y = position.y + mod(uTime * aSeed.z + aSeed.x * span, span);
    p.x += 0.07 * sin(uTime * 0.9 + aSeed.y * 6.28); p.z += 0.07 * cos(uTime * 0.7 + aSeed.x * 6.28);
  }
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vDist = -mv.z;
  vec3 shaft = logoShaft(p);
  // světlo v místě částice: slabé okolí (uBase), záře loga, světlo z boku (nejvíc proti němu)
  vLogo = mix(uLogoCol, vec3(1.0), 0.6) * uBase * 0.1 + 4.0 * shaft;
  vSide = uSidePart * sideLight(p) * (0.2 + 1.6 * pow(max(dot(normalize(p - cameraPosition), uSideDir), 0.0), 3.0));
  vec3 s = vec3(clamp(p.x, uLogoA.x, uLogoB.x), uLogoA.y, uLogoA.z);
  vLdir = normalize((viewMatrix * vec4(s - p, 0.0)).xyz);            // směr ke světlu loga (pro odlesk bublin)
  float sizePx = aSize * uScale / vDist;
  float coc = abs(vDist - uFocus) / vDist * uAperture;
  gl_PointSize = clamp(sizePx + coc, 1.0, 180.0);
  vBlur = coc / gl_PointSize;
  vEnergy = clamp((sizePx * sizePx + 3.0) / (gl_PointSize * gl_PointSize + 3.0), 0.06, 1.0);
  vSize = sizePx; vSizeW = aSize; vSeed = fract(aSize * 7919.0 + aSeed.x * 13.17 + aSeed.y * 3.7);
  gl_Position = projectionMatrix * mv;
  vAlpha = aAlpha * max(sideVisibility(gl_Position.x / gl_Position.w), clamp(length(shaft) * 3.0, 0.0, 1.0));
}`;
// Bublina = vzduchová koule ve vodě (předem vynásobená průhlednost): normála koule, Fresnel voda → vzduch (za 48,8° úplný
// odraz = stříbrný okraj), v odrazu světlo shora (paprsek) a tma zdola, ostrý odlesk loga a světla z boku; středem je vidět
// obraz za ní (jen lehce ztmavený). Velké bubliny jsou zploštělé a tvar se vlní; malé (pod ~3 px) jsou světlá tečka,
// rozostřené měkký kotouč se světlejším okrajem (bokeh).
const BUBBLE_FRAG = /* glsl */`
${FOG} uniform float uTime; uniform vec3 uSideDir;
varying float vAlpha, vDist, vBlur, vEnergy, vSize, vSizeW, vSeed; varying vec3 vLogo, vSide, vLdir;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0; c.y = -c.y;
  float big = smoothstep(4.0, 10.0, vSize) * smoothstep(0.03, 0.06, vSizeW);
  float a = atan(c.y, c.x), sd = vSeed * 6.2831;
  float wob = 1.0 + big * (0.05 * sin(2.0 * a + uTime * (1.1 + vSeed) + sd) + 0.035 * sin(3.0 * a - uTime * 1.6 + sd * 1.7));
  vec2 e = c / (vec2(1.0 + 0.1 * big, 1.0 - 0.1 * big) * 0.94 * wob);
  float d = length(e), blur = smoothstep(0.2, 0.65, vBlur);
  float soft = 0.05 + 0.6 * blur + 1.2 / max(vSize, 1.0);
  float cover = 1.0 - smoothstep(1.0 - soft, 1.0, d);
  if (cover <= 0.001) discard;
  vec3 n = vec3(e, sqrt(max(1.0 - d * d, 0.0)));
  float F = mix(0.02 + 0.98 * pow(1.0 - n.z, 5.0), 1.0, smoothstep(0.5, 0.62, d * d));
  vec3 r = reflect(vec3(0.0, 0.0, -1.0), n), wdir = normalize((viewMatrix * vec4(uSideDir, 0.0)).xyz);
  float up = dot(r, vLdir), side = dot(r, wdir);
  vec3 env = vLogo * (0.06 + 0.94 * smoothstep(-0.3, 0.9, up)) + vSide * smoothstep(0.0, 1.0, side);
  vec3 spec = vLogo * pow(max(up, 0.0), 48.0) * 4.0 + vSide * pow(max(side, 0.0), 48.0) * 4.0;
  vec3 rgb = env * F + spec * (1.0 - blur);
  float alpha = F * 0.8 + 0.06;
  float tiny = 1.0 - smoothstep(2.0, 4.5, vSize + vBlur * 6.0);
  rgb = mix(rgb, (vLogo + vSide) * 1.4 * exp(-d * d * 2.5), tiny); alpha *= 1.0 - tiny;
  float bk = blur * (1.0 - tiny);
  rgb = mix(rgb, (vLogo + vSide) * (0.35 + 0.65 * smoothstep(0.55, 0.98, d)), bk); alpha = mix(alpha, 0.1, bk);
  float k = cover * vAlpha * exp(-uFogDensity * vDist);
  gl_FragColor = vec4(rgb * mix(sqrt(vEnergy), vEnergy, tiny) * k, alpha * k);
}`;
// Plankton a prach (sčítání světla): ostré = drobná tečka, rozostřené = bokeh (kotouč se světlejším okrajem)
const MOTE_FRAG = /* glsl */`
${FOG} varying float vAlpha, vDist, vBlur, vEnergy, vSize, vSizeW, vSeed; varying vec3 vLogo, vSide, vLdir;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0; float d = length(c); if (d > 1.0) discard;
  float blur = smoothstep(0.2, 0.7, vBlur);
  float shape = mix(1.0 - d, (1.0 - smoothstep(0.86, 1.0, d)) * (0.55 + 0.45 * smoothstep(0.5, 0.95, d)), blur);
  float energy = mix(vEnergy, sqrt(vEnergy), blur);
  gl_FragColor = vec4((vLogo * 0.75 + vSide) * shape * vAlpha * energy * exp(-uFogDensity * vDist), 1.0);
}`;

// ── Objemové paprsky (poloviční rozlišení): raymarching až po hloubku scény ──
// Rozptýlené světlo paprsků loga (čirými okny, Henyey–Greenstein g 0,45) a studeného světla zleva (g 0,8) v pomalu proudícím
// zákalu; útlum podle barvy ke kameře. Za Snellovým oknem se paprsky zrcadlí ve spodní ploše ledu (jen čirý led).
const FSQ_VERT = /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const RAYS_FRAG = /* glsl */`
uniform sampler2D tDepth; uniform mat4 uInvProj, uCamWorld; uniform vec3 uCamPos;
uniform float uGain, uSideGain, uFogDensity, uTime; varying vec2 vUv;
${NOISE}${LIGHTS}
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float hg(float c, float g) { return (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * c, 1.5); }
vec2 box(vec3 ro, vec3 rd) {                           // oblast paprsků (pod logem, ke kameře, vlevo světlo z boku)
  vec3 inv = 1.0 / rd, a = (vec3(-18.0, -24.0, -28.0) - ro) * inv, b = (vec3(18.0, 0.0, 22.0) - ro) * inv;
  vec3 lo = min(a, b), hi = max(a, b);
  return vec2(max(max(lo.x, lo.y), lo.z), min(min(hi.x, hi.y), hi.z));
}
vec3 inscatter(vec3 p, vec3 rd) {
  vec3 s = vec3(clamp(p.x, uLogoA.x, uLogoB.x), uLogoA.y, uLogoA.z);
  float dens = 0.45 + 0.55 * vnoise(p * vec3(0.32, 0.14, 0.32) + vec3(0.0, uTime * 0.05, uTime * 0.03));   // zákal pomalu proudí
  float n = logoNear(p);                             // široká měkká záře pod ledem, do hloubky se rychle ztratí
  vec3 glow = vec3(${LOGO.haze.join(', ')}) * logoLight(p) * n * n * n * absorbed(-p.y);
  return (glow * hg(dot(normalize(p - s), -rd), 0.45) * uGain + sideLight(p) * hg(dot(uSideDir, rd), 0.8) * uSideGain) * dens;
}
void main() {
  vec2 ndc = vUv * 2.0 - 1.0;
  float depth = texture2D(tDepth, vUv).x;
  vec4 vp = uInvProj * vec4(ndc, depth * 2.0 - 1.0, 1.0); vp /= vp.w;
  float tMax = depth >= 0.99999 ? 1e4 : length(vp.xyz);
  vec4 vf = uInvProj * vec4(ndc, 1.0, 1.0); vf /= vf.w;
  vec3 rd = normalize((uCamWorld * vec4(normalize(vf.xyz), 0.0)).xyz), ro = uCamPos;
  float roof = rd.y > 0.0 ? -ro.y / rd.y : 1e5, j = ign(gl_FragCoord.xy);
  vec2 bx = box(ro, rd), rb = vec2(0.0);
  vec3 h = ro + rd * roof, rr = vec3(rd.x, -rd.y, rd.z), sum = vec3(0.0), ext = uFogDensity * vec3(1.35, 1.0, 0.85);
  float refl = 0.0;
  if (roof < 1e4 && tMax > roof * 0.9) {               // pohled končí na ledu → zrcadlo
    vec4 m = iceAt(h, 2.0);
    refl = smoothstep(0.52, 0.6, 1.0 - rd.y * rd.y) * (0.06 + 0.12 * m.g) * (1.0 - 0.9 * m.r);   // nerovný led zrcadlí rozmazaně (ostrý odraz hlavního paprsku kreslí strop)
    rb = box(h, rr);
  }
  // 40 kroků k ploše a 16 odrazem od ledu v jedné smyčce (dvě by překlad shaderu zdvojily); before = dráha ke kameře
  bool seen = bx.y > max(bx.x, 0.0), mirror = refl > 0.01 && rb.y > max(rb.x, 0.0);
  float a = max(bx.x, 0.0), dt = (min(min(bx.y, tMax), roof) - a) / 40.0, t = a + dt * j, before = 0.0, gain = dt;
  for (int i = seen ? 0 : 40; i < (mirror ? 56 : 40); i++) {
    if (i == 40) { ro = h; rd = rr; a = max(rb.x, 0.0); dt = (min(rb.y, 45.0) - a) / 16.0; t = a + dt * j; before = roof; gain = refl * dt; }
    vec3 p = ro + rd * t;
    if (p.y < 0.0) sum += gain * inscatter(p, rd) * exp(-ext * (before + t));
    t += dt;
  }
  gl_FragColor = vec4(sum, 1.0);
}`;
const GAUSS_FRAG = /* glsl */`uniform sampler2D tDiffuse; uniform vec2 uStep; varying vec2 vUv;
void main() {
  vec4 c = texture2D(tDiffuse, vUv) * 0.1964825501511404;
  c += (texture2D(tDiffuse, vUv + uStep * 1.411764705882353) + texture2D(tDiffuse, vUv - uStep * 1.411764705882353)) * 0.2969069646728344;
  c += (texture2D(tDiffuse, vUv + uStep * 3.2941176470588234) + texture2D(tDiffuse, vUv - uStep * 3.2941176470588234)) * 0.09447039785044732;
  c += (texture2D(tDiffuse, vUv + uStep * 5.176470588235294) + texture2D(tDiffuse, vUv - uStep * 5.176470588235294)) * 0.010381362401148057;
  gl_FragColor = c;
}`;
const rt = (opts = {}) => new WebGLRenderTarget(1, 1, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false, ...opts });

class RaysPass extends Pass {
  constructor(camera, uniforms) {
    super();
    this.camera = camera;
    this.march = rt(); this.tmp = rt();
    this.rays = new FullScreenQuad(new ShaderMaterial({ uniforms, vertexShader: FSQ_VERT, fragmentShader: RAYS_FRAG, depthTest: false, depthWrite: false }));
    this.uniforms = uniforms;
    this.gauss = new ShaderMaterial({ uniforms: { tDiffuse: { value: null }, uStep: { value: new Vector2() } }, vertexShader: FSQ_VERT, fragmentShader: GAUSS_FRAG, depthTest: false });
    this.blur = new FullScreenQuad(this.gauss);
    // složení: jemná hloubka ostrosti scény (rozmazání podle vzdálenosti od ostré roviny, 12 vzorků na disku) + paprsky
    this.mix = new FullScreenQuad(new ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, tRays: { value: null }, tDepth: { value: null }, uTexel: { value: new Vector2() },
        uFocus: { value: LOOK.focus }, uDof: { value: 0 }, uNear: { value: camera.near }, uFar: { value: camera.far } },
      vertexShader: FSQ_VERT, depthTest: false,
      fragmentShader: /* glsl */`uniform sampler2D tDiffuse, tRays, tDepth; uniform vec2 uTexel; uniform float uFocus, uDof, uNear, uFar; varying vec2 vUv;
        float coc(vec2 uv) {                       // poloměr rozmazání (px); volná voda bez geometrie je hladká – nerozmazává se
          float z = texture2D(tDepth, uv).x;
          if (z >= 0.99999) return 0.0;
          float d = 2.0 * uNear * uFar / (uFar + uNear - (z * 2.0 - 1.0) * (uFar - uNear));
          return (d > uFocus ? (d - uFocus) / (d + uFocus) : 0.25 * (uFocus - d) / uFocus) * uDof;   // blízký led skoro ostrý, dálka měkká
        }
        void main() {
          vec4 s = texture2D(tDiffuse, vUv);             // alfa = 1 − krytí sochy (stojí před září, nerozmazává se)
          float r = coc(vUv) * s.a;
          vec3 c = s.rgb;
          if (r > 0.4) {
            float w = 1.0;
            for (int i = 0; i < 12; i++) {
              float a = float(i) * 2.39996;
              vec2 o = vec2(cos(a), sin(a)) * sqrt((float(i) + 0.5) / 12.0) * r * uTexel;
              float wt = clamp(coc(vUv + o) / r + 0.25, 0.0, 1.0);   // ostřejší okolí do rozmazaného nekrvácí
              c += texture2D(tDiffuse, vUv + o).rgb * wt; w += wt;
            }
            c /= w;
          }
          c += texture2D(tRays, vUv).rgb * mix(0.2, 1.0, s.a);
          // telefon: jediný neplatný nebo přetečený pixel by záře (bloom) roztáhla do bílého záblesku přes celý obraz
          if (!(c.r + c.g + c.b >= 0.0 && c.r + c.g + c.b < 400.0)) c = vec3(0.0);
          gl_FragColor = vec4(c, 1.0);
        }`
    }));
  }
  setSize(w, h) {
    const hw = Math.max(16, Math.round(w / 2)), hh = Math.max(16, Math.round(h / 2));
    this.march.setSize(hw, hh); this.tmp.setSize(hw, hh);
    this.texel = new Vector2(1 / hw, 1 / hh);
    const u = this.mix.material.uniforms;
    u.uTexel.value.set(1 / w, 1 / h); u.uDof.value = LOOK.dof * h / 1080;
  }
  render(renderer, writeBuffer, readBuffer) {
    const u = this.uniforms;
    u.tDepth.value = readBuffer.depthTexture;
    u.uInvProj.value.copy(this.camera.projectionMatrixInverse);
    u.uCamWorld.value.copy(this.camera.matrixWorld);
    u.uCamPos.value.setFromMatrixPosition(this.camera.matrixWorld);
    renderer.setRenderTarget(this.march); this.rays.render(renderer);
    for (let i = 0; i < 2; i++) {                 // vyhlazení šumu vzorkování (paprsky jsou měkké)
      this.gauss.uniforms.tDiffuse.value = this.march.texture; this.gauss.uniforms.uStep.value.set(this.texel.x * 1.2, 0);
      renderer.setRenderTarget(this.tmp); this.blur.render(renderer);
      this.gauss.uniforms.tDiffuse.value = this.tmp.texture; this.gauss.uniforms.uStep.value.set(0, this.texel.y * 1.2);
      renderer.setRenderTarget(this.march); this.blur.render(renderer);
    }
    const m = this.mix.material.uniforms;
    m.tDiffuse.value = readBuffer.texture; m.tRays.value = this.march.texture; m.tDepth.value = readBuffer.depthTexture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.mix.render(renderer);
  }
}

// ── Tónování jako hero (gradeMat + finalMat v hero-scene.entry.js): barevné vyvážení (offset / slope), sytost v HSV ──
// a Filmic „Very High Contrast“ s expozicí −1,3 jako 3D LUT z Blenderu → stejné barvy a kontrast jako 3D hero
class GradePass extends Pass {
  constructor(lut, post) {
    super();
    const u = this.uniforms = { tDiffuse: { value: null }, tLut: { value: lut }, uExposure: { value: LOOK.exposure },
      uSlope: { value: new Vector3(...post.grade.slope) }, uOffset: { value: new Vector3(...post.grade.offset) }, uSat: { value: post.grade.saturation },
      uLutN: { value: post.lut.size }, uLutRange: { value: new Vector2(...post.lut.log2_range) } };
    this.quad = new FullScreenQuad(new ShaderMaterial({ uniforms: u, vertexShader: FSQ_VERT, depthTest: false,
      fragmentShader: /* glsl */`uniform sampler2D tDiffuse; uniform vec3 uSlope, uOffset; uniform float uExposure, uSat; varying vec2 vUv;
        ${LUT_GLSL}
        void main() {
          vec3 c = max(texture2D(tDiffuse, vUv).rgb * uExposure * uSlope + uOffset, 0.0);
          float mx = max(c.r, max(c.g, c.b));
          gl_FragColor = vec4(lut(mx - uSat * (mx - c)), 1.0);
        }` }));
  }
  render(renderer, writeBuffer, readBuffer) {
    this.uniforms.tDiffuse.value = readBuffer.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }
}

// ── Finální průchod: tekuté zkreslení a vlny od kurzoru, chromatická aberace, kontrast, viněta ──
class FinishPass extends Pass {
  constructor(fluid, waves) {
    super();
    this.uniforms = { tDiffuse: { value: null }, tFluid: fluid, tWaves: waves.shift, uDistort: { value: new Vector2() },
      uRipple: { value: Array.from({ length: RIPPLE.count }, () => new Vector4()) },
      uVignette: { value: LOOK.grade.vignette }, uContrast: { value: LOOK.grade.contrast }, uWhite: { value: LOOK.grade.white }, uAberration: { value: LOOK.grade.aberration }, uAspect: { value: 1 } };
    this.final = new FullScreenQuad(new ShaderMaterial({ uniforms: this.uniforms, vertexShader: FSQ_VERT, depthTest: false,
      fragmentShader: /* glsl */`uniform sampler2D tDiffuse, tFluid, tWaves; uniform vec2 uDistort; uniform float uVignette, uContrast, uWhite, uAberration, uAspect; varying vec2 vUv;
        uniform vec4 uRipple[${RIPPLE.count}];   // xy = místo dotyku (0…1), z = poloměr čela, w = síla (0 = žádná vlna)
        vec2 ripples(vec2 p) {                     // balík soustředných vln: posun obrazu od středu / ke středu
          vec2 s = vec2(uAspect, 1.0), off = vec2(0.0);
          for (int i = 0; i < ${RIPPLE.count}; i++) {
            vec4 r = uRipple[i];
            vec2 d = (p - r.xy) * s;
            float l = length(d) + 1e-4, x = l - r.z;
            off += d / l * r.w * sin(x * ${(2 * Math.PI / RIPPLE.wave).toFixed(2)}) * exp(-x * x * ${(1 / RIPPLE.width ** 2).toFixed(2)}) * smoothstep(0.0, 0.02, l);
          }
          return off / s;
        }
        void main() {
          vec2 uv = vUv - texture2D(tFluid, vUv).xy * uDistort - texture2D(tWaves, vUv).xy - ripples(vUv);   // obraz unáší kapalina, vlny od brázdy a po ťuknutí
          vec2 dir = vUv - 0.5, off = dir * dot(dir, dir) * uAberration * 4.0;
          vec3 c = vec3(texture2D(tDiffuse, uv + off).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - off).b);
          c = mix(c, c * c * (3.0 - 2.0 * c), uContrast);                   // filmová S-křivka
          c = mix(c, vec3(1.0), uWhite * smoothstep(0.45, 0.85, dot(c, vec3(0.2126, 0.7152, 0.0722))));   // bílé jádro světla (kořen paprsku, bubliny)
          c = max(c - 0.006, 0.0) / 0.994;                                   // hluboká čerň
          vec2 q = dir * vec2(uAspect, 1.0);
          c *= mix(1.0 - uVignette * smoothstep(-0.5, -0.1, dir.y), 1.0, smoothstep(1.05, 0.32, length(q) / max(uAspect, 1.0) * 1.35));
          gl_FragColor = vec4(c + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0, 1.0);   // dithering jako hero
        }` }));
  }
  setSize(w, h) { this.uniforms.uAspect.value = w / h; }
  render(renderer, writeBuffer, readBuffer) {
    this.uniforms.tDiffuse.value = readBuffer.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.final.render(renderer);
  }
}

// ── Pomocné ──────────────────────────────────────────────────────────────────
const smoothNoise = (t, seed) =>            // plynulý „šum“ −1…1 ze tří sinusovek
  (Math.sin(t * 0.61 + seed) * 0.5 + Math.sin(t * 1.37 + seed * 2.3) * 0.3 + Math.sin(t * 2.71 + seed * 4.1) * 0.2);
const AMP = { upperarm: 0.14, lowerarm: 0.12, hand: 0.16, clavicle: 0.04, thigh: 0.08, calf: 0.1, foot: 0.12, spine: 0.035, neck: 0.06, head: 0.08 };
// pořadí kosti v řetězci (rameno → ruka, stehno → chodidlo, trup → hlava): dítě opakuje pohyb rodiče se zpožděním (setrvačnost ve vodě)
const CHAIN = { clavicle: 0, upperarm: 0, lowerarm: 1, hand: 2, thigh: 0, calf: 1, foot: 2, spine: 0, neck: 1, head: 2 };

export async function mountFallScene({ host, stage }) {
  let busy = false;                             // plně vytížený procesor – hlásí ho jen Chrome a Edge, a to jen aktivnímu oknu
  const pressureWatch = window.PressureObserver && new PressureObserver(records => { busy = records.at(-1).state === 'critical'; });
  pressureWatch?.observe('cpu', { sampleInterval: 500 }).catch(() => {});
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const coarse = window.matchMedia('(hover: none), (pointer: coarse)');
  // postava, mapa ledu, sochy a LUT hero (homepage ji už stáhla)
  const load = (url, as) => fetch(url).then(r => (r.ok ? r[as]() : Promise.reject(new Error(url)))), bitmap = blob => createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const [gltf, iceImg, statueMeta, statueBin, statueImg, lutImg] = await Promise.all([
    new GLTFLoader().loadAsync(MODEL),
    load(ICE_MAP.file, 'blob').then(bitmap),
    load(STATUES.file + 's.json' + STATUES.v, 'json'), load(STATUES.file + 's.bin' + STATUES.v, 'arrayBuffer'),
    Promise.all([0, 1].map(i => load(`${STATUES.file}-${i}.webp${STATUES.v}`, 'blob').then(bitmap))),
    load(LUT, 'blob').then(bitmap)
  ]);

  await nextFrame();
  // Celá příprava běží po kouscích: shadery se přeloží předem mimo hlavní vlákno (compileAsync, pro stejný cíl, do kterého se kreslí),
  // grafika dostává práci postupně. Dřív se vše přeložilo při prvním vykreslení a stránka na ~5 s stála – zrovna během věty pod hero.
  const renderer = new WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false });
  renderer.debug.checkShaderErrors = false;    // dotaz na chyby by čekal na překlad (při ladění shaderů zapnout)
  const gpuTurn = gpuTurns(renderer.getContext());
  const plate = new PlaneGeometry(1, 1).deleteAttribute('normal');   // stejné atributy jako FullScreenQuad – jinak by se shadery při kreslení překládaly znovu
  const compile = (materials, target) => {
    const bench = new Scene();
    materials.forEach(m => bench.add(new Mesh(plate, m)));
    renderer.setRenderTarget(target);
    const ready = renderer.compileAsync(bench, camera);
    renderer.setRenderTarget(null);
    return ready;
  };
  const canvas = renderer.domElement;
  canvas.className = 'seq-fall__canvas';
  canvas.setAttribute('aria-hidden', 'true');
  host.append(canvas);

  const scene = new Scene();
  scene.fog = new FogExp2(LOOK.fog.color, LOOK.fog.density);
  const camera = new PerspectiveCamera(32, 16 / 9, 0.1, 400);
  camera.position.copy(CAMERA.pos);
  camera.lookAt(CAMERA.pos.x, CAMERA.pos.y, 0);
  const time = { value: 0 }, deep = new Vector2();
  const entryDir = ENTRY.clone().sub(CAMERA.pos).normalize();

  // ── Mapa ledu shora: R = kry (sníh), G = čirý / mléčný led (iceGloss), B = čirá okna, pak měkké okraje, B = závěje a A = propustnost;
  // k ní tabulka šumu a mapa spodní plochy (viz TABLE)
  const iceRect = new Vector4(ICE_MAP.x, ICE_MAP.y, 1 / ICE_MAP.size, 0);
  const map = type => new WebGLRenderTarget(ICE_MAP.res, ICE_MAP.res, { type, depthBuffer: false, generateMipmaps: true,
    minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()) });
  const iceRT = map(UnsignedByteType), underRT = map(HalfFloatType);
  let bakeMaps;                                 // nakreslí mapy – až po klidu (viz konec přípravy)
  const tableRT = new WebGLRenderTarget(TABLE.w, TABLE.h, { type: HalfFloatType, depthBuffer: false, minFilter: NearestFilter, magFilter: NearestFilter });
  {
    const tmp = [map(UnsignedByteType), map(UnsignedByteType)], quad = new FullScreenQuad(), uRect = { value: iceRect };
    const bake = (fragmentShader, uniforms = {}) => new ShaderMaterial({ uniforms, vertexShader: FSQ_VERT, fragmentShader, depthTest: false });
    const run = (material, target) => { quad.material = material; renderer.setRenderTarget(target); quad.render(renderer); };
    const ice = Object.assign(new Texture(iceImg), { colorSpace: NoColorSpace, flipY: false, generateMipmaps: false, minFilter: LinearFilter, magFilter: LinearFilter, needsUpdate: true });
    const gloss = bake(/* glsl */`uniform vec4 uRect; uniform sampler2D tIce; varying vec2 vUv; ${ICE_NOISE}${ICE_GLSL}
        void main() {
          vec2 p = uRect.xy + vUv / uRect.z;
          float n = 0.6 * vnoise(p * vec2(0.85, 1.1) + 11.3) + 0.4 * vnoise(p * 2.3 + 4.7);   // okna ~1 m, nepravidelná
          gl_FragColor = vec4(texture2D(tIce, vUv).r, iceGloss(p), smoothstep(${SHAFTS.gap[0].toFixed(2)}, ${SHAFTS.gap[1].toFixed(2)}, n), 1.0);
        }`, { uRect, tIce: { value: ice } });
    const blur = bake(GAUSS_FRAG, { tDiffuse: { value: null }, uStep: { value: new Vector2() } });
    const gap = bake(GAP_BAKE, { tDiffuse: { value: tmp[0].texture }, tIce: { value: ice }, uRect, uEntry: { value: ENTRY } }), table = bake(TABLE_BAKE);
    const under = bake(UNDER_BAKE, { uIceMap: { value: iceRT.texture }, uTable: { value: tableRT.texture }, uRect });
    const used = [gloss, blur, gap, table, under];
    for (const material of used) await compile([material], tmp[0]);
    bakeMaps = async () => {
      await gpuTurn();
      run(gloss, tmp[0]);
      await gpuTurn();
      blur.uniforms.tDiffuse.value = tmp[0].texture; blur.uniforms.uStep.value.set(1.5 / ICE_MAP.res, 0); run(blur, tmp[1]);
      blur.uniforms.tDiffuse.value = tmp[1].texture; blur.uniforms.uStep.value.set(0, 1.5 / ICE_MAP.res); run(blur, tmp[0]);
      await gpuTurn();
      run(gap, iceRT); run(table, tableRT);
      await gpuTurn();
      run(under, underRT);
      renderer.setRenderTarget(null);
      [...tmp, quad, ...used, ice].forEach(o => o.dispose());
      await gpuTurn();
    };
  }
  const lut = new Texture(lutImg);
  Object.assign(lut, { colorSpace: NoColorSpace, flipY: false, generateMipmaps: false, minFilter: LinearFilter, magFilter: LinearFilter, needsUpdate: true });

  const az = SIDE.azimuth * Math.PI / 180, el = SIDE.elevation * Math.PI / 180;
  const shared = {
    uTime: time, uFogColor: { value: new Color(LOOK.fog.color) }, uFogDensity: { value: LOOK.fog.density },
    uDeep: { value: deep }, uEntry: { value: ENTRY }, uEntryDir: { value: entryDir }, uBeamFade: { value: new Vector2(...BEAM_FADE) },
    uLogoA: { value: LOGO.a }, uLogoB: { value: LOGO.b }, uLogoCol: { value: new Vector3(...LOGO.color) }, uLogoFall: { value: LOGO.falloff },
    uSideDir: { value: new Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)) },
    uSideCol: { value: new Vector3(...SIDE.color) }, uAbsorb: { value: new Vector3(...ABSORB) },
    uIceMap: { value: iceRT.texture }, uIceRect: { value: iceRect }
  };

  // pozadí (koule kolem kamery)
  const bg = new Mesh(new SphereGeometry(300, 32, 16), new ShaderMaterial({
    uniforms: shared, side: BackSide, depthWrite: false, fog: false,
    vertexShader: /* glsl */`varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: BG_FRAG
  }));
  bg.position.copy(CAMERA.pos);
  bg.renderOrder = -1;
  scene.add(bg);

  // strop = spodní strana ledu (síť posunutá ve vertex shaderu na nerovnou plochu)
  const surface = new Mesh(new PlaneGeometry(UNDER.size, UNDER.size, UNDER.cells, UNDER.cells), new ShaderMaterial({
    uniforms: { ...shared, uGlow: { value: LOOK.glow }, uLogoGlow: { value: LOGO.glow }, uSky: { value: new Vector3(...LOOK.sky) }, uSideGlow: { value: SIDE.glow }, uTable: { value: tableRT.texture }, uUnder: { value: underRT.texture } },
    vertexShader: SURF_VERT, fragmentShader: SURF_FRAG
  }));
  surface.rotation.x = Math.PI / 2;           // líc dolů, k divákovi pod vodou
  surface.position.set(0, 0, -100);
  scene.add(surface);
  await nextFrame();

  // sochy z hero pod ledem: hotové světlo z textury, zákal vody jako okolí; dolů se ztratí ve tmě
  const statues = statueMeta.map((m, i) => {
    const geo = new BufferGeometry(), buf = (at, n, size) => new BufferAttribute(new Uint16Array(statueBin, at, n * size), size, size > 1);
    geo.setAttribute('aPos', buf(m.pos, m.verts, 4)); geo.setAttribute('position', geo.attributes.aPos); geo.setAttribute('uv', buf(m.uv, m.verts, 2));
    geo.setAttribute('aNormal', new BufferAttribute(new Int8Array(statueBin, m.nor, m.verts * 4), 4, true)); geo.setIndex(buf(m.idx, m.tris * 3, 1));
    const light = new Texture(statueImg[i]);
    Object.assign(light, { colorSpace: NoColorSpace, flipY: false, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, anisotropy: 4, needsUpdate: true });
    const statue = new Mesh(geo, new ShaderMaterial({
      uniforms: { ...shared, tLight: { value: light }, uMin: { value: new Vector3(...m.min) }, uSize: { value: new Vector3(...m.size) }, uX: { value: 0 }, uFade: { value: new Vector2(...STATUES.fade[i]) },
        uLogoK: { value: new Vector3(...LOGO.color).multiplyScalar(m.k[0] * STATUES.logo) }, uSoftK: { value: new Vector3(...STATUES.soft).multiplyScalar(m.k[1]) }, uLowK: { value: new Vector3(...STATUES.low).multiplyScalar(m.k[2]) } },
      // plošky jsou seřazené odzadu dopředu; do hloubky se nepíší (dole jsou průhledné) – kolik světla za sebou nechají projít, je v alfě obrazu
      transparent: true, depthWrite: false, blending: CustomBlending, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */`attribute vec4 aPos, aNormal; uniform vec3 uMin, uSize; uniform float uX; varying vec3 vW; varying vec2 vUv; varying float vH, vFace;
        void main() {   // Blender (x, y, z nahoru) → three (x, z, Y0 − y); aPos.w = (výška nad spodní hranou + 1) / 12 m
          vec3 b = uMin + aPos.xyz * uSize; vW = vec3(b.x + uX, b.z, ${Y0.toFixed(1)} - b.y); vUv = vec2(uv.x, 1.0 - uv.y); vH = aPos.w * 12.0 - 1.0;
          vFace = dot(normalize(vec3(aNormal.x, aNormal.z, -aNormal.y)), normalize(cameraPosition - vW));   // 0 = obrys
          gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
        }`,
      fragmentShader: /* glsl */`uniform sampler2D tLight; uniform vec3 uLogoK, uSoftK, uLowK; uniform vec2 uFade; varying vec3 vW; varying vec2 vUv; varying float vH, vFace;
        ${FOG}${LIGHTS}${WATER}
        void main() {
          vec3 l = texture2D(tLight, vUv).rgb, V = vW - cameraPosition; float dist = length(V), d = -vW.y;
          float n = 0.5 + 0.5 * sin(vW.x * 3.1 + vW.z * 2.3 + 2.0 * sin(vW.x * 1.3 + vW.z * 1.9));   // nerovný okraj u ledu
          float a = smoothstep(uFade.x, uFade.y, vH) * (1.0 - smoothstep(${STATUES.gone[0].toFixed(1)}, ${STATUES.gone[1].toFixed(1)}, d)) * smoothstep(0.0, 0.5, d - 0.18 * n)
                  * smoothstep(0.0, 0.24, vFace);   // dole se rozplyne, nahoře vrůstá do ledu, obrys změkčí voda
          if (a < 0.01) discard;
          l *= l;
          vec3 col = (l.r * uLogoK + l.g * uSoftK) * absorbed(max(d, 0.0)) * exp(-d * d / ${(STATUES.deep ** 2).toFixed(2)}) + l.b * uLowK;
          col = mix(col, uSoftK * 0.5, exp(-2.6 * max(d, 0.0)) * (0.5 + 0.45 * n));   // námraza
          gl_FragColor = vec4(underwater(col, dist, V / dist, uFogColor), a);
        }`
    }));
    statue.frustumCulled = false;
    scene.add(statue);
    return statue;
  });

  await nextFrame();

  // postava: tmavá matná silueta nasvícená jen tím, co prošlo ledem (paprsek loga shora, slabě studené světlo zleva, okolí
  // vody); záda a spodek bez světla, jemný akcent jen na hranách natočených ke světlu; stejný zákal vody jako okolí
  // (underwater) a okraje siluety rozptylem blíž barvě vody; oblečení se jemně vlní (odpor vody)
  const person = new Group();
  const body = gltf.scene;
  body.traverse(o => {
    if (!o.isMesh || !o.material) return;
    o.frustumCulled = false;
    o.geometry.setAttribute('skinIndex', new BufferAttribute(Float32Array.from(o.geometry.attributes.skinIndex.array), 4));   // celá čísla by si vynutila další překlad shaderu při prvním kreslení
    const m = o.material;
    Object.assign(m, { metalness: 0, roughness: 0.92, envMapIntensity: 0, fog: false });
    m.color.multiplyScalar(LOOK.person);
    const cloth = /casualsuit/.test(m.name) ? '1.0' : '0.0';
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, shared, { uKey: { value: LOOK.key }, uRim: { value: LOOK.rim }, uSideRim: { value: SIDE.rim } });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBodyPos; uniform float uTime;')
        .replace('#include <skinning_vertex>', `#include <skinning_vertex>
          // látka: pomalé drobné vlnění po povrchu (jen oblečení, ~4 mm)
          transformed += objectNormal * ${cloth} * 0.004 * sin(dot(transformed, vec3(7.0, 9.0, 8.0)) - uTime * 1.7);`)
        .replace('#include <project_vertex>', '#include <project_vertex>\nvBodyPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vBodyPos; uniform float uKey, uRim, uSideRim;
        ${FOG}${LIGHTS}${WATER}`).replace('#include <opaque_fragment>', `{
          vec3 nW = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
          vec3 L = normalize(vec3(clamp(vBodyPos.x, uLogoA.x, uLogoB.x), 10.0, uLogoA.z) - vBodyPos);   // z ledu shora
          vec3 Vd = vBodyPos - cameraPosition; float dist = length(Vd); Vd /= dist;
          float ndv = abs(dot(nW, Vd)), ndl = dot(nW, L);
          float eL; vec3 shaft = mix(uLogoCol, vec3(1.0), 0.2) * logoBeam(vBodyPos, eL);   // lehce namodralá; slábne s hloubkou → při klesání tmavne
          float albedo = clamp(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)) * 0.5 + 0.03, 0.03, 0.08);   // tmavá, malý kontrast
          vec3 col = albedo * (shaft * max(ndl, 0.0) * uKey                                   // světlo z ledu shora
                     + sideLight(vBodyPos) * max(dot(nW, uSideDir), 0.0) * 0.4                 // studené světlo zleva, slabě
                     + vec3(0.004, 0.012, 0.03) * (0.5 + 0.5 * nW.y));                         // rozptýlené okolí vody
          // velmi jemný akcent na hranách natočených ke světlu (mokrá látka); záda a spodní strana bez obrysu
          col += (shaft * uRim + sideLight(vBodyPos) * uSideRim * 0.3 * max(dot(nW, uSideDir), 0.0)) * pow(1.0 - ndv, 3.0) * smoothstep(0.15, 0.7, ndl);
          col = mix(col, waterColor(Vd, uFogColor), 0.5 * (1.0 - smoothstep(0.0, 0.45, ndv)));   // tenký okraj: rozptyl vody ho rozmaže
          outgoingLight = underwater(col, dist, Vd, uFogColor);                               // stejný zákal vody jako okolí
        }
        #include <opaque_fragment>`);
    };
  });
  body.scale.setScalar(PERSON.scale);
  person.add(body);
  scene.add(person);
  const bones = [];
  body.traverse(o => {
    if (!o.isBone) return;
    const amp = AMP[o.name.split('_')[0]];
    const side = o.name.endsWith('_l') ? 11 : o.name.endsWith('_r') ? 37 : 63, part = /^(thigh|calf|foot)/.test(o.name) ? 5 : 0;
    if (amp) bones.push({ bone: o, rest: o.quaternion.clone(), amp, seed: side + part, lag: 0.7 * (CHAIN[o.name.split('_')[0]] || 0) });
  });
  const headBone = body.getObjectByName('head');
  const emitBones = [];                        // bubliny unikají z celého těla (oblečení, vlasy, ústa)
  body.traverse(o => { if (o.isBone && /^(head|neck|spine|pelvis|clavicle|upperarm|lowerarm|hand|thigh|calf|foot)/.test(o.name)) emitBones.push(o); });

  await nextFrame();

  // částice: společné uniformy
  const pointU = { uScale: { value: 1 }, uFocus: { value: LOOK.focus }, uAperture: { value: LOOK.aperture } };
  // bubliny = předem vynásobená průhlednost (stříbrný okraj zakryje, střed lehce ztmaví), prach a plankton = sčítání světla
  const pointMat = (frag, rise, base = 0.32) => new ShaderMaterial({
    uniforms: { ...shared, ...pointU, uRiseMode: { value: rise }, uBase: { value: base }, uSidePart: { value: SIDE.part } }, vertexShader: POINT_VERT, fragmentShader: frag,
    transparent: true, depthWrite: false,
    blending: CustomBlending, blendSrc: OneFactor, blendDst: frag === BUBBLE_FRAG ? OneMinusSrcAlphaFactor : OneFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor   // alfa patří sochám
  });

  // bubliny z člověka (CPU)
  const MAX = 2600;
  const bPos = new Float32Array(MAX * 3), bSize = new Float32Array(MAX), bAlpha = new Float32Array(MAX);
  const bVel = new Float32Array(MAX * 3), bAge = new Float32Array(MAX), bLife = new Float32Array(MAX), bBase = new Float32Array(MAX), bSeed = new Float32Array(MAX);
  const bSplit = new Float32Array(MAX);           // čas rozpadu velké bubliny (s věku), 0 = nerozpadá se
  let bCount = 0;
  const bubbleGeo = new BufferGeometry();
  bubbleGeo.setAttribute('position', new BufferAttribute(bPos, 3));
  bubbleGeo.setAttribute('aSize', new BufferAttribute(bSize, 1));
  bubbleGeo.setAttribute('aAlpha', new BufferAttribute(bAlpha, 1));
  bubbleGeo.setAttribute('aSeed', new BufferAttribute(new Float32Array(MAX * 4), 4));
  bubbleGeo.setDrawRange(0, 0);
  const bubbles = new Points(bubbleGeo, pointMat(BUBBLE_FRAG, 0, 0.03));   // bubliny postavy slábnou se září
  bubbles.frustumCulled = false;
  scene.add(bubbles);
  // Vzduchová bublina ve vodě: ustálená rychlost stoupání podle velikosti (drobné ~0,13 m/s, centimetrové ~0,25, velké ~0,34),
  // drobné stoupají rovně, střední kmitají cik-cak, velké se pomalu kolébají; náhodné postrkování vodou je rozptyluje do
  // stran (oblak se rozšiřuje), velké se po chvíli rozpadnou na menší; s výstupem trochu rostou (nižší tlak)
  function spawn(p, size, age = 0, spread = 0.07) {
    if (bCount >= MAX) return;
    const i = bCount++;
    bPos[i * 3] = p.x + (Math.random() - 0.5) * 2 * spread; bPos[i * 3 + 1] = p.y + (Math.random() - 0.5) * spread; bPos[i * 3 + 2] = p.z + (Math.random() - 0.5) * 2 * spread;
    bVel[i * 3] = (Math.random() - 0.5) * 0.2; bVel[i * 3 + 1] = 0.02 + Math.random() * 0.05; bVel[i * 3 + 2] = (Math.random() - 0.5) * 0.2;
    bAge[i] = 0; bLife[i] = 3.2 + Math.random() * 3.2; bBase[i] = size; bSeed[i] = Math.random() * 100;
    bSplit[i] = size > 0.032 ? 0.8 + Math.random() * 1.6 : 0;
    if (age > 0) step(i, age);
  }
  function step(i, dt) {
    const k = i * 3, s = bSeed[i], d = bBase[i];
    const vt = Math.min(0.34, 0.1 + 5.5 * d);                       // ustálené stoupání podle velikosti
    bVel[k + 1] += (vt - bVel[k + 1]) * Math.min(1, dt * 4);
    const kick = 0.12 * Math.sqrt(dt);                                // postrkování vodou → rozptyl do stran
    bVel[k] = bVel[k] * Math.exp(-0.8 * dt) + (Math.random() - 0.5) * kick;
    bVel[k + 2] = bVel[k + 2] * Math.exp(-0.8 * dt) + (Math.random() - 0.5) * kick;
    bAge[i] += dt;
    const a = bAge[i], mid = d > 0.008 && d < 0.032 ? 1 : 0, big = d >= 0.032 ? 1 : 0;
    const zig = mid * 0.035 * Math.cos(a * (14 + 8 * (s % 1)) + s) + big * 0.05 * Math.cos(a * 6 + s);   // cik-cak / kolébání
    bPos[k] += (bVel[k] + zig) * dt; bPos[k + 1] += bVel[k + 1] * dt; bPos[k + 2] += (bVel[k + 2] + 0.6 * zig * Math.sin(a * 3 + s)) * dt;
    const r = a / bLife[i];
    bAlpha[i] = Math.min(1, a / 0.15) * (1 - Math.max(0, (r - 0.55) / 0.45));
    bSize[i] = d * (1 + 0.15 * r);
    bAlpha[i] *= Math.min(1, Math.max(0, (-bPos[k + 1] - 0.05) / 0.3));   // u ledu plynule zmizí
  }
  function updateBubbles(dt) {
    for (let i = 0; i < bCount; i++) {
      step(i, dt);
      if (bSplit[i] && bAge[i] > bSplit[i]) {                         // velká bublina se rozpadne na 2–3 menší
        tmp.set(bPos[i * 3], bPos[i * 3 + 1], bPos[i * 3 + 2]);
        const n = 2 + (Math.random() < 0.5 ? 1 : 0), d = bBase[i] * 0.62;
        bLife[i] = 0;
        for (let c = 0; c < n; c++) spawn(tmp, d * (0.75 + 0.5 * Math.random()), 0, 0.02);
      }
      if (bAge[i] >= bLife[i] || (bAlpha[i] <= 0 && bAge[i] > 0.5)) {  // výměna s posledním
        const j = --bCount;
        if (i !== j) {
          bPos.copyWithin(i * 3, j * 3, j * 3 + 3); bVel.copyWithin(i * 3, j * 3, j * 3 + 3);
          bAge[i] = bAge[j]; bLife[i] = bLife[j]; bBase[i] = bBase[j]; bSeed[i] = bSeed[j]; bAlpha[i] = bAlpha[j]; bSize[i] = bSize[j]; bSplit[i] = bSplit[j];
        }
        i--;
      }
    }
    bubbleGeo.setDrawRange(0, bCount);
    bubbleGeo.attributes.position.needsUpdate = bubbleGeo.attributes.aSize.needsUpdate = bubbleGeo.attributes.aAlpha.needsUpdate = true;
  }

  // okolní částice (pohyb v shaderu): sloup bublin v paprsku, rozptýlené bubliny, plankton, bokeh v popředí
  function field(count, min, max, size, speed, frag, alpha, skew = 1) {
    const pos = new Float32Array(count * 3), sz = new Float32Array(count), al = new Float32Array(count), seed = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = min.x + Math.random() * (max.x - min.x); pos[i * 3 + 1] = min.y; pos[i * 3 + 2] = min.z + Math.random() * (max.z - min.z);
      sz[i] = size[0] + Math.pow(Math.random(), skew) * (size[1] - size[0]); al[i] = alpha * (0.4 + Math.random() * 0.6);
      seed.set([Math.random(), Math.random(), speed[0] + Math.random() * (speed[1] - speed[0]), max.y - min.y], i * 4);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('aSize', new BufferAttribute(sz, 1));
    g.setAttribute('aAlpha', new BufferAttribute(al, 1)); g.setAttribute('aSeed', new BufferAttribute(seed, 4));
    const pts = new Points(g, pointMat(frag, 1));
    pts.frustumCulled = false;
    scene.add(pts);
  }
  const lite = coarse.matches;                 // mobil: méně částic
  // drobné tečky v celém světelném sloupu (vidět jsou jen ve světle)
  field(lite ? 600 : 1100, new Vector3(-2.6, -22, -2.6), new Vector3(2.6, -0.3, 2.2), [0.008, 0.016], [-0.02, 0.04], MOTE_FRAG, 0.85);
  field(lite ? 160 : 320, new Vector3(-12, -26, -16), new Vector3(12, -0.5, 10), [0.01, 0.13], [0.2, 0.35], BUBBLE_FRAG, 0.95, 3);
  field(lite ? 1100 : 2400, new Vector3(-12, -22, -18), new Vector3(12, -0.6, 14), [0.008, 0.018], [-0.01, 0.015], MOTE_FRAG, 1.0);
  field(lite ? 40 : 80, new Vector3(-5, -10, 12), new Vector3(5, -0.8, 19), [0.02, 0.05], [-0.01, 0.02], MOTE_FRAG, 0.5);
  field(lite ? 10 : 22, new Vector3(-6, -9, 13), new Vector3(6, -1.2, 21), [0.006, 0.03], [0.22, 0.38], BUBBLE_FRAG, 0.9, 2);   // bubliny blízko kamery
  for (const [min, max] of STATUES.air) field(lite ? 10 : 18, new Vector3(...min), new Vector3(...max), [0.03, 0.09], [0.04, 0.1], BUBBLE_FRAG, 1.0, 2);   // pár bublin u ledu kolem soch

  await nextFrame();

  // ── Postprocessing: scéna (s hloubkou) → paprsky + hloubka ostrosti → bloom → tónování jako hero → finále ─
  const sceneTarget = new WebGLRenderTarget(1, 1, { type: HalfFloatType });
  sceneTarget.depthTexture = new DepthTexture(1, 1);
  const composer = new EffectComposer(renderer, sceneTarget);
  composer.addPass(new RenderPass(scene, camera));
  const rays = new RaysPass(camera, {
    ...shared, tDepth: { value: null }, uInvProj: { value: new Matrix4() }, uCamWorld: { value: new Matrix4() },
    uCamPos: { value: new Vector3() }, uGain: { value: LOOK.rays.gain }, uSideGain: { value: SIDE.rays }
  });
  composer.addPass(rays);
  const bloom = new UnrealBloomPass(new Vector2(256, 256), LOOK.bloom.strength, LOOK.bloom.radius, LOOK.bloom.threshold);
  [[1, 1, 1], [0.85, 0.95, 1], [0.55, 0.85, 1], [0.3, 0.72, 1], [0.15, 0.55, 1]].forEach((c, i) => bloom.bloomTintColors[i]?.set(...c));
  composer.addPass(bloom);
  composer.addPass(new GradePass(lut, POST));
  await nextFrame();
  const fluid = createFluid(renderer), waves = createWaves(renderer);
  const finish = new FinishPass(fluid, waves);
  composer.addPass(finish);

  await nextFrame();
  // kurzor vlévá pohyb do kapaliny a rozvlní hladinu; poloha 0–1, y od spodní hrany
  const pointer = { x: -9, y: -9, px: -9, py: -9, inside: false, mouse: false };
  const segA = new Vector2(), segB = new Vector2();
  let calm = FLUID.idle, spin = 0;
  window.addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect();
    if (!r.width) return;
    pointer.x = (e.clientX - r.left) / r.width; pointer.y = 1 - (e.clientY - r.top) / r.height;
    pointer.inside = pointer.x >= 0 && pointer.x <= 1 && pointer.y >= 0 && pointer.y <= 1;
    pointer.mouse = e.pointerType === 'mouse';
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { pointer.inside = false; });
  // ťuknutí kamkoli do scény: soustředné vlny od místa dotyku (nejstarší vlna uvolní místo);
  // držené tlačítko / prst = další vlna každých RIPPLE.repeat s pod aktuální polohou
  const ripples = [];
  let holdNext = -1;
  const addRipple = (x, y) => {
    if (ripples.length === RIPPLE.count) ripples.shift();
    ripples.push({ x, y, t: clock });
  };
  window.addEventListener('pointerdown', e => {
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = 1 - (e.clientY - r.top) / r.height;
    if (!r.width || x < 0 || x > 1 || y < 0 || y > 1 || reduced.matches) return;
    pointer.x = x; pointer.y = y;
    addRipple(x, y);
    holdNext = clock + RIPPLE.repeat;
  }, { passive: true });
  const release = () => { holdNext = -1; };
  ['pointerup', 'pointercancel', 'blur'].forEach(type => window.addEventListener(type, release));
  function updateRipples() {
    if (holdNext >= 0 && clock >= holdNext) {
      if (pointer.x >= 0 && pointer.x <= 1 && pointer.y >= 0 && pointer.y <= 1) addRipple(pointer.x, pointer.y);
      holdNext += RIPPLE.repeat;
    }
    while (ripples.length && clock - ripples[0].t > RIPPLE.life) ripples.shift();
    finish.uniforms.uRipple.value.forEach((v, i) => {
      const r = ripples[i], age = r ? clock - r.t : 0;
      v.set(r?.x ?? 0, r?.y ?? 0, age * RIPPLE.speed, r ? RIPPLE.amp * (1 - age / RIPPLE.life) ** 2 : 0);
    });
  }
  window.addEventListener('blur', () => { pointer.inside = false; });
  function updateFluid(dt) {
    const here = pointer.inside && pointer.px > -5;
    const moved = here && (pointer.x !== pointer.px || pointer.y !== pointer.py);
    waves.update(dt, pointer.inside ? pointer.x : null, pointer.y);
    const stir = here && pointer.mouse && !moved;   // myš stojí: kapalina pod kurzorem se jemně vlní pořád (dotyk ne)
    calm = moved || stir ? 0 : calm + dt;
    if (calm < FLUID.idle) {
      if (moved) { segA.set(pointer.px, pointer.py); segB.set(pointer.x, pointer.y); }
      else if (stir) {                              // krátký virtuální tah v pomalu se otáčejícím směru (síla × dt)
        spin += dt * FLUID.stirSpin * (1 + 0.5 * Math.sin(clock * 0.7));
        const k = FLUID.stir * dt * dt;
        segA.set(pointer.x, pointer.y);
        segB.set(pointer.x + Math.cos(spin) * k / fluid.size.x, pointer.y + Math.sin(spin) * k / fluid.size.y);
      }
      fluid.step(dt, (moved || stir) && segA, segB, moved ? FLUID.radius : FLUID.radius * FLUID.stirRadius);
    } else if (!fluid.still) fluid.clear();     // kapalina se uklidnila → simulace stojí
    finish.uniforms.uDistort.value.set(FLUID.distort / fluid.size.x, FLUID.distort / fluid.size.y).multiplyScalar(fluid.still ? 0 : 1);
    pointer.px = pointer.inside ? pointer.x : -9; pointer.py = pointer.y;   // nový vstup kurzoru nezačne skokem
  }

  // ── Velikost a kamera: šířka záběru jako 16:9, obraz posunutý dolů (hladina pod headerem) ─
  let width = 1, height = 1;
  function resize() {
    width = stage.clientWidth || window.innerWidth; height = stage.clientHeight || window.innerHeight;
    const ratio = Math.min(Math.min(window.devicePixelRatio || 1, coarse.matches ? 1.25 : 1.5), Math.sqrt(MAX_PIXELS / Math.max(1, width * height)));
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    composer.setPixelRatio(ratio);
    composer.setSize(width, height);
    const aspect = width / height, ref = 16 / 9;
    camera.fov = 2 * Math.atan(Math.tan(CAMERA.hfov * Math.PI / 360) / Math.max(aspect, ref)) * 180 / Math.PI;
    camera.aspect = aspect;
    camera.setViewOffset(width, height, 0, -CAMERA.shift * height, width, height);
    camera.updateProjectionMatrix();
    // záře loga stejně široká jako logo v hero: jeho šířka na obrazovce (měřítko scény z hero-landscape.css) → metry u ledu
    const hero = (width <= 600 ? 1.25 : 1) * Math.max(width / 1920, height / 1744), focal = height / 2 / Math.tan(camera.fov * Math.PI / 360);
    LOGO.b.x = Math.max(0.1, LOGO.px * hero / 2 * (CAMERA.pos.z - LOGO.a.z) / focal - LOGO.soft); LOGO.a.x = -LOGO.b.x;
    deep.set(focal / (DEEP.size[0] * Math.max(width, 0.75 * height) / 2), 1 / DEEP.size[1]);
    statues[0].material.uniforms.uX.value = -STATUES.near * Math.min(1, Math.max(0, (1.5 - aspect) / 0.9));   // na výšku je záběr úzký
    pointU.uScale.value = height * ratio / (2 * Math.tan(camera.fov * Math.PI / 360));
    pointU.uAperture.value = LOOK.aperture * height * ratio / 1080;
    fluid.resize(width, height);
    waves.resize(width, height);
  }
  resize();

  // ── Pád a pohyb postavy ───────────────────────────────────────────────────
  let fallStart = -1, emitM = 0, puffAt = 0.6;
  const tmp = new Vector3(), q = new Quaternion(), e = new Euler(), faceW = new Vector3();
  function posePerson(t) {
    const tt = Math.max(0, t);
    person.position.copy(PERSON.start).addScaledVector(PERSON.drift, tt);
    person.position.y -= PERSON.sink * tt + (PERSON.v0 - PERSON.sink) * PERSON.drag * (1 - Math.exp(-tt / PERSON.drag));
    const k = Math.min(1, tt / PERSON.span);
    person.rotation.set(0.05 * smoothNoise(tt * 0.3, 1.7),
      PERSON.turn[0] + (PERSON.turn[1] - PERSON.turn[0]) * k + 0.06 * smoothNoise(tt * 0.25, 4.2),
      PERSON.tilt[0] + (PERSON.tilt[1] - PERSON.tilt[0]) * k + 0.05 * smoothNoise(tt * 0.22, 8.9));
    for (const b of bones) {
      const u = tt * 0.55 - b.lag, u0 = -b.lag;                      // pomalé (odpor vody), dítě se zpožděním za rodičem;
      e.set(b.amp * (smoothNoise(u, b.seed) - smoothNoise(u0, b.seed)),   // − hodnota na začátku: póza na začátku pádu = silueta
        b.amp * 0.6 * (smoothNoise(u * 0.9, b.seed + 3) - smoothNoise(u0 * 0.9, b.seed + 3)),
        b.amp * (smoothNoise(u * 0.95, b.seed + 7) - smoothNoise(u0 * 0.95, b.seed + 7)));
      b.bone.quaternion.copy(b.rest).multiply(q.setFromEuler(e));
    }
    person.updateMatrixWorld(true);
  }
  function emitAt(bone, offset, out) {
    bone.getWorldPosition(out);
    faceW.copy(FACE).applyQuaternion(person.quaternion);
    return out.addScaledVector(faceW, offset);
  }
  const bubbleSize = () => 0.006 + Math.pow(Math.random(), 3.5) * 0.05;   // většina drobných, občas střední, výjimečně velké
  function emitBody(out) {
    emitBones[(Math.random() * emitBones.length) | 0].getWorldPosition(out);
    return out;
  }
  function prewarm() {                         // oblak bublin, který za ním stoupal už před začátkem
    posePerson(0);
    for (let i = 0; i < 420; i++) {
      const age = Math.random() * 3.5;
      emitBody(tmp);
      tmp.y += PERSON.sink * age;
      spawn(tmp, bubbleSize(), age);
    }
  }

  // ── Kamera za kurzorem jako v hero: posun do strany a nahoru + jemné natočení bez náklonu (horizont vodorovný) ─
  const follow = cursorFollow(stage), C0 = CAMERA.pos.clone(), Q0 = camera.quaternion.clone();
  const UP = new Vector3(0, 1, 0), RIGHT = new Vector3(1, 0, 0), qYaw = new Quaternion(), qPitch = new Quaternion(), DEG = Math.PI / 180;
  function orbit(dt) {
    const cam = reduced.matches || coarse.matches ? follow.reset() : follow.step(dt);
    camera.position.copy(C0).addScaledVector(RIGHT, cam.x * ORBIT.shift[0]).addScaledVector(UP, cam.y * ORBIT.shift[1]);
    camera.quaternion.copy(qYaw.setFromAxisAngle(UP, -cam.x * ORBIT.turn[0] * DEG))
      .multiply(qPitch.setFromAxisAngle(RIGHT, cam.y * ORBIT.turn[1] * DEG)).multiply(Q0);
    camera.updateMatrixWorld();
    entryDir.copy(ENTRY).sub(camera.position).normalize();
  }

  // ── Smyčka ───────────────────────────────────────────────────────────────
  let running = false, active = false, raf = 0, last = 0, clock = 0;
  const covered = () => document.documentElement.classList.contains('site-nav-open');   // během navigace se nekreslí
  function draw(dt) {
    clock += dt;
    time.value = clock;
    const t = fallStart < 0 ? 0 : clock - fallStart;
    posePerson(t);
    person.visible = t < 66;                  // ~58 s, než vypadne dolů ze záběru
    if (!reduced.matches && dt > 0) {
      if (fallStart >= 0 && t < PERSON.breath) {   // před začátkem pádu stojí bez bublin
        emitM += dt * (14 + 110 * Math.exp(-t / 9));                 // vzduch z oblečení postupně dochází
        while (emitM >= 1) { emitM--; spawn(emitBody(tmp), bubbleSize()); }
        if (t > puffAt) {                                             // výdech: dávka bublin z úst, čím dál menší
          const n = Math.round((10 + Math.random() * 14) * (1 - 0.7 * t / PERSON.breath));
          emitAt(headBone, 0.1, tmp);
          for (let c = 0; c < n; c++) spawn(tmp, c < 2 ? 0.03 + Math.random() * 0.025 : bubbleSize(), 0, 0.04);
          puffAt = t + 2.2 + Math.random() * 1.6;
        }
      }
      updateFluid(dt);
      updateRipples();
    }
    updateBubbles(Math.min(dt, 0.05));
    orbit(dt);
    composer.render(dt);
  }
  function frame(now) {
    raf = 0;
    if (!running) return;
    // strop 30 fps: kreslí se jen každý snímek, od kterého uplynulo aspoň ~33 ms
    if (last && now - last < 1000 / FPS - 2) { raf = requestAnimationFrame(frame); return; }
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    if (!covered()) draw(dt);
    raf = requestAnimationFrame(frame);
  }
  function update() {
    const should = active && !document.hidden && !reduced.matches;
    if (should === running) return;
    running = should;
    last = 0;
    if (running && !raf) raf = requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange', update);

  // Shadery scény a všech průchodů po jednom, nejdřív led. Najednou by jejich překlad obsadil všechna vlákna, která prohlížeč
  // potřebuje i na kreslení stránky, a ta by na 0,5–2,5 s stála.
  await nextFrame();
  const from = performance.now();
  const used = [...composer.passes.flatMap(p => Object.values(p)), ...fluid.materials, ...waves.materials].flat().map(v => (v instanceof FullScreenQuad ? v.material : v)).filter(v => v?.isMaterial);
  const things = [surface, ...scene.children.filter(o => o !== surface)];
  for (const thing of things) {
    renderer.setRenderTarget(sceneTarget);
    const ready = renderer.compileAsync(thing, camera, scene);
    renderer.setRenderTarget(null);
    await ready;
  }
  for (const material of new Set(used)) await compile([material], material === finish.final.material ? null : sceneTarget);
  // Ovladač grafiky (NVIDIA) shader po ohlášení „přeloženo“ ještě dodělává na pozadí s nejnižší prioritou. Při plném procesoru se k tomu
  // nedostane a první kreslení, které na něj čeká, zastaví celou stránku na 5–10 s. Kreslí se proto až po klidu: stejně dlouho, jako
  // překlad trval, nesmí být procesor plně vytížený. Kdo už se ke službám blíží, čeká 0,8 s (při plném procesoru nejdéle 10 s).
  const took = performance.now() - from, near = () => stage.getBoundingClientRect().top < 2 * window.innerHeight;
  for (let calm = 0, late = 0; calm < (near() ? 800 : Math.max(2000, took)) && late < 10000;) {
    await new Promise(resolve => setTimeout(resolve, 100));
    calm = busy && document.hasFocus() ? 0 : calm + 100;
    if (near()) late += 100;
  }
  pressureWatch?.disconnect();
  // mapy ledu, textury po jedné a první kreslení věc po věci – najednou by grafika stránku zdržela
  await bakeMaps();
  canvas.addEventListener('webglcontextrestored', bakeMaps);   // po ztrátě kontextu by mapy zůstaly prázdné
  const maps = new Set([lut, ...statues.map(s => s.material.uniforms.tLight.value)]);
  person.traverse(o => { for (const v of Object.values(o.material || {})) if (v?.isTexture) maps.add(v); });
  for (const t of maps) { await gpuTurn(); renderer.initTexture(t); }
  const [first, ...passes] = composer.passes.slice(0, -1), render = pass => pass.render(renderer, composer.writeBuffer, composer.readBuffer, 0, false);
  for (const thing of things) {
    things.forEach(t => { t.visible = t === thing; });
    await gpuTurn(0);
    render(first);
  }
  things.forEach(t => { t.visible = true; });
  for (const pass of passes) { await gpuTurn(0); render(pass); }
  await gpuTurn(0);
  draw(0);
  await gpuTurn(0);
  new ResizeObserver(() => {
    if (stage.clientWidth === width && stage.clientHeight === height) return;
    resize(); if (!running) draw(0);
  }).observe(stage);

  return {
    setActive(on) {
      active = on;
      if (reduced.matches && on) draw(0);       // bez pohybu: jeden klidný snímek
      update();
    },
    start() {                                   // začátek pádu (jednou), až se scéna služeb začne objevovat
      if (fallStart >= 0) return;
      fallStart = clock; prewarm();
      if (reduced.matches && active) draw(0);
    }
  };
}

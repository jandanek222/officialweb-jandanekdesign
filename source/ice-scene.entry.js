/* Ledová scéna sekce Služby – fotorealistický led z Blenderu (Cycles, sluzby-led-realisticky.blend).
   Led je vykreslený fyzikálně v Cycles (lom, rozptyl v objemu, bubliny, lomové plochy, jinovatka)
   do vrstev pohledu shora: světlo tečky pod ledem, okolní světlo, průhlednost a lom. Web je jen
   skládá: three.js nejdřív vykreslí, co je pod ledem (svítící tečka podle .seq-core, ruka, tmavá
   voda), a přes to položí led – podklad se láme podle mapy lomu a prosvítá podle průhlednosti,
   světlo tečky se přepočítá na její aktuální polohu (útlum bodového světla). Bloom a filmové
   tónování. Kreslí se jen při změně a jen když jsou služby vidět (ne pod otevřenou navigací).
   Sestavení: source/ → npm run build → ../ice-scene.bundle.js (načítá ice-scene.js). */
import {
  WebGLRenderer, WebGLRenderTarget, HalfFloatType, Scene, PerspectiveCamera, Color, Mesh, PlaneGeometry,
  MeshStandardMaterial, ShaderMaterial, PointLight, Texture, SRGBColorSpace, NoColorSpace, Vector2, Vector3, Vector4, Matrix4,
  AgXToneMapping, AdditiveBlending
} from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// ── Nastavení (rozměry a hloubky jako v Blenderu, metry) ─────────────────────
const DIR = 'images/homepage/service/';
const SLAB = { w: 3.6, h: 2.1 };
// Hloubky tečky (metry pod povrchem): dot = cíl pod ledem, mid a deep = hloubka jezera, ze které
// při rozsvícení připlouvá. V každé hloubce je vyrenderované světlo tečky (vrstva light/-mid/-deep).
const DEPTH = { dot: -0.45, mid: -1.05, deep: -1.8, hand: -1.0 };
// Vrstvy z Blenderu (pohled shora na celou desku). lightScale = dekódování 8bit → lineární jas
// renderu pro světlo tečky v hloubce dot / mid / deep; refract = rozsah mapy lomu (UV desky).
const ICE = { light: 'light', lightMid: 'light-mid', lightDeep: 'light-deep', ambient: 'ambient', transmit: 'transmit', refract: 'refract' };
const BAKE = { lightScale: [8.0, 8.0, 8.0], ambientScale: 1.0, refractRange: 0.1 };
// Nástup tečky: po rozsvícení připluje ze dna jezera pod led (1 s, ease in-out). Cestou se
// zvětšuje (perspektiva), ostří (blur = šířka měkkého okraje v násobcích poloměru, začátek / konec)
// a zjasňuje (bright); světlo v ledu se prolíná mezi vrstvami z hloubek deep → mid → dot.
const APPROACH = { duration: 1000, blur: [1.4, 0.1], bright: [0.25, 1] };
// Ruka: po kliknutí na kolečko se vynoří z temnoty pod ledem, špičkou ukazováčku se dotkne
// středu kolečka a vrátí se zpět do tmy. start = výchozí bod vůči kolečku (podíl výšky scény:
// doprava, dolů) a hloubka; blur = rozostření v px při výšce scény 1080 px (nejblíž / nejdál);
// fadeFrom = od jaké vzdálenosti (0 = dotyk, 1 = nejdál) ruka mizí do tmy. Časy v ms.
const HAND = {
  src: DIR + 'homepage-service-hand-4x.webp', tipU: 0.4941, height: 1.1, widthLimit: 1.9,
  approach: 1150, hold: 120, retreat: 950,
  start: { x: 0.08, y: 0.62, depth: -2.6 },
  blur: { near: 3, far: 30 }, fadeFrom: 0.45
};
// MAX_PIXELS: strop vykreslovaných pixelů – 4 Mpx, aby jemný detail 4K vrstev ledu
// byl vidět i na displejích s vyšší hustotou pixelů (kreslí se jen při změně).
const FOV = 30, FRAME = 0.9, MAX_PIXELS = 4e6;
const LOOK = {
  exposure: 1.0,
  light: 0.065,          // síla světla tečky v ledu (násobek renderu)
  tint: [0.6, 0.88, 1.2],    // barva světla tečky v ledu (bílý střed, do modra)
  ambient: 0.12,         // okolní světlo (led bez tečky je vidět jen lehce)
  dotLight: 9.0,         // bodové světlo tečky pro ruku pod ledem (cd)
  dotCore: 7.0,          // jas bílého středu tečky (HDR, bloom z něj dělá záři)
  bloom: { strength: 0.6, radius: 0.6, threshold: 2.0 }
};

// Ruka: rozostření jen na ploše fotky (16 vzorků po disku + mip podle poloměru) a průhlednost
// složená přímo s tmavým pozadím (za rukou je jen pozadí, složení je přesné).
const HAND_GLSL = /* glsl */`
uniform float uHandBlur;      // poloměr rozostření v UV (výška textury = 1)
uniform float uHandOpacity;
uniform vec3 uHandBg;
uniform vec2 uHandTexel;      // 1 / rozměr textury v px
vec4 handBlur(sampler2D tex, vec2 uv) {
  float lod = max(0.0, log2(max(uHandBlur / uHandTexel.y, 1.0) / 2.5));
  vec2 scale = uHandBlur * vec2(uHandTexel.x / uHandTexel.y, 1.0);
  vec4 sum = vec4(0.0);
  for (int i = 0; i < 16; i++) {
    float f = (float(i) + 0.5) / 16.0;
    float a = float(i) * 2.39996;
    vec4 c = textureLod(tex, uv + vec2(cos(a), sin(a)) * sqrt(f) * scale, lod);
    sum += vec4(c.rgb * c.a, c.a);
  }
  return vec4(sum.rgb / max(sum.a, 1e-4), sum.a / 16.0);
}
`;

// Led: složení vrstev z Cycles nad tím, co je pod ledem.
const ICE_VERT = /* glsl */`
varying vec3 vWorld;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;
const ICE_FRAG = /* glsl */`
uniform sampler2D uLight, uLightMid, uLightDeep, uAmbient, uTransmit, uRefract, uBehind;
uniform mat4 uViewProj;
uniform vec4 uDot;            // poloha tečky (svět) + rozsvícení
uniform vec3 uHome;           // poloha světla tečky při renderu v Blenderu (střed desky v hloubce tečky)
uniform vec3 uLightScale;     // dekódování světla z hloubky dot / mid / deep
uniform float uApproach;      // 0 = tečka u dna (deep), 0,5 = mid, 1 = pod ledem (dot)
uniform float uDotR, uAmbientScale, uLightGain, uAmbientGain, uRefractRange;
uniform vec3 uTint;
varying vec3 vWorld;
vec3 toLinear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
void main() {
  vec2 uv = vec2((vWorld.x + ${SLAB.w / 2}) / ${SLAB.w.toFixed(1)}, (vWorld.z + ${SLAB.h / 2}) / ${SLAB.h.toFixed(1)});
  // Světlo tečky: render má světlo ve výchozí poloze; posun tečky (uhýbání) přepočte útlum 1/d².
  vec3 toHome = vWorld - uHome, toDot = vWorld - uDot.xyz;
  float ratio = clamp((dot(toHome, toHome) + 0.02) / (dot(toDot, toDot) + 0.02), 0.0, 4.0);
  // Při nástupu z hloubky se světlo prolíná mezi rendery tečky v hloubce deep → mid → dot.
  vec3 near = toLinear(texture2D(uLight, uv).rgb) * uLightScale.x;
  vec3 mid = toLinear(texture2D(uLightMid, uv).rgb) * uLightScale.y;
  vec3 deep = toLinear(texture2D(uLightDeep, uv).rgb) * uLightScale.z;
  vec3 lit = uApproach < 0.5 ? mix(deep, mid, uApproach * 2.0) : mix(mid, near, uApproach * 2.0 - 1.0);
  vec3 light = lit * ratio * uDot.w * uLightGain * uTint;
  vec3 ambient = toLinear(texture2D(uAmbient, uv).rgb) * uAmbientScale * uAmbientGain;
  // Přímo nad tečkou je led čirý a bez lomu: tvar tlačítka i špička prstu zůstanou přesně.
  float clear = (1.0 - smoothstep(uDotR * 1.2, uDotR * 2.4, length(toDot.xz))) * step(0.001, uDot.w);
  vec2 off = (texture2D(uRefract, uv).rg - 0.5) * uRefractRange * (1.0 - clear);
  vec3 seeThrough = mix(toLinear(texture2D(uTransmit, uv).rgb), vec3(1.0), clear);
  vec4 clip = uViewProj * vec4(vWorld + vec3(off.x * ${SLAB.w.toFixed(1)}, 0.0, -off.y * ${SLAB.h.toFixed(1)}), 1.0);
  vec3 behind = texture2D(uBehind, clip.xy / clip.w * 0.5 + 0.5).rgb;
  gl_FragColor = vec4(behind * seeThrough + light + ambient, 1.0);
}`;

const loadImage = src => new Promise((resolve, reject) => {
  const image = new Image();
  image.decoding = 'async';
  image.onload = () => resolve(image);
  image.onerror = () => reject(new Error(src));
  image.src = src;
});
// Vrstvy ledu: dekódování mimo hlavní vlákno (createImageBitmap), bez převodu barev (data).
const loadBitmap = src => !window.createImageBitmap ? loadImage(src) : fetch(src)
  .then(r => (r.ok ? r.blob() : Promise.reject(new Error(src))))
  .then(blob => createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
function texture(image, { srgb = false, flipY = false, anisotropy = 1 } = {}) {
  const t = new Texture(image);
  t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace;
  t.flipY = flipY;
  t.anisotropy = anisotropy;
  t.needsUpdate = true;
  return t;
}
// Ruka se zmenší jen na potřebnou velikost (méně paměti GPU).
function handCanvas(image, targetHeight) {
  const c = document.createElement('canvas');
  c.height = Math.max(256, Math.min(image.naturalHeight, Math.ceil(targetHeight)));
  c.width = Math.round(c.height * image.naturalWidth / image.naturalHeight);
  const x = c.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.drawImage(image, 0, 0, c.width, c.height);
  return c;
}

export async function mountIceScene({ root, host, stage, core }) {
  const coarse = window.matchMedia('(hover: none), (pointer: coarse)');
  const tier = !coarse.matches && stage.clientWidth * Math.min(window.devicePixelRatio || 1, 1.5) > 1100 ? '2x' : '1x';
  const layer = name => loadBitmap(`${DIR}homepage-service-ice-${name}-${tier}.webp?v=4`);
  const [lightImg, lightMidImg, lightDeepImg, ambientImg, transmitImg, refractImg, handImg] = await Promise.all([
    layer(ICE.light), layer(ICE.lightMid), layer(ICE.lightDeep), layer(ICE.ambient), layer(ICE.transmit), layer(ICE.refract), loadImage(HAND.src)
  ]);

  // ── Renderer a kamera ──────────────────────────────────────────────────────
  const renderer = new WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'default', stencil: false });
  renderer.toneMapping = AgXToneMapping;
  renderer.toneMappingExposure = LOOK.exposure;
  const canvas = renderer.domElement;
  canvas.className = 'seq-ice';
  canvas.setAttribute('aria-hidden', 'true');
  const anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const camera = new PerspectiveCamera(FOV, 1, 0.05, 20);

  // ── Pod ledem: tmavá voda, svítící tečka a ruka (kreslí se do vlastního cíle) ─
  const behindScene = new Scene();
  behindScene.background = new Color(0x000609);
  const behindTarget = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: true });
  // Tečka: světelný bod pod ledem (bílý střed → modrý okraj → modrý dozvuk ve vodě). Kreslí se
  // jako vodorovná plocha natočená ke kameře, přičítá světlo k tomu, co je pod ním; měkkost okraje
  // (rozostření ve vodě) a jas řídí nástup z hloubky. Rozměry ve světových jednotkách.
  const dotMaterial = new ShaderMaterial({
    uniforms: { uLight: { value: 0 }, uR: { value: 0.1 }, uBlur: { value: 0.01 }, uExtent: { value: 0.5 } },
    vertexShader: /* glsl */`varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`uniform float uLight, uR, uBlur, uExtent; varying vec2 vP;
      void main() {
        float d = length(vP) * uExtent;
        float core = 1.0 - smoothstep(uR - uBlur, uR + uBlur, d);
        float rim = smoothstep(uR * 0.35, uR + uBlur, d);
        float halo = exp(-pow(d / (uR * 2.4 + uBlur * 1.5), 2.0));
        vec3 c = mix(vec3(1.0) * ${LOOK.dotCore.toFixed(1)}, vec3(0.35, 0.78, 1.0) * 4.0, rim) * core + vec3(0.1, 0.5, 1.0) * halo * 0.6;
        gl_FragColor = vec4(c * uLight, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: AdditiveBlending
  });
  const dotMesh = new Mesh(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), dotMaterial);
  behindScene.add(dotMesh);
  const dotLight = new PointLight(0xd2eeff, 0, 0, 2);
  behindScene.add(dotLight);

  const handTex = texture(handCanvas(handImg, stage.clientHeight * HAND.height * Math.min(window.devicePixelRatio || 1, 1.5)), { srgb: true, flipY: true, anisotropy });
  const handAspect = handImg.naturalWidth / handImg.naturalHeight;
  const handGeometry = new PlaneGeometry(handAspect, 1);
  handGeometry.translate((0.5 - HAND.tipU) * handAspect, -0.5, 0);   // špička (u = 49,41 %, horní okraj) → počátek
  handGeometry.rotateX(-Math.PI / 2);
  const handUniforms = {
    uHandBlur: { value: 0 }, uHandOpacity: { value: 0 }, uHandBg: { value: new Color(0x000609) },
    uHandTexel: { value: new Vector2(1 / handTex.image.width, 1 / handTex.image.height) }
  };
  const handMaterial = new MeshStandardMaterial({ map: handTex, roughness: 0.68, metalness: 0 });
  handMaterial.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, handUniforms);
    shader.fragmentShader = HAND_GLSL + shader.fragmentShader
      .replace('#include <map_fragment>', `vec4 handTexel = handBlur(map, vMapUv);
  diffuseColor.rgb *= handTexel.rgb;`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
  float handA = clamp(handTexel.a * uHandOpacity, 0.0, 1.0);
  if (handA < 0.003) discard;
  gl_FragColor = vec4(mix(uHandBg, gl_FragColor.rgb, handA), 1.0);`);
  };
  handMaterial.customProgramCacheKey = () => 'ice-hand';
  const handMesh = new Mesh(handGeometry, handMaterial);
  handMesh.visible = false;   // bez kliknutí na kolečko ruka není vidět
  behindScene.add(handMesh);

  // ── Led: vrstvy z Cycles na rovině desky ──────────────────────────────────
  // Bez převodu barev: sRGB dekóduje shader (přesná kontrola nad lineárním jasem vrstev).
  const map = image => texture(image, { anisotropy });
  const dot = new Vector4(0, DEPTH.dot, 0, 0);
  const iceUniforms = {
    uLight: { value: map(lightImg) }, uLightMid: { value: map(lightMidImg) }, uLightDeep: { value: map(lightDeepImg) },
    uAmbient: { value: map(ambientImg) }, uTransmit: { value: map(transmitImg) }, uRefract: { value: map(refractImg) },
    uBehind: { value: behindTarget.texture },
    uViewProj: { value: new Matrix4() },
    uDot: { value: dot }, uHome: { value: new Vector3(0, DEPTH.dot, 0) }, uDotR: { value: 0.1 }, uApproach: { value: 1 },
    uLightScale: { value: new Vector3(...BAKE.lightScale) }, uAmbientScale: { value: BAKE.ambientScale },
    uLightGain: { value: LOOK.light }, uAmbientGain: { value: LOOK.ambient }, uTint: { value: new Vector3(...LOOK.tint) },
    uRefractRange: { value: BAKE.refractRange }
  };
  const iceScene = new Scene();
  const ice = new Mesh(new PlaneGeometry(SLAB.w, SLAB.h), new ShaderMaterial({ uniforms: iceUniforms, vertexShader: ICE_VERT, fragmentShader: ICE_FRAG }));
  ice.rotation.x = -Math.PI / 2;
  iceScene.add(ice);

  // ── Postprocessing: bloom s modrým dozvukem a filmové tónování ─────────────
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(iceScene, camera));
  const bloom = new UnrealBloomPass(new Vector2(256, 256), LOOK.bloom.strength, LOOK.bloom.radius, LOOK.bloom.threshold);
  // Bližší úrovně bílé, vzdálenější do modré #01BAFE (stejné pole používá shader bloomu).
  [[1, 1, 1], [0.85, 0.95, 1], [0.55, 0.85, 1], [0.3, 0.72, 1], [0.15, 0.55, 1]].forEach((c, i) => bloom.bloomTintColors[i]?.set(...c));
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // ── Velikost a kamera (deska pokryje scénu; na výšku se otočí o 90°) ───────
  let width = 0, height = 0, quality = 1, viewH = 1, dist = 1;
  const tanHalf = Math.tan(FOV * Math.PI / 360);
  const buffer = new Vector2();
  function resize() {
    const cssW = stage.clientWidth, cssH = stage.clientHeight;
    const ratio = Math.min(Math.min(window.devicePixelRatio || 1, coarse.matches ? 1.25 : 1.5) * quality, Math.sqrt(MAX_PIXELS / Math.max(1, cssW * cssH)));
    width = cssW; height = cssH;
    renderer.setPixelRatio(ratio);
    renderer.setSize(cssW, cssH, false);
    composer.setPixelRatio(ratio);
    composer.setSize(cssW, cssH);
    renderer.getDrawingBufferSize(buffer);
    behindTarget.setSize(buffer.x, buffer.y);
    const aspect = cssW / Math.max(1, cssH), turn = aspect < 1;
    const sx = (turn ? SLAB.h : SLAB.w) / 2, sy = (turn ? SLAB.w : SLAB.h) / 2;
    const hv = Math.min(sy, sx / aspect) * FRAME;
    dist = hv / tanHalf;
    camera.aspect = aspect;
    camera.position.set(0, dist, 0);
    camera.up.set(turn ? 1 : 0, 0, turn ? 0 : -1);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();   // toWorld ji potřebuje už před prvním vykreslením
    camera.updateProjectionMatrix();
    iceUniforms.uViewProj.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    viewH = 2 * hv;
    lastKey = '';
  }
  // Bod obrazovky (px ve scéně) → svět v hloubce y.
  const ray = new Vector3();
  function toWorld(x, y, depth, target) {
    ray.set(x / width * 2 - 1, -(y / height) * 2 + 1, 0.5).unproject(camera).sub(camera.position);
    return target.copy(camera.position).addScaledVector(ray, (depth - camera.position.y) / ray.y);
  }

  // ── Ruka: jen po kliknutí na kolečko (services-portfolio.js volá root.iceHandTouch) ─
  // Vynoří se z temnoty pod ledem, špička ukazováčku se dotkne středu kolečka (touched),
  // pak se vrátí zpět do tmy (done). Ruka nesleduje kurzor.
  const touch = { active: false, start: 0, touched: false, onTouch: null, onDone: null };
  root.iceHandTouch = () => {
    if (!ready || touch.active) return null;
    const touched = new Promise(resolve => { touch.onTouch = resolve; });
    const done = new Promise(resolve => { touch.onDone = resolve; });
    Object.assign(touch, { active: true, start: performance.now(), touched: false });
    wake();
    return { touched, done };
  };
  let lastDot = null;
  // Nástup tečky z hloubky: začne s rozsvícením (průhlednost .seq-core > 0) a trvá APPROACH.duration;
  // při zhasínání zůstává tečka nahoře, po úplném zhasnutí se nástup vrátí na začátek.
  const approach = { start: 0 };
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  // ── Stav pro snímek ────────────────────────────────────────────────────────
  function state(now) {
    const s = stage.getBoundingClientRect();
    const r = core.getBoundingClientRect();
    const visible = r.width > 0 && core.offsetWidth > 0;
    const opacity = visible ? parseFloat(getComputedStyle(core).opacity) || 0 : 0;
    if (opacity > 0.001) { if (!approach.start) approach.start = now; } else approach.start = 0;
    const t = reduced.matches ? 1 : approach.start ? Math.min(1, (now - approach.start) / APPROACH.duration) : 0;
    const rise = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;   // ease in-out
    const rising = !!approach.start && t < 1;
    const d = visible ? { x: r.left + r.width / 2 - s.left, y: r.top + r.height / 2 - s.top, r: r.width / 2 } : null;
    if (d) lastDot = d;
    let hand = null;
    if (touch.active) {
      const { approach, hold, retreat, start, blur, fadeFrom } = HAND;
      const t = now - touch.start;
      // k = vzdálenost ruky od kolečka podél dráhy (0 = dotyk, 1 = nejhlouběji v temnotě):
      // příjezd s výrazným dojezdem (ease-out), návrat do tmy se rozjíždí (ease-in).
      const k = t < approach ? (1 - t / approach) ** 3 : t < approach + hold ? 0 : Math.min(1, ((t - approach - hold) / retreat) ** 2);
      if (t >= approach && !touch.touched) { touch.touched = true; touch.onTouch(); }
      if (t >= approach + hold + retreat) { touch.active = false; touch.onDone(); }
      else {
        const target = lastDot || { x: s.width / 2, y: s.height / 2 };
        const scale = s.height / 1080;
        // Rozostření a průhlednost plynule podle vzdálenosti; i při dotyku zůstane mírně rozostřená.
        hand = {
          x: target.x + start.x * s.height * k,
          y: target.y + start.y * s.height * k,
          depth: DEPTH.hand + (start.depth - DEPTH.hand) * k,
          blur: (blur.near + (blur.far - blur.near) * k ** 0.8) * scale,
          opacity: 1 - smoothstep(fadeFrom, 1, k)
        };
      }
    }
    return { dot: d, opacity, hand, rise, animating: touch.active || rising };
  }
  const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  const tmp = new Vector3(), edge = new Vector3();
  function apply(st) {
    const p = st.rise, bright = APPROACH.bright[0] + (APPROACH.bright[1] - APPROACH.bright[0]) * p;
    if (st.dot) {
      // Velikost podle cílové hloubky pod ledem: hlouběji je tečka v perspektivě menší.
      toWorld(st.dot.x, st.dot.y, DEPTH.dot, tmp);
      toWorld(st.dot.x + st.dot.r, st.dot.y, DEPTH.dot, edge);
      const R = Math.max(1e-4, edge.distanceTo(tmp));
      const depth = DEPTH.deep + (DEPTH.dot - DEPTH.deep) * p;
      const blur = R * (APPROACH.blur[0] + (APPROACH.blur[1] - APPROACH.blur[0]) * p);
      const extent = R * 3.2 + blur * 2.5;
      toWorld(st.dot.x, st.dot.y, depth, tmp);
      dotMesh.position.copy(tmp);
      dotMesh.scale.setScalar(extent);
      const u = dotMaterial.uniforms;
      u.uR.value = R; u.uBlur.value = blur; u.uExtent.value = extent;
      iceUniforms.uDotR.value = R;
      iceUniforms.uHome.value.set(0, depth, 0);
      iceUniforms.uApproach.value = p;
      dotLight.position.copy(tmp);
      dot.set(tmp.x, tmp.y, tmp.z, st.opacity);
    } else dot.w = 0;
    dotMesh.visible = !!st.dot && st.opacity > 0.001;
    dotMaterial.uniforms.uLight.value = st.opacity * bright;
    dotLight.intensity = LOOK.dotLight * st.opacity * bright;
    // Ruka: velikost jako ve hloubce dotyku (hlouběji tedy menší), špička na středu kolečka.
    handMesh.visible = !!st.hand;
    if (st.hand) {
      const depthScale = (dist - DEPTH.hand) / dist;
      const handH = Math.min(viewH * depthScale * HAND.height, viewH * depthScale * (width / height) * HAND.widthLimit);
      toWorld(st.hand.x, st.hand.y, st.hand.depth, handMesh.position);
      handMesh.scale.setScalar(handH);
      handMesh.rotation.y = camera.up.x ? -Math.PI / 2 : 0;   // na výšku je obraz otočený o 90°
      // Rozostření z px obrazovky na UV textury (výška ruky na obrazovce v její hloubce).
      const handPx = handH * height / (2 * tanHalf * (dist - st.hand.depth));
      handUniforms.uHandBlur.value = st.hand.blur / Math.max(1, handPx);
      handUniforms.uHandOpacity.value = st.hand.opacity;
    }
  }
  function render() {
    renderer.setRenderTarget(behindTarget);
    renderer.render(behindScene, camera);
    renderer.setRenderTarget(null);
    composer.render();
  }

  // ── Kreslení na vyžádání ───────────────────────────────────────────────────
  let raf = 0, idle = 0, lastKey = '', ready = true, slow = 0, lastTime = 0;
  const active = () => ready && document.visibilityState === 'visible' &&
    !root.classList.contains('is-far') && !root.classList.contains('is-past-services') &&
    !root.classList.contains('is-ice-gone') &&                           // po aktivaci služeb scéna zmizela

    !document.documentElement.classList.contains('site-nav-open');   // během navigace (i přechodu) se nekreslí – stránka se jen posouvá
  function frame(now) {
    raf = 0;
    if (!active()) return;
    const st = state(now);
    const key = [width, height, st.opacity.toFixed(3), st.rise.toFixed(3), st.dot ? `${st.dot.x.toFixed(1)},${st.dot.y.toFixed(1)},${st.dot.r.toFixed(1)}` : '-',
      st.hand ? 'hand' : '-'].join('|');
    if (key !== lastKey || st.animating) {
      apply(st);
      render();
      lastKey = key; idle = 0;
      if (!root.classList.contains('has-ice')) root.classList.add('has-ice');
      // Pomalé zařízení: postupně nižší rozlišení (nejvýš na 60 %).
      if (lastTime && now - lastTime > 28 && quality > 0.6 && ++slow > 30) { quality = Math.max(0.6, quality * 0.85); slow = 0; resize(); }
      lastTime = now;
    } else { idle++; lastTime = 0; }
    if (idle < 45) raf = requestAnimationFrame(frame);   // ~0,75 s po poslední změně se smyčka zastaví
  }
  function wake() {
    idle = 0;
    if (!raf && active()) raf = requestAnimationFrame(frame);
  }
  window.addEventListener('scroll', wake, { passive: true });
  window.addEventListener('resize', () => { resize(); wake(); }, { passive: true });
  document.addEventListener('visibilitychange', wake);
  window.addEventListener('pageshow', () => { lastKey = ''; wake(); });
  new MutationObserver(wake).observe(root, { attributes: true, attributeFilter: ['class'] });
  core.addEventListener('transitionrun', wake);
  // Uhýbání kolečka (inline translate) a zavření navigace překreslí scénu.
  new MutationObserver(wake).observe(core, { attributes: true, attributeFilter: ['style'] });
  window.addEventListener('danek:site-nav', () => { lastKey = ''; wake(); });
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    ready = false;
    cancelAnimationFrame(raf); raf = 0;
    root.classList.remove('has-ice');
    canvas.remove();
  });

  // Nahrání 4K vrstev do GPU a překlad shaderů rozložené do více snímků – stránka se nezasekne.
  const nextFrame = () => new Promise(resolve => requestAnimationFrame(() => resolve()));
  const textures = [handTex, ...Object.values(iceUniforms).map(u => u.value).filter(v => v && v.isTexture && v !== behindTarget.texture)];
  for (const t of textures) { await nextFrame(); renderer.initTexture(t); }
  if (renderer.compileAsync) { await renderer.compileAsync(behindScene, camera); await renderer.compileAsync(iceScene, camera); }
  await nextFrame();
  host.append(canvas);
  resize();
  wake();
}

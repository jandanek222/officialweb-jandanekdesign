/* Kurzor ve vodě ve službách (fall-scene.entry.js): obraz scény (ne nadpis a tlačítka) se pod kurzorem táhne a rozpíjí jako kapalina
   (createFluid – simulace proudění) a od brázdy se do dálky rozbíhají měkké vlny, které obraz roztřesou (createWaves – vlnová rovnice).
   Jen posun obrazu, žádné světlo ani linky (svítící brázdu z 23. 12. 2026 uživatel zamítl jako umělou); rychlost, dosah a délka stopy
   jsou z ní převzaté. Délky vln ve výškách obrazu (H), čas v sekundách. */
import { WebGLRenderTarget, ShaderMaterial, Vector2, HalfFloatType, LinearFilter } from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

// Kapalina: rozlišení (kratší strana), síla tahu, šíře stopy (podíl výšky), víry, doznívání (1/s; nižší = delší stopa za kurzorem),
// tlak, iterace, posun obrazu (s pohybu kapaliny), klid po (s) = simulace stojí; stojící myš = stálé jemné vlnění pod kurzorem:
// síla (texely/s²), tempo otáčení směru (rad/s), šíře (× radius)
export const FLUID = { size: 256, force: 1, radius: 0.03, curl: 5, dissipation: 0.5, pressure: 0.8, iterations: 20, distort: 0.04, idle: 5, stir: 800, stirSpin: 2.2, stirRadius: 1.5 };
export const WAVES = {
  size: 192, step: 1 / 90,         // řádků mřížky na výšku obrazu a pevný krok simulace (stejné vlny při jakémkoli fps); stabilní jen pro
                                   // (speed × size × step)² + 2 × spread × size² × step < 0,75 – teď 0,42
  speed: 0.25, damp: 0.9,          // rychlost vln (H/s), doznívání (1/s)
  spread: 0.00016,                 // vazkost (H²/s): cestou se vlna rozlévá do šířky a jemné vlnky mizí
  radius: 0.035, rise: 0.012,      // šíře a výška vlny u kurzoru (H)
  lean: 0.8,                       // náklon profilu (vnitřní bok strmý, vnější pozvolný)
  vary: 0.35,                      // nepravidelnost výšky podél dráhy (podíl)
  fast: 0.4,                       // plná síla od rychlosti kurzoru (H/s), pomalejší tah je jemnější
  follow: 30,                      // dojezd brázdy za kurzorem (1/s) – zaoblí dráhu mezi snímky
  bend: 0.13,                      // posun obrazu (H) na jednotku sklonu hladiny
  rest: 4.5                        // klid po (s) = simulace stojí
};

const VERT = /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const rt = () => new WebGLRenderTarget(1, 1, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false });

// ── Kapalina pod kurzorem (stable fluids): rychlost v texelech simulace za sekundu ──
// pohyb myši vlije rychlost podél úsečky → víry (vorticita) → nestlačitelnost (tlak) → unášení a doznívání
const FLUID_FRAG = {
  splat: `uniform sampler2D uVel; uniform vec2 uA, uB, uForce; uniform float uRadius, uAspect; varying vec2 vUv;
    void main() {
      vec2 s = vec2(uAspect, 1.0), p = vUv * s, a = uA * s, ab = uB * s - a;
      vec2 d = p - a - ab * clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-8), 0.0, 1.0);
      gl_FragColor = vec4(texture2D(uVel, vUv).xy + uForce * exp(-dot(d, d) / (uRadius * uRadius)), 0.0, 1.0);
    }`,
  curl: `uniform sampler2D uVel; uniform vec2 uTexel; varying vec2 vUv;
    #define S(i, j) texture2D(uVel, vUv + vec2(i, j) * uTexel)
    void main() { gl_FragColor = vec4(0.5 * (S(1., 0.).y - S(-1., 0.).y - S(0., 1.).x + S(0., -1.).x), 0.0, 0.0, 1.0); }`,
  vorticity: `uniform sampler2D uVel, uCurl; uniform vec2 uTexel; uniform float uCurlK, uDt; varying vec2 vUv;
    #define S(i, j) texture2D(uCurl, vUv + vec2(i, j) * uTexel).x
    void main() {
      vec2 f = 0.5 * vec2(abs(S(0., 1.)) - abs(S(0., -1.)), abs(S(1., 0.)) - abs(S(-1., 0.)));
      f = f / (length(f) + 1e-4) * uCurlK * S(0., 0.) * vec2(1.0, -1.0);
      gl_FragColor = vec4(clamp(texture2D(uVel, vUv).xy + f * uDt, -1000.0, 1000.0), 0.0, 1.0);
    }`,
  divergence: `uniform sampler2D uVel; uniform vec2 uTexel; varying vec2 vUv;
    #define S(i, j) texture2D(uVel, vUv + vec2(i, j) * uTexel)
    void main() {
      vec2 c = S(0., 0.).xy;                                       // okraje odrážejí (stěna)
      float l = vUv.x < uTexel.x ? -c.x : S(-1., 0.).x, r = vUv.x > 1.0 - uTexel.x ? -c.x : S(1., 0.).x;
      float b = vUv.y < uTexel.y ? -c.y : S(0., -1.).y, t = vUv.y > 1.0 - uTexel.y ? -c.y : S(0., 1.).y;
      gl_FragColor = vec4(0.5 * (r - l + t - b), 0.0, 0.0, 1.0);
    }`,
  fade: `uniform sampler2D uPressure; uniform float uKeep; varying vec2 vUv;
    void main() { gl_FragColor = vec4(texture2D(uPressure, vUv).x * uKeep, 0.0, 0.0, 1.0); }`,
  pressure: `uniform sampler2D uPressure, uDiv; uniform vec2 uTexel; varying vec2 vUv;
    #define S(i, j) texture2D(uPressure, vUv + vec2(i, j) * uTexel).x
    void main() { gl_FragColor = vec4(0.25 * (S(-1., 0.) + S(1., 0.) + S(0., -1.) + S(0., 1.) - texture2D(uDiv, vUv).x), 0.0, 0.0, 1.0); }`,
  gradient: `uniform sampler2D uVel, uPressure; uniform vec2 uTexel; varying vec2 vUv;
    #define S(i, j) texture2D(uPressure, vUv + vec2(i, j) * uTexel).x
    void main() { gl_FragColor = vec4(texture2D(uVel, vUv).xy - 0.5 * vec2(S(1., 0.) - S(-1., 0.), S(0., 1.) - S(0., -1.)), 0.0, 1.0); }`,
  advect: `uniform sampler2D uVel; uniform vec2 uTexel; uniform float uDt, uDissipation; varying vec2 vUv;
    void main() {
      vec2 v = texture2D(uVel, vUv - uDt * texture2D(uVel, vUv).xy * uTexel).xy;
      gl_FragColor = vec4(v / (1.0 + uDissipation * uDt), 0.0, 1.0);
    }`
};
export function createFluid(renderer) {
  let vel = [rt(), rt()], prs = [rt(), rt()];
  const curl = rt(), div = rt(), texel = { value: new Vector2(1, 1) }, quad = new FullScreenQuad();
  const u = {
    uVel: { value: null }, uPressure: { value: null }, uCurl: { value: curl.texture }, uDiv: { value: div.texture }, uTexel: texel,
    uA: { value: new Vector2() }, uB: { value: new Vector2() }, uForce: { value: new Vector2() }, uRadius: { value: FLUID.radius }, uAspect: { value: 1 },
    uCurlK: { value: FLUID.curl }, uDt: { value: 0 }, uKeep: { value: FLUID.pressure }, uDissipation: { value: FLUID.dissipation }
  };
  const m = Object.fromEntries(Object.entries(FLUID_FRAG).map(([k, frag]) =>
    [k, new ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: frag, depthTest: false, depthWrite: false })]));
  const run = (name, target) => {
    u.uVel.value = vel[0].texture; u.uPressure.value = prs[0].texture;
    quad.material = m[name]; renderer.setRenderTarget(target); quad.render(renderer);
  };
  const velStep = name => { run(name, vel[1]); vel.reverse(); };
  const prsStep = name => { run(name, prs[1]); prs.reverse(); };
  const out = { value: vel[0].texture, size: new Vector2(1, 1), still: true };
  return Object.assign(out, {
    materials: Object.values(m),
    resize(w, h) {
      const s = FLUID.size / Math.min(w, h), sw = Math.max(8, Math.round(w * s)), sh = Math.max(8, Math.round(h * s));
      [...vel, ...prs, curl, div].forEach(t => t.setSize(sw, sh));
      texel.value.set(1 / sw, 1 / sh); out.size.set(sw, sh); u.uAspect.value = w / h;
      out.clear();
    },
    clear() {
      [...vel, ...prs].forEach(t => { renderer.setRenderTarget(t); renderer.clear(); });   // výchozí barva mazání = 0
      renderer.setRenderTarget(null);
      out.value = vel[0].texture;
      out.still = true;
    },
    // a, b = úsečka pohybu kurzoru ve 0…1 (nebo null), dt v sekundách, radius = šíře stopy
    step(dt, a, b, radius = FLUID.radius) {
      u.uDt.value = dt;
      if (a) {
        u.uA.value.copy(a); u.uB.value.copy(b); u.uRadius.value = radius;
        u.uForce.value.subVectors(b, a).multiply(out.size).multiplyScalar(FLUID.force / Math.max(dt, 1 / 120));
        velStep('splat');
      }
      run('curl', curl);
      velStep('vorticity');
      run('divergence', div);
      prsStep('fade');
      for (let i = 0; i < FLUID.iterations; i++) prsStep('pressure');
      velStep('gradient');
      velStep('advect');
      renderer.setRenderTarget(null);
      out.value = vel[0].texture;
      out.still = false;
    }
  });
}

// ── Vlny od brázdy kurzoru ──
// x = výška, y = rychlost hladiny; devítibodový Laplace = vlny jsou kulaté, ne hranaté
const STEP = /* glsl */`uniform sampler2D tWave; uniform vec2 uTexel, uA, uB; uniform float uAspect, uK, uNu, uDt, uDamp, uPower; varying vec2 vUv;
  #define S(i, j) texture2D(tWave, vUv + vec2(i, j) * uTexel).xy
  void main() {
    vec2 w = S(0., 0.), lap = (4.0 * (S(1., 0.) + S(-1., 0.) + S(0., 1.) + S(0., -1.)) + S(1., 1.) + S(-1., 1.) + S(1., -1.) + S(-1., -1.) - 20.0 * w) / 6.0;
    w.y = (w.y + uK * lap.x + uNu * lap.y) * uDamp;
    if (uPower > 0.0) {            // příspěvek úseku dráhy = přesný integrál kapky podél úsečky → brázda je stejná při rychlém i pomalém tahu
      vec2 ab = uB - uA, d = vec2(vUv.x * uAspect, vUv.y) - uA; float len = length(ab); vec2 e = ab / len; float t = dot(d, e), n = dot(d, vec2(-e.y, e.x)), r = ${WAVES.radius.toFixed(4)};
      float f = uPower * exp(-n * n / (r * r)) * 0.5 * (tanh(clamp(1.2 * t / r, -9.0, 9.0)) - tanh(clamp(1.2 * (t - len) / r, -9.0, 9.0)));   // meze: Safari do 17.3 dá pro velká čísla NaN
      w += vec2(1.0, ${(WAVES.lean * 2 * WAVES.speed / WAVES.radius).toFixed(3)} * (1.0 - 2.0 * n * n / (r * r))) * ${WAVES.rise.toFixed(4)} * f;
    }
    w.x = (w.x + w.y * uDt) * uDamp;
    vec2 edge = smoothstep(vec2(0.0), vec2(0.05 / uAspect, 0.05), min(vUv, 1.0 - vUv));   // okraj vlny pohltí, neodrážejí se
    gl_FragColor = vec4(w * mix(0.94, 1.0, edge.x * edge.y), 0.0, 1.0);
  }`;
// posun obrazu (podíl šířky a výšky) podle sklonu hladiny
const SLOPE = /* glsl */`uniform sampler2D tWave; uniform vec2 uTexel; uniform float uAspect; varying vec2 vUv;
  #define H(i, j) texture2D(tWave, vUv + vec2(i, j) * uTexel).x
  void main() {
    float a = H(-1., -1.), b = H(1., -1.), c = H(-1., 1.), d = H(1., 1.);
    gl_FragColor = vec4(vec2(2.0 * (H(1., 0.) - H(-1., 0.)) + b + d - a - c, 2.0 * (H(0., 1.) - H(0., -1.)) + c + d - a - b) * ${(0.125 * WAVES.size * WAVES.bend).toFixed(4)} / vec2(uAspect, 1.0), 0.0, 1.0);
  }`;
export function createWaves(renderer) {
  let wave = [rt(), rt()];
  const shift = rt(), quad = new FullScreenQuad(), u = {
    tWave: { value: null }, uTexel: { value: new Vector2() }, uA: { value: new Vector2() }, uB: { value: new Vector2() }, uAspect: { value: 1 },
    uK: { value: (WAVES.speed * WAVES.size) ** 2 * WAVES.step }, uNu: { value: WAVES.spread * WAVES.size ** 2 * WAVES.step }, uDt: { value: WAVES.step },
    uDamp: { value: Math.exp(-WAVES.damp * WAVES.step / 2) }, uPower: { value: 0 }
  };
  const mat = frag => new ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: frag, depthTest: false, depthWrite: false });
  const stepMat = mat(STEP), slopeMat = mat(SLOPE), brush = new Vector2(), aim = new Vector2(), from = new Vector2(), next = new Vector2();
  const run = (material, to) => { u.tWave.value = wave[0].texture; quad.material = material; renderer.setRenderTarget(to); quad.render(renderer); };
  let owed = 0, calm = 0, path = 0, on = false;
  const waves = {
    shift: { value: shift.texture }, still: true, materials: [stepMat, slopeMat],
    resize(w, h) {
      const sh = WAVES.size, sw = Math.max(8, Math.round(w * sh / h));
      [...wave, shift].forEach(t => t.setSize(sw, sh));
      u.uTexel.value.set(1 / sw, 1 / sh); u.uAspect.value = w / h;
      waves.clear();
    },
    clear() {
      [...wave, shift].forEach(t => { renderer.setRenderTarget(t); renderer.clear(); });   // výchozí barva mazání = 0
      renderer.setRenderTarget(null); waves.still = true; owed = 0; on = false;
    },
    // x, y = kurzor (0…1, y nahoru) nebo null (kurzor mimo scénu)
    update(dt, x, y) {
      if (x == null) on = false;
      else {
        next.set(x * u.uAspect.value, y);
        if (!on) { brush.copy(next); aim.copy(next); on = true; }                             // nový vstup nezačne skokem
        else if (next.distanceToSquared(aim) > 1e-8) { calm = 0; waves.still = false; }
      }
      if (waves.still) return;
      if ((calm += dt) > WAVES.rest) return waves.clear();
      owed += dt; const n = Math.floor(owed / WAVES.step); owed -= n * WAVES.step;
      from.copy(aim); if (on) aim.copy(next);
      for (let i = 1; i <= n; i++) {
        u.uPower.value = 0;
        if (on) {
          u.uA.value.copy(brush);
          brush.lerp(u.uB.value.lerpVectors(from, aim, i / n), 1 - Math.exp(-WAVES.follow * WAVES.step));
          u.uB.value.copy(brush);
          const len = brush.distanceTo(u.uA.value), v = Math.min(1, len / WAVES.step / WAVES.fast);
          if (len > 1e-5) u.uPower.value = v * v * (3 - 2 * v) * (1 + WAVES.vary * Math.sin((path += len) * 13 + 2 * Math.sin(path * 5)));
        }
        run(stepMat, wave[1]); wave.reverse();
      }
      run(slopeMat, shift); renderer.setRenderTarget(null);
    }
  };
  return waves;
}

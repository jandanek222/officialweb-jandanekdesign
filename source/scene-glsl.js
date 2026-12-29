/* Sdílený GLSL – led pro vodu pod ledem ve službách (fall-scene.entry.js; hero s ledem je od 27. 12. 2026 jen v záloze) a tónování pro obě scény:
   stejné desky, praskliny a čirá / matná místa ledu nad hladinou i pod ní a stejné tónování (Filmic z Blenderu). */
export const NOISE = /* glsl */`
vec4 hash42(vec2 p) { vec4 q = fract(vec4(p.xyxy) * vec4(0.1031, 0.1030, 0.0973, 0.1099)); q += dot(q, q.wzxy + 33.33); return fract((q.xxyz + q.yzzw) * q.zywx); }
float hash12(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + 1.0), f.x), f.y);
}`;
// Led v souřadnicích ledu (Blender, m): zpracování scény hero, živé zrcadlení loga a led zespodu ve vodě (potřebuje NOISE).
export const ICE_GLSL = /* glsl */`
float iceGloss(vec2 p) {          // 1 = lesklý hladký led, 0 = matný (námraza, zakalený povrch)
  float a = vnoise(p * vec2(0.09, 0.22) + 0.8 * vec2(vnoise(p * 0.05), vnoise(p * 0.05 + 4.1)));
  return smoothstep(0.36, 0.62, 0.75 * a + 0.25 * vnoise(p * vec2(0.35, 0.8) + 9.0));
}
vec3 iceCells(vec2 p) {           // x: vzdálenost k hraně desky (v jednotkách buňky), yz: náhoda desky (Voroného hrany, Quílez)
  vec2 i = floor(p), f = fract(p), mr = vec2(0.0), mi = vec2(0.0); float md = 8.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y)), r = g + hash42(i + g).xy - f; float d = dot(r, r);
    if (d < md) { md = d; mr = r; mi = i + g; }
  }
  md = 8.0;
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
    vec2 g = vec2(float(x), float(y)), r = g + hash42(i + g).xy - f;
    if (dot(mr - r, mr - r) > 1e-5) md = min(md, dot(0.5 * (mr + r), normalize(r - mr)));
  }
  return vec3(md, hash42(mi + 17.0).zw);
}`;
// Filmic (vzhled a expozice LOOK z bl-sunrise.py) jako 3D LUT z Blenderu, řádek = B·N + G, sloupec = R; vstup lineárně jako render
export const LUT_GLSL = /* glsl */`
uniform sampler2D tLut; uniform vec2 uLutRange; uniform float uLutN;
vec3 lut(vec3 c) {
  vec3 t = clamp((log2(max(c, 1e-9) / 0.18) - uLutRange.x) / (uLutRange.y - uLutRange.x), 0.0, 1.0) * (uLutN - 1.0);
  float b = min(floor(t.b), uLutN - 2.0);
  vec2 a = vec2((t.r + 0.5) / uLutN, (b * uLutN + t.g + 0.5) / (uLutN * uLutN));
  return mix(texture(tLut, a).rgb, texture(tLut, a + vec2(0.0, 1.0 / uLutN)).rgb, t.b - b);
}`;

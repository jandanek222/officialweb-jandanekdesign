/* DANĚK — 3D scény homepage (three.js), sestaveno ze source/*-scene.entry.js. */
import{O as s}from"./scene-three-7JOLAEH5.js";var h=`
vec4 hash42(vec2 p) { vec4 q = fract(vec4(p.xyxy) * vec4(0.1031, 0.1030, 0.0973, 0.1099)); q += dot(q, q.wzxy + 33.33); return fract((q.xxyz + q.yzzw) * q.zywx); }
float hash12(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + 1.0), f.x), f.y);
}`,y=`
float iceGloss(vec2 p) {          // 1 = leskl\xFD hladk\xFD led, 0 = matn\xFD (n\xE1mraza, zakalen\xFD povrch)
  float a = vnoise(p * vec2(0.09, 0.22) + 0.8 * vec2(vnoise(p * 0.05), vnoise(p * 0.05 + 4.1)));
  return smoothstep(0.36, 0.62, 0.75 * a + 0.25 * vnoise(p * vec2(0.35, 0.8) + 9.0));
}
vec3 iceCells(vec2 p) {           // x: vzd\xE1lenost k hran\u011B desky (v jednotk\xE1ch bu\u0148ky), yz: n\xE1hoda desky (Voron\xE9ho hrany, Qu\xEDlez)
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
}`,L=`
uniform sampler2D tLut; uniform vec2 uLutRange; uniform float uLutN;
vec3 lut(vec3 c) {
  vec3 t = clamp((log2(max(c, 1e-9) / 0.18) - uLutRange.x) / (uLutRange.y - uLutRange.x), 0.0, 1.0) * (uLutN - 1.0);
  float b = min(floor(t.b), uLutN - 2.0);
  vec2 a = vec2((t.r + 0.5) / uLutN, (b * uLutN + t.g + 0.5) / (uLutN * uLutN));
  return mix(texture(tLut, a).rgb, texture(tLut, a + vec2(0.0, 1.0 / uLutN)).rgb, t.b - b);
}`;var m={curve:.45,freq:.85,damping:1};function q(r){let n=new s,t=new s,o=new s,a=m.curve,p=e=>(e=Math.max(-1,Math.min(1,e)),e*(1-a+a*e*e)),l=e=>n.set(p(e.clientX/window.innerWidth*2-1),p(1-e.clientY/window.innerHeight*2));window.addEventListener("pointermove",e=>{e.pointerType==="mouse"&&l(e)},{passive:!0}),document.documentElement.addEventListener("mouseleave",()=>n.set(0,0));let c=null;r.addEventListener("pointerdown",e=>{e.pointerType!=="mouse"&&c===null&&(c=e.pointerId)},{passive:!0}),r.addEventListener("pointermove",e=>{e.pointerId===c&&l(e)},{passive:!0});for(let e of["pointerup","pointercancel"])r.addEventListener(e,i=>{i.pointerId===c&&(c=null,n.set(0,0))},{passive:!0});return{cam:t,step(e){let i=2*Math.PI*m.freq,v=m.damping,f=Math.ceil(e/.008),u=f?e/f:0;for(let x=0;x<f;x++)o.x+=(i*i*(n.x-t.x)-2*v*i*o.x)*u,o.y+=(i*i*(n.y-t.y)-2*v*i*o.y)*u,t.x+=o.x*u,t.y+=o.y*u;return t},reset(){return t.set(0,0),o.set(0,0),t}}}var d=()=>new Promise(r=>{let n=setTimeout(r,100);requestAnimationFrame(()=>{clearTimeout(n),r()})});function N(r,n=()=>!1){let t=[];return async(o=1)=>{t.push(r.fenceSync(r.SYNC_GPU_COMMANDS_COMPLETE,0)),r.flush();let a=0;do for(await d();t.length&&(!t[0]||r.getSyncParameter(t[0],r.SYNC_STATUS)!==r.UNSIGNALED);)r.deleteSync(t.shift());while(t.length>o&&!n()&&++a<300)}}export{h as a,y as b,L as c,q as d,d as e,N as f};

/* DANĚK — 3D scény homepage (three.js), sestaveno ze source/*-scene.entry.js. */
import{O as d}from"./scene-three-7JOLAEH5.js";var q=`
vec4 hash42(vec2 p) { vec4 q = fract(vec4(p.xyxy) * vec4(0.1031, 0.1030, 0.0973, 0.1099)); q += dot(q, q.wzxy + 33.33); return fract((q.xxyz + q.yzzw) * q.zywx); }
float hash12(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + 1.0), f.x), f.y);
}`,z=`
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
}`,N=`
uniform sampler2D tLut; uniform vec2 uLutRange; uniform float uLutN;
vec3 lut(vec3 c) {
  vec3 t = clamp((log2(max(c, 1e-9) / 0.18) - uLutRange.x) / (uLutRange.y - uLutRange.x), 0.0, 1.0) * (uLutN - 1.0);
  float b = min(floor(t.b), uLutN - 2.0);
  vec2 a = vec2((t.r + 0.5) / uLutN, (b * uLutN + t.g + 0.5) / (uLutN * uLutN));
  return mix(texture(tLut, a).rgb, texture(tLut, a + vec2(0.0, 1.0 / uLutN)).rgb, t.b - b);
}`;var y={curve:.45,freq:.85,damping:1},w=140;function S(r){let o=new d,t=new d,i=new d,l=y.curve,v=e=>(e=Math.max(-1,Math.min(1,e)),e*(1-l+l*e*e)),f=e=>o.set(v(e.clientX/window.innerWidth*2-1),v(1-e.clientY/window.innerHeight*2));window.addEventListener("pointermove",e=>{e.pointerType==="mouse"&&f(e)},{passive:!0}),document.documentElement.addEventListener("mouseleave",()=>o.set(0,0));let c=null,p=0,x=0,a=!1,s=0;return r.addEventListener("pointerdown",e=>{e.pointerType==="mouse"||c!==null||e.target.closest?.("a, button")||(c=e.pointerId,p=e.clientX,x=e.clientY,a=!1,s=setTimeout(()=>{a=!0,f(e)},w))},{passive:!0}),r.addEventListener("pointermove",e=>{if(e.pointerId!==c)return;let n=Math.abs(e.clientX-p),u=Math.abs(e.clientY-x);!a&&u>8&&u>=n&&clearTimeout(s),(a||(a=n>10&&n>u))&&(clearTimeout(s),f(e))},{passive:!0}),window.addEventListener("pointerup",e=>{e.pointerId===c&&(c=null,clearTimeout(s),(a||Math.hypot(e.clientX-p,e.clientY-x)<10)&&f(e))},{passive:!0}),window.addEventListener("pointercancel",e=>{e.pointerId===c&&(c=null,clearTimeout(s),a&&o.copy(t))},{passive:!0}),{cam:t,step(e){let n=2*Math.PI*y.freq,u=y.damping,h=Math.ceil(e/.008),m=h?e/h:0;for(let L=0;L<h;L++)i.x+=(n*n*(o.x-t.x)-2*u*n*i.x)*m,i.y+=(n*n*(o.y-t.y)-2*u*n*i.y)*m,t.x+=i.x*m,t.y+=i.y*m;return t},reset(){return t.set(0,0),i.set(0,0),t}}}var g=()=>new Promise(r=>{let o=setTimeout(r,100);requestAnimationFrame(()=>{clearTimeout(o),r()})});function M(r,o=()=>!1){let t=[];return async(i=1)=>{t.push(r.fenceSync(r.SYNC_GPU_COMMANDS_COMPLETE,0)),r.flush();let l=0;do for(await g();t.length&&(!t[0]||r.getSyncParameter(t[0],r.SYNC_STATUS)!==r.UNSIGNALED);)r.deleteSync(t.shift());while(t.length>i&&!o()&&++l<300)}}export{q as a,z as b,N as c,S as d,g as e,M as f};

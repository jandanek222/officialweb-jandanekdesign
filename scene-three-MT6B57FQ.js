/* DANĚK — 3D scény homepage (three.js), sestaveno ze source/*-scene.entry.js. */
import{O as l}from"./scene-three-7JOLAEH5.js";var w=`
vec4 hash42(vec2 p) { vec4 q = fract(vec4(p.xyxy) * vec4(0.1031, 0.1030, 0.0973, 0.1099)); q += dot(q, q.wzxy + 33.33); return fract((q.xxyz + q.yzzw) * q.zywx); }
float hash12(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + 1.0), f.x), f.y);
}`,g=`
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
}`,q=`
uniform sampler2D tLut; uniform vec2 uLutRange; uniform float uLutN;
vec3 lut(vec3 c) {
  vec3 t = clamp((log2(max(c, 1e-9) / 0.18) - uLutRange.x) / (uLutRange.y - uLutRange.x), 0.0, 1.0) * (uLutN - 1.0);
  float b = min(floor(t.b), uLutN - 2.0);
  vec2 a = vec2((t.r + 0.5) / uLutN, (b * uLutN + t.g + 0.5) / (uLutN * uLutN));
  return mix(texture(tLut, a).rgb, texture(tLut, a + vec2(0.0, 1.0 / uLutN)).rgb, t.b - b);
}`;var p={curve:.45,freq:.85,damping:1};function S(n){let o=new l,t=new l,i=new l,s=p.curve,u=e=>(e=Math.max(-1,Math.min(1,e)),e*(1-s+s*e*e)),y=e=>o.set(u(e.clientX/window.innerWidth*2-1),u(1-e.clientY/window.innerHeight*2));window.addEventListener("pointermove",e=>{e.pointerType==="mouse"&&y(e)},{passive:!0}),document.documentElement.addEventListener("mouseleave",()=>o.set(0,0));let c=null,x=0,h=0,m=!1;n.addEventListener("pointerdown",e=>{e.pointerType==="mouse"||c!==null||(c=e.pointerId,x=e.clientX,h=e.clientY,m=!1)},{passive:!0}),n.addEventListener("pointermove",e=>{if(e.pointerId!==c)return;let r=e.clientX-x,a=e.clientY-h;m||(m=Math.abs(r)>10&&Math.abs(r)>Math.abs(a)),m&&o.set(u(r*2/window.innerWidth),u(-a*2/window.innerHeight))},{passive:!0});for(let e of["pointerup","pointercancel"])n.addEventListener(e,r=>{r.pointerId===c&&(c=null,o.set(0,0))},{passive:!0});return{cam:t,step(e){let r=2*Math.PI*p.freq,a=p.damping,d=Math.ceil(e/.008),f=d?e/d:0;for(let v=0;v<d;v++)i.x+=(r*r*(o.x-t.x)-2*a*r*i.x)*f,i.y+=(r*r*(o.y-t.y)-2*a*r*i.y)*f,t.x+=i.x*f,t.y+=i.y*f;return t},reset(){return t.set(0,0),i.set(0,0),t}}}var L=()=>new Promise(n=>{let o=setTimeout(n,100);requestAnimationFrame(()=>{clearTimeout(o),n()})});function E(n,o=()=>!1){let t=[];return async(i=1)=>{t.push(n.fenceSync(n.SYNC_GPU_COMMANDS_COMPLETE,0)),n.flush();let s=0;do for(await L();t.length&&(!t[0]||n.getSyncParameter(t[0],n.SYNC_STATUS)!==n.UNSIGNALED);)n.deleteSync(t.shift());while(t.length>i&&!o()&&++s<300)}}export{w as a,g as b,q as c,S as d,L as e,E as f};

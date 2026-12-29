/* DANĚK — 3D scény homepage (three.js), sestaveno ze source/*-scene.entry.js. */
import{c as oo,d as no,e as Qt,f as ro}from"./scene-three-MT6B57FQ.js";import{$ as Vt,A as Na,B as Le,Ba as Ja,C as ha,D as Va,J as Qa,Na as eo,O as B,P as _t,Q as T,S as Ha,T as re,U as Nt,Ua as to,V as ft,W as Xa,Ya as ao,ba as Ka,c as mt,ca as ht,f as Bt,fa as Ya,g as qa,h as Ot,i as dt,j as Ba,ka as Za,na as xt,pa as Ke,r as pt,s as Oa,t as _a,x as ne,ya as xa,z as Xe}from"./scene-three-7JOLAEH5.js";var C={layers:[{depth:[17,190],count:8200,px:[.9,2.6],fall:[.8,1.6],cover:[.3,.9],min:3.3,veil:.03},{depth:[2.8,17],count:2930,size:[.014,.055],fall:[.5,1.2],cover:[.55,1],min:2.9,veil:.2},{depth:[.8,2.6],count:38,size:[.009,.024],fall:[.6,1.1],cover:[.3,.6],min:2,veil:.6}],mobile:.7,wind:{base:.42,gust:2.1,every:[7,17],rise:[.7,1.9],hold:[.2,1.6],decay:[2.4,5],power:[.55,1],spread:4.2},eddies:[[4.6,.62],[1.5,.17]],flutter:[.012,.05],focus:22,aperture:.013,shutter:1/52,light:{cool:[.62,.92,1.5],env:6.5,dark:.15,logo:[1.2,9,12.5],warm:[.16,.34,.55],warmSigma:.42,limit:1.9},drift:{streams:28,grains:1100,mobile:.45,from:.2,rate:12,life:[1.8,4.6],length:[3,12],width:[.07,.3],speed:2.5,range:[4.6,52],slant:.1,meander:.75,height:.035,lift:.42,cover:.9}},gt=.25,yt=26,ge=([z,G])=>z+Math.random()*(G-z);var R=z=>z.toFixed(4);function io({add:z,material:G,mesh:S,uniforms:Ze,stones:pe,coarse:Je}){let ze=(()=>{let v=new Uint16Array(16384),s=9301,l=()=>((s=s*16807%2147483647)-1)/2147483646;for(let m=0;m<v.length;m++)v[m]=Ka.toHalfFloat(l()*2-1);let i=new xt(v,64,64,ha,Le);return i.wrapS=i.wrapT=pt,i.minFilter=i.magFilter=ne,i.needsUpdate=!0,i})(),Pe=(()=>{let l=new Uint8Array(131072),i=4711,m=()=>((i=i*16807%2147483647)-1)/2147483646;for(let _=0;_<8;_++){let J=Array.from({length:5+Math.floor(m()*5)},()=>{let A=m()*6.283,L=.46*Math.sqrt(m());return{x:L*Math.cos(A),y:.8*L*Math.sin(A),size:.2+.24*m(),turn:m()*1.047,flat:.5+.5*m(),lean:m()*3.14}});for(let A=0;A<64;A++)for(let L=0;L<64;L++){let X=(L+.5)/64*2-1,ce=(A+.5)/64*2-1,K=0;for(let ee of J){let et=X-ee.x,Re=ce-ee.y,tt=Math.cos(ee.lean),at=Math.sin(ee.lean),Ct=et*tt+Re*at,Tt=(Re*tt-et*at)/ee.flat,W=Math.hypot(Ct,Tt)/ee.size;if(W>1.3)continue;let qe=Math.atan2(Tt,Ct)+ee.turn,Be=Math.abs(((qe/1.0472+.5)%1+1)%1-.5)*1.0472*W;K+=Math.exp(-((Be/.17)**2))*Math.max(0,1-W)**.6+.8*Math.exp(-((W/.42)**2))}let At=1-Math.min(1,Math.max(0,(Math.hypot(X,ce)-.78)/.18)),Fe=((Math.floor(_/4)*64+A)*256+_%4*64+L)*4;l[Fe]=255*At*(1-Math.exp(-1.5*K)),l[Fe+1]=255*Math.min(1,.45+.35*K),l[Fe+3]=255}}let r=new xt(l,256,128,ha,Na);return r.wrapS=r.wrapT=Oa,r.generateMipmaps=!0,r.minFilter=Xe,r.magFilter=ne,r.needsUpdate=!0,r})(),k=C.drift,Z=C.wind,fe=C.light,w=Math.max(1,pe.length),he=Math.round(k.streams*(Je?k.mobile:1)),$={...Ze,tFlow:{value:ze},tFlake:{value:Pe},uTime:{value:0},uWind:{value:Array.from({length:yt},()=>new B)},uDense:{value:1},uDrift:{value:k.cover},uCool:{value:new T(...fe.cool)},uLogoC:{value:new T(...fe.logo)},uEnv:{value:new T(fe.env,fe.dark,fe.limit)},uShutter:{value:C.shutter},uFocal:{value:1},uWin:{value:new re(-.5,-.5,1,1)},uStones:{value:pe.length?pe:[new re(0,-1e6,.1,0)]},uStreamA:{value:Array.from({length:he},()=>new re(0,0,-1e4,1))},uStreamB:{value:Array.from({length:he},()=>new re(1,.1,0,0))},uStreamC:{value:new Array(he).fill(0)}},bt=`
    uniform sampler2D tFlow, tPaint;
    uniform float uTime, uFocal, uShutter; uniform vec2 uWind[${yt}], uCamT, uCamR; uniform vec4 uWin;
    uniform vec3 uRight, uUp, uFwd, uC0, uLogoA, uLogoB, uWarm, uSun, uCool, uLogoC, uEnv;
    vec4 cellAt(ivec2 i) { return texelFetch(tFlow, i & 63, 0); }
    vec4 flow(vec2 p) {                  // hladk\xFD \u0161um \u22121\u20261, p v bu\u0148k\xE1ch; prolnut\xED po\u010D\xEDtan\xE9 p\u0159esn\u011B (textura m\xEDch\xE1 jen v 256 kroc\xEDch \u2013 cukalo by)
      vec2 i = floor(p), f = p - i; f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); ivec2 c = ivec2(i);
      return mix(mix(cellAt(c), cellAt(c + ivec2(1, 0)), f.x), mix(cellAt(c + ivec2(0, 1)), cellAt(c + 1), f.x), f.y);
    }
    vec2 windAt(float ago) {             // (posun v\u011Btru m, s\xEDla poryvu 0\u20131) p\u0159ed ago sekundami
      float x = clamp(ago / ${R(gt)}, 0.0, ${R(yt-1.001)}); int i = int(x);
      return mix(uWind[i], uWind[i + 1], x - float(i));
    }
    // Sv\u011Btlo dopadaj\xEDc\xED na sn\xEDh v bod\u011B p: barva m\xEDsta v z\xE1b\u011Bru (rozmazan\xE1), studen\xE1 obloha, logo a sv\u011Btl\xE9 nebe vpravo
    vec3 snowLight(vec3 p, float dark) {
      vec2 at = viewToIpx((uView0 * vec4(p, 1.0)).xyz), q = vec2(at.x / uImage.x, 1.0 - at.y / uImage.y);   // obraz sc\xE9ny je vykreslen\xFD zdola nahoru
      vec3 env = textureLod(tPaint, q, 5.0).rgb, spot = textureLod(tPaint, q, 3.0).rgb;
      vec3 c = (uEnv.x * env + uCool) * mix(dark, 1.0, smoothstep(0.002, 0.035, dot(spot, vec3(0.2126, 0.7152, 0.0722))));   // ve st\xEDnu sn\xEDh skoro miz\xED
      vec2 d = (at - uSun.xy) / uSun.z;
      c += uWarm * exp(-0.5 * dot(d, d));
      vec3 ld = uLogoB - uLogoA, lp = uLogoA + clamp(dot(p - uLogoA, ld) / dot(ld, ld), 0.0, 1.0) * ld - p;
      c += uK * uLogoC / (dot(lp, lp) + 1.6);
      float m = max(c.r, max(c.g, c.b)), h = 0.5 * uEnv.z;
      return m > h ? c * (h + (m - h) / (1.0 + (m - h) / h)) / m : c;                      // m\u011Bkk\xFD strop
    }`,ie={transparent:!1,depthTest:!0,depthWrite:!1,side:mt,blending:Bt,blendSrc:Ot,blendDst:dt,blendSrcAlpha:qa,blendDstAlpha:dt},Mt=()=>{let n=new to;return n.setAttribute("position",new ht(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3)),n.setIndex([0,1,2,0,2,3]),n},St=7,b=()=>((St=St*16807%2147483647)-1)/2147483646,Yt=()=>Math.sqrt(-2*Math.log(1-b()))*Math.cos(6.2832*b()),Q=Je?C.mobile:1,I=Mt();{let n=[];C.layers.forEach((i,m)=>{let[r,_]=i.depth,J=Math.round(i.count*(m===2?1:Q));for(let A=0;A<J;A++){let L=i.px?r*(_/r)**b():Math.cbrt(r**3+b()*(_**3-r**3))*.55+(r+b()*(_-r))*.45,X=b()**2.2,ce=i.px?(i.px[0]+X*(i.px[1]-i.px[0]))*L/1860:i.size[0]+X*(i.size[1]-i.size[0]),K=(i.fall[0]+(.55*X+.45*b())*(i.fall[1]-i.fall[0]))*(i.px?1+L/160:1);n.push([b(),b(),L,m,ce,K,1.05-.35*X+.12*(b()-.5),i.cover[0]+b()**1.6*(i.cover[1]-i.cover[0]),b(),b(),b()*2-1,b()])}});let v=new Float32Array(n.length*4),s=new Float32Array(n.length*4),l=new Float32Array(n.length*4);n.forEach((i,m)=>{v.set(i.slice(0,4),4*m),s.set(i.slice(4,8),4*m),l.set(i.slice(8,12),4*m)}),I.setAttribute("aPos",new Ke(v,4)),I.setAttribute("aFlake",new Ke(s,4)),I.setAttribute("aRnd",new Ke(l,4)),I.instanceCount=n.length}let[[Ue,Ee],[be,Zt]]=C.eddies,le=z(S(I,G(bt+`
    attribute vec4 aPos, aFlake, aRnd; uniform float uDense;
    varying vec2 vQ; varying vec4 vShape, vCol; varying vec3 vTurn;
    float z;
    // v\xFDchylka z v\xEDru v m\xEDst\u011B P (m; sousedn\xED vlo\u010Dky se st\xE1\u010Dej\xED spolu) + vlastn\xED t\u0159epot\xE1n\xED vlo\u010Dky, \u010Das t, s\xEDla poryvu g
    vec2 stray(vec2 P, float S, float t, float g) {
      vec2 a = (P - vec2(0.72 * S, 0.0)) / ${R(Ue)} + z * vec2(0.23, 0.41) + vec2(0.0, 0.03 * t);
      vec2 b = (P - vec2(0.85 * S, 0.0)) / ${R(be)} + z * vec2(0.71, 0.53) + vec2(0.11, -0.17) * t;
      float near = min(1.0, z / 7.0);                                           // u kamery prolet\xED d\u0159\xEDv, ne\u017E ji v\xEDr stihne sto\u010Dit
      vec2 own = flow(vec2(t * (0.9 + 1.7 * aRnd.w) + 64.0 * aRnd.x, 64.0 * aRnd.y)).xy;
      return near * (${R(Ee)} * (1.0 + 0.9 * g) * flow(a).xy + ${R(Zt)} * (1.0 + 1.6 * g) * flow(b).zw) + mix(${R(C.flutter[0])}, ${R(C.flutter[1])}, aRnd.y) * own * min(1.0, z / 2.5);
    }
    void main() {
      z = aPos.z;
      float t = uTime, late = ${R(Z.spread)} * (0.5 + 0.5 * flow(64.0 * aPos.xy * vec2(0.06, 0.03) + 3.7 * aPos.w).x);   // poryv doraz\xED v\u0161ude jindy
      vec2 w = windAt(late), w1 = windAt(late + uShutter);
      vec2 S = vec2(w.x, w1.x) * aFlake.z;
      // cel\xFD z\xE1b\u011Br dokola: okraj nav\xEDc = nejv\u011Bt\u0161\xED v\xFDchylka z v\u011Btru, tak\u017Ee se vlo\u010Dka vrac\xED mimo obraz a poka\u017Ed\xE9 jinde. Okno se nem\u011Bn\xED
      // s velikost\xED str\xE1nky \u2013 jinak by po skryt\xED adresn\xEDho \u0159\xE1dku na telefonu v\u0161echny vlo\u010Dky p\u0159esko\u010Dily jinam.
      float M = 0.03 + 1.4 * min(1.0, z / 7.0) / z;
      vec2 cam = uCamT / z + uCamR, span = vec2(uFrustum.y - uFrustum.x, uFrustum.w - uFrustum.z) + 2.0 * M, win = uFrustum.xz - M + cam;
      float vy = aPos.y * span.y - aFlake.y * t * uUp.z / z - win.y, lap = floor(vy / span.y);
      vec2 s = win + vec2(mod(fract(aPos.x + 0.618034 * lap) * span.x + S.x / z - win.x, span.x), vy - lap * span.y);
      vQ = vec2(0.0); vShape = vCol = vec4(0.0); vTurn = vec3(0.0); gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      if (any(greaterThan(abs(s - cam - uWin.xy - 0.5 * uWin.zw), 0.5 * uWin.zw + M))) return;   // mimo viditeln\xFD v\xFD\u0159ez
      vec2 P = s * z, back = P - vec2(S.x - S.y, -aFlake.y * uShutter);          // kde je (m doprava, nahoru od osy) a kde byla na za\u010D\xE1tku expozice
      vec2 p1 = P + stray(P, w.x, t, w.y), p0 = back + stray(back, w1.x, t - uShutter, w1.y);
      vec3 p = uC0 + uFwd * z + uRight * p1.x + uUp * p1.y;
      // velikost (px): skute\u010Dn\xE1, rozost\u0159en\xED mimo ostrou rovinu, nejm\xE9n\u011B min px (men\u0161\xED z\u016Fstane jen slab\u0161\xED)
      float px = aFlake.x * uFocal / z, coc = ${R(C.aperture)} * uFocal * abs(1.0 / z - ${R(1/C.focus)});
      float least = z > ${R(C.layers[1].depth[1])} ? ${R(C.layers[0].min)} : ${R(C.layers[1].min)}, d = max(sqrt(px * px + coc * coc), least);
      vec2 blur = (p1 - p0) / z * uFocal; float lb = length(blur); vec2 e = lb > 0.02 ? blur / lb : vec2(0.0, -1.0);
      vec2 q = position.xy * vec2(0.5 * (d + lb) + 0.8, 0.5 * d + 0.8);
      vec2 off = q.x * e + q.y * vec2(-e.y, e.x);
      // p\u0159evracen\xED: vlo\u010Dka se kol\xE9b\xE1 a ot\xE1\u010D\xED nepravideln\u011B, z hrany je ten\u010D\xED
      vec4 r = flow(vec2(0.35 * t * (0.5 + aRnd.w) + 64.0 * aRnd.w, 64.0 * aRnd.x + 0.5));
      float spin = 6.2832 * aRnd.x + aRnd.z * (1.1 * t + 2.6 * r.x) + atan(e.y, e.x), tilt = mix(0.38, 1.0, abs(sin(6.2832 * aRnd.y + (0.5 + 1.1 * aRnd.w) * t + 2.2 * r.y)));
      vQ = q; vShape = vec4(0.5 * d, 0.5 * lb, floor(aRnd.w * 7.999), coc / (px + coc + 1e-4)); vTurn = vec3(cos(spin), sin(spin), tilt);
      // hustota se m\u011Bn\xED: z\xE1voje un\xE1\u0161en\xE9 v\u011Btrem i celkov\u011B v \u010Dase
      float veil = 0.5 + 0.5 * flow((vec2(P.x - 0.9 * w.x, P.y) / (4.0 + 0.28 * z)) + z * vec2(0.013, 0.37)).z;
      float a = aFlake.w * mix(z > ${R(C.layers[1].depth[1])} ? ${R(C.layers[0].veil)} : ${R(C.layers[1].veil)}, 1.0, smoothstep(0.3, 0.8, veil * uDense)) * mix(0.6, 1.0, tilt);
      a *= min(px * px / (d * d), 1.0) * d / (d + lb); if (a <= 0.0) return;
      vCol = vec4(snowLight(p, uEnv.y) * (0.82 + 0.36 * aRnd.y), a);
      gl_Position = projectionMatrix * viewMatrix * vec4(p + (uRight * off.x + uUp * off.y) / uFocal * z, 1.0);
    }`,`
    uniform sampler2D tFlake;
    varying vec2 vQ; varying vec4 vShape, vCol; varying vec3 vTurn;
    void main() {
      float f = 0.0, thick = 1.0;
      if (vShape.x > 1.4) {                                                             // od ~3 px je vid\u011Bt nepravideln\xFD tvar
        float id = floor(vShape.z + 0.5); vec2 cell = vec2(mod(id, 4.0), floor(id / 4.0));
        float lod = min(clamp(log2(32.0 / vShape.x) + 0.3, 0.0, 4.0) + 2.4 * vShape.w, 4.6), g = 0.0;
        for (int i = -2; i <= 2; i++) {                                                 // rozmaz\xE1n\xED pohybem: vlo\u010Dka se\u010Dten\xE1 pod\xE9l dr\xE1hy
          vec2 q = vec2(vQ.x - 0.5 * float(i) * vShape.y, vQ.y) / vShape.x;
          vec2 u = vec2(vTurn.x * q.x - vTurn.y * q.y, (vTurn.y * q.x + vTurn.x * q.y) / vTurn.z);
          vec4 s = textureLod(tFlake, (cell + clamp(0.5 + 0.5 * u, 0.02, 0.98)) / vec2(4.0, 2.0), lod);
          float disc = 1.0 - smoothstep(0.35, 1.0, length(q));                           // rozost\u0159en\xE1 = m\u011Bkk\xFD kotou\u010D
          f += 0.2 * mix(s.r * step(max(abs(u.x), abs(u.y)), 1.0), disc, 0.75 * vShape.w); g += 0.2 * s.g;
        }
        f *= 1.0 + vShape.y / vShape.x; thick = mix(0.8 + 0.4 * g, 1.0, vShape.w);         // vCol.a u\u017E po\u010D\xEDt\xE1 s del\u0161\xED stopou
      } else {
        float x = max(abs(vQ.x) - 0.6 * vShape.y, 0.0) / (vShape.x + 0.4 * vShape.y); f = 1.0 - smoothstep(0.1, 1.0, length(vec2(x, vQ.y / vShape.x)));
      }
      float a = min(f * vCol.a, 1.0);
      gl_FragColor = vec4(vCol.rgb * thick * a, a);
    }`,$,ie)),50),ae=Mt();{let n=he*k.grains,v=new Float32Array(n*4),s=new Float32Array(n*4);for(let l=0;l<n;l++)v.set([l%he,b(),Math.max(-2.6,Math.min(2.6,Yt())),-Math.log(1-.98*b())],4*l),s.set([b(),b(),b(),b()],4*l);ae.setAttribute("aGrain",new Ke(v,4)),ae.setAttribute("aRnd",new Ke(s,4)),ae.instanceCount=n}let Me=z(S(ae,G(bt+`
    attribute vec4 aGrain, aRnd;
    uniform vec4 uStreamA[NS], uStreamB[NS], uStones[NST]; uniform float uStreamC[NS], uDrift; uniform sampler2D tGround; uniform vec4 uGround; const vec2 groundSize = vec2(145.0, 117.0);
    varying vec2 vQ; varying vec4 vCol; varying vec2 vShape;
    vec4 A, B; float born, wake, stop, along, above;                                        // above: v\xFD\u0161ka zrnka nad sn\u011Bhem
    // zrnko proudu p\u0159ed ago sekundami (sv\u011Bt, m)
    vec3 grain(float ago) {
      vec2 w = windAt(ago); float run = ${R(k.speed)} * (w.x - born), t = uTime - ago;
      along = fract(aGrain.y + (aRnd.x - 0.35) * 0.8 * run / B.x);                        // zrnka proudem proch\xE1zej\xED r\u016Fzn\u011B rychle
      vec2 p = vec2(A.x + 0.82 * run + (along - 0.5) * B.x, A.y);
      p.y += ${R(k.slant)} * (p.x - A.x) * (0.4 + B.w);
      // had: proud se vine podle nerovnost\xED proud\u011Bn\xED nad ledem
      vec2 u = vec2(p.x * 0.16, p.y * 0.21 + 0.12 * t);
      p.y += ${R(k.meander)} * (flow(u).x + 0.45 * flow(u * 2.9 + 7.3).y) * min(1.0, p.y / 14.0) + B.y * aGrain.z * (0.45 + 0.55 * (0.5 + 0.5 * flow(vec2(p.x * 0.5 - 0.2 * t, B.w * 60.0)).z));
      float gust = smoothstep(0.1, 0.7, w.y);
      // m\xEDsty ho v\xEDtr zvedne a rozpt\xFDl\xED
      float up = smoothstep(0.25, 0.85, flow(vec2(p.x * 0.34 - 0.5 * t, p.y * 0.3 + 40.0 * B.w)).w) * gust;
      float h = aGrain.w * (${R(k.height)} + ${R(k.lift)} * up * aRnd.w * aRnd.w);
      h += 0.05 * aRnd.z * abs(flow(vec2(3.1 * t + 64.0 * aRnd.x, 64.0 * aRnd.z)).x);      // poskoky zrnka
      // obt\xE9k\xE1n\xED kamen\u016F: proudnice kolem v\xE1lce, p\u0159ed kamenem nahoru, za n\xEDm z\xE1v\u011Bt\u0159\xED s drobn\xFDmi v\xEDry
      wake = stop = 0.0;
      for (int i = 0; i < NST; i++) {
        vec4 s = uStones[i]; vec2 d = p - s.xy; float r2 = s.z * s.z;
        if (abs(d.x) > 7.0 * s.z || abs(d.y) > 3.0 * s.z) continue;
        float y0 = d.y + 0.02 * s.z, y = y0;
        // proud m\xED\u0159\xEDc\xED p\u0159\xEDmo doprost\u0159ed se o k\xE1men rozbije \u2013 jinak by zrnka let\u011Bla skrz
        stop = max(stop, (1.0 - smoothstep(0.12, 0.3, abs(y0) / s.z)) * smoothstep(-1.05, -0.7, d.x / s.z) * (1.0 - smoothstep(3.0, 6.5, d.x / s.z)));
        for (int k = 0; k < 4; k++) y = y0 + y * r2 / max(d.x * d.x + y * y, r2);
        // odklon i nadzvednut\xED vyzn\xEDvaj\xED plynule \u2013 na hranici vlivu kamene zrnko neposko\u010D\xED
        p.y += (s.y + y - p.y) * (1.0 - smoothstep(1.6, 3.0, abs(d.y) / s.z)) * (1.0 - smoothstep(4.0, 7.0, abs(d.x) / s.z)); d = p - s.xy;
        float front = (1.0 - smoothstep(1.0, 2.4, length(d) / s.z)) * (1.0 - smoothstep(-0.4, 0.8, d.x / s.z));
        h += front * 0.22 * s.z * aRnd.w * aRnd.y;
        float lee = smoothstep(0.2, 1.1, d.x / s.z) * (1.0 - smoothstep(2.5, 6.5, d.x / s.z)) * (1.0 - smoothstep(0.7, 1.5, abs(d.y) / s.z));
        wake = max(wake, lee);
        vec4 c = flow(vec2(1.4 * t + 9.0 * aRnd.x, 1.1 * d.x / s.z + 23.0 * aRnd.z));
        p += lee * s.z * vec2(0.22, 0.3) * c.xy; h += lee * 0.2 * s.z * aRnd.w * (0.5 + 0.5 * c.z);
      }
      above = 0.008 + h; return vec3(p, above + textureLod(tGround, ((p - uGround.xy) / uGround.zw * (groundSize - 1.0) + 0.5) / groundSize, 0.0).r);   // kop\xEDruje ter\xE9n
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
      bool haze = aRnd.y > 0.93;                                                            // p\xE1r m\u011Bkk\xFDch \u0161mouh spoj\xED zrnka v polopr\u016Fhledn\xFD proud
      float px = haze ? 0.05 * uFocal / z : (0.0011 + 0.0021 * aRnd.x * aRnd.x) * uFocal / z, d = max(px, 1.15);
      if (haze) lb += 0.5 * uFocal / z;
      vec2 q = position.xy * vec2(0.5 * (d + lb) + 0.7, 0.5 * d + 0.7), off = q.x * e + q.y * vec2(-e.y, e.x);
      vQ = q; vShape = vec2(0.5 * d, 0.5 * lb);
      // s\xEDla: proud nab\u011Bhne a pozvolna zmiz\xED, ke konc\u016Fm \u0159\xEDdne, uvnit\u0159 nepravideln\xE9 chom\xE1\u010De; v\xFD\u0161 a v d\xE1lce slab\u0161\xED, v z\xE1v\u011Bt\u0159\xED \u0159\xEDdk\xFD
      float a = B.z * smoothstep(0.0, 0.2, age) * (1.0 - smoothstep(0.5, 1.0, age)) * pow(max(sin(3.14159 * along), 0.0), 0.8);
      a *= smoothstep(-0.35, 0.55, flow(vec2(along * B.x * 0.55 + 20.0 * B.w, aGrain.z * 0.7 + 0.5 * uTime)).y);
      a *= exp(-3.2 * above) * (1.0 - 0.72 * wake) * (1.0 - stop) * smoothstep(3.6, 6.5, p.y) * (1.0 - smoothstep(30.0, 60.0, p.y));
      a *= haze ? 0.075 : (0.12 + 0.88 * aRnd.w * aRnd.w * aRnd.w) * mix(1.0, 0.5, smoothstep(8.0, 34.0, p.y)) * d / (d + 0.12 * lb);
      if (a <= 0.0) return;
      vCol = vec4(snowLight(p, 0.45), min(uDrift * a, 0.9));
      gl_Position = projectionMatrix * viewMatrix * vec4(p + (uRight * off.x + uUp * off.y) / uFocal * z, 1.0);
    }`,`
    varying vec2 vQ; varying vec4 vCol; varying vec2 vShape;
    void main() {
      float x = max(abs(vQ.x) - vShape.y, 0.0), r = length(vec2(x, vQ.y)) / vShape.x, tail = 1.0 - smoothstep(0.35, 1.0, abs(vQ.x) / (vShape.y + vShape.x));
      float a = (1.0 - smoothstep(0.2, 1.0, r)) * tail * vCol.a;
      gl_FragColor = vec4(vCol.rgb * a, a);
    }`,$,{...ie,defines:{NST:w,NS:he}})),45),xe=Math.random()*1e3,H=n=>{let v=Math.sin(n*12.9898+xe)*43758.5453;return v-Math.floor(v)},ue=(n,v)=>{let s=Math.floor(n),l=n-s,i=l*l*(3-2*l),m=H(s+311.7*v),r=H(s+1+311.7*v);return 2*(m+(r-m)*i)-1},M=n=>(n=Math.min(1,Math.max(0,n)),n*n*(3-2*n)),oe=[],g=3.5+3*Math.random(),Ge=0,Se=-1,O=[],$e=0,ke=4;function De(n){let v=0;for(let s of oe){let l=n-s.at;v+=s.power*M(l/s.rise)*(1-M((l-s.rise-s.hold)/s.decay))}return Math.min(1,v)*(.8+.2*ue(1.3*n,4))}function kt(n,v){for(O.push([n,Ge,v]);O.length>2&&O[1][0]<n-gt*yt;)O.shift()}function Ft(n,v){let s=$.uStreamA.value.findIndex(r=>n-r.z>=r.w);if(s<0)return;let l=k.range[0]*(k.range[1]/k.range[0])**Math.random()**.85,i=ge(k.length)*(.6+l/40),m=$.uWin.value;$.uStreamA.value[s].set((m.x+m.z*Math.random())*l-.4*i-1.5+3*(Math.random()-.5),l,n,ge(k.life)),$.uStreamB.value[s].set(i,ge(k.width)*(.7+l/40),(.45+.55*Math.random())*(.5+.5*v),Math.random()),$.uStreamC.value[s]=Ge}function Rt(n,v){if($.uTime.value=v?0:n,v){$.uWind.value.forEach(r=>r.set(0,0)),Me.visible=!1;return}if(Se<0){for(let r=yt+1;r>0;r--)O.push([n-r*gt,-r*gt*Z.base,0]);Se=n}let s=Math.min(.12,Math.max(0,n-Se));if(Se=n,n>g){let r={at:n,power:ge(Z.power),rise:ge(Z.rise),hold:ge(Z.hold),decay:ge(Z.decay)};for(oe.push(r),g=n+r.rise+r.hold+ge(Z.every);oe.length>3;)oe.shift();Math.random()<.35&&oe.push({...r,at:n+r.rise+1.2*Math.random()+.6,power:.7*r.power})}let l=De(n),i=Z.base*(1+.5*ue(.09*n,1)+.28*ue(.37*n,2));Ge+=(i+Z.gust*l)*s,kt(n,l);let m=O.length-1;for($.uWind.value.forEach((r,_)=>{let J=n-_*gt;for(;m>0&&O[m][0]>J;)m--;let A=O[m],L=O[Math.min(m+1,O.length-1)],X=L[0]>A[0]?Math.min(1,Math.max(0,(J-A[0])/(L[0]-A[0]))):0;r.set(A[1]+(L[1]-A[1])*X,A[2]+(L[2]-A[2])*X)}),$.uDense.value=1+.32*ue(.045*n,5)+.12*ue(.17*n,6),$e=l>k.from?Math.min(3,$e+k.rate*(Je?k.mobile:1)*(l-k.from)*s):0;$e>=1;)$e--,Ft(n,l);Me.visible=ke-- >0||$.uStreamA.value.some(r=>n-r.z<r.w)}function Ie(n,v,s,l,i){$.uWin.value.set(n,v,s,l),$.uFocal.value=i}return{uniforms:$,update:Rt,layout:Ie}}var wt="images/homepage/hero/duna/homapage-hero-duna-",zt="?v=3",Po="images/homepage/hero/3d/homapage-hero-3d-lut.png?v=12",so={fine:42e5,coarse:16e5},Ht=140,lo=30,ye={frames:24,spread:1.6,rough:4,slow:36,lag:8,max:8e3},we={logo:{lift:.035,period:5.2,tilt:.4},digital:{rows:24,tick:[.03,.07],live:.5,jitter:.03,scan:{every:[1.2,2.8],length:.4,size:3,shift:.03},burst:{every:[1.6,3.8],steps:[5,8],step:[.02,.045],shift:.075,dim:.12}},neon:{breath:.14,periods:[4.7,7.3],drift:.2,sag:{every:[3.5,8],depth:[.25,.5],length:[.5,1.1]},surge:.15,ripple:.14,limit:[.45,1.2]}},We={scene:.07,snow:.02,time:[9,5],pad:[16,26]},je={decks:[250,310,380,470,580],cover:.49,soft:.17,wind:9,seed:[3.1,7.7]},Xt={shift:[.85,.64],turn:[.3,.2]},uo=`
#define ROWS ${we.digital.rows}
uniform vec2 uImage;
uniform vec4 uFrustum;   // tan: lev\xE1, prav\xE1, spodn\xED, horn\xED hrana z\xE1b\u011Bru
uniform vec4 uR;         // vykreslovan\xE1 plocha v ipx (x, y, \u0161, v)
uniform float uK;        // s\xEDla sv\u011Btla loga (\u017Eiv\xFD neon kolem 1)
uniform float uLife;     // \u010Das loga (s)
float ripple(float x) { return 1.0 + ${we.neon.ripple.toFixed(2)} * (0.6 * sin(1.1 * x - 1.7 * uLife) + 0.4 * sin(2.3 * x + 1.1 * uLife + 1.9)); }   // sv\u011Btlo b\u011B\u017E\xED po p\xEDsmenech; x (m od st\u0159edu loga)
uniform float uCut[ROWS]; // posun \u0159\xE1dk\u016F p\xEDsmen do strany (m) \u2013 digit\xE1ln\xED pohyb loga
uniform mat4 uView0;     // pohled p\u016Fvodn\xED kamery \u2013 v jej\xEDm z\xE1b\u011Bru jsou vype\u010Den\xE9 obrazy
vec3 decU(vec3 e, float m) { return m * pow(e, vec3(2.2)); }
vec2 viewToIpx(vec3 v) {
  vec2 t = v.xy / -v.z;
  return vec2((t.x - uFrustum.x) / (uFrustum.y - uFrustum.x), (uFrustum.w - t.y) / (uFrustum.w - uFrustum.z)) * uImage;
}
vec2 rtUv(vec2 ipx) { return vec2((ipx.x - uR.x) / uR.z, 1.0 - (ipx.y - uR.y) / uR.w); }
float inside(vec2 uv) { return step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0); }
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
`,Ye="varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",de=([z,G])=>z+Math.random()*(G-z),Uo=z=>fetch(z).then(G=>G.ok?G.blob():Promise.reject(new Error(z))).then(G=>createImageBitmap(G,{premultiplyAlpha:"none",colorSpaceConversion:"none"}));function Kt(z,G=!1){let S=new Ha(z);return S.colorSpace=Qa,S.flipY=!1,S.generateMipmaps=G,S.minFilter=G?Xe:ne,S.magFilter=ne,S.needsUpdate=!0,S}var co=z=>new ft().set(...z.flat());async function Oo({track:z,stage:G,scene:S,image:Ze,onReady:pe,onProgress:Je}){let ze=e=>{Je?.(e)},Pe=window.matchMedia("(hover: none), (pointer: coarse)"),k=window.matchMedia("(prefers-reduced-motion: reduce)"),Z=!Pe.matches&&Ze.offsetWidth*Math.min(window.devicePixelRatio||1,1.5)>1200?"2x":"1x",fe=(e,t)=>fetch(e).then(o=>o.ok?o[t]():Promise.reject(new Error(e))),w=await fe(wt+"meta.json"+zt,"json"),he=Z==="1x"&&window.devicePixelRatio>=2,$=[...w.layers,...w.heads].map(e=>wt+e.name+(he&&/^[b-g]$/.test(e.name)?"-2x":`-${Z}`)+".webp"+zt),bt=0,[ie,Mt,St,b,...Yt]=await Promise.all([fe(wt+"data.bin"+zt,"arrayBuffer"),...[Po,wt+"logo.webp"+zt,wt+"zare.webp"+zt,...$].map(Uo)].map((e,t,o)=>e.then(a=>(ze(.05+.3*++bt/o.length),a)))),[Q,I]=w.image,[Ue,Ee]=w.pad,[be,Zt]=w.frame,[le,ae,Me,xe]=w.camera.frustum,H=w.post,ue=e=>new re(...e),M=new ao({antialias:!1,alpha:!1,depth:!1,stencil:!1,powerPreference:"default"});if(!M.extensions.has("EXT_color_buffer_float")&&!M.extensions.has("EXT_color_buffer_half_float"))throw M.dispose(),new Error("bez HDR render target\u016F");M.autoClear=!1,M.debug.checkShaderErrors=!1;let oe=M.domElement;oe.className="hero-landscape__canvas",oe.setAttribute("aria-hidden","true");let g=new eo;co(w.camera.matrix).decompose(g.position,g.quaternion,g.scale),g.updateMatrixWorld(!0);let Ge=g.matrixWorldInverse,Se=Ge.clone(),O=g.position.clone(),$e=g.quaternion.clone(),ke=new T().setFromMatrixColumn(g.matrixWorld,0),De=new T().setFromMatrixColumn(g.matrixWorld,1),kt=new T().setFromMatrixColumn(g.matrixWorld,2).negate(),Ft=new T;function Rt(e,t=new B,o=Se){let a=Ft.copy(e).applyMatrix4(o);return t.set((a.x/-a.z-le)/(ae-le)*Q,(xe-a.y/-a.z)/(xe-Me)*I)}let Ie={lut:Kt(Mt),logo:Kt(St,!0),glow:Kt(b)},n=Yt.map(e=>{let t=Kt(e,!0);return t.wrapS=_a,t.onUpdate=()=>{e.close?.(),t.onUpdate=null},t}),v={uImage:{value:new B(Q,I)},uFrustum:{value:new re(le,ae,Me,xe)},uR:{value:new re(0,0,Q,I)},uK:{value:1},uLife:{value:0},uCut:{value:new Array(we.digital.rows).fill(0)},uView0:{value:Se}},s=(e,t,o={},a={})=>new Ja({uniforms:{...v,...o},vertexShader:uo+e,fragmentShader:uo+t,depthTest:!1,depthWrite:!1,...a}),l=(e=0,t=!1)=>new Nt(1,1,{type:Le,depthBuffer:t,stencilBuffer:!1,samples:e,minFilter:ne,magFilter:ne,generateMipmaps:!1});function i(e){let t=new Uint16Array(ie,e.pos,e.verts*3),o=new Float32Array(e.verts*3);for(let a=0;a<o.length;a++)o[a]=e.min[a%3]+t[a]/65535*e.size[a%3];return{pos:o,index:new Uint16Array(ie,e.idx,e.tris*3)}}function m(e,t){let o=new Ya;for(let[a,[u,c]]of Object.entries(e))o.setAttribute(a,new ht(u,c));return t&&o.setIndex(new ht(t,1)),o}let r=(e,t)=>{let o=new Za(e,t);return o.frustumCulled=!1,o},_=new Vt,J=(e,t)=>(e.renderOrder=t,_.add(e),e),A={side:mt,blending:Bt,blendSrc:Ot,blendDst:dt},L=new Nt(512,512,{type:Le,depthBuffer:!1,stencilBuffer:!1,wrapS:pt,wrapT:pt,generateMipmaps:!0,minFilter:Xe,magFilter:ne}),X=s(Ye,`
    varying vec2 vUv;
    float cell(vec2 i, float p, float c) { i = mod(i, p) + c * 7.31; vec3 q = fract(vec3(i.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float vn(vec2 x, float p, float c) { vec2 i = floor(x), f = x - i; f = f * f * (3.0 - 2.0 * f); return mix(mix(cell(i, p, c), cell(i + vec2(1.0, 0.0), p, c), f.x), mix(cell(i + vec2(0.0, 1.0), p, c), cell(i + 1.0, p, c), f.x), f.y); }
    float fbm(vec2 u, float c) { float s = 0.0, a = 1.0, n = 0.0, p = 16.0; for (int i = 0; i < 5; i++) { s += a * vn(u * p, p, c + 5.0 * float(i)); n += a; a *= 0.56; p *= 2.0; } return s / n; }
    void main() { gl_FragColor = vec4(fbm(vUv, 1.0), fbm(vUv, 31.0), fbm(vUv, 61.0), 1.0); }`),ce=l(),K=e=>e.toFixed(1),At=e=>e.toFixed(4),Fe=s(Ye,`
    uniform sampler2D tNoise; uniform mat4 uCamW; uniform float uWind; varying vec2 vUv;
    const float DECK[${je.decks.length}] = float[](${je.decks.map(K).join(", ")}), COVER = ${At(je.cover)}, SOFT = ${At(je.soft)}; const vec2 SEED = vec2(${je.seed.map(K).join(", ")});
    float sq(float x) { return x * x; }   // ne pow(x, 2.0) \u2013 pro z\xE1porn\xE9 x nen\xED v GLSL definovan\xE9 (Metal na iPhonu a Macu vr\xE1t\xED NaN)
    vec3 air(float e, float right) {
      vec3 lo = vec3(0.036, 0.092, 0.165), hi = vec3(0.0030, 0.0095, 0.0230), sun = vec3(1.60, 2.64, 3.68);
      return hi * (0.7 + 0.9 * right) + (lo - hi) * exp(-e / 0.105) * (0.55 + 0.9 * right) + sun * 0.30 * exp(-pow(e / 0.085, 1.25)) * pow(right, 1.6);
    }
    void main() {
      vec2 ipx = uR.xy + vec2(vUv.x, 1.0 - vUv.y) * uR.zw, t = vec2(mix(uFrustum.x, uFrustum.y, ipx.x / uImage.x), mix(uFrustum.w, uFrustum.z, ipx.y / uImage.y));
      vec3 d = normalize(mat3(uCamW) * vec3(t, -1.0)); float tx = d.x / d.y, up = d.z / d.y, e = max(up, 0.0), right = exp(-sq((tx - 0.42) / 0.46));
      vec3 c = 2.1 * air(e, right), acc = vec3(0.0); float T = 1.0, uz = max(d.z, 1e-3);
      if (d.z > 0.003) for (int i = 0; i < ${je.decks.length}; i++) {   // zdola nahoru = od nejbli\u017E\u0161\xED vrstvy
        float n = float(i), s = (DECK[i] - 2.2) / uz; vec2 p = d.xy * s, u = (vec2((p.x - uWind * (1.0 + 0.12 * n)) / 620.0, p.y / 900.0) + SEED) / 16.0 + n * vec2(0.13, 0.21);
        float base = texture(tNoise, u).r, low = textureLod(tNoise, u + vec2(0.0081, 0.0035), 3.0).r;
        float a = smoothstep(COVER, COVER + SOFT, base + 0.10 * (texture(tNoise, u * 3.7 + 0.4).g - 0.5)) * (1.0 - exp(-0.62 / uz)) * 0.8, side = p.x / max(p.y, 1.0) - 0.5, far = exp(-s / 5200.0);
        vec3 k = 2.4 * (vec3(0.040, 0.088, 0.150) * (0.40 + 2.6 * exp(-side * side / 0.3025)) * clamp(0.5 + 2.6 * (base - low), 0.12, 1.4) + vec3(0.0060, 0.0165, 0.0340));   // strana ke sv\u011Btlu vpravo jasn\u011Bj\u0161\xED
        acc += T * a * mix(air(e, right), k, far); T *= 1.0 - a;
      }
      float veil = 0.55;          // mezery mezi mraky zakr\xFDv\xE1 tenk\xFD z\xE1voj \u2013 nebe za v\u011B\u017Eemi ani mezi nimi nikdy nen\xED \u010Dern\xE9
      acc += T * veil * 2.4 * (vec3(0.040, 0.088, 0.150) * (0.40 + 2.6 * exp(-sq(tx - 0.5) / 0.3025)) * 0.32 + vec3(0.0060, 0.0165, 0.0340)); T *= 1.0 - veil;
      c = c * T + acc;
      c += vec3(0.230, 0.510, 0.840) * exp(-sq((tx + 0.46) / 0.24)) * smoothstep(-0.02, 0.03, up) * exp(-sq(e / 0.50));   // opar za v\u011B\u017Eemi, a\u0165 je vid\u011Bt cel\xFD jejich obrys
      // pruhy sv\u011Btla ze zdroje mimo z\xE1b\u011Br vpravo naho\u0159e, pomalu se p\u0159el\xE9vaj\xED
      vec2 v = vec2(tx - 1.62, up - 0.449); float ph = atan(v.y, v.x); if (ph < 0.0) ph += 6.2832;
      float ray = smoothstep(0.44, 0.74, textureLod(tNoise, vec2(ph * 1.625, length(v) * 0.034 + 0.00012 * uWind), 1.0).g);
      c += ray * exp(-sq((tx - 0.35) / 0.55)) * smoothstep(-0.02, 0.05, up) * exp(-sq(e / 0.19)) * 0.085 * vec3(0.50, 0.78, 1.05);
      c *= 1.0 - 0.50 * smoothstep(0.075, 0.150, up) * smoothstep(-0.02, 0.16, -tx) - 0.12 * smoothstep(0.13, 0.22, up);   // pod v\u011Btou vlevo naho\u0159e tmav\u0161\xED nebe
      gl_FragColor = vec4(c, 1.0);
    }`,{tNoise:{value:L.texture},uCamW:{value:g.matrixWorld},uWind:{value:0}});J(r(new xa(2,2),s(Ye,"uniform sampler2D tSky; varying vec2 vUv; void main() { gl_FragColor = vec4(texture(tSky, vUv).rgb, 1.0); }",{tSky:{value:ce.texture}})),0);let ee={rare:"0.82",power:"9.0",lit:["0.85","1.45"]},et="(uK * vec3(0.05, 0.50, 1.0))",Re=(e,t)=>[le+(ae-le)*e/Q,xe-(xe-Me)*t/I];for(let[e,t]of w.layers.entries()){let[o,a,u,c]=t.rect,[p,h]=t.grid,x=new Uint16Array(ie,t.at,p*h),j=p>2?9:0,f=p+2*j,P=new Float32Array(f*h*3),E=new Float32Array(f*h*2),F=[];for(let V=0;V<h;V++)for(let Y=0;Y<f;Y++){let D=V*f+Y,y=(Y-j)/(p-1),Te=V/(h-1),ut=Math.min(p-1,Math.max(0,Y-j)),ct=1/(t.inv[0]+(t.inv[1]-t.inv[0])*x[V*p+ut]/65535),[vt,jo]=Re(o+y*u,a+Te*c);Ft.copy(O).addScaledVector(ke,vt*ct).addScaledVector(De,jo*ct).addScaledVector(kt,ct).toArray(P,3*D),E.set([y,Te],2*D),V&&Y&&F.push(D-f-1,D-1,D,D-f-1,D,D-f)}J(r(m({position:[P,3],uv:[E,2]},Uint16Array.from(F)),s(`
      varying vec3 vP, vW;
      void main() { float z = -(uView0 * vec4(position, 1.0)).z; vP = vec3(uv, 1.0) * z; vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,`
      uniform sampler2D tMap; uniform vec3 uScale; uniform vec2 uSize; varying vec3 vP, vW;
      // Krystalky: \u0159\xEDdk\xE9 body pevn\u011B na sn\u011Bhu, zablesknou se jen na osv\u011Btlen\xFDch m\xEDstech proti slunci a m\u011Bn\xED se s pohybem kamery (ne \u010Dasem)
      float glint(vec2 u, float lit) {
        vec2 p = u * uSize; float f = max(length(dFdx(p)), length(dFdy(p))), r = 1.15 * clamp(f, 1.0, 1.8);   // te\u010Dka nikdy men\u0161\xED ne\u017E bod obrazovky \u2013 neproblik\xE1v\xE1
        float sun = smoothstep(0.10, 0.62, dot(normalize(vW - cameraPosition), vec3(0.963, 0.170, -0.208))) * lit; if (sun < 0.01) return 0.0;
        vec2 g = p / 6.0, id = floor(g) + uSize.y; vec3 h = fract(vec3(id.xyx) * vec3(0.1031, 0.1030, 0.0973)); h += dot(h, h.yxz + 33.33); h = fract((h.xxy + h.yzz) * h.zyx);
        float d = length((fract(g) - 0.35 - 0.3 * h.xy) * 6.0), near = (1.0 - smoothstep(1.6, 2.0, f)) / max(f * f, 1.0);
        near *= smoothstep(-0.1, 0.7, sin(id.x * 0.13 + 2.1 * sin(id.y * 0.21)) * sin(id.y * 0.29 + 1.7 * sin(id.x * 0.071)));   // ve shluc\xEDch, mezi nimi pr\xE1zdno
        return sun * near * (0.08 + 0.92 * h.y * h.y * h.y * h.y) * (1.0 - smoothstep(0.22 * r, r, d)) * step(${ee.rare}, h.z) * smoothstep(0.55, 1.0, sin(6.2832 * (h.x * 5.0 + dot(cameraPosition.xz, h.yx - 0.5) * 1.6)));
      }
      vec3 panel(vec2 u, float i) { return texture(tMap, vec2(u.x, (u.y + i) / 3.0)).rgb; }
      void main() {   // vP: m\xEDsto v obraze p\xE1su prom\xEDtnut\xE9 z p\u016Fvodn\xED kamery
        vec2 u = vP.xy / vP.z; u.y = clamp(u.y, uScale.z, 1.0 - uScale.z);
        float a = panel(u, 1.0).g; if (a < 0.02) discard;
        vec3 c = decU(panel(u, 0.0), uScale.x);
        ${"abc".includes(t.name)?`c += vec3(0.72, 0.90, 1.0) * ${ee.power} * glint(u, smoothstep(${ee.lit[0]}, ${ee.lit[1]}, c.b));`:""}
        gl_FragColor = vec4((c + ${et} * decU(panel(u, 2.0), uScale.y).g) * a, a);
      }`,{tMap:{value:n[e]},uScale:{value:new T(t.scale,t.light,2.5/c)},uSize:{value:new B(u,c)}},{...A,depthTest:!0,depthWrite:!0,depthFunc:Ba})),1+e),await Qt()}for(let[e,t]of w.heads.entries()){let o=new Uint16Array(ie,t.pos,t.verts*4),a=new Float32Array(t.verts*3),u=new Float32Array(t.verts);for(let p=0;p<t.verts;p++){for(let h=0;h<3;h++)a[3*p+h]=t.min[h]+o[4*p+h]/65535*t.size[h];u[p]=o[4*p+3]/32767.5-1}let c=Float32Array.from(new Uint16Array(ie,t.uv,t.verts*2),p=>p/65535);J(r(m({position:[a,3],uv:[c,2],aCut:[u,1]},new Uint16Array(ie,t.idx,t.tris*3)),s(`
      attribute float aCut; varying vec2 vUv; varying float vCut;
      void main() {
        vUv = uv; vCut = aCut; vec4 v = viewMatrix * vec4(position, 1.0), near = projectionMatrix * (v + vec4(0.0, 0.0, 0.25, 0.0));
        gl_Position = projectionMatrix * v; gl_Position.z = near.z / near.w * gl_Position.w;   // v hloubce o 25 cm bl\xED\u017E \u2013 hrub\u0161\xED s\xED\u0165 zem\u011B hlavu neokusuje
      }`,`
      uniform sampler2D tMap; uniform vec2 uScale; varying vec2 vUv; varying float vCut;
      void main() {
        float a = smoothstep(0.0, 0.024, vCut); if (a < 0.02) discard;
        gl_FragColor = vec4((decU(texture(tMap, vec2(0.5 * vUv.x, vUv.y)).rgb, uScale.x) + ${et} * decU(texture(tMap, vec2(0.5 * vUv.x + 0.5, vUv.y)).rgb, uScale.y).g) * a, a);
      }`,{tMap:{value:n[w.layers.length+e]},uScale:{value:new B(t.scale,t.light)}},{...A,depthTest:!0,depthWrite:!0})),20+e)}await Qt();let tt=new T,at=new T;function Ct({pos:e,index:t},o,a,u){let c=[],p=[],h=f=>[e[3*f],e[3*f+1],e[3*f+2]],x=(f,P,E)=>{f[1]>P[1]&&([f,P]=[P,f]);let F=(E-f[1])/(P[1]-f[1]);return[f[0]+(P[0]-f[0])*F,E,f[2]+(P[2]-f[2])*F]},j=f=>Math.min(u-1,Math.max(0,Math.floor((f-o)/a*u)));for(let f=0;f<t.length;f+=3){let P=[h(t[f]),h(t[f+1]),h(t[f+2])],E=P.map(F=>F[1]);for(let F=j(Math.min(...E));F<=j(Math.max(...E));F++){let V=F?o+a*F/u:-1/0,Y=F<u-1?o+a*(F+1)/u:1/0,D=[];P.forEach((y,Te)=>{let ut=P[(Te+1)%3],ct=ut[1]>y[1];y[1]>=V&&y[1]<=Y&&D.push(y);for(let vt of ct?[V,Y]:[Y,V])(y[1]-vt)*(ut[1]-vt)<0&&D.push(x(y,ut,vt))});for(let y=2;y<D.length;y++)c.push(...D[0],...D[y-1],...D[y]),p.push(F,F,F)}}return m({position:[new Float32Array(c),3],aRow:[new Float32Array(p),1]})}let Tt=`
    attribute float aRow;
    vec3 shifted(vec3 p) { return p + vec3(uCut[int(aRow + 0.5)], 0.0, 0.0); }`,W=w.logo,qe=co(W.matrix),Be=qe.clone(),se=new T(W.min[0]+W.size[0]/2,W.min[1]+W.size[1]/2,0).applyMatrix4(qe),ot=Q/(ae-le)/se.y;J(r(Ct(i(W),W.min[1],W.size[1],we.digital.rows),s(Tt+`
    uniform mat4 uRest, uNow; varying vec3 vRest; varying float vX;
    void main() {
      vRest = (uView0 * uRest * vec4(position, 1.0)).xyz; vX = position.x;
      gl_Position = projectionMatrix * viewMatrix * uNow * vec4(shifted(position), 1.0);
    }`,`
    uniform sampler2D tLogo; uniform vec4 uRect; uniform float uScale; varying vec3 vRest; varying float vX;
    void main() { gl_FragColor = vec4(uK * ripple(vX) * decU(texture(tLogo, (viewToIpx(vRest) - uRect.xy) / uRect.zw).rgb, uScale), 1.0); }`,{uRest:{value:qe},uNow:{value:Be},tLogo:{value:Ie.logo},uRect:{value:ue(W.rect)},uScale:{value:W.scale}},{depthTest:!0,depthWrite:!0,side:mt})),30);let ga=new Nt(Q/4,Math.round(I/4),{type:Le,depthBuffer:!0,stencilBuffer:!1,generateMipmaps:!0,minFilter:Xe,magFilter:ne}),Lt=new xt(new Uint16Array(ie,w.ground.at,w.ground.grid[0]*w.ground.grid[1]),...w.ground.grid,Va,Le);Lt.magFilter=Lt.minFilter=ne,Lt.needsUpdate=!0;let Jt=io({add:J,material:s,mesh:r,stones:w.stones.map(e=>new re(e[0],e[1],e[2],0)),coarse:Pe.matches,uniforms:{tPaint:{value:ga.texture},uRight:{value:ke},uUp:{value:De},uFwd:{value:kt},uC0:{value:O},uCamT:{value:new B},uCamR:{value:new B},uLogoA:{value:tt},uLogoB:{value:at},tGround:{value:Lt},uGround:{value:ue(w.ground.rect)},uWarm:{value:new T(...C.light.warm)},uSun:{value:new T(Ue+1500,Ee+800,C.light.warmSigma*be)}}}),ea=Jt.uniforms;await Qt();let Oe=l(4,!0);Oe.resolveDepthBuffer=!1;let ta=Array.from({length:6},()=>l()),nt=H.glare.gauss.filter(([e])=>e>1).map(([e,t])=>({sigma:e,w:t,tmp:l(),out:l(),level:1,px:1})),vo=H.glare.center+H.glare.gauss.filter(([e])=>e<=1).reduce((e,[,t])=>e+t,0),Wt=r(new xa(2,2)),mo=new Vt().add(Wt),_e=(e,t)=>{Wt.material=e,M.setRenderTarget(t),M.render(mo,g)},Ne=s(Ye,`
    uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThr; varying vec2 vUv;
    vec3 f(vec2 o) { return max(texture(tSrc, vUv + o * uTexel).rgb - uThr, 0.0); }
    void main() { gl_FragColor = vec4(0.25 * (f(vec2(-0.5)) + f(vec2(0.5, -0.5)) + f(vec2(-0.5, 0.5)) + f(vec2(0.5))), 1.0); }`,{tSrc:{value:null},uTexel:{value:new B},uThr:{value:0}}),jt=s(Ye,`
    uniform sampler2D tSrc; uniform vec2 uDir; uniform float uSigma; varying vec2 vUv;
    void main() {   // soum\u011Brn\u011B od st\u0159edu; break m\xEDsto continue \u2013 jinak GPU v\u017Edy projde a nas\u010D\xEDt\xE1 v\u0161ech 25 vzork\u016F
      vec3 s = texture(tSrc, vUv).rgb; float ws = 1.0, r = ceil(3.0 * uSigma);
      for (int i = 1; i <= 12; i++) {
        float x = float(i);
        if (x > r) break;
        float w = exp(-x * x / (2.0 * uSigma * uSigma));
        s += w * (texture(tSrc, vUv + x * uDir).rgb + texture(tSrc, vUv - x * uDir).rgb); ws += 2.0 * w;
      }
      gl_FragColor = vec4(s / ws, 1.0);
    }`,{tSrc:{value:null},uDir:{value:new B},uSigma:{value:1}}),ya=new B,Pt=new B,aa=s(Ye,`
    uniform sampler2D tScene, tG0, tG1, tG2, tG3, tG4, tG5, tGlow;
    uniform float uW[6], uCenter, uThr, uMix, uSat, uGlowScale; uniform vec3 uOffset; uniform vec4 uGlowRect, uV; uniform vec2 uLogoShift, uLogoAt, uPad;
    varying vec2 vUv;
    ${oo}
    // hrany p\xEDsmen: p\xEDsmena jsou mnohem jasn\u011Bj\u0161\xED ne\u017E b\xEDl\xE1, tak\u017Ee i pixel pokryt\xFD z \u010Dtvrtiny by byl b\xEDl\xFD (zubat\xE1 hrana, kter\xE1 p\u0159i pohybu
    // poskakuje) \u2192 jas nad okol\xEDm podle pokryt\xED, hrana je pak na obrazovce plynul\xE1
    vec3 crisp(vec3 c, float k) { float low = min(c.g, 1.1); return c * (low + (c.g - low) * pow(clamp(c.g / (6.0 * k), 0.0, 1.0), 1.8)) / max(c.g, 1e-4); }
    void main() {
      vec2 ipx = uV.xy + vec2(vUv.x, 1.0 - vUv.y) * uV.zw, at = rtUv(ipx), lb = abs(ipx - uLogoAt);
      vec3 c = texture(tScene, at).rgb;
      float k = uK * ripple((ipx.x - uLogoAt.x) / ${K(ot)});   // s\xEDla neonu v tomto m\xEDst\u011B loga
      c = mix(c, crisp(c, k), (1.0 - smoothstep(196.0, 236.0, lb.x)) * (1.0 - smoothstep(50.0, 66.0, lb.y)));
      float white = inside(0.5 + (ipx - uLogoAt) / vec2(400.0, 112.0)) * c.r / k;
      vec3 g = uCenter * max(c - uThr, 0.0) + uW[0] * texture(tG0, at).rgb + uW[1] * texture(tG1, at).rgb + uW[2] * texture(tG2, at).rgb
             + uW[3] * texture(tG3, at).rgb + uW[4] * texture(tG4, at).rgb + uW[5] * texture(tG5, at).rgb;
      c = c + uMix * g + uOffset;
      float mx = max(c.r, max(c.g, c.b));
      c = max(mx - uSat * (mx - c), 0.0);                 // sytost v HSV (odst\xEDn i jas z\u016Fst\xE1vaj\xED)
      // neonov\xE1 z\xE1\u0159e loga; posouv\xE1 se s \u0159\xE1dky p\xEDsmen (d\xE1l od loga u\u017E ne), siln\u011Bj\u0161\xED sv\xEDt\xED i d\xE1l, po p\xEDsmenech v n\xED b\u011B\u017E\xED vlny sv\u011Btla
      float ly = clamp((uLogoAt.y - ipx.y) / ${K(ot*W.size[1])} + 0.5, 0.0, 1.0) * float(ROWS - 1); int row = int(ly);
      float off = ${K(ot)} * mix(uCut[row], uCut[min(row + 1, ROWS - 1)], fract(ly)) * (1.0 - smoothstep(60.0, 130.0, lb.y));
      vec2 gu = (ipx - vec2(off, 0.0) - uLogoShift - uGlowRect.xy) / uGlowRect.zw;
      c += k * k * inside(gu) * decU(texture(tGlow, gu).rgb, uGlowScale);
      vec2 t = (ipx - uPad - vec2(${K(be/2)}, 870.0)) / ${K(Q/(ae-le))};
      c *= 1.0 - 0.26 * smoothstep(0.55, 1.15, length(t / vec2(0.514, 0.47)));                 // vin\u011Bta p\u0159es p\u016Fvodn\xED z\xE1b\u011Br
      vec3 col = mix(lut(c), vec3(0.984, 0.996, 1.0), smoothstep(2.0, 6.5, white));             // vnit\u0159ek p\xEDsmen \u010Dist\u011B b\xEDl\xFD (barva webu), hrany p\u0159ech\xE1zej\xED do modr\xE9
      gl_FragColor = vec4(col + (ign(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
    }`,{tScene:{value:Oe.texture},tLut:{value:Ie.lut},uLutN:{value:H.lut.size},uLutRange:{value:new B(...H.lut.log2_range)},...Object.fromEntries(Array.from({length:6},(e,t)=>[`tG${t}`,{value:(nt[t]||nt[0]).out.texture}])),uW:{value:Array.from({length:6},(e,t)=>nt[t]?.w||0)},uCenter:{value:vo},uThr:{value:H.glare.threshold},uMix:{value:H.glare.mix},uSat:{value:H.saturation},uOffset:{value:new T(...H.offset)},uV:{value:new re(0,0,Q,I)},uPad:{value:new B(Ue,Ee)},tGlow:{value:Ie.glow},uGlowRect:{value:ue(w.glow.rect)},uGlowScale:{value:w.glow.scale},uLogoShift:{value:ya},uLogoAt:{value:Pt}}),ve=1,rt=1,it=!0,te=v.uR.value,q=aa.uniforms.uV.value;function wa(){let e=w.camera.near,t=w.camera.far,[o,a]=Re(te.x,te.y),[u,c]=Re(te.x+te.z,te.y+te.w);return g.projectionMatrix.makePerspective(o*e,u*e,a*e,c*e,e,t),g.projectionMatrixInverse.copy(g.projectionMatrix).invert(),a-c}function oa(){let e=S.getBoundingClientRect(),t=Ze.getBoundingClientRect(),o=S.clientWidth,a=S.clientHeight,u=Ze.offsetWidth/be;if(!t.width||!e.width||!o||!a||!u)return!1;let c=be/t.width,p=Ue+Math.max(0,(e.left-t.left)*c),h=Ee+Math.max(0,(e.top-t.top)*c);q.set(p,h,Ue+Math.min(be,(e.right-t.left)*c)-p,Ee+Math.min(Zt,(e.bottom-t.top)*c)-h);let x=Math.max(0,q.x-Ht),j=Math.max(0,q.y-Ht);te.set(x,j,Math.min(Q,q.x+q.z+Ht)-x,Math.min(I,q.y+q.w+Ht)-j);let f=Math.min(window.devicePixelRatio||1,Pe.matches?2:1.5)*ve;rt=Math.min(u*f,Math.sqrt((Pe.matches?so.coarse:so.fine)/(te.z*te.w))),M.setPixelRatio(rt/u),M.setSize(o,a,!1);let P=Math.max(1,Math.round(te.z*rt)),E=Math.max(1,Math.round(te.w*rt));Oe.setSize(P,E),ce.setSize(Math.ceil(P/3),Math.ceil(E/3));let F=P,V=E,Y=ta.map(y=>(F=Math.max(1,Math.ceil(F/2)),V=Math.max(1,Math.ceil(V/2)),y.setSize(F,V),[F,V]));for(let y of nt){let Te=y.sigma*rt;y.level=Math.min(6,Math.max(1,Math.round(Math.log2(Te/2)))),y.px=Math.min(4,Math.max(.5,Te/2**y.level)),y.tmp.setSize(...Y[y.level-1]),y.out.setSize(...Y[y.level-1])}let D=wa();return Jt.layout(...Re(q.x,q.y+q.w),(ae-le)*q.z/Q,(xe-Me)*q.w/I,E/D),it=!1,!0}let Ve=()=>k.matches,po=(e,t,o)=>{let a=Math.min(1,Math.max(0,(o-e)/(t-e)));return a*a*(3-2*a)},fo=new _t,za=new Xa,ho=new T,Ut=new B,ba=Rt(se),Ma=new ft,xo=new ft,go=new ft().makeTranslation(-se.x,-se.y,-se.z),yo=Math.random()*1e3,Sa=e=>{let t=Math.sin(e*12.9898+yo)*43758.5453;return t-Math.floor(t)},na=(e,t)=>{let o=Math.floor(e),a=e-o,u=a*a*(3-2*a),c=Sa(o+911.3*t);return 2*(c+(Sa(o+1+911.3*t)-c)*u)-1},wo=(e,[t,o])=>.6*Math.sin(2*Math.PI*e/t)+.4*Math.sin(2*Math.PI*e/o+1.3),Qe={at:-99,depth:0,length:1},ka=3;function zo(e){let t=we.neon,o=.5*na(.55*e,60)+.3*na(1.5*e,61)+.2*na(2.9*e,62);e>ka&&(Object.assign(Qe,{at:e,depth:de(t.sag.depth),length:de(t.sag.length)}),ka=e+Qe.length+de(t.sag.every));let a=(e-Qe.at)/Qe.length,u=a>0&&a<1?Math.sin(Math.PI*a)**2:0,c=a>=.8?po(.8,1.3,a)*Math.exp(-(a-.8)*Qe.length/.9):0;return Math.min(t.limit[1],Math.max(t.limit[0],(1+t.breath*wo(e,t.periods)+t.drift*o+t.surge*c)*(1-Qe.depth*u)))}let Ae={x:0,y:0,on:!1},U={on:!1,tapped:!1,time:0};function ra(e,t,o){let a=S.getBoundingClientRect();if(!a.width||!a.height)return!1;let u=q.z/a.width,c=Math.abs(q.x+(e-a.left)*u-Pt.x),p=Math.abs(q.y+(t-a.top)*q.w/a.height-Pt.y),[h,x]=W.size;return c<h*ot/2+o&&p<Math.max(x*ot/2+o,22*u)}let bo=()=>U.tapped||Ae.on&&ra(Ae.x,Ae.y,We.pad[0]+(U.on?10:0));function Mo(e){let t=U.on;U.on=!Ve()&&bo(),t!==U.on&&(d.burst=d.tick=d.t),U.time+=(U.on-U.time)*(1-Math.exp(-e*We.time[U.on?0:1])),So(e)}let d={t:0,tick:0,burst:2.5,left:0,all:1,power:0,scan:1.2,dim:1},ia=new Float32Array(we.digital.rows);function So(e){let t=we.digital,o=t.burst,a=v.uCut.value,u=()=>Math.random()<.5?-1:1;if(Ve()){a.fill(0),d.power=0,d.dim=1;return}let c=(x,j,f)=>{let P=Math.floor(Math.random()*(t.rows-x+1));for(let E=0;E<x;E++)ia[P+E]+=f&&E%2?-j:j};if(d.t+=e*(1-.6*U.time),d.t>=d.tick){if(!d.left&&d.t>=d.burst&&(d.left=d.all=Math.round(de(o.steps))),ia.fill(0),d.power=0,d.left){let x=d.left/d.all;d.power=x*de([.6,1]);for(let j=2+Math.round(3*x);j--;)c(1+Math.floor(Math.random()*3),u()*o.shift*d.power*(.4+.6*Math.random()),Math.random()<.3);d.dim=1-o.dim*x,d.tick=d.t+de(o.step),--d.left||(d.burst=d.t+de(o.every))}else if(d.dim=1,d.tick=d.t+de(t.tick),Math.random()<t.live)for(let x=1+Math.round(Math.random());x--;)c(1+Math.floor(Math.random()*3),u()*t.jitter*(.5+.5*Math.random()),!1)}let p=(d.t-d.scan)/t.scan.length,h=(1-p)*(t.rows+2*t.scan.size)-t.scan.size;p>1&&(d.scan=d.t+de(t.scan.every));for(let x=0;x<t.rows;x++)a[x]=ia[x]+(p>0&&p<1?t.scan.shift*Math.max(0,1-Math.abs(x-h)/t.scan.size)*(x%2?1:-1):0)}let Fa=new T(0,0,1),ko=new _t,Fo=new _t,sa=new T,la=new T,Ra=ke.clone().setZ(0).normalize(),ua=no(z),Et=ua.cam,ca=0;function Ro(e){let t=ca?Math.min(.1,Math.max(0,e-ca)):0;ca=e,Ve()?ua.reset():ua.step(t);let o=Math.PI/180;g.position.copy(O).addScaledVector(Ra,Et.x*Xt.shift[0]).addScaledVector(Fa,Et.y*Xt.shift[1]),g.quaternion.copy(ko.setFromAxisAngle(Fa,-Et.x*Xt.turn[0]*o)).multiply(Fo.setFromAxisAngle(Ra,Et.y*Xt.turn[1]*o)).multiply($e),g.updateMatrixWorld(!0),la.copy(g.position).sub(O),ea.uCamT.value.set(la.dot(ke),la.dot(De)),sa.setFromMatrixColumn(g.matrixWorld,2).negate(),ea.uCamR.value.set(sa.dot(ke),sa.dot(De))}function va(e,t,o){Ro(o);let a=we.logo,u=Math.PI/180,c=Ve()?0:1,p=c*a.lift*Math.sin(2*Math.PI*e/a.period);za.set(c*a.tilt*u*Math.sin(2*Math.PI*e/6.3+1),0,c*a.tilt*.7*u*Math.sin(2*Math.PI*e/7.1+2)),Ma.makeTranslation(se.x,se.y,se.z+p).multiply(xo.makeRotationFromQuaternion(fo.setFromEuler(za))).multiply(go),Be.multiplyMatrices(Ma,qe);let h=W.min,x=W.size,j=x[1]/2;tt.set(h[0]+j,h[1]+j,h[2]+x[2]/2).applyMatrix4(Be),at.set(h[0]+x[0]-j,h[1]+j,h[2]+x[2]/2).applyMatrix4(Be),Rt(ho.copy(se).setZ(se.z+p),Ut,Ge),ya.set(Ut.x-ba.x,Ut.y-ba.y),Pt.copy(Ut),v.uK.value=c?zo(e)*d.dim:1,v.uLife.value=c*e,Fe.uniforms.uWind.value=c*je.wind*e,ea.uShutter.value=C.shutter*(1+(We.snow-1)*U.time),Ao(t)}let ma=-1;function Ao(e){ma<0&&(ma=e),Jt.update(e-ma,Ve())}function Co(e,t,o,a){let u=jt.uniforms;u.uSigma.value=a,u.tSrc.value=e.texture,u.uDir.value.set(1/e.width,0),_e(jt,t),u.tSrc.value=t.texture,u.uDir.value.set(0,1/e.height),_e(jt,o)}function Aa(e){_e(Fe,ce),M.setRenderTarget(e),M.clear(!0,!0,!1),M.render(_,g)}function Ca(){Aa(Oe),Ne.uniforms.uThr.value=H.glare.threshold;let e=Oe;for(let t of ta)Ne.uniforms.tSrc.value=e.texture,Ne.uniforms.uTexel.value.set(1/e.width,1/e.height),_e(Ne,t),Ne.uniforms.uThr.value=0,e=t;for(let t of nt){let o=ta[t.level-1];Co(o,t.tmp,t.out,t.px)}_e(aa,null)}let Ce=0,N=0,Ta=0,La=0,Wa=0,Gt=!0,da=!1,$t=!1,pa=!1,ja=0,To=()=>da||document.documentElement.classList.contains("site-nav-open"),Pa=()=>$t&&Gt&&document.visibilityState==="visible"&&!To();function Ua(e){if(Ce=0,!!Pa()){if(!N||e-N>=1e3/lo-8){if(N&&e-N>1500/lo&&ve>.6&&!pe&&++ja>40&&(ve=Math.max(.6,ve*.85),ja=0,it=!0),it&&!oa())return;let t=N?Math.min(e-N,100):0;Mo(t/1e3),Wa+=t,Ta+=t*(1+(We.scene-1)*U.time),La+=t*(1+(We.snow-1)*U.time),va(Ta/1e3,La/1e3,Wa/1e3),Ca(),pe&&Lo(e,N?e-N:0),N=e}Ve()?(N=0,It()):Ce=requestAnimationFrame(Ua)}}let me=[],Dt=0,fa=0;function Lo(e,t){fa||(fa=e),t&&(me.push(t),me.length>15&&me.shift());let o=[...me].sort((c,p)=>c-p)[me.length>>1]||0,a=c=>c>=ye.spread*o,u=me.length===15&&me.filter(a).length>=ye.rough;ve>.6&&(u||o>=ye.slow&&me.length>=ye.lag)&&(ve=Math.max(.6,ve*.85),me.length=0,it=!0),!t||o>=ye.slow&&ve>.6||a(t)&&t>50?Dt=0:(!a(t)||ve<=.6)&&Dt++,ze(.92+.08*Math.min(1,Dt/ye.frames)),(Dt>=ye.frames||e-fa>=ye.max)&&It()}function It(){let e=pe;pe=null,e?.()}function He(){!Ce&&Pa()?Ce=requestAnimationFrame(Ua):!Ce&&$t&&!Gt&&It()}window.addEventListener("pointermove",e=>{e.pointerType==="mouse"&&(Ae.x=e.clientX,Ae.y=e.clientY,Ae.on=z.contains(e.target)&&!e.target.closest("a, button"))},{passive:!0}),document.documentElement.addEventListener("mouseleave",()=>{Ae.on=!1});let Ea="mouse";z.addEventListener("pointerdown",e=>{Ea=e.pointerType},{passive:!0}),z.addEventListener("mousedown",e=>{e.detail>1&&ra(e.clientX,e.clientY,We.pad[0])&&e.preventDefault()}),z.addEventListener("click",e=>{Ea==="mouse"||e.target.closest("a, button")||(U.tapped=!U.tapped&&ra(e.clientX,e.clientY,We.pad[1]))});let Ga=0,$a=0,qt=e=>{e?.type==="resize"&&S.clientWidth===Ga&&S.clientHeight===$a||(Ga=S.clientWidth,$a=S.clientHeight,it=!0,N=0,He())};new ResizeObserver(qt).observe(S),window.addEventListener("resize",qt,{passive:!0}),document.addEventListener("visibilitychange",()=>{N=0,He()}),window.addEventListener("pageshow",qt),k.addEventListener("change",qt);let Wo=window.matchMedia("(hover: hover)");window.addEventListener("danek:site-nav-prepare",e=>{da=!!e.detail?.on&&Wo.matches,N=0,He()}),window.addEventListener("danek:site-nav",()=>{document.documentElement.classList.contains("site-nav-open")||(da=!1),N=0,He()}),new IntersectionObserver(e=>{Gt=e[0].isIntersecting,Gt||(U.tapped=U.on=!1,U.time=0),N=0,He()},{threshold:0}).observe(S),oe.addEventListener("webglcontextlost",e=>{e.preventDefault(),pa=!0,$t=!1,cancelAnimationFrame(Ce),Ce=0,G.classList.remove("is-hero-3d"),oe.remove(),It()});let st=ro(M.getContext(),()=>pa),Da=[...Object.values(Ie),...n];for(let[e,t]of Da.entries())await st(),M.initTexture(t),ze(.35+.25*(e+1)/Da.length);let lt=new Vt;for(let e of[X,Fe,Ne,jt])lt.add(r(Wt.geometry,e));M.setRenderTarget(Oe),await Promise.all([M.compileAsync(_,g),M.compileAsync(lt,g)]),M.setRenderTarget(null),lt.clear(),lt.add(r(Wt.geometry,aa)),await M.compileAsync(lt,g),ze(.8),await st(),_e(X,L),await st();let Ia=_.children.filter(e=>e.renderOrder>=40);te.set(0,0,Q,I),wa(),ce.setSize(Q/6,Math.round(I/6)),va(0,0,0),Ia.forEach(e=>{e.visible=!1}),Aa(ga),Ia.forEach(e=>{e.visible=!0}),await st(),oa()||await new Promise(e=>{let t=setInterval(()=>{oa()&&(clearInterval(t),e())},100)}),ze(.92),await st(0),!pa&&(S.append(oe),va(0,0,0),Ca(),$t=!0,G.classList.add("is-hero-3d"),He())}export{Oo as mountHeroScene};

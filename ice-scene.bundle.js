/* DANĚK — 3D scény homepage (three.js), sestaveno ze source/*-scene.entry.js. */
import{a as it,b as ot,c as nt,d as rt,e as st}from"./scene-three-FSGCHDCQ.js";import{$ as xe,Aa as Ye,B as We,Ba as Me,Ca as Je,Da as Ze,J as Ue,K as je,M as Ve,O as K,Oa as et,Q as w,Qa as tt,R as $e,S as qe,T as Xe,U as Qe,V as Ke,Ya as at,Z as ve,e as Ne,k as He,ka as Y,l as Be,m as Oe,n as Ge,o as ze,p as Q,q as ke,ya as J}from"./scene-three-7JOLAEH5.js";var z={name:"OutputShader",uniforms:{tDiffuse:{value:null},toneMappingExposure:{value:1}},vertexShader:`
		precision highp float;

		uniform mat4 modelViewMatrix;
		uniform mat4 projectionMatrix;

		attribute vec3 position;
		attribute vec2 uv;

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		precision highp float;

		uniform sampler2D tDiffuse;

		#include <tonemapping_pars_fragment>
		#include <colorspace_pars_fragment>

		varying vec2 vUv;

		void main() {

			gl_FragColor = texture2D( tDiffuse, vUv );

			// tone mapping

			#ifdef LINEAR_TONE_MAPPING

				gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );

			#elif defined( REINHARD_TONE_MAPPING )

				gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );

			#elif defined( CINEON_TONE_MAPPING )

				gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );

			#elif defined( ACES_FILMIC_TONE_MAPPING )

				gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );

			#elif defined( AGX_TONE_MAPPING )

				gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );

			#elif defined( NEUTRAL_TONE_MAPPING )

				gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );

			#elif defined( CUSTOM_TONE_MAPPING )

				gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );

			#endif

			// color space

			#ifdef SRGB_TRANSFER

				gl_FragColor = sRGBTransferOETF( gl_FragColor );

			#endif

		}`};var Z=class extends it{constructor(){super(),this.isOutputPass=!0,this.uniforms=Ye.clone(z.uniforms),this.material=new Je({name:z.name,uniforms:this.uniforms,vertexShader:z.vertexShader,fragmentShader:z.fragmentShader}),this._fsQuad=new ot(this.material),this._outputColorSpace=null,this._toneMapping=null}render(a,r,s){this.uniforms.tDiffuse.value=s.texture,this.uniforms.toneMappingExposure.value=a.toneMappingExposure,(this._outputColorSpace!==a.outputColorSpace||this._toneMapping!==a.toneMapping)&&(this._outputColorSpace=a.outputColorSpace,this._toneMapping=a.toneMapping,this.material.defines={},$e.getTransfer(this._outputColorSpace)===Ve&&(this.material.defines.SRGB_TRANSFER=""),this._toneMapping===He?this.material.defines.LINEAR_TONE_MAPPING="":this._toneMapping===Be?this.material.defines.REINHARD_TONE_MAPPING="":this._toneMapping===Oe?this.material.defines.CINEON_TONE_MAPPING="":this._toneMapping===Ge?this.material.defines.ACES_FILMIC_TONE_MAPPING="":this._toneMapping===Q?this.material.defines.AGX_TONE_MAPPING="":this._toneMapping===ke?this.material.defines.NEUTRAL_TONE_MAPPING="":this._toneMapping===ze&&(this.material.defines.CUSTOM_TONE_MAPPING=""),this.material.needsUpdate=!0),this.renderToScreen===!0?(a.setRenderTarget(null),this._fsQuad.render(a)):(a.setRenderTarget(r),this.clear&&a.clear(a.autoClearColor,a.autoClearDepth,a.autoClearStencil),this._fsQuad.render(a))}dispose(){this.material.dispose(),this._fsQuad.dispose()}};var ct="images/homepage/service/",h={w:3.6,h:2.1},g={dot:-.45,mid:-1.05,deep:-1.8,hand:-1},D={light:"light",lightMid:"light-mid",lightDeep:"light-deep",ambient:"ambient",transmit:"transmit",refract:"refract"},we={lightScale:[8,8,8],ambientScale:1,refractRange:.1},b={duration:1e3,blur:[1.4,.1],bright:[.25,1]},I={src:ct+"homepage-service-hand-4x.webp",tipU:.4941,height:1.1,widthLimit:1.9,approach:1150,hold:120,retreat:950,start:{x:.08,y:.62,depth:-2.6},blur:{near:3,far:30},fadeFrom:.45},lt=30,At=.9,Ct=4e6,f={exposure:1,light:.065,tint:[.6,.88,1.2],ambient:.12,dotLight:9,dotCore:7,bloom:{strength:.6,radius:.6,threshold:2}},Rt=`
uniform float uHandBlur;      // polom\u011Br rozost\u0159en\xED v UV (v\xFD\u0161ka textury = 1)
uniform float uHandOpacity;
uniform vec3 uHandBg;
uniform vec2 uHandTexel;      // 1 / rozm\u011Br textury v px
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
`,Lt=`
varying vec3 vWorld;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`,Et=`
uniform sampler2D uLight, uLightMid, uLightDeep, uAmbient, uTransmit, uRefract, uBehind;
uniform mat4 uViewProj;
uniform vec4 uDot;            // poloha te\u010Dky (sv\u011Bt) + rozsv\xEDcen\xED
uniform vec3 uHome;           // poloha sv\u011Btla te\u010Dky p\u0159i renderu v Blenderu (st\u0159ed desky v hloubce te\u010Dky)
uniform vec3 uLightScale;     // dek\xF3dov\xE1n\xED sv\u011Btla z hloubky dot / mid / deep
uniform float uApproach;      // 0 = te\u010Dka u dna (deep), 0,5 = mid, 1 = pod ledem (dot)
uniform float uDotR, uAmbientScale, uLightGain, uAmbientGain, uRefractRange;
uniform vec3 uTint;
varying vec3 vWorld;
vec3 toLinear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
void main() {
  vec2 uv = vec2((vWorld.x + ${h.w/2}) / ${h.w.toFixed(1)}, (vWorld.z + ${h.h/2}) / ${h.h.toFixed(1)});
  // Sv\u011Btlo te\u010Dky: render m\xE1 sv\u011Btlo ve v\xFDchoz\xED poloze; posun te\u010Dky (uh\xFDb\xE1n\xED) p\u0159epo\u010Dte \xFAtlum 1/d\xB2.
  vec3 toHome = vWorld - uHome, toDot = vWorld - uDot.xyz;
  float ratio = clamp((dot(toHome, toHome) + 0.02) / (dot(toDot, toDot) + 0.02), 0.0, 4.0);
  // P\u0159i n\xE1stupu z hloubky se sv\u011Btlo prol\xEDn\xE1 mezi rendery te\u010Dky v hloubce deep \u2192 mid \u2192 dot.
  vec3 near = toLinear(texture2D(uLight, uv).rgb) * uLightScale.x;
  vec3 mid = toLinear(texture2D(uLightMid, uv).rgb) * uLightScale.y;
  vec3 deep = toLinear(texture2D(uLightDeep, uv).rgb) * uLightScale.z;
  vec3 lit = uApproach < 0.5 ? mix(deep, mid, uApproach * 2.0) : mix(mid, near, uApproach * 2.0 - 1.0);
  vec3 light = lit * ratio * uDot.w * uLightGain * uTint;
  vec3 ambient = toLinear(texture2D(uAmbient, uv).rgb) * uAmbientScale * uAmbientGain;
  // P\u0159\xEDmo nad te\u010Dkou je led \u010Dir\xFD a bez lomu: tvar tla\u010D\xEDtka i \u0161pi\u010Dka prstu z\u016Fstanou p\u0159esn\u011B.
  float clear = (1.0 - smoothstep(uDotR * 1.2, uDotR * 2.4, length(toDot.xz))) * step(0.001, uDot.w);
  vec2 off = (texture2D(uRefract, uv).rg - 0.5) * uRefractRange * (1.0 - clear);
  vec3 seeThrough = mix(toLinear(texture2D(uTransmit, uv).rgb), vec3(1.0), clear);
  vec4 clip = uViewProj * vec4(vWorld + vec3(off.x * ${h.w.toFixed(1)}, 0.0, -off.y * ${h.h.toFixed(1)}), 1.0);
  vec3 behind = texture2D(uBehind, clip.xy / clip.w * 0.5 + 0.5).rgb;
  gl_FragColor = vec4(behind * seeThrough + light + ambient, 1.0);
}`,dt=i=>new Promise((a,r)=>{let s=new Image;s.decoding="async",s.onload=()=>a(s),s.onerror=()=>r(new Error(i)),s.src=i}),Ft=i=>window.createImageBitmap?fetch(i).then(a=>a.ok?a.blob():Promise.reject(new Error(i))).then(a=>createImageBitmap(a,{premultiplyAlpha:"none",colorSpaceConversion:"none"})):dt(i);function ut(i,{srgb:a=!1,flipY:r=!1,anisotropy:s=1}={}){let v=new qe(i);return v.colorSpace=a?je:Ue,v.flipY=r,v.anisotropy=s,v.needsUpdate=!0,v}function Dt(i,a){let r=document.createElement("canvas");r.height=Math.max(256,Math.min(i.naturalHeight,Math.ceil(a))),r.width=Math.round(r.height*i.naturalWidth/i.naturalHeight);let s=r.getContext("2d");return s.imageSmoothingQuality="high",s.drawImage(i,0,0,r.width,r.height),r}async function jt({root:i,host:a,stage:r,core:s}){let v=window.matchMedia("(hover: none), (pointer: coarse)"),ht=!v.matches&&r.clientWidth*Math.min(window.devicePixelRatio||1,1.5)>1100?"2x":"1x",y=e=>Ft(`${ct}homepage-service-ice-${e}-${ht}.webp?v=4`),[pt,mt,gt,ft,vt,xt,ee]=await Promise.all([y(D.light),y(D.lightMid),y(D.lightDeep),y(D.ambient),y(D.transmit),y(D.refract),dt(I.src)]),u=new at({antialias:!1,alpha:!1,powerPreference:"default",stencil:!1});u.toneMapping=Q,u.toneMappingExposure=f.exposure;let N=u.domElement;N.className="seq-ice",N.setAttribute("aria-hidden","true");let be=Math.min(4,u.capabilities.getMaxAnisotropy()),l=new et(lt,1,.05,20),_=new xe;_.background=new ve(1545);let k=new Qe(1,1,{type:We,depthBuffer:!0}),te=new Me({uniforms:{uLight:{value:0},uR:{value:.1},uBlur:{value:.01},uExtent:{value:.5}},vertexShader:"varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",fragmentShader:`uniform float uLight, uR, uBlur, uExtent; varying vec2 vP;
      void main() {
        float d = length(vP) * uExtent;
        float core = 1.0 - smoothstep(uR - uBlur, uR + uBlur, d);
        float rim = smoothstep(uR * 0.35, uR + uBlur, d);
        float halo = exp(-pow(d / (uR * 2.4 + uBlur * 1.5), 2.0));
        vec3 c = mix(vec3(1.0) * ${f.dotCore.toFixed(1)}, vec3(0.35, 0.78, 1.0) * 4.0, rim) * core + vec3(0.1, 0.5, 1.0) * halo * 0.6;
        gl_FragColor = vec4(c * uLight, 1.0);
      }`,transparent:!0,depthWrite:!1,blending:Ne}),W=new Y(new J(2,2).rotateX(-Math.PI/2),te);_.add(W);let ae=new tt(13823743,0,0,2);_.add(ae);let U=ut(Dt(ee,r.clientHeight*I.height*Math.min(window.devicePixelRatio||1,1.5)),{srgb:!0,flipY:!0,anisotropy:be}),ye=ee.naturalWidth/ee.naturalHeight,ie=new J(ye,1);ie.translate((.5-I.tipU)*ye,-.5,0),ie.rotateX(-Math.PI/2);let oe={uHandBlur:{value:0},uHandOpacity:{value:0},uHandBg:{value:new ve(1545)},uHandTexel:{value:new K(1/U.image.width,1/U.image.height)}},ne=new Ze({map:U,roughness:.68,metalness:0});ne.onBeforeCompile=e=>{Object.assign(e.uniforms,oe),e.fragmentShader=Rt+e.fragmentShader.replace("#include <map_fragment>",`vec4 handTexel = handBlur(map, vMapUv);
  diffuseColor.rgb *= handTexel.rgb;`).replace("#include <opaque_fragment>",`#include <opaque_fragment>
  float handA = clamp(handTexel.a * uHandOpacity, 0.0, 1.0);
  if (handA < 0.003) discard;
  gl_FragColor = vec4(mix(uHandBg, gl_FragColor.rgb, handA), 1.0);`)},ne.customProgramCacheKey=()=>"ice-hand";let T=new Y(ie,ne);T.visible=!1,_.add(T);let P=e=>ut(e,{anisotropy:be}),re=new Xe(0,g.dot,0,0),S={uLight:{value:P(pt)},uLightMid:{value:P(mt)},uLightDeep:{value:P(gt)},uAmbient:{value:P(ft)},uTransmit:{value:P(vt)},uRefract:{value:P(xt)},uBehind:{value:k.texture},uViewProj:{value:new Ke},uDot:{value:re},uHome:{value:new w(0,g.dot,0)},uDotR:{value:.1},uApproach:{value:1},uLightScale:{value:new w(...we.lightScale)},uAmbientScale:{value:we.ambientScale},uLightGain:{value:f.light},uAmbientGain:{value:f.ambient},uTint:{value:new w(...f.tint)},uRefractRange:{value:we.refractRange}},se=new xe,_e=new Y(new J(h.w,h.h),new Me({uniforms:S,vertexShader:Lt,fragmentShader:Et}));_e.rotation.x=-Math.PI/2,se.add(_e);let A=new nt(u);A.addPass(new rt(se,l));let Te=new st(new K(256,256),f.bloom.strength,f.bloom.radius,f.bloom.threshold);[[1,1,1],[.85,.95,1],[.55,.85,1],[.3,.72,1],[.15,.55,1]].forEach((e,t)=>Te.bloomTintColors[t]?.set(...e)),A.addPass(Te),A.addPass(new Z);let j=0,H=0,V=1,le=1,B=1,Pe=Math.tan(lt*Math.PI/360),ue=new K;function ce(){let e=r.clientWidth,t=r.clientHeight,o=Math.min(Math.min(window.devicePixelRatio||1,v.matches?1.25:1.5)*V,Math.sqrt(Ct/Math.max(1,e*t)));j=e,H=t,u.setPixelRatio(o),u.setSize(e,t,!1),A.setPixelRatio(o),A.setSize(e,t),u.getDrawingBufferSize(ue),k.setSize(ue.x,ue.y);let n=e/Math.max(1,t),c=n<1,p=(c?h.h:h.w)/2,L=(c?h.w:h.h)/2,M=Math.min(L,p/n)*At;B=M/Pe,l.aspect=n,l.position.set(0,B,0),l.up.set(c?1:0,0,c?0:-1),l.lookAt(0,0,0),l.updateMatrixWorld(),l.updateProjectionMatrix(),S.uViewProj.value.multiplyMatrices(l.projectionMatrix,l.matrixWorldInverse),le=2*M,O=""}let de=new w;function $(e,t,o,n){return de.set(e/j*2-1,-(t/H)*2+1,.5).unproject(l).sub(l.position),n.copy(l.position).addScaledVector(de,(o-l.position.y)/de.y)}let d={active:!1,start:0,touched:!1,onTouch:null,onDone:null};i.iceHandTouch=()=>{if(!he||d.active)return null;let e=new Promise(o=>{d.onTouch=o}),t=new Promise(o=>{d.onDone=o});return Object.assign(d,{active:!0,start:performance.now(),touched:!1}),m(),{touched:e,done:t}};let Se=null,C={start:0},Mt=window.matchMedia("(prefers-reduced-motion: reduce)");function wt(e){let t=r.getBoundingClientRect(),o=s.getBoundingClientRect(),n=o.width>0&&s.offsetWidth>0,c=n&&parseFloat(getComputedStyle(s).opacity)||0;c>.001?C.start||(C.start=e):C.start=0;let p=Mt.matches?1:C.start?Math.min(1,(e-C.start)/b.duration):0,L=p<.5?4*p**3:1-(2-2*p)**3/2,M=!!C.start&&p<1,pe=n?{x:o.left+o.width/2-t.left,y:o.top+o.height/2-t.top,r:o.width/2}:null;pe&&(Se=pe);let Fe=null;if(d.active){let{approach:E,hold:me,retreat:De,start:ge,blur:fe,fadeFrom:Pt}=I,F=e-d.start,G=F<E?(1-F/E)**3:F<E+me?0:Math.min(1,((F-E-me)/De)**2);if(F>=E&&!d.touched&&(d.touched=!0,d.onTouch()),F>=E+me+De)d.active=!1,d.onDone();else{let Ie=Se||{x:t.width/2,y:t.height/2},St=t.height/1080;Fe={x:Ie.x+ge.x*t.height*G,y:Ie.y+ge.y*t.height*G,depth:g.hand+(ge.depth-g.hand)*G,blur:(fe.near+(fe.far-fe.near)*G**.8)*St,opacity:1-bt(Pt,1,G)}}}return{dot:pe,opacity:c,hand:Fe,rise:L,animating:d.active||M}}let bt=(e,t,o)=>{let n=Math.min(1,Math.max(0,(o-e)/(t-e)));return n*n*(3-2*n)},x=new w,Ae=new w;function yt(e){let t=e.rise,o=b.bright[0]+(b.bright[1]-b.bright[0])*t;if(e.dot){$(e.dot.x,e.dot.y,g.dot,x),$(e.dot.x+e.dot.r,e.dot.y,g.dot,Ae);let n=Math.max(1e-4,Ae.distanceTo(x)),c=g.deep+(g.dot-g.deep)*t,p=n*(b.blur[0]+(b.blur[1]-b.blur[0])*t),L=n*3.2+p*2.5;$(e.dot.x,e.dot.y,c,x),W.position.copy(x),W.scale.setScalar(L);let M=te.uniforms;M.uR.value=n,M.uBlur.value=p,M.uExtent.value=L,S.uDotR.value=n,S.uHome.value.set(0,c,0),S.uApproach.value=t,ae.position.copy(x),re.set(x.x,x.y,x.z,e.opacity)}else re.w=0;if(W.visible=!!e.dot&&e.opacity>.001,te.uniforms.uLight.value=e.opacity*o,ae.intensity=f.dotLight*e.opacity*o,T.visible=!!e.hand,e.hand){let n=(B-g.hand)/B,c=Math.min(le*n*I.height,le*n*(j/H)*I.widthLimit);$(e.hand.x,e.hand.y,e.hand.depth,T.position),T.scale.setScalar(c),T.rotation.y=l.up.x?-Math.PI/2:0;let p=c*H/(2*Pe*(B-e.hand.depth));oe.uHandBlur.value=e.hand.blur/Math.max(1,p),oe.uHandOpacity.value=e.hand.opacity}}function _t(){u.setRenderTarget(k),u.render(_,l),u.setRenderTarget(null),A.render()}let R=0,q=0,O="",he=!0,Ce=0,X=0,Re=()=>he&&document.visibilityState==="visible"&&!i.classList.contains("is-far")&&!i.classList.contains("is-past-services")&&!i.classList.contains("is-ice-gone")&&!document.documentElement.classList.contains("site-nav-open");function Le(e){if(R=0,!Re())return;let t=wt(e),o=[j,H,t.opacity.toFixed(3),t.rise.toFixed(3),t.dot?`${t.dot.x.toFixed(1)},${t.dot.y.toFixed(1)},${t.dot.r.toFixed(1)}`:"-",t.hand?"hand":"-"].join("|");o!==O||t.animating?(yt(t),_t(),O=o,q=0,i.classList.contains("has-ice")||i.classList.add("has-ice"),X&&e-X>28&&V>.6&&++Ce>30&&(V=Math.max(.6,V*.85),Ce=0,ce()),X=e):(q++,X=0),q<45&&(R=requestAnimationFrame(Le))}function m(){q=0,!R&&Re()&&(R=requestAnimationFrame(Le))}window.addEventListener("scroll",m,{passive:!0}),window.addEventListener("resize",()=>{ce(),m()},{passive:!0}),document.addEventListener("visibilitychange",m),window.addEventListener("pageshow",()=>{O="",m()}),new MutationObserver(m).observe(i,{attributes:!0,attributeFilter:["class"]}),s.addEventListener("transitionrun",m),new MutationObserver(m).observe(s,{attributes:!0,attributeFilter:["style"]}),window.addEventListener("danek:site-nav",()=>{O="",m()}),N.addEventListener("webglcontextlost",e=>{e.preventDefault(),he=!1,cancelAnimationFrame(R),R=0,i.classList.remove("has-ice"),N.remove()});let Ee=()=>new Promise(e=>requestAnimationFrame(()=>e())),Tt=[U,...Object.values(S).map(e=>e.value).filter(e=>e&&e.isTexture&&e!==k.texture)];for(let e of Tt)await Ee(),u.initTexture(e);u.compileAsync&&(await u.compileAsync(_,l),await u.compileAsync(se,l)),await Ee(),a.append(N),ce(),m()}export{jt as mountIceScene};

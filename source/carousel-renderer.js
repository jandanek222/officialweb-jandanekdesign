// DANĚK — jeden GPU canvas pro celý pás, bez DOM filtrů v animační smyčce.
// Tento soubor je vložený přímo do index.html; nepotřebuje další knihovnu.
(() => {
  'use strict';
  const vertexSource = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 a_vertex;
  uniform vec2 u_view;
  uniform vec2 u_card;
  uniform vec4 u_pose;
  uniform float u_scale;
  uniform float u_entryY;
  uniform float u_perspective;
  out vec2 v_uv;
  out float v_edge;
  void main() {
    vec2 local = (a_vertex.xy - 0.5) * u_card * u_scale;
    float w = (u_perspective - u_pose.y + local.x * u_pose.z) / u_perspective;
    gl_Position = vec4(2.0 * (u_pose.x * w + local.x * u_pose.w) / u_view.x,
                       -2.0 * (local.y + u_entryY * w) / u_view.y, 0.0, w);
    v_uv = a_vertex.xy;
    v_edge = a_vertex.z;
  }`;

  const fragmentSource = `#version 300 es
  precision highp float;
  in vec2 v_uv;
  in float v_edge;
  uniform sampler2D u_media;
  uniform sampler2D u_logo;
  uniform vec2 u_mediaSize;
  uniform vec2 u_logoSize;
  uniform vec2 u_logoCenter;
  uniform vec2 u_card;
  uniform vec3 u_background;
  uniform float u_opacity;
  uniform float u_blur;
  uniform float u_frost;
  uniform bool u_split;
  uniform bool u_mediaReady;
  uniform bool u_logoReady;
  uniform bool u_logoVideo;
  out vec4 outColor;

  vec3 sampleCard(vec2 uv) {
    if (u_split && uv.y < 0.5) {
      if (!u_logoReady) return u_background;
      float aspect = u_logoSize.x / u_logoSize.y;
      if (u_logoVideo) {
        // Video je kompozice celé horní poloviny, stejně jako její HTML fallback.
        float boxAspect = u_card.x / (u_card.y * 0.5);
        vec2 cover = vec2(min(1.0, boxAspect / aspect), min(1.0, aspect / boxAspect));
        vec2 videoUV = (vec2(uv.x, uv.y * 2.0) - 0.5) * cover + 0.5;
        float lod = max(0.0, log2(max(1.0, u_blur * u_logoSize.x * cover.x / u_card.x)));
        return textureLod(u_logo, videoUV, lod).rgb;
      }
      float width = min(u_card.x * 0.58, u_card.y * 0.21 * aspect);
      vec2 size = vec2(width, width / aspect) / u_card;
      vec2 logoUV = (uv - u_logoCenter) / size + 0.5;
      if (any(lessThan(logoUV, vec2(0.0))) || any(greaterThan(logoUV, vec2(1.0)))) return u_background;
      float lod = max(0.0, log2(max(1.0, u_blur * u_logoSize.x / width)));
      vec4 logo = textureLod(u_logo, logoUV, lod);
      return logo.rgb + u_background * (1.0 - logo.a);
    }
    if (!u_mediaReady) return vec3(0.0, 6.0/255.0, 9.0/255.0);
    float regionHeight = u_card.y * (u_split ? 0.5 : 1.0);
    vec2 mediaUV = vec2(uv.x, u_split ? (uv.y - 0.5) * 2.0 : uv.y);
    float sourceAspect = u_mediaSize.x / u_mediaSize.y;
    float boxAspect = u_card.x / regionHeight;
    vec2 cover = vec2(min(1.0, boxAspect / sourceAspect), min(1.0, sourceAspect / boxAspect));
    mediaUV = (mediaUV - 0.5) * cover + 0.5;
    float lod = max(0.0, log2(max(1.0, u_blur * u_mediaSize.x * cover.x / u_card.x)));
    vec4 photo = textureLod(u_media, mediaUV, lod);
    return photo.rgb + vec3(0.0, 6.0/255.0, 9.0/255.0) * (1.0 - photo.a);
  }

  float iceHash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float iceNoise(vec2 p) {
    vec2 cell = floor(p), t = fract(p);
    t = t * t * (3.0 - 2.0 * t);
    return mix(mix(iceHash(cell), iceHash(cell + vec2(1.0, 0.0)), t.x),
      mix(iceHash(cell + vec2(0.0, 1.0)), iceHash(cell + 1.0), t.x), t.y);
  }

  void main() {
    vec3 color;
    if (u_frost > 0.0001) {
      // Pevná struktura na kartě: jeden vzorek média, žádné rozdělení RGB.
      float cloud = iceNoise(v_uv * vec2(7.0, 11.0));
      float detail = iceNoise(v_uv * vec2(27.0, 39.0) + cloud * 1.7);
      vec2 bend = vec2(cloud - 0.5, detail - 0.5) * 0.004 * u_frost;
      color = sampleCard(clamp(v_uv + bend, 0.0, 1.0));
      float edge = pow(1.0 - 2.0 * min(min(v_uv.x, 1.0 - v_uv.x), min(v_uv.y, 1.0 - v_uv.y)), 3.0);
      float ridge = abs(detail - 0.53);
      float aa = max(0.012, fwidth(detail));
      float fracture = 1.0 - smoothstep(aa, aa * 2.0, ridge);
      float frost = u_frost * (0.045 + cloud * 0.10 + edge * 0.055);
      color = mix(color, vec3(0.81, 0.92, 0.96), frost);
      color += vec3(0.90, 0.96, 1.0) * fracture * cloud * 0.035 * u_frost;
    } else {
      color = sampleCard(v_uv);
    }
    // Vyhlazení pouze vnějšího obrysu; není potřeba velký MSAA buffer.
    float coverage = smoothstep(0.0, max(fwidth(v_edge), 0.000001), v_edge);
    float alpha = u_opacity * coverage;
    outColor = vec4(color * alpha, alpha);
  }`;

  window.createPortfolioRenderer = (viewport, onFailure) => {
    const canvas = document.createElement('canvas');
    let gl;
    try {
      gl = canvas.getContext('webgl2', {
        alpha: true, antialias: false, depth: false, stencil: false,
        premultipliedAlpha: true, powerPreference: 'high-performance'
      });
    } catch (_) { return null; }
    if (!gl) return null;
    canvas.className = 'carousel-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    const textures = new Map();
    const points = new Float32Array(384);
    let program, buffer, vao, dummy, disposed = false, stamp = 0;
    let width = 1, height = 1, placeholder;
    const uniforms = {};
    const maxTextureSize = Math.min(2048, gl.getParameter(gl.MAX_TEXTURE_SIZE));
    const maxViewport = gl.getParameter(gl.MAX_VIEWPORT_DIMS);

    function dispose() {
      if (disposed) return;
      disposed = true;
      for (const entry of textures.values()) {
        if (entry.media) gl.deleteTexture(entry.media.texture);
        if (entry.logo) gl.deleteTexture(entry.logo.texture);
      }
      textures.clear();
      gl.deleteTexture(dummy);
      gl.deleteBuffer(buffer);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(program);
      canvas.removeEventListener('webglcontextlost', contextLost);
      canvas.remove();
      viewport.classList.remove('is-webgl');
    }

    function fail() { dispose(); onFailure?.(); }
    function contextLost(event) { event.preventDefault(); fail(); }
    canvas.addEventListener('webglcontextlost', contextLost, { passive: false });

    function shader(type, source) {
      const item = gl.createShader(type);
      gl.shaderSource(item, source);
      gl.compileShader(item);
      return item;
    }

    function configureTexture(texture) {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    }

    function missingPreview() {
      if (placeholder) return placeholder;
      placeholder = document.createElement('canvas');
      placeholder.width = placeholder.height = 512;
      const ctx = placeholder.getContext('2d');
      ctx.fillStyle = '#000609'; ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = '#FBFEFF'; ctx.font = '300 20px "coolvetica", Arial, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('Náhled není dostupný', 256, 256);
      return placeholder;
    }

    function upload(previous, element, logo, missing) {
      const video = element?.tagName === 'VIDEO';
      let source = missing ? missingPreview() : element;
      let w = source?.videoWidth || source?.naturalWidth || (source?.tagName === 'CANVAS' ? source.width : 0);
      let h = source?.videoHeight || source?.naturalHeight || (source?.tagName === 'CANVAS' ? source.height : 0);
      if (!w || !h || (video && !missing && source.readyState < 2)) return previous;
      const key = missing ? 'missing' : (element.currentSrc || element.src);
      const time = video && !missing ? element.currentTime : -1;
      if (previous?.element === source && previous.key === key && previous.time === time) return previous;
      const originalSource = source;
      // SVG je rastrováno jednou ve vyšším rozlišení, ne v každém snímku.
      const scale = logo ? Math.min(1024 / w, maxTextureSize / h) : Math.min(1, maxTextureSize / w, maxTextureSize / h);
      if (scale !== 1 && !video) {
        const raster = document.createElement('canvas');
        raster.width = Math.max(1, Math.round(w * scale));
        raster.height = Math.max(1, Math.round(h * scale));
        const ctx = raster.getContext('2d');
        ctx.drawImage(source, 0, 0, raster.width, raster.height);
        source = raster; w = raster.width; h = raster.height;
      }
      const texture = previous?.texture || gl.createTexture();
      configureTexture(texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      if (previous && previous.width === w && previous.height === h) {
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, source);
      } else {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      }
      gl.generateMipmap(gl.TEXTURE_2D);
      return { texture, element: originalSource, key, time, width: w, height: h };
    }

    try {
      const vertex = shader(gl.VERTEX_SHADER, vertexSource);
      const fragment = shader(gl.FRAGMENT_SHADER, fragmentSource);
      program = gl.createProgram();
      gl.attachShader(program, vertex); gl.attachShader(program, fragment);
      gl.linkProgram(program);
      gl.deleteShader(vertex); gl.deleteShader(fragment);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('WebGL program unavailable');
      for (const name of ['view','card','pose','scale','entryY','perspective','media','logo','mediaSize','logoSize','logoCenter','background','opacity','blur','frost','split','mediaReady','logoReady','logoVideo']) {
        uniforms[name] = gl.getUniformLocation(program, 'u_' + name);
      }
      vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      buffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, points.byteLength, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0);
      dummy = gl.createTexture(); configureTexture(dummy);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0,6,9,255]));
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
      viewport.append(canvas);
    } catch (_) { dispose(); return null; }

    return {
      dispose,
      resize(w, h) {
        width = w; height = h;
        const ratio = Math.min(window.devicePixelRatio || 1, 2, maxViewport[0] / w, maxViewport[1] / h, Math.sqrt(8000000 / Math.max(1, w * h)));
        const bw = Math.max(1, Math.round(w * ratio)), bh = Math.max(1, Math.round(h * ratio));
        if (canvas.width !== bw || canvas.height !== bh) {
          canvas.width = bw; canvas.height = bh;
          gl.viewport(0, 0, bw, bh);
        }
      },
      draw(items, geometry) {
        if (disposed) return false;
        try {
          stamp++;
          // Uploady všech změněných fotek/videa proběhnou před kreslením.
          for (const item of items) {
            let entry = textures.get(item.index);
            if (!entry) { entry = {}; textures.set(item.index, entry); }
            entry.stamp = stamp;
            entry.media = upload(entry.media, item.frame?.asset, false, item.frame?.missing);
            entry.logo = upload(entry.logo, item.frame?.logo, true, false);
          }
          gl.useProgram(program); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
          gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
          gl.uniform2f(uniforms.view, width, height);
          gl.uniform2f(uniforms.card, geometry.width, geometry.clipHeight);
          gl.uniform1f(uniforms.perspective, geometry.perspective);
          gl.uniform1i(uniforms.media, 0); gl.uniform1i(uniforms.logo, 1);
          for (const item of items) {
            const entry = textures.get(item.index);
            gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, entry.media?.texture || dummy);
            gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, entry.logo?.texture || dummy);
            gl.uniform2f(uniforms.mediaSize, entry.media?.width || 1, entry.media?.height || 1);
            gl.uniform2f(uniforms.logoSize, entry.logo?.width || 1, entry.logo?.height || 1);
            gl.uniform1i(uniforms.mediaReady, !!entry.media); gl.uniform1i(uniforms.logoReady, !!entry.logo);
            gl.uniform1i(uniforms.logoVideo, !!item.frame?.logoVideo);
            gl.uniform1i(uniforms.split, item.split);
            gl.uniform2f(uniforms.logoCenter, item.logoCenter[0], item.logoCenter[1]);
            gl.uniform3f(uniforms.background, ...item.background);
            gl.uniform4f(uniforms.pose, item.x, item.pose.z, Math.sin(item.angle), Math.cos(item.angle));
            gl.uniform1f(uniforms.scale, item.scale ?? 1);
            gl.uniform1f(uniforms.entryY, item.y || 0);
            gl.uniform1f(uniforms.opacity, item.opacity);
            gl.uniform1f(uniforms.blur, item.blur);
            gl.uniform1f(uniforms.frost, item.frost);
            let cursor = 0;
            points[cursor++] = 0.5; points[cursor++] = 0.5; points[cursor++] = 1;
            for (const point of [...item.outline, item.outline[0]]) {
              points[cursor++] = point[0]; points[cursor++] = point[1]; points[cursor++] = 0;
            }
            if (cursor > points.length) throw new Error('Card outline buffer overflow');
            gl.bufferSubData(gl.ARRAY_BUFFER, 0, points.subarray(0, cursor));
            gl.drawArrays(gl.TRIANGLE_FAN, 0, cursor / 3);
          }
          // Omezit paměť textur při delším procházení projektů.
          if (textures.size > 8) {
            const old = [...textures.entries()].filter(([, value]) => value.stamp !== stamp).sort((a,b) => a[1].stamp-b[1].stamp);
            for (const [index, entry] of old) {
              if (textures.size <= 8) break;
              if (entry.media) gl.deleteTexture(entry.media.texture);
              if (entry.logo) gl.deleteTexture(entry.logo.texture);
              textures.delete(index);
            }
          }
          viewport.classList.add('is-webgl');
          return true;
        } catch (_) { fail(); return false; }
      }
    };
  };
})();

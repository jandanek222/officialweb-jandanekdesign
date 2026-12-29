import {
  ACESFilmicToneMapping, Box3, BufferGeometry, CanvasTexture, Color, ColorManagement, DataTexture, DirectionalLight,
  DoubleSide, EdgesGeometry, ExtrudeGeometry, Float32BufferAttribute, Group, HalfFloatType,
  LineBasicMaterial, LineSegments, InstancedMesh, IcosahedronGeometry, Object3D, MeshStandardMaterial, LinearFilter, LinearMipmapLinearFilter,
  Mesh, MeshBasicMaterial, MeshPhysicalMaterial, NoToneMapping, PerspectiveCamera,
  PlaneGeometry, PMREMGenerator, Scene, Shape, Path, ShaderChunk, SRGBColorSpace, UnsignedByteType,
  Vector2, Vector3, Vector4, WebGLRenderer, WebGLRenderTarget
} from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { LOGO_SVG } from './logo-svg.js';
import { renderPixelRatio, textTextureSize } from './glass-performance.js';
import { makeIceVolume, ICE_PARS, ICE_SURFACE, ICE_NORMAL, ICE_TRANSMISSION } from './ice-volume.js';
import { LANDSCAPE, landscapeRefraction } from './hero-landscape.js';

// Menší kompozice uprostřed hero; logo má optický posun kvůli hornímu dílu.
export const COMPOSITION = Object.freeze({
  desktop: { aspect: 3840 / 1768, logoWidth: 0.525, textWidth: 0.82 },
  mobile: { aspect: 1080 / 1718, logoWidth: 0.70, textWidth: 0.92 },
  logoCenterY: 0.48,
  textCenterY: 0.5,
  cameraFov: 35,
  backgroundZ: -65,
  depth: 14.4,
  bevel: 0.9
});

// Jednou připravené skutečné obrysy zadní plochy, včetně otvorů v písmenech.
// Hrany uvnitř triangulace se vyruší: do skla se nedostane drátěná síť.
export function makeRearEdgeTexture(geometry) {
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  const positions = geometry.attributes.position;
  const index = geometry.index;
  const edges = new Map();
  const vertex = i => index ? index.getX(i) : i;
  const key = i => `${positions.getX(i).toFixed(4)},${positions.getY(i).toFixed(4)}`;
  for (let i = 0, count = index ? index.count : positions.count; i < count; i += 3) {
    const triangle = [vertex(i), vertex(i + 1), vertex(i + 2)];
    if (triangle.some(v => Math.abs(positions.getZ(v) - box.min.z) > 0.0001)) continue;
    for (let e = 0; e < 3; e++) {
      const a = triangle[e], b = triangle[(e + 1) % 3];
      const ka = key(a), kb = key(b), id = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
      const edge = edges.get(id);
      if (edge) edge.count++;
      else edges.set(id, { count: 1, ax: positions.getX(a), ay: positions.getY(a), bx: positions.getX(b), by: positions.getY(b) });
    }
  }
  const contours = [...edges.values()].filter(edge => edge.count === 1);
  const padding = 1;
  const bounds = new Vector4(box.min.x - padding, box.min.y - padding,
    box.max.x - box.min.x + padding * 2, box.max.y - box.min.y + padding * 2);
  const width = 1536, height = Math.ceil(width * bounds.w / bounds.z);
  const data = new Uint8Array(width * height * 4);
  const sx = width / bounds.z, sy = height / bounds.w;
  const radius = 0.65;
  const smooth = (a, b, value) => {
    const t = Math.max(0, Math.min(1, (value - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  for (let i = 3; i < data.length; i += 4) data[i] = 255;
  for (const edge of contours) {
    const dx = edge.bx - edge.ax, dy = edge.by - edge.ay;
    const length2 = dx * dx + dy * dy;
    if (length2 < 0.00000001) continue;
    const left = Math.max(0, Math.floor((Math.min(edge.ax, edge.bx) - radius - bounds.x) * sx));
    const right = Math.min(width - 1, Math.ceil((Math.max(edge.ax, edge.bx) + radius - bounds.x) * sx));
    const bottom = Math.max(0, Math.floor((Math.min(edge.ay, edge.by) - radius - bounds.y) * sy));
    const top = Math.min(height - 1, Math.ceil((Math.max(edge.ay, edge.by) + radius - bounds.y) * sy));
    for (let y = bottom; y <= top; y++) for (let x = left; x <= right; x++) {
      const px = bounds.x + (x + 0.5) / sx, py = bounds.y + (y + 0.5) / sy;
      const t = Math.max(0, Math.min(1, ((px - edge.ax) * dx + (py - edge.ay) * dy) / length2));
      const distance = Math.hypot(px - edge.ax - dx * t, py - edge.ay - dy * t);
      const offset = (y * width + x) * 4;
      // R: úzký odlesk; G: měkký kontrast zkosené zadní hrany.
      data[offset] = Math.max(data[offset], Math.round((1 - smooth(0.03, 0.24, distance)) * 255));
      data[offset + 1] = Math.max(data[offset + 1], Math.round((1 - smooth(0.1, radius, distance)) * 255));
    }
  }
  const texture = new DataTexture(data, width, height);
  texture.name = 'Danek rear bevel contours';
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return { texture, bounds, rearZ: box.min.z, contourCount: contours.length };
}

// Průsvitné spojnice čela a zadní plochy ve všech skutečných ostrých rozích.
// Sledují původní vrcholy i zkosení; hladké oblouky a diagonály ploch se nekreslí.
export function makeDepthEdges(geometry) {
  const positions = geometry.attributes.position, indices = geometry.index;
  const nodes = new Map();
  const key = (x, y, z) => `${x.toFixed(4)},${y.toFixed(4)},${z.toFixed(4)}`;
  const vertex = i => indices ? indices.getX(i) : i;
  const node = i => {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
    const id = key(x, y, z);
    if (!nodes.has(id)) nodes.set(id, { id, x, y, z, neighbors: new Set() });
    return nodes.get(id);
  };
  for (let i = 0, count = indices ? indices.count : positions.count; i < count; i += 3) {
    const triangle = [node(vertex(i)), node(vertex(i + 1)), node(vertex(i + 2))];
    for (let e = 0; e < 3; e++) {
      const a = triangle[e], b = triangle[(e + 1) % 3];
      a.neighbors.add(b); b.neighbors.add(a);
    }
  }
  const candidates = new EdgesGeometry(geometry, 30);
  const points = candidates.attributes.position;
  const segments = [], used = new Set();
  let cornerCount = 0;
  const add = (a, b) => {
    const id = a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`;
    if (used.has(id)) return;
    used.add(id);
    segments.push(a.x, a.y, a.z, b.x, b.y, b.z);
  };
  const followBevel = (start, direction) => {
    let current = start;
    for (let step = 0; step < 16; step++) {
      let next = null, advance = Infinity, distance = Infinity;
      for (const neighbor of current.neighbors) {
        const dz = (neighbor.z - current.z) * direction;
        if (dz <= 0.00001) continue;
        const dxy = (neighbor.x - current.x) ** 2 + (neighbor.y - current.y) ** 2;
        if (dz < advance - 0.00001 || (Math.abs(dz - advance) < 0.00001 && dxy < distance)) {
          next = neighbor; advance = dz; distance = dxy;
        }
      }
      if (!next) break;
      add(current, next); current = next;
    }
  };
  for (let i = 0; i < points.count; i += 2) {
    if (Math.abs(points.getZ(i + 1) - points.getZ(i)) < COMPOSITION.depth - 0.001) continue;
    if (Math.hypot(points.getX(i + 1) - points.getX(i), points.getY(i + 1) - points.getY(i)) > 0.001) continue;
    const a = nodes.get(key(points.getX(i), points.getY(i), points.getZ(i)));
    const b = nodes.get(key(points.getX(i + 1), points.getY(i + 1), points.getZ(i + 1)));
    if (!a || !b) continue;
    add(a, b);
    followBevel(a, Math.sign(a.z)); followBevel(b, Math.sign(b.z));
    cornerCount++;
  }
  candidates.dispose();
  const edgeGeometry = new BufferGeometry();
  edgeGeometry.setAttribute('position', new Float32BufferAttribute(segments, 3));
  const edgeMaterial = new LineBasicMaterial({
    color: '#d9f2fb', transparent: true, opacity: 0.16,
    depthTest: false, depthWrite: false, toneMapped: false
  });
  const edges = new LineSegments(edgeGeometry, edgeMaterial);
  edges.name = 'Glass depth and inner-corner edges';
  edges.renderOrder = 1;
  edges.userData.cornerCount = cornerCount;
  return edges;
}

// Led kombinuje čiré kapsy, vnitřní lomové plochy a místní mléčný zákal.
// Struktura drží souřadnice loga. Žádný červenomodrý rozklad světla.
export function makeGlassMaterial() {
  const material = new MeshPhysicalMaterial({
    color: '#eefbff',
    metalness: 0,
    roughness: 0.055,
    // Průhled se počítá ve shaderu z připraveného nápisu. Nula vypne drahý
    // automatický průchod Three.js, který by celé pozadí vyráběl každý snímek.
    transmission: 0,
    opacity: 1,
    ior: 1.31,
    thickness: COMPOSITION.depth + COMPOSITION.bevel * 2,
    attenuationColor: '#d8eef5',
    attenuationDistance: 160,
    dispersion: 0,
    clearcoat: 0.58,
    clearcoatRoughness: 0.025,
    envMapIntensity: 1.35
  });
  material.defines.USE_TRANSMISSION = '';
  const refraction = {
    transmission: { value: 1 },
    thickness: { value: material.thickness },
    attenuationColor: { value: material.attenuationColor },
    attenuationDistance: { value: material.attenuationDistance },
    transmissionSamplerMap: { value: null },
    transmissionSamplerSize: { value: new Vector2(1, 1) }
  };
  material.userData.refraction = refraction;
  const interior = {
    danekInteriorMap: { value: null },
    danekInteriorBounds: { value: new Vector4(0, 0, 1, 1) },
    danekLocalCamera: { value: new Vector3(0, 0, 500) },
    danekRearPlaneZ: { value: -material.thickness / 2 },
    danekInteriorStrength: { value: 0 }
  };
  material.userData.interior = interior;
  const ice = {
    danekIceMap: { value: null },
    danekIceMin: { value: new Vector3() },
    danekIceSize: { value: new Vector3(1, 1, 1) },
    danekIceStrength: { value: 0 }
  };
  material.userData.ice = ice;
  material.onBeforeCompile = shader => {
    const marker = '#include <transmission_fragment>';
    const vertexMarker = '#include <begin_vertex>';
    if (!shader.fragmentShader.includes(marker) || !shader.vertexShader.includes(vertexMarker)) {
      throw new Error('Materiál skla vyžaduje přiloženou verzi Three.js.');
    }
    const transmission = ShaderChunk.transmission_fragment
      .replace('vec4 transmitted = getIBLVolumeRefraction(', `
        float danekEdge = pow(1.0 - clamp(abs(dot(n, v)), 0.0, 1.0), 0.75);
        float danekBlur = mix(danekTransmissionBlur, danekEdgeBlur, danekEdge)
          + danekIceSurface.r * 0.12 * danekIceStrength;
        vec4 transmitted = getIBLVolumeRefraction(`)
      .replace('n, v, material.roughness,', 'n, v, danekBlur,')
      .replace('material.transmissionAlpha = mix(', `
        // Lom k zadní ploše v souřadnicích samotného loga, nikoli obrazovky.
        // Jeden další vzorek textury, bez dalšího renderu nebo kopie objektu.
        vec3 danekLocalN = normalize(vDanekLocalNormal);
        float danekDetailFace = smoothstep(0.45, 0.9, danekLocalN.z);
        if (danekInteriorStrength > 0.0 && danekDetailFace > 0.0) {
          vec3 danekIncident = normalize(vDanekLocalPosition - danekLocalCamera);
          vec3 danekInsideRay = refract(danekIncident, danekLocalN, 1.0 / material.ior);
          if (danekInsideRay.z < -0.05) {
            float danekTravel = max(0.0, (danekRearPlaneZ - vDanekLocalPosition.z) / danekInsideRay.z);
            vec2 danekRearXY = vDanekLocalPosition.xy + danekInsideRay.xy * danekTravel;
            vec2 danekDetailUV = (danekRearXY - danekInteriorBounds.xy) / danekInteriorBounds.zw;
            vec2 danekRearEdge = texture2D(danekInteriorMap, danekDetailUV).rg;
            float danekDetail = danekInteriorStrength * danekDetailFace;
            transmitted.rgb *= 1.0 - danekRearEdge.g * 0.18 * danekDetail;
            transmitted.rgb += vec3(0.11, 0.15, 0.17) * danekRearEdge.r * danekDetail;
          }
        }
        ${ICE_TRANSMISSION}
        material.transmissionAlpha = mix(`);
    // Průhled čte uložený podklad; nevzniká další render scény.
    const transmissionPars = ShaderChunk.transmission_pars_fragment
      .replace('vec4 transmittedLight;', 'vec4 transmittedLight = vec4(0.0);');
    Object.assign(shader.uniforms, refraction, interior, ice);
    shader.uniforms.danekTransmissionBlur = { value: 0.10 };
    shader.uniforms.danekEdgeBlur = { value: 0.28 };
    const varyings = 'varying vec3 vDanekLocalPosition;\nvarying vec3 vDanekLocalNormal;\n';
    shader.vertexShader = varyings + shader.vertexShader.replace(vertexMarker,
      vertexMarker + '\nvDanekLocalPosition = transformed;\nvDanekLocalNormal = normal;');
    shader.fragmentShader = varyings + ICE_PARS +
      'uniform sampler2D danekInteriorMap;\nuniform vec4 danekInteriorBounds;\n' +
      'uniform vec3 danekLocalCamera;\nuniform float danekRearPlaneZ;\nuniform float danekInteriorStrength;\n' +
      'uniform float danekTransmissionBlur;\n' +
      'uniform float danekEdgeBlur;\n' + shader.fragmentShader
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + ICE_SURFACE)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + ICE_NORMAL)
        .replace('#include <clearcoat_normal_fragment_maps>', `#include <clearcoat_normal_fragment_maps>
          #ifdef USE_CLEARCOAT
            // Lesklé mikroplošky kopírují led: záblesk vzniká natočením ke světlu.
            clearcoatNormal = normalize(mix(nonPerturbedNormal, normal, 0.8));
          #endif`)
        .replace('#include <transmission_pars_fragment>', transmissionPars)
        .replace(marker, transmission);
  };
  material.customProgramCacheKey = () => 'danek-ice-facets-v35';
  return material;
}

export function setRefractionBackground(material, texture) {
  const uniforms = material.userData.refraction;
  uniforms.transmissionSamplerMap.value = texture;
  uniforms.transmissionSamplerSize.value.set(texture.image.width, texture.image.height);
}

// Stejný HDR buffer, barevný prostor, mipmapy a 4× MSAA jako původní
// automatický průchod Three.js. Obnoví se pouze při změně velikosti nebo textu.
export function createRefractionCache(renderer, scene, camera, logo) {
  const target = new WebGLRenderTarget(1, 1, {
    generateMipmaps: true,
    type: (renderer.extensions.has('EXT_color_buffer_half_float') ||
      renderer.extensions.has('EXT_color_buffer_float')) ? HalfFloatType : UnsignedByteType,
    minFilter: LinearMipmapLinearFilter,
    samples: 4,
    stencilBuffer: false,
    resolveDepthBuffer: false,
    resolveStencilBuffer: false,
    colorSpace: ColorManagement.workingColorSpace
  });
  const viewport = new Vector4();
  let dirty = true;
  return {
    invalidate() { dirty = true; },
    refresh(mobile) {
      if (!dirty) return;
      renderer.getCurrentViewport(viewport);
      const scale = mobile ? 0.8 : 1;
      target.setSize(viewport.z * scale, viewport.w * scale);
      const previousTarget = renderer.getRenderTarget();
      const previousToneMapping = renderer.toneMapping;
      const wasVisible = logo.visible;
      try {
        logo.visible = false;
        renderer.setRenderTarget(target);
        renderer.toneMapping = NoToneMapping;
        renderer.render(scene, camera);
      } finally {
        renderer.setRenderTarget(previousTarget);
        renderer.toneMapping = previousToneMapping;
        logo.visible = wasVisible;
      }
      setRefractionBackground(logo.children[0].material, target.texture);
      dirty = false;
    },
    dispose() { target.dispose(); }
  };
}

// Mírně nepravidelný obrys s několika malými odštípnutími. Hustší body jsou
// jen na obvodu, nikoli v celé ploše; původní otvory i devět dílů zůstávají.
export function makeIceShape(shape) {
  const contour = (path, hole = false) => {
    let points = path.getPoints(10);
    if (points[0].distanceToSquared(points.at(-1)) < 0.00000001) points.pop();
    // SVG obsahuje i rovné kubické úseky. Jejich nadbytečné body by po
    // deformaci vytvořily T-spoje mezi triangulací čela a boční stěnou.
    points = points.filter((b, i, all) => {
      const a = all[(i + all.length - 1) % all.length], c = all[(i + 1) % all.length];
      const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
      return Math.abs(cross) > 0.000001;
    });
    const area = points.reduce((sum, a, i) => {
      const b = points[(i + 1) % points.length];
      return sum + a.x * b.y - b.x * a.y;
    }, 0);
    const inward = Math.sign(area) * (hole ? -1 : 1);
    const result = [];
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length];
      const dx = b.x - a.x, dy = b.y - a.y, length = Math.hypot(dx, dy);
      if (length < 0.00001) continue;
      const seed = Math.abs(Math.sin(a.x * 0.79 + a.y * 1.13 + b.x * 0.23));
      const chipped = length > 14 && seed > 0.67;
      const steps = Math.max(1, Math.ceil(length / (chipped ? 3.2 : 10)));
      const chipCenter = 0.30 + seed * 0.4;
      for (let j = 0; j < steps; j++) {
        const t = j / steps;
        const ripple = Math.sin(j * 2.39 + a.x) * 0.035 * Math.sin(Math.PI * t);
        const chip = chipped
          ? Math.max(0, 1 - Math.abs(t - chipCenter) * length / 3.2) * 0.32 : 0;
        const amount = ripple + chip;
        result.push(new Vector2(a.x + dx * t - dy / length * inward * amount,
          a.y + dy * t + dx / length * inward * amount));
      }
    }
    return result;
  };
  const frozen = new Shape(contour(shape));
  frozen.holes = shape.holes.map(hole => new Path(contour(hole, true)));
  return frozen;
}

// Stejná deterministická deformace pro těleso a spojnice hran. Zadní plocha
// zůstává v rovině kvůli přesnému průhledu; čelo a boky se lehce zvlní.
export function deformIceGeometry(geometry) {
  const positions = geometry.attributes.position;
  const halfDepth = COMPOSITION.depth / 2 + COMPOSITION.bevel;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
    const front = Math.max(0, Math.min(1, (z + halfDepth) / (2 * halfDepth)));
    const wave = Math.sin(x * 0.19 + y * 0.27);
    positions.setXYZ(i,
      x + Math.sin(y * 0.28 + x * 0.11) * 0.085 * front,
      y + Math.sin(x * 0.17 - y * 0.23) * 0.085 * front,
      z + front * front * (wave * 0.12 + Math.cos(x * 0.63 - y * 0.37) * 0.045));
  }
  positions.needsUpdate = true;
  if (geometry.attributes.normal) geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
}

export function makeLogo() {
  const material = makeGlassMaterial();
  const group = new Group();
  const parts = [];
  const parsed = new SVGLoader().parse(LOGO_SVG);
  for (const path of parsed.paths) {
    for (const shape of SVGLoader.createShapes(path)) {
      const geometry = new ExtrudeGeometry(makeIceShape(shape), {
        steps: 1,
        depth: COMPOSITION.depth,
        bevelEnabled: true,
        bevelThickness: COMPOSITION.bevel,
        bevelSize: COMPOSITION.bevel,
        bevelOffset: -COMPOSITION.bevel,
        bevelSegments: 4,
        curveSegments: 10
      });
      geometry.translate(-197.78 / 2, -48.24 / 2, -COMPOSITION.depth / 2);
      // Otočení celého objemu zachová orientaci povrchu i otvor v prvním písmenu.
      geometry.rotateX(Math.PI);
      parts.push(geometry);
    }
  }
  // Přesných devět dílů loga sdílí materiál a vykreslí se jedním příkazem.
  const joined = mergeGeometries(parts, false);
  const merged = mergeVertices(joined, 0.000001);
  joined.dispose();
  group.userData.componentCount = parts.length;
  parts.forEach(geometry => geometry.dispose());
  const depthEdges = makeDepthEdges(merged);
  deformIceGeometry(merged);
  deformIceGeometry(depthEdges.geometry);
  const detail = makeRearEdgeTexture(merged);
  const uniforms = material.userData.interior;
  uniforms.danekInteriorMap.value = detail.texture;
  uniforms.danekInteriorBounds.value.copy(detail.bounds);
  uniforms.danekRearPlaneZ.value = detail.rearZ;
  uniforms.danekInteriorStrength.value = 0.75;
  const ice = makeIceVolume(merged);
  material.userData.ice.danekIceMap.value = ice.texture;
  material.userData.ice.danekIceMin.value.copy(ice.min);
  material.userData.ice.danekIceSize.value.copy(ice.size);
  material.userData.ice.danekIceStrength.value = 1;
  material.addEventListener('dispose', () => { detail.texture.dispose(); ice.texture.dispose(); });
  const mesh = new Mesh(merged, material);
  mesh.onBeforeRender = (_renderer, _scene, camera) => {
    camera.getWorldPosition(uniforms.danekLocalCamera.value);
    mesh.worldToLocal(uniforms.danekLocalCamera.value);
  };
  group.add(mesh, depthEdges);
  const bounds = new Box3().setFromObject(group);
  group.userData.width = bounds.getSize(new Vector3()).x;
  return group;
}

export function layoutFor(width, height, mobile, logoWidth, mobilePan = false, landscape = false) {
  const composition = landscape ? (mobile ? LANDSCAPE.mobile : LANDSCAPE.desktop) : (mobile ? COMPOSITION.mobile : COMPOSITION.desktop);
  const worldWidth = logoWidth / (mobile && mobilePan ? 1.8 : composition.logoWidth);
  const worldHeight = worldWidth * height / width;
  const distance = worldHeight / (2 * Math.tan(COMPOSITION.cameraFov * Math.PI / 360));
  const backdropScale = (distance - COMPOSITION.backgroundZ) / distance;
  return {
    distance, worldWidth, worldHeight,
    logoY: (0.5 - (landscape ? composition.logoCenterY : COMPOSITION.logoCenterY)) * worldHeight,
    backdropWidth: worldWidth * backdropScale,
    backdropHeight: worldHeight * backdropScale
  };
}


// Přesné koncové polohy z projekce skutečných vrcholů, včetně hloubky a náklonu.
// Počítá se jen při změně rozměrů, nikoliv během scrollování.
export function mobilePanRange(logo, camera, inset = 0.08) {
  const limit = 1 - inset * 2;
  const fx = camera.projectionMatrix.elements[0];
  let start = -Infinity, end = Infinity;
  const point = new Vector3();
  logo.position.x = 0;
  logo.updateMatrixWorld(true);
  for (const object of logo.children) {
    const positions = object.geometry?.attributes.position;
    if (!positions) continue;
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i).applyMatrix4(object.matrixWorld);
      const edge = limit * (camera.position.z - point.z) / fx;
      start = Math.max(start, -edge - point.x);
      end = Math.min(end, edge - point.x);
    }
  }
  return Number.isFinite(start) && Number.isFinite(end) ? { start, end } : { start: 0, end: 0 };
}

// Centrování podle skutečných hran písmen, včetně dvou řádků na mobilu.
// Neposune se ani po načtení webfontu nebo při použití náhradního písma.
export function textLayout(context, width, height, mobile) {
  const composition = mobile ? COMPOSITION.mobile : COMPOSITION.desktop;
  const lines = mobile ? ['BRAND', 'DESIGNER'] : ['BRAND DESIGNER'];
  const capHeight = context.measureText('H').actualBoundingBoxAscent || 180;
  const metrics = lines.map(line => {
    const metric = context.measureText(line);
    return {
      left: metric.actualBoundingBoxLeft ?? 0,
      right: metric.actualBoundingBoxRight ?? metric.width,
      ascent: metric.actualBoundingBoxAscent ?? capHeight,
      descent: metric.actualBoundingBoxDescent ?? 0
    };
  });
  const widest = Math.max(1, ...metrics.map(metric => metric.left + metric.right));
  // Stejné měřítko v obou osách zachová přirozený tvar řezu Regular.
  // Menší nejdelší řádek je symetricky odsazený uvnitř společného rámu.
  const scale = width * composition.textWidth / widest;
  const scaleX = scale, scaleY = scale;
  const textHeight = capHeight * scale;
  const lineStep = textHeight * 1.20;
  const top = Math.min(...metrics.map((metric, index) => index * lineStep - metric.ascent * scaleY));
  const bottom = Math.max(...metrics.map((metric, index) => index * lineStep + metric.descent * scaleY));
  const offsetY = height * COMPOSITION.textCenterY - (top + bottom) / 2;
  return lines.map((text, index) => ({
    text,
    x: width / 2 + (metrics[index].left - metrics[index].right) * scaleX / 2,
    y: offsetY + index * lineStep,
    scaleX, scaleY
  }));
}

function textTexture(mobile, size) {
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D není dostupný.');
  const { width, height } = canvas;
  context.fillStyle = '#000609';
  context.fillRect(0, 0, width, height);
  context.fillStyle = '#FBFEFF';
  context.font = '400 256px "coolvetica", "Helvetica Neue", Helvetica, Arial, sans-serif';
  context.textAlign = 'left';
  context.textBaseline = 'alphabetic';
  textLayout(context, width, height, mobile).forEach(line => {
    context.save();
    context.translate(line.x, line.y);
    context.scale(line.scaleX, line.scaleY);
    context.fillText(line.text, 0, 0);
    context.restore();
  });
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearFilter;
  texture.generateMipmaps = false;
  return texture;
}

function studioEnvironment(renderer) {
  const studio = new Scene();
  studio.background = new Color('#080f16');
  const geometry = new PlaneGeometry(1, 1);
  const panels = [
    { position: [-4, 4, 6], size: [2.8, 5], color: '#FBFEFF', power: 8.5 },
    { position: [1, 1.2, 7], size: [4, 5], color: '#FBFEFF', power: 0.38 },
    { position: [5, 1, 3], size: [0.8, 6], color: '#bcecff', power: 2.2 },
    { position: [-1, -4, 3], size: [7, 0.5], color: '#e4efff', power: 6.5 },
    { position: [1, 4, -3], size: [4, 1.2], color: '#FBFEFF', power: 4 },
    { position: [-1.5, 2.4, 6], size: [0.35, 0.65], color: '#FBFEFF', power: 16 }
  ];
  for (const panel of panels) {
    const mesh = new Mesh(geometry, new MeshBasicMaterial({
      color: new Color(panel.color).multiplyScalar(panel.power), side: DoubleSide
    }));
    mesh.position.set(...panel.position);
    mesh.scale.set(...panel.size, 1);
    mesh.lookAt(0, 0, 0);
    studio.add(mesh);
  }
  const generator = new PMREMGenerator(renderer);
  try {
    return generator.fromScene(studio, 0.018, 0.1, 30, { size: 256 });
  } finally {
    generator.dispose();
    geometry.dispose();
    studio.children.forEach(mesh => mesh.material.dispose());
  }
}

export function createGlassView(stage) {
  const landscape = stage.hasAttribute('data-hero-landscape');
  const renderer = new WebGLRenderer({ antialias: true, alpha: landscape, powerPreference: 'high-performance' });
  const canvas = renderer.domElement;
  canvas.className = 'glass-hero__canvas';
  canvas.setAttribute('aria-hidden', 'true');
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  let shaderError = false;
  renderer.debug.onShaderError = () => { shaderError = true; };
  const scene = new Scene();
  scene.background = landscape ? null : new Color('#000609');
  if (landscape) renderer.setClearColor('#000609', 0);
  const camera = new PerspectiveCamera(COMPOSITION.cameraFov, 1, 0.1, 2000);
  let logo, backdrop, environment, mode = null, texture, refractionCache;
  let panMode = false, panRange = { start: 0, end: 0 };
  const chipGeometry = new IcosahedronGeometry(1, 0);
  const chipMaterial = new MeshStandardMaterial({color: '#e5f7ff', roughness: 0.12, metalness: 0.15, transparent: true, opacity: 0.8});
  const chips = new InstancedMesh(chipGeometry, chipMaterial, 32);
  chips.count = 0; chips.frustumCulled = false;
  scene.add(chips);
  const particles = [], dummy = new Object3D();
  let lastX = null, lastY = null, lastTime = 0, lastBurst = 0;
  let disposed = false;
  let bufferWidth = 0, bufferHeight = 0, bufferRatio = 0;
  let textureAspect = 0, textureWidth = 0, textureHeight = 0;
  let landscapeImages = '';

  function dispose() {
    if (disposed) return;
    disposed = true;
    logo?.children.forEach(object => {
      object.geometry.dispose();
      object.material.dispose();
    });
    backdrop?.geometry.dispose();
    backdrop?.material.dispose();
    texture?.dispose();
    environment?.dispose();
    refractionCache?.dispose();
    chipGeometry.dispose(); chipMaterial.dispose();
    renderer.dispose();
    canvas.remove();
  }

  try {
    logo = makeLogo();
    window.DanekLoader?.complete('geometry');
    scene.add(logo);
    environment = studioEnvironment(renderer);
    scene.environment = environment.texture;
    window.DanekLoader?.complete('environment');
    backdrop = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ toneMapped: false }));
    backdrop.position.z = COMPOSITION.backgroundZ;
    scene.add(backdrop);
    const key = new DirectionalLight('#FBFEFF', 6.8);
    key.position.set(-80, 100, 160);
    scene.add(key);
    const rim = new DirectionalLight('#dcefff', 2.8);
    rim.position.set(100, -40, 80);
    scene.add(rim);
    refractionCache = createRefractionCache(renderer, scene, camera, logo);
    (stage.querySelector('[data-landscape-logo]') || stage).appendChild(canvas);
  } catch (error) {
    dispose();
    throw error;
  }

  return {
    canvas,
    refreshTypography() { mode = null; },
    resize(width, height, mobile, mobilePan = false) {
      if (disposed || width <= 0 || height <= 0) return;
      const pixelRatio = renderPixelRatio(width, height, window.devicePixelRatio, mobile);
      if (width !== bufferWidth || height !== bufferHeight || pixelRatio !== bufferRatio) {
        renderer.setDrawingBufferSize(width, height, pixelRatio);
        bufferWidth = width; bufferHeight = height; bufferRatio = pixelRatio;
        refractionCache.invalidate();
      }
      camera.aspect = width / height;
      if (panMode !== (mobile && mobilePan)) refractionCache.invalidate();
      panMode = !landscape && mobile && mobilePan;
      const layout = layoutFor(width, height, mobile, logo.userData.width, panMode, landscape);
      camera.position.set(0, 0, layout.distance);
      camera.updateProjectionMatrix();
      logo.position.set(0, layout.logoY, 0);
      if (panMode) {
        logo.rotation.set(-0.045, -0.07, 0, 'YXZ');
        panRange = mobilePanRange(logo, camera);
      }
      backdrop.scale.set(layout.backdropWidth, layout.backdropHeight, 1);
      const textSize = textTextureSize(width, height, pixelRatio, mobile, Math.min(4096, renderer.capabilities.maxTextureSize));
      const imageState = landscape ? [...stage.querySelectorAll('[data-hero-layer]')].map(image => `${image.currentSrc || image.src}:${image.naturalWidth}`).join('|') : '';
      if (mode !== mobile || imageState !== landscapeImages || textureWidth !== textSize.width || textureHeight !== textSize.height || Math.abs(textureAspect - camera.aspect) > 0.00001) {
        texture?.dispose();
        if (landscape) {
          const source = landscapeRefraction(stage, textSize.width, textSize.height);
          if (!source) throw new Error('Canvas 2D není dostupný.');
          texture = new CanvasTexture(source);
          texture.colorSpace = SRGBColorSpace;
          texture.minFilter = LinearFilter;
          texture.generateMipmaps = false;
        } else texture = textTexture(mobile, textSize);
        texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
        backdrop.material.map = texture;
        backdrop.material.needsUpdate = true;
        mode = mobile;
        textureAspect = camera.aspect;
        textureWidth = textSize.width; textureHeight = textSize.height;
        landscapeImages = imageState;
        refractionCache.invalidate();
      }
    },
    render(x, y, allowChips = false, scrollProgress = 0) {
      if (disposed) return;
      const now = performance.now();
      const dt = lastTime ? Math.min((now - lastTime) / 1000, 0.05) : 1 / 60;
      const speed = lastX === null ? 0 : Math.hypot(x - lastX, y - lastY) / dt;
      lastX = x; lastY = y; lastTime = now;
      logo.rotation.set(x, y, 0, 'YXZ');
      const progress = Math.max(0, Math.min(1, scrollProgress));
      logo.position.x = panMode ? panRange.start + (panRange.end - panRange.start) * progress : 0;
      logo.updateMatrixWorld(true);
      if (!allowChips) particles.length = 0;
      if (allowChips && speed > 1.6 && now - lastBurst > 180) {
        lastBurst = now;
        const positions = logo.children[0].geometry.attributes.position;
        for (let i = 0; i < 5 && particles.length < 32; i++) {
          const point = new Vector3().fromBufferAttribute(positions, Math.floor(Math.random() * positions.count));
          logo.localToWorld(point);
          particles.push({point, velocity: new Vector3((Math.random() - .5) * 18, 3 + Math.random() * 8, Math.random() * 10), age: 0, life: .7 + Math.random() * .5, size: .25 + Math.random() * .5, spin: Math.random() * 6});
        }
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i]; p.age += dt;
        if (p.age >= p.life) { particles.splice(i, 1); continue; }
        p.velocity.y -= 38 * dt; p.point.addScaledVector(p.velocity, dt);
      }
      chips.count = particles.length;
      particles.forEach((p, i) => {
        dummy.position.copy(p.point); dummy.rotation.set(p.age * 4 + p.spin, p.age * 3, p.spin);
        const scale = p.size * Math.min(1, (p.life - p.age) * 5);
        dummy.scale.set(scale, scale * .65, scale * 1.3); dummy.updateMatrix(); chips.setMatrixAt(i, dummy.matrix);
      });
      if (chips.count) chips.instanceMatrix.needsUpdate = true;
      chips.visible = false;
      // Fotografie jsou v DOM, a proto fungují i přes file://. WebGL používá
      // jejich složený obraz pouze uvnitř skla; neprůhledná plocha nesmí zakrýt údolí.
      backdrop.visible = true;
      refractionCache.refresh(mode);
      backdrop.visible = !landscape;
      chips.visible = true;
      renderer.render(scene, camera);
      if (shaderError) throw new Error('Grafický ovladač nepodporuje materiál skla.');
    },
    hasActiveEffects() { return particles.length > 0; },
    dispose
  };
}

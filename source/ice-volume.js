import { Data3DTexture, LinearFilter, LinearMipmapLinearFilter, Vector3 } from 'three';

// Neměnný objem ledu: R = zákal, G = lomové trhliny, B = vzduch, A = reliéf.
// Připravuje se jen při vytvoření loga. Žádný šum se nepočítá každý snímek.
export function makeIceVolume(geometry) {
  geometry.computeBoundingBox();
  const min = geometry.boundingBox.min.clone();
  const size = geometry.boundingBox.getSize(new Vector3());
  const width = 512, height = 128, depth = 40;
  const data = new Uint8Array(width * height * depth * 4);
  const mask = new Uint8Array(width * height);
  const positions = geometry.attributes.position, index = geometry.index;
  const vertex = i => index ? index.getX(i) : i;
  const clamp = x => Math.max(0, Math.min(1, x));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

  // Průmět skutečných trojúhelníků: v otvorech a mezi díly neleží žádný led.
  for (let i = 0, count = index ? index.count : positions.count; i < count; i += 3) {
    const p = [vertex(i), vertex(i + 1), vertex(i + 2)].map(v => [
      (positions.getX(v) - min.x) / size.x * width,
      (positions.getY(v) - min.y) / size.y * height
    ]);
    const [a, b, c] = p;
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(area) < 0.00001) continue;
    const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])));
    const x1 = Math.min(width - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
    const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1])));
    const y1 = Math.min(height - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - a[0], dy = y + 0.5 - a[1];
      const u = (dx * (c[1] - a[1]) - dy * (c[0] - a[0])) / area;
      const v = ((b[0] - a[0]) * dy - (b[1] - a[1]) * dx) / area;
      if (u >= -0.001 && v >= -0.001 && u + v <= 1.001) mask[y * width + x] = 1;
    }
  }

  let seed = 0x1ba2026;
  const random = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };
  const lattice = Float32Array.from({ length: 32 * 32 * 32 }, random);
  const noise = (x, y, z) => {
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
    let tx = x - ix, ty = y - iy, tz = z - iz;
    tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty); tz = tz * tz * (3 - 2 * tz);
    const x0 = ix & 31, x1 = (ix + 1) & 31;
    const y0 = (iy & 31) * 32, y1 = ((iy + 1) & 31) * 32;
    const z0 = (iz & 31) * 1024, z1 = ((iz + 1) & 31) * 1024;
    const a = lattice[z0 + y0 + x0], b = lattice[z0 + y1 + x0];
    const c = lattice[z1 + y0 + x0], d = lattice[z1 + y1 + x0];
    const ab = a + (lattice[z0 + y0 + x1] - a) * tx;
    const bb = b + (lattice[z0 + y1 + x1] - b) * tx;
    const cb = c + (lattice[z1 + y0 + x1] - c) * tx;
    const db = d + (lattice[z1 + y1 + x1] - d) * tx;
    const front = ab + (bb - ab) * ty, back = cb + (db - cb) * ty;
    return front + (back - front) * tz;
  };

  // Čiré kapsy střídají nestejnoměrné mléčné shluky, ne plošná bílá mlha.
  for (let z = 0; z < depth; z++) for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const offset = ((z * height + y) * width + x) * 4;
    data[offset + 3] = 128;
    if (!mask[y * width + x]) continue;
    const px = (x + 0.5) / width * size.x, py = (y + 0.5) / height * size.y, pz = (z + 0.5) / depth * size.z;
    const broad = noise(px * 0.10 + 3, py * 0.10 + 8, pz * 0.13 + 5);
    const medium = noise(px * 0.31 + 12, py * 0.31 + 2, pz * 0.34 + 18);
    const grain = noise(px * 1.15, py * 1.15, pz * 1.15);
    const cloud = smooth(0.38, 0.74, broad * 0.72 + medium * 0.28);
    data[offset] = Math.round((0.035 + cloud * 0.69) * 255);
    data[offset + 3] = Math.round((0.30 + medium * 0.38 + grain * 0.26) * 255);
  }

  // Lokální protáhlé lomové plochy různých směrů; žádná pravidelná síť.
  // Každá větev zabírá jen malý výřez objemu, takže příprava zůstává krátká.
  const drawFracture = (cx, cy, cz, ax, ay, az, length, spread, strength) => {
    const n = new Vector3(ax, ay, az).normalize();
    const tangent = new Vector3(0, 0, 1).cross(n).normalize();
    const bitangent = n.clone().cross(tangent).normalize();
    const rx = Math.hypot(tangent.x * length, bitangent.x * spread) + Math.abs(n.x) * 0.75;
    const ry = Math.hypot(tangent.y * length, bitangent.y * spread) + Math.abs(n.y) * 0.75;
    const rz = Math.hypot(tangent.z * length, bitangent.z * spread) + Math.abs(n.z) * 0.75;
    const from = [Math.max(0, Math.floor((cx - rx) / size.x * width)), Math.max(0, Math.floor((cy - ry) / size.y * height)), Math.max(0, Math.floor((cz - rz) / size.z * depth))];
    const to = [Math.min(width - 1, Math.ceil((cx + rx) / size.x * width)), Math.min(height - 1, Math.ceil((cy + ry) / size.y * height)), Math.min(depth - 1, Math.ceil((cz + rz) / size.z * depth))];
    for (let z = from[2]; z <= to[2]; z++) for (let y = from[1]; y <= to[1]; y++) for (let x = from[0]; x <= to[0]; x++) {
      if (!mask[y * width + x]) continue;
      const dx = (x + 0.5) / width * size.x - cx, dy = (y + 0.5) / height * size.y - cy, dz = (z + 0.5) / depth * size.z - cz;
      const u = (dx * tangent.x + dy * tangent.y + dz * tangent.z) / length;
      const v = (dx * bitangent.x + dy * bitangent.y + dz * bitangent.z) / spread;
      const edge = 1 - smooth(0.45, 1, u * u + v * v);
      if (edge <= 0) continue;
      const warp = Math.sin(u * 13 + v * 3) * 0.13 + Math.sin(v * 17 - u * 6) * 0.06;
      const distance = Math.abs(dx * n.x + dy * n.y + dz * n.z + warp);
      const crack = (1 - smooth(0.08, 0.55, distance)) * edge * strength;
      const offset = ((z * height + y) * width + x) * 4;
      data[offset + 1] = Math.max(data[offset + 1], Math.round(crack * 255));
      // Puklina jemně naruší i reliéf, takže ji zachytí skutečný odlesk.
      data[offset + 3] = Math.min(255, data[offset + 3] + Math.round(crack * 10));
    }
  };
  for (let i = 0; i < 160; i++) {
    const cx = random() * size.x, cy = random() * size.y, cz = random() * size.z;
    const angle = random() * Math.PI * 2;
    const ax = Math.cos(angle), ay = Math.sin(angle), az = (random() - 0.5) * 0.65;
    const length = 3 + random() * 12, spread = 1.6 + random() * 5;
    drawFracture(cx, cy, cz, ax, ay, az, length, spread, 0.5 + random() * 0.45);
    if (i % 3 === 0) drawFracture(cx + ay * length * 0.25, cy - ax * length * 0.25, cz,
      Math.cos(angle + 0.5), Math.sin(angle + 0.5), az - 0.2, length * 0.55, spread * 0.6, 0.55);
  }

  // Drobné zachycené bublinky, některé protažené směrem zamrzání.
  for (let i = 0; i < 11000; i++) {
    const cx = random() * width, cy = random() * height, cz = random() * depth;
    const radius = 0.45 + random() * 0.8, stretch = 1 + random() * 1.8;
    for (let z = Math.max(0, Math.floor(cz - radius)); z <= Math.min(depth - 1, Math.ceil(cz + radius)); z++)
      for (let y = Math.max(0, Math.floor(cy - radius * stretch)); y <= Math.min(height - 1, Math.ceil(cy + radius * stretch)); y++)
        for (let x = Math.max(0, Math.floor(cx - radius)); x <= Math.min(width - 1, Math.ceil(cx + radius)); x++) {
          if (!mask[y * width + x]) continue;
          const d = Math.hypot(x + 0.5 - cx, (y + 0.5 - cy) / stretch, z + 0.5 - cz) / radius;
          const offset = ((z * height + y) * width + x) * 4;
          const airy = (1 - smooth(0.15, 1, d)) * (0.25 + data[offset] / 255 * 0.75);
          data[offset + 2] = Math.max(data[offset + 2], Math.round(airy * 255));
        }
  }
  const texture = new Data3DTexture(data, width, height, depth);
  texture.name = 'Danek frozen volume: cloud / fracture / air / relief';
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return { texture, min, size };
}

// Jen čtyři vzorky objemu na fragment: povrch + tři pevné hloubky.
// Hloubky sledují lom světla a logo, nikoli souřadnice obrazovky.
export const ICE_PARS = /* glsl */`
uniform highp sampler3D danekIceMap;
uniform vec3 danekIceMin;
uniform vec3 danekIceSize;
uniform float danekIceStrength;
vec4 danekIceAt(vec3 p) {
  return texture(danekIceMap, clamp((p - danekIceMin) / danekIceSize, 0.0, 1.0));
}
`;

export const ICE_SURFACE = /* glsl */`
vec4 danekIceSurface = danekIceAt(vDanekLocalPosition);
roughnessFactor = clamp(roughnessFactor + danekIceStrength *
  (danekIceSurface.r * 0.22 + danekIceSurface.b * 0.08 + danekIceSurface.g * 0.025), 0.04, 1.0);
`;

export const ICE_NORMAL = /* glsl */`
vec3 danekDpDx = dFdx(-vViewPosition), danekDpDy = dFdy(-vViewPosition);
vec3 danekR1 = cross(danekDpDy, normal), danekR2 = cross(normal, danekDpDx);
float danekDet = dot(danekDpDx, danekR1);
vec3 danekGradient = sign(danekDet) * (dFdx(danekIceSurface.a) * danekR1 + dFdy(danekIceSurface.a) * danekR2);
normal = normalize(abs(danekDet) * normal - danekGradient * (0.065 * danekIceStrength));
`;

export const ICE_TRANSMISSION = /* glsl */`
vec3 danekIceNormal = normalize(vDanekLocalNormal);
vec3 danekIceIncident = normalize(vDanekLocalPosition - danekLocalCamera);
vec3 danekIceRay = refract(danekIceIncident, danekIceNormal, 1.0 / material.ior);
// Horní/zadní rovina ohraničuje délku. U bočních stěn ji omezí i X a Y.
vec3 danekRaySign = step(vec3(0.0), danekIceRay) * 2.0 - 1.0;
vec3 danekRaySafe = danekRaySign * max(abs(danekIceRay), vec3(0.0001));
vec3 danekExit = (danekIceMin + step(vec3(0.0), danekIceRay) * danekIceSize - vDanekLocalPosition) / danekRaySafe;
float danekIceLength = clamp(min(danekExit.x, min(danekExit.y, danekExit.z)), 0.0, material.thickness * 1.6);
vec3 danekIceA = danekIceAt(vDanekLocalPosition + danekIceRay * danekIceLength * 0.20).rgb;
vec3 danekIceB = danekIceAt(vDanekLocalPosition + danekIceRay * danekIceLength * 0.51).rgb;
vec3 danekIceC = danekIceAt(vDanekLocalPosition + danekIceRay * danekIceLength * 0.82).rgb;
float danekCloud = dot(vec3(danekIceA.r, danekIceB.r, danekIceC.r), vec3(0.36, 0.34, 0.30));
float danekFracture = max(danekIceA.g, max(danekIceB.g * 0.88, danekIceC.g * 0.70));
float danekAir = max(danekIceA.b, max(danekIceB.b * 0.85, danekIceC.b * 0.68));
float danekFrozen = clamp(danekCloud * 0.78 + danekFracture * 0.50 + danekAir * 0.60, 0.0, 0.78) * danekIceStrength;
// Čiré kapsy propouštějí nápis, zákal a pukliny jej místně rozptylují.
float danekScatter = 0.055 + danekCloud * 0.24 + danekFracture * 0.35 + danekAir * 0.40;
vec3 danekFrozenLight = vec3(0.63, 0.82, 0.90) * danekScatter;
transmitted.rgb = mix(transmitted.rgb, danekFrozenLight, danekFrozen);
transmitted.rgb += vec3(0.55, 0.72, 0.80) *
  (danekFracture * 0.10 + danekAir * 0.16) * danekIceStrength;
material.transmission *= 1.0 - danekFrozen * 0.20;
`;

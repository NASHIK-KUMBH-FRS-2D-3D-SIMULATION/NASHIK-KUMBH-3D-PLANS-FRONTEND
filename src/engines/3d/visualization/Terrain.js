import * as THREE from 'three';

/**
 * The open land round the station by day: dry earth with patches of green grass running out to
 * the horizon, as round Nashik (and as in the station team's reference tour). Photographed ground
 * (Poly Haven, CC0) when its files are in /public/textures/pbr:
 *   brown_mud_dry/{diff,nor,rough}.jpg — the dry soil
 *   leafy_grass/{diff,nor,rough}.jpg   — the grass patches
 * Until they are there (or if one fails to load) the same ground is drawn from built-in soil and
 * grass textures, so nothing breaks.
 *
 * So that a small photo never shows as a repeating pattern over kilometres of land: the soil is
 * read at two scales and turned (and blended by a large noise), the grass grows in irregular
 * patches from a ≈ 900 m and a ≈ 240 m noise, and a gentle ≈ 600 m light / dark variation runs
 * over everything; surface relief fades out with distance (no shimmer from the air).
 */

/** Plan size of one soil / grass photo on the ground (m). */
export const SOIL_TILE_M = 5;
const GRASS_TILE_M = 4;
/** Size of the ground plane (m) — SiteBuilder's 20 km square. */
const GROUND_M = 20000;
/** Large-scale patch / brightness noise: one repeat per this many metres. */
const MASK_M = 900;
/** Share of the land under grass (higher: less grass). */
const GRASS_THRESHOLD = 0.56;
/** Colour balance of the photographs to the dry, sunlit ochre earth and green grass of the reference. */
const SOIL_TINT = new THREE.Color(1.32, 1.2, 1.0);
const GRASS_TINT = new THREE.Color(0.95, 1.05, 0.85);

/** Deterministic random numbers (the same land on every load). */
function rng(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Smooth, wrapping value noise on a size × size tile with `cells` cells across. */
function noiseLayer(size, cells, rnd) {
  const v = Array.from({ length: cells * cells }, rnd);
  const at = (i, j) => v[(((j % cells) + cells) % cells) * cells + (((i % cells) + cells) % cells)];
  const s = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const fx = (x / size) * cells;
    const fy = (y / size) * cells;
    const i = Math.floor(fx);
    const j = Math.floor(fy);
    const tx = s(fx - i);
    const ty = s(fy - j);
    const a = at(i, j) + (at(i + 1, j) - at(i, j)) * tx;
    const b = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * tx;
    return a + (b - a) * ty;
  };
}

/** A canvas filled pixel by pixel: `fn(x, y)` → [r, g, b] (0–255). */
function paint(size, fn) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  if (!g) return c;
  const img = g.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const [r, gg, b] = fn(x, y);
      const o = (y * size + x) * 4;
      img.data[o] = r;
      img.data[o + 1] = gg;
      img.data[o + 2] = b;
      img.data[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

/** Built-in dry soil (until the photo loads): ochre earth, darker clods and fine grit. Wraps. */
function soilCanvas(size) {
  const r = rng(11);
  const a = noiseLayer(size, 6, r);
  const b = noiseLayer(size, 23, r);
  const c = noiseLayer(size, 97, r);
  const d = noiseLayer(size, 260, r);
  return paint(size, (x, y) => {
    const n = a(x, y) * 0.35 + b(x, y) * 0.3 + c(x, y) * 0.2 + d(x, y) * 0.15;
    const k = 0.78 + n * 0.42;
    return [150 * k, 133 * k, 106 * k];
  });
}

/** Built-in grass (until the photo loads): green blades over earth showing through. Wraps. */
function grassCanvas(size) {
  const r = rng(29);
  const a = noiseLayer(size, 9, r);
  const b = noiseLayer(size, 61, r);
  const c = noiseLayer(size, 300, r);
  return paint(size, (x, y) => {
    const n = a(x, y) * 0.3 + b(x, y) * 0.3 + c(x, y) * 0.4;
    const earth = Math.max(0, Math.min(1, (0.42 - n) * 6));
    const k = 0.75 + n * 0.5;
    return [(72 + earth * 50) * k, (98 + earth * 10) * k, (44 + earth * 30) * k];
  });
}

/** Large-scale land noise (linear data): r grass patches, g patch edges, b light / dark. Wraps. */
function maskCanvas(size) {
  const r = rng(53);
  const p1 = noiseLayer(size, 4, r);
  const p2 = noiseLayer(size, 11, r);
  const p3 = noiseLayer(size, 29, r);
  const e1 = noiseLayer(size, 7, r);
  const e2 = noiseLayer(size, 37, r);
  const l1 = noiseLayer(size, 3, r);
  const l2 = noiseLayer(size, 13, r);
  return paint(size, (x, y) => [
    255 * (p1(x, y) * 0.55 + p2(x, y) * 0.3 + p3(x, y) * 0.15),
    255 * (e1(x, y) * 0.6 + e2(x, y) * 0.4),
    255 * (l1(x, y) * 0.7 + l2(x, y) * 0.3),
  ]);
}

/** A flat-coloured 1k canvas (placeholder relief map). */
function flat(color, size = 1024) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = color;
    g.fillRect(0, 0, size, size);
  }
  return c;
}

/**
 * A repeating texture that starts as `fallback` (a 1k canvas) and becomes the photo at `url` once
 * it has loaded (also 1k: WebGL2 keeps a texture's first size). A missing file keeps the fallback.
 */
function photoOr(url, fallback, srgb, onPhoto) {
  const t = new THREE.Texture(fallback);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  t.needsUpdate = true;
  if (url) {
    new THREE.ImageLoader().load(
      url,
      (img) => {
        if (img.width !== fallback.width || img.height !== fallback.height) return;
        t.image = img;
        t.needsUpdate = true;
        onPhoto?.();
      },
      undefined,
      () => {}
    );
  }
  return t;
}

/**
 * The day ground: a lit, shadow-receiving material for SiteBuilder's 20 km ground plane (its UVs
 * run 0…1 across the plane). Returns null where there is no canvas (tests in Node).
 * @param {{ trackMaterial?: (m: THREE.Material) => THREE.Material }} [materials]
 * @returns {THREE.MeshStandardMaterial | null}
 */
export function terrainMaterial(materials) {
  if (typeof document === 'undefined') return null;
  const PBR = (set, map) => `/textures/pbr/${set}/${map}.jpg`;
  const size = 1024;
  // The soil photo is tinted to the reference's light ochre; the built-in soil is already that colour
  const uniforms = {
    tGrass: { value: null },
    tGrassN: { value: null },
    tGrassR: { value: null },
    tMask: { value: null },
    uMaskScale: { value: SOIL_TILE_M / MASK_M },
    uGrassScale: { value: SOIL_TILE_M / GRASS_TILE_M },
    uGrassLo: { value: GRASS_THRESHOLD },
    uSoilTint: { value: new THREE.Color(1, 1, 1) },
    uGrassTint: { value: new THREE.Color(1, 1, 1) },
  };
  const soil = photoOr(PBR('brown_mud_dry', 'diff'), soilCanvas(size), true, () => uniforms.uSoilTint.value.copy(SOIL_TINT));
  const soilN = photoOr(PBR('brown_mud_dry', 'nor'), flat('#8080ff'), false);
  const soilR = photoOr(PBR('brown_mud_dry', 'rough'), flat('#e8e8e8'), false);
  const repeat = GROUND_M / SOIL_TILE_M;
  for (const t of [soil, soilN, soilR]) t.repeat.set(repeat, repeat);
  uniforms.tGrass.value = photoOr(PBR('leafy_grass', 'diff'), grassCanvas(size), true, () => uniforms.uGrassTint.value.copy(GRASS_TINT));
  uniforms.tGrassN.value = photoOr(PBR('leafy_grass', 'nor'), flat('#8080ff'), false);
  uniforms.tGrassR.value = photoOr(PBR('leafy_grass', 'rough'), flat('#f0f0f0'), false);
  const mask = new THREE.CanvasTexture(maskCanvas(512));
  mask.colorSpace = THREE.NoColorSpace;
  mask.wrapS = mask.wrapT = THREE.RepeatWrapping;
  uniforms.tMask.value = mask;

  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: soil,
    normalMap: soilN,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: soilR,
    roughness: 1,
    metalness: 0,
    envMapIntensity: 0.55,
  });
  mat.name = 'terrain';
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D tGrass;
        uniform sampler2D tGrassN;
        uniform sampler2D tGrassR;
        uniform sampler2D tMask;
        uniform float uMaskScale;
        uniform float uGrassScale;
        uniform float uGrassLo;
        uniform vec3 uSoilTint;
        uniform vec3 uGrassTint;`
      )
      .replace(
        '#include <map_fragment>',
        `
        // Land: soil at two scales (the second turned), grass patches, gentle large-scale light / dark
        vec2 tuv = vMapUv;
        vec4 mk = texture2D( tMask, tuv * uMaskScale );
        vec4 mk2 = texture2D( tMask, tuv * uMaskScale * 3.7 + vec2( 0.31, 0.67 ) );
        float patchN = mk.r * 0.7 + mk2.g * 0.3;
        float grassAmt = smoothstep( uGrassLo, uGrassLo + 0.09, patchN );
        vec2 tuv2 = mat2( 0.8, -0.6, 0.6, 0.8 ) * tuv * 0.29 + vec2( 0.17, 0.53 );
        vec2 guv = tuv * uGrassScale;
        // (two scales always blended, so no single repeat shows at a low angle)
        vec2 tuv3 = mat2( 0.28, 0.96, -0.96, 0.28 ) * tuv * 0.071 + vec2( 0.61, 0.11 );
        vec3 soilC = mix( texture2D( map, tuv ).rgb, texture2D( map, tuv2 ).rgb, 0.3 + 0.4 * smoothstep( 0.25, 0.75, mk2.b ) );
        soilC = mix( soilC, texture2D( map, tuv3 ).rgb, 0.3 ) * uSoilTint;
        vec3 grassC = texture2D( tGrass, guv ).rgb * uGrassTint;
        diffuseColor.rgb *= mix( soilC, grassC, grassAmt ) * ( 0.86 + 0.28 * mk.b );
        `
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `
        float roughnessFactor = roughness;
        #ifdef USE_ROUGHNESSMAP
          roughnessFactor *= mix( texture2D( roughnessMap, tuv ).g, texture2D( tGrassR, guv ).g, grassAmt );
        #endif
        `
      )
      .replace(
        'vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;',
        `vec3 mapN = mix( texture2D( normalMap, tuv ).xyz, texture2D( tGrassN, guv ).xyz, grassAmt ) * 2.0 - 1.0;
        // Relief only near the viewer: from the air the land reads by its colour, without shimmer
        mapN.xy *= 1.0 - smoothstep( 80.0, 700.0, length( vViewPosition ) );`
      );
  };
  mat.customProgramCacheKey = () => 'terrain-v1';
  // Released with the scene's other textures
  materials?.textures?.push(soil, soilN, soilR, uniforms.tGrass.value, uniforms.tGrassN.value, uniforms.tGrassR.value, mask);
  return materials?.trackMaterial ? materials.trackMaterial(mat) : mat;
}

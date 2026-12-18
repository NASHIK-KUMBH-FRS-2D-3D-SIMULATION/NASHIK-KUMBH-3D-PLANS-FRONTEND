import * as THREE from 'three';
import { TOWN } from '../../../data/city.js';

/**
 * The town round the station (data/city.js; Nasik Road only), drawn to look like a real Indian
 * town rather than blocks: photographed Poly Haven surfaces (CC0, public/textures/pbr — weathered
 * concrete for stains and ambient occlusion, plaster and rough-plaster relief, asphalt relief),
 * sampled by world position so every building, whatever its size, carries them at true scale.
 * Each building has its own façade: windows with frames, sills and sunshades (chajjas) in a rhythm
 * of its own, blank party walls at the sides, and on the shop rows rolling shutters and signboards
 * at street level. Balconies with solid parapets, stair head-rooms (mumty) and black water tanks on
 * the roofs, footpaths and kerbs, road markings, and trees in clusters along the avenues and in
 * the parks. Everything is instanced (a few draw calls for some two thousand buildings). At night
 * some windows are lit.
 *
 * @param {{ groups: Record<string, THREE.Group>, materials: import('../visualization/MaterialManager.js').MaterialManager }} deps
 * @returns {{ group: THREE.Group | null, setNight: (dark: boolean) => void, count: number }}
 */
export function buildCity({ groups, materials }) {
  if (!TOWN) return { group: null, setNight: () => {}, count: 0 };
  const group = new THREE.Group();
  group.name = 'city';
  (groups.city ?? groups.ground).add(group);

  // ---- photographed surfaces (Poly Haven, CC0) ----
  const hasDom = typeof document !== 'undefined';
  const photo = (url) => (hasDom ? materials.imageTexture(url) : null);
  const data = (url, fill) => {
    if (!hasDom) return null;
    const t = materials._loaded(url, fill);
    t.colorSpace = THREE.NoColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    materials.textures.push(t);
    return t;
  };
  const TEX = {
    stain: photo('/textures/pbr/concrete_wall_008/diff.jpg'),
    ao: data('/textures/pbr/concrete_wall_008/ao.jpg', '#ffffff'),
    plasterNor: data('/textures/pbr/plastered_wall_02/nor.jpg', '#8080ff'),
    roofNor: data('/textures/pbr/white_plaster_rough_02/nor.jpg', '#8080ff'),
    asphaltNor: data('/textures/pbr/asphalt_02/nor.jpg', '#8080ff'),
  };
  const night = { value: 0 };

  /**
   * World-space surface for an instanced material: stains / AO from the weathered-concrete photo
   * and relief from a normal map, both at true scale (`scale` metres per repeat). `body` adds the
   * building façade (windows, shops) on walls.
   */
  const townMaterial = ({ nor, scale, stainAmt, body = false, key }) => {
    const mat = materials.trackMaterial(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0 }));
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        uNight: night,
        uStain: { value: TEX.stain },
        uAo: { value: TEX.ao },
        uNor: { value: nor },
        uScale: { value: scale },
        uStainAmt: { value: stainAmt },
        uHasTex: { value: hasDom ? 1 : 0 },
      });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 aStyle;\nvarying vec3 vTP;\nvarying vec3 vTN;\nvarying vec4 vStyle;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vec4 tp = vec4(transformed, 1.0);
          vec3 tn = objectNormal;
          #ifdef USE_INSTANCING
            tp = instanceMatrix * tp;
            tn = mat3(instanceMatrix) * tn;
          #endif
          vTP = (modelMatrix * tp).xyz;
          vTN = normalize(mat3(modelMatrix) * tn);
          vStyle = aStyle;`
        );
      let frag = shader.fragmentShader.replace(
        '#include <common>',
        `#include <common>
        uniform float uNight; uniform sampler2D uStain; uniform sampler2D uAo; uniform sampler2D uNor;
        uniform float uScale; uniform float uStainAmt; uniform float uHasTex;
        varying vec3 vTP; varying vec3 vTN; varying vec4 vStyle;
        float townWin = 0.0;
        float h21(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        // World coordinates on the face: along the wall and up (walls), or across the ground (tops)
        vec2 townUV() {
          if (abs(vTN.y) > 0.5) return vTP.xz;
          return vec2(abs(vTN.x) > abs(vTN.z) ? vTP.z : vTP.x, vTP.y);
        }`
      );
      frag = frag.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 wuv = townUV();
        if (uHasTex > 0.5) {
          // Stains and weathering from the photographed concrete (two scales), ambient occlusion
          float s1 = dot(texture2D(uStain, wuv / uScale).rgb, vec3(0.333));
          float s2 = dot(texture2D(uStain, wuv / (uScale * 3.7) + 0.31).rgb, vec3(0.333));
          float st = clamp(0.8 + 0.7 * (0.6 * s1 + 0.4 * s2 - 0.45), 0.7, 1.1);
          diffuseColor.rgb *= mix(1.0, st, uStainAmt);
          diffuseColor.rgb *= mix(1.0, texture2D(uAo, wuv / uScale).r, 0.35 * uStainAmt);
        }
        ${body ? FACADE_GLSL : ''}`
      );
      frag = frag.replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        if (uHasTex > 0.5) {
          vec3 nm = texture2D(uNor, townUV() / uScale).xyz * 2.0 - 1.0;
          vec3 N = normalize(vTN);
          vec3 T = abs(N.y) > 0.5 ? vec3(1.0, 0.0, 0.0) : (abs(N.x) > abs(N.z) ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0));
          vec3 Bv = abs(N.y) > 0.5 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
          vec3 wn = normalize(T * nm.x * 0.8 + Bv * nm.y * 0.8 + N * nm.z);
          normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz);
        }`
      );
      frag = frag.replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.12, townWin);`
      );
      frag = frag.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float lit = step(0.5, h21(floor(vec2(vTP.x + vTP.z, vTP.y) / vec2(1.7, 3.2)) + vStyle.x));
        totalEmissiveRadiance += uNight * townWin * lit * vec3(1.0, 0.78, 0.46) * 0.9;`
      );
      shader.fragmentShader = frag;
    };
    mat.customProgramCacheKey = () => `town-${key}-v2`;
    return mat;
  };

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  const col = new THREE.Color();
  /** An instanced box set (base on the ground) with per-instance colour and style (seed, face, kind, floors). */
  const boxes = (list, mat, name, shadow = true) => {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    geo.translate(0, 0.5, 0);
    const n = Math.max(1, list.length);
    const style = new Float32Array(n * 4);
    const mesh = new THREE.InstancedMesh(geo, mat, n);
    list.forEach((b, i) => {
      p.set((b.x0 + b.x1) / 2, b.y ?? 0, (b.z0 + b.z1) / 2);
      s.set(Math.max(0.01, b.x1 - b.x0), Math.max(0.01, b.h), Math.max(0.01, b.z1 - b.z0));
      mesh.setMatrixAt(i, m4.compose(p, q, s));
      mesh.setColorAt(i, col.setHex(b.color ?? 0xffffff));
      style.set([b.seed ?? 0, b.face ?? 0, b.kindNo ?? 0, b.floors ?? 0], i * 4);
    });
    geo.setAttribute('aStyle', new THREE.InstancedBufferAttribute(style, 4));
    mesh.count = list.length;
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    mesh.name = name;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
    return mesh;
  };
  const plain = (c, r = 0.95) => materials.trackMaterial(new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0 }));

  // ---- ground: block grounds, parks, forecourt, roads with footpaths and markings ----
  const groundMat = townMaterial({ nor: TEX.roofNor, scale: 6, stainAmt: 0.8, key: 'ground' });
  boxes(
    [
      ...TOWN.plots.map((r) => ({ ...r, h: 0.03, color: 0xc4beb1 })),
      ...TOWN.parks.map((r) => ({ ...r, h: 0.04, color: 0x7d8f5a })),
      ...TOWN.plazas.map((r) => ({ ...r, h: 0.05, color: 0xdcd6ca })),
    ],
    groundMat,
    'town-ground',
    false
  );
  boxes(
    TOWN.roads.map((r) => ({ ...r, h: 0.06, color: 0x55585c })),
    townMaterial({ nor: TEX.asphaltNor, scale: 5, stainAmt: 0.5, key: 'road' }),
    'town-roads',
    false
  );

  // Footpaths with kerbs along the wide roads (both edges), white dashed centre lines
  const walks = [];
  const dashes = [];
  const crossXs = TOWN.roads.filter((r) => r.z1 - r.z0 > r.x1 - r.x0).map((r) => [r.x0, r.x1]);
  const offCross = (x, pad = 0) => crossXs.every(([a, b]) => x < a - pad || x > b + pad);
  for (const r of TOWN.roads) {
    if (!(r.x1 - r.x0 > r.z1 - r.z0) || r.z1 - r.z0 < 9) continue;
    walks.push({ x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z0 + 1.8, h: 0.18, color: 0xb9b5ac });
    walks.push({ x0: r.x0, x1: r.x1, z0: r.z1 - 1.8, z1: r.z1, h: 0.18, color: 0xb9b5ac });
    const zc = (r.z0 + r.z1) / 2;
    for (let x = r.x0 + 4; x < r.x1 - 4; x += 9) if (offCross(x, 2)) dashes.push({ x0: x, x1: x + 4.5, z0: zc - 0.08, z1: zc + 0.08, h: 0.075, color: 0xf2f2ee });
  }
  boxes(walks, townMaterial({ nor: TEX.roofNor, scale: 3, stainAmt: 0.7, key: 'walk' }), 'town-footpaths', false);
  boxes(dashes, plain(0xf2f2ee, 0.7), 'town-road-markings', false);

  // ---- buildings ----
  const B = TOWN.buildings.map((b) => ({ ...b, kindNo: b.kind === 'front' ? 1 : 0, color: shade(b.color, 1) }));
  const wallMat = townMaterial({ nor: TEX.plasterNor, scale: 2.2, stainAmt: 0.35, body: true, key: 'wall' });
  boxes(B, wallMat, 'town-buildings');

  // Roof parapet (a lip all round) and the roof floor inside it, weathered concrete
  const roofMat = townMaterial({ nor: TEX.roofNor, scale: 4, stainAmt: 1, key: 'roof' });
  boxes(
    B.map((b) => ({ x0: b.x0 - 0.12, x1: b.x1 + 0.12, z0: b.z0 - 0.12, z1: b.z1 + 0.12, y: b.h, h: 0.9, color: shade(b.color, 0.92) })),
    roofMat,
    'town-roofs'
  );
  boxes(
    B.map((b) => ({ x0: b.x0 + 0.25, x1: b.x1 - 0.25, z0: b.z0 + 0.25, z1: b.z1 - 0.25, y: b.h + 0.88, h: 0.04, color: shade(ROOF_TONES[Math.floor(b.seed * ROOF_TONES.length)], 1) })),
    roofMat,
    'town-roof-floors',
    false
  );

  // Stair head-rooms (mumty) and black water tanks on the roofs
  const roomAt = (b) => ({ x: b.seed < 0.5 ? b.x0 + 0.6 : b.x1 - 3.8, z: b.face > 0 ? b.z0 + 0.6 : b.z1 - 3.6 });
  boxes(
    B.filter((b) => b.mumty).map((b) => {
      const { x, z } = roomAt(b);
      return { x0: x, x1: x + 3.2, z0: z, z1: z + 3, y: b.h + 0.9, h: 2.6, color: b.color, seed: b.seed, face: 0, kindNo: 2, floors: 1 };
    }),
    wallMat,
    'town-stair-rooms'
  );
  const tankGeo = new THREE.CylinderGeometry(0.72, 0.72, 1.35, 14);
  tankGeo.translate(0, 0.675, 0);
  const tankList = B.filter((b) => b.tank);
  const tanks = new THREE.InstancedMesh(tankGeo, plain(0x1f2226, 0.55), Math.max(1, tankList.length * 2));
  let t = 0;
  for (const b of tankList) {
    let x = b.x1 - 2.2;
    let z = b.face > 0 ? b.z0 + 2.2 : b.z1 - 2.2;
    let on = b.h + 0.9;
    if (b.mumty) {
      const r = roomAt(b);
      x = r.x + 1.6;
      z = r.z + 1.5;
      on = b.h + 3.5;
    }
    tanks.setMatrixAt(t++, m4.compose(p.set(x, on, z), q, s.set(1, 1, 1)));
    if (b.seed > 0.6 && !b.mumty) tanks.setMatrixAt(t++, m4.compose(p.set(x - 1.7, on, z), q, s.set(0.85, 0.9, 0.85)));
  }
  tanks.count = t;
  tanks.castShadow = true;
  tanks.name = 'town-tanks';
  tanks.instanceMatrix.needsUpdate = true;
  group.add(tanks);

  // Balconies on the street side of the block rows: a slab and a solid parapet, on the upper floors
  const slabs = [];
  const parapets = [];
  for (const b of B) {
    if (b.kind !== 'block' || b.floors < 2 || b.seed < 0.35) continue;
    const w = (b.x1 - b.x0) * (0.38 + 0.25 * b.seed);
    const xa = b.seed > 0.7 ? b.x0 + 1 : (b.x0 + b.x1) / 2 - w / 2;
    for (let f = 1; f < b.floors; f++) {
      const y = 0.6 + f * 3.2;
      const z0 = b.face > 0 ? b.z1 : b.z0 - 1.1;
      slabs.push({ x0: xa, x1: xa + w, z0, z1: z0 + 1.1, y: y - 0.14, h: 0.14, color: 0xbcb7ad });
      const zp = b.face > 0 ? b.z1 + 0.98 : b.z0 - 1.1;
      parapets.push({ x0: xa, x1: xa + w, z0: zp, z1: zp + 0.12, y, h: 1.0, color: b.color, seed: b.seed, face: 0, kindNo: 3 });
    }
  }
  boxes(slabs, roofMat, 'town-balcony-slabs');
  boxes(parapets, wallMat, 'town-balcony-parapets');

  // ---- trees: clusters of crowns on trunks, along the wide roads and in the parks ----
  const trees = [];
  let k = 0;
  const jitter = () => {
    k += 1;
    const v = Math.sin(k * 127.1) * 43758.5453;
    return v - Math.floor(v);
  };
  for (const pk of TOWN.parks) {
    for (let x = pk.x0 + 7; x < pk.x1 - 5; x += 11) {
      for (let z = pk.z0 + 7; z < pk.z1 - 5; z += 11) if (jitter() > 0.25) trees.push([x + (jitter() - 0.5) * 5, z + (jitter() - 0.5) * 5, 0.8 + jitter() * 0.6]);
    }
  }
  for (const r of TOWN.roads) {
    if (!(r.x1 - r.x0 > r.z1 - r.z0) || r.z1 - r.z0 < 11) continue;
    for (let x = r.x0 + 8; x < r.x1 - 8; x += 17) {
      if (!offCross(x, 6)) continue;
      trees.push([x, r.z0 + 0.9, 0.7 + jitter() * 0.4]);
      trees.push([x + 8, r.z1 - 0.9, 0.7 + jitter() * 0.4]);
    }
  }
  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.24, 1, 7);
  trunkGeo.translate(0, 0.5, 0);
  const trunks = new THREE.InstancedMesh(trunkGeo, plain(0x5a4636, 0.95), Math.max(1, trees.length));
  const crowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), plain(0xffffff, 0.92), Math.max(1, trees.length * 3));
  const GREENS = [0x4d6b33, 0x587a3a, 0x445f2d, 0x62803f, 0x3f5a2b];
  let c = 0;
  trees.forEach(([x, z, sc], i) => {
    const th = 2.6 * sc;
    trunks.setMatrixAt(i, m4.compose(p.set(x, 0, z), q, s.set(sc, th, sc)));
    for (let j = 0; j < 3; j++) {
      const r = (1.5 + jitter() * 1.1) * sc;
      p.set(x + (jitter() - 0.5) * 2.2 * sc, th + r * 0.75 + j * 0.5 * sc, z + (jitter() - 0.5) * 2.2 * sc);
      crowns.setMatrixAt(c, m4.compose(p, q, s.set(r * 1.1, r * 0.85, r * 1.1)));
      crowns.setColorAt(c++, col.setHex(GREENS[Math.floor(jitter() * GREENS.length)]));
    }
  });
  trunks.count = trees.length;
  crowns.count = c;
  for (const m of [trunks, crowns]) {
    m.castShadow = true;
    m.receiveShadow = true;
    m.instanceMatrix.needsUpdate = true;
    group.add(m);
  }
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  trunks.name = 'town-tree-trunks';
  crowns.name = 'town-tree-crowns';

  return {
    group,
    count: B.length,
    /** Night (dark theme): some windows lit. */
    setNight(dark) {
      night.value = dark ? 1 : 0;
    },
  };
}

/** Sun-bleached roof slabs: light concrete greys and buffs, some with white heat-reflective coat. */
const ROOF_TONES = [0xd6d1c6, 0xcfc8bb, 0xe2ded6, 0xc8c3b8, 0xdcd3c1, 0xeeece6, 0xc9bfae];

/** A colour scaled darker / lighter. */
function shade(hex, f) {
  return new THREE.Color(hex).multiplyScalar(f).getHex();
}

/**
 * Building façade, in world metres on each wall (wuv.x along the wall, wuv.y up):
 * vStyle = (seed, face, kind: 0 block row / 1 shop row / 2 roof room / 3 parapet, floors).
 * The street side (the face the building faces) has full windows; side and back walls are mostly
 * blank party walls with a few small windows. Shop rows: rolling shutters and a signboard band.
 */
const FACADE_GLSL = /* glsl */ `
  if (abs(vTN.y) < 0.5 && vStyle.z < 1.5) {
    float seed = vStyle.x;
    bool street = (vStyle.y > 0.0 && vTN.z > 0.5) || (vStyle.y < 0.0 && vTN.z < -0.5);
    float y = vTP.y - 0.6;
    float fl = y / 3.2;
    float v = fract(fl);
    float floorNo = floor(fl);
    float bay = 2.8 + 0.9 * seed;
    float along = wuv.x + seed * 7.0;
    float u = fract(along / bay);
    float bayNo = floor(along / bay);
    bool shopFloor = vStyle.z > 0.5 && floorNo < 0.5;
    if (street && shopFloor && y > 0.0) {
      // Shop front: rolling shutters between pillars, a signboard band above
      float sb = fract(along / 3.6);
      float pillar = step(sb, 0.07) + step(0.93, sb);
      float shutter = 1.0 - step(2.55, y);
      float grooves = 0.9 + 0.1 * step(0.5, fract(y / 0.09));
      vec3 shutterCol = mix(vec3(0.55, 0.58, 0.6), vec3(0.42, 0.5, 0.58), step(0.5, h21(vec2(floor(along / 3.6), seed))));
      diffuseColor.rgb = mix(diffuseColor.rgb, shutterCol * grooves, shutter * (1.0 - pillar));
      float board = step(2.6, y) * step(y, 3.15);
      float hue = h21(vec2(floor(along / 7.2), seed * 13.0));
      vec3 boardCol = hue < 0.25 ? vec3(0.72, 0.16, 0.14) : hue < 0.5 ? vec3(0.95, 0.76, 0.2) : hue < 0.75 ? vec3(0.15, 0.36, 0.62) : vec3(0.2, 0.5, 0.3);
      diffuseColor.rgb = mix(diffuseColor.rgb, boardCol, board);
    } else if (y > 0.0) {
      // Windows: a frame, glass with a little sky in it, a sill below and a sunshade (chajja) above
      float ww = street ? 0.46 + 0.12 * seed : 0.26;
      bool hasWin = street || (mod(bayNo, 3.0) < 0.5 && floorNo > 0.5);
      float x0 = 0.5 - ww * 0.5;
      float inX = step(x0, u) * step(u, 1.0 - x0);
      float inY = step(0.28, v) * step(v, 0.74);
      float win = hasWin ? inX * inY : 0.0;
      float fx = step(x0 + 0.025, u) * step(u, 1.0 - x0 - 0.025);
      float fy = step(0.3, v) * step(v, 0.72);
      float glass = win * fx * fy;
      float frame = win - glass;
      vec3 glassCol = mix(vec3(0.16, 0.19, 0.23), vec3(0.42, 0.48, 0.55), smoothstep(0.3, 0.72, v));
      glassCol *= 0.85 + 0.3 * h21(vec2(bayNo, floorNo + seed * 31.0));
      diffuseColor.rgb = mix(diffuseColor.rgb, glassCol, glass);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.86, 0.84), frame);
      townWin = glass;
      float sill = hasWin ? inX * step(0.25, v) * step(v, 0.28) : 0.0;
      float chajja = (hasWin && street) ? step(x0 - 0.04, u) * step(u, 1.04 - x0) * step(0.77, v) * step(v, 0.83) : 0.0;
      diffuseColor.rgb *= 1.0 - 0.18 * sill - 0.3 * chajja;
      // Slab edge between floors, and rain streaks under the windows
      diffuseColor.rgb *= 1.0 - 0.08 * step(v, 0.05) * step(1.0, fl);
      float streak = hasWin ? inX * step(v, 0.25) * (0.5 + 0.5 * h21(vec2(floor(u * 20.0), bayNo))) : 0.0;
      diffuseColor.rgb *= 1.0 - 0.07 * streak;
    }
    // Darker plinth
    diffuseColor.rgb *= 1.0 - 0.2 * step(vTP.y, 0.6);
  }`;

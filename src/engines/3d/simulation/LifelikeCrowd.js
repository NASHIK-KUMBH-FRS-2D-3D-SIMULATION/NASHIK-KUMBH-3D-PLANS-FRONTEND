import * as THREE from 'three';
import { cycleScale, dressFor } from './HumanModelPool.js';

/**
 * Lifelike figures for every passenger the rigged pool does not cover (SIMULATED crowd).
 *
 * Once the rigged Ready Player Me humans have loaded, a wardrobe of Indian passengers (men in shirt
 * and trousers, kurta-pyjama, saffron pilgrim wear, an elderly man with a stoop; women in sarees
 * of different colours and in salwar kameez; with and without luggage), each with their own way
 * of walking, is prepared in two forms:
 *  - near (up to ~42 m): the figure itself — faces, eyes, hair, fold normal maps and fabric
 *    textures untouched — skinned on the GPU and drawn instanced. Every passenger plays a 24-pose
 *    walk cycle blended smoothly between poses at their own step, a slow 16-pose idle (weight
 *    shift, looking around) while standing, or sits.
 *  - far: each pose baked into a static vertex-coloured figure at two detail levels (vertex
 *    clustering), so thousands of distant passengers stay cheap.
 * The walking crowd, the dense scenario crowd, seated and waiting passengers and people at the
 * vehicles all use them; the nearest few dozen are the fully rigged figures (HumanModelPool).
 */

const TAU = Math.PI * 2;
const WALK_FRAMES = 12; // far figures: enough frames for heel strike, knee give and push-off to read
const POSES = [...Array.from({ length: WALK_FRAMES }, (_, k) => ({ mode: 'walk', ph: (k / WALK_FRAMES) * TAU })), { mode: 'stand', ph: 0 }, { mode: 'sit', ph: 0 }];
const STAND = WALK_FRAMES;
const SIT = WALK_FRAMES + 1;
/** Far detail levels: vertex-cluster cell (m) and the distance (m) up to which each is used. */
const LODS = [
  { cell: 0.07, upTo: 140 },
  { cell: 0.14, upTo: Infinity },
];

/** Near figures: GPU-skinned poses (bone-matrix texture rows). */
const SKIN_WALK = 24;
const SKIN_IDLE = 16;
/** One idle loop (s): the standing pose's slow sways all repeat within it. */
const IDLE_T = TAU / 0.2;
const SKIN_SIT = SKIN_WALK + SKIN_IDLE;
const SKIN_POSES = [
  ...Array.from({ length: SKIN_WALK }, (_, k) => ({ mode: 'walk', ph: (k / SKIN_WALK) * TAU })),
  ...Array.from({ length: SKIN_IDLE }, (_, k) => ({ mode: 'stand', ph: 0, t: (k / SKIN_IDLE) * IDLE_T })),
  { mode: 'sit', ph: 0 },
];
const SKIN_RANGE = 42;
const SKIN_RANGE_REDUCED = 24;

const SKIN_PARS = /* glsl */ `
attribute vec4 aSkinIdx;
attribute vec4 aSkinW;
attribute vec3 aFrame; // pose a, pose b, blend
uniform highp sampler2D uAnim;
uniform mat4 uPost;
mat4 animBone(float f, float b) {
  int x = int(b + 0.5) * 4;
  int y = int(f + 0.5);
  return mat4(texelFetch(uAnim, ivec2(x, y), 0), texelFetch(uAnim, ivec2(x + 1, y), 0), texelFetch(uAnim, ivec2(x + 2, y), 0), texelFetch(uAnim, ivec2(x + 3, y), 0));
}
mat4 animSkin(float f) {
  return aSkinW.x * animBone(f, aSkinIdx.x) + aSkinW.y * animBone(f, aSkinIdx.y) + aSkinW.z * animBone(f, aSkinIdx.z) + aSkinW.w * animBone(f, aSkinIdx.w);
}`;

/** Skin `material` on the GPU from the bone-matrix texture `anim`, per instance pose (aFrame). */
function skinOnGpu(material, anim, post) {
  material.onBeforeCompile = (sh) => {
    sh.uniforms.uAnim = { value: anim };
    sh.uniforms.uPost = { value: post };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${SKIN_PARS}`)
      .replace('#include <skinbase_vertex>', 'mat4 lifeSkin = uPost * (animSkin(aFrame.x) * (1.0 - aFrame.z) + animSkin(aFrame.y) * aFrame.z);')
      .replace('#include <skinnormal_vertex>', 'objectNormal = (lifeSkin * vec4(objectNormal, 0.0)).xyz;')
      .replace('#include <skinning_vertex>', 'transformed = (lifeSkin * vec4(transformed, 1.0)).xyz;');
  };
  material.customProgramCacheKey = () => 'lifeskin';
  return material;
}

/**
 * Simplify a geometry by vertex clustering (cells of `cell` m): one vertex per occupied cell
 * (averaged position and colour), triangles collapsing inside a cell dropped.
 */
function cluster(geo, cell) {
  const P = geo.attributes.position;
  const C = geo.attributes.color;
  const index = geo.index;
  const keyOf = new Map();
  const remap = new Int32Array(P.count);
  const acc = [];
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i);
    const y = P.getY(i);
    const z = P.getZ(i);
    const k = `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`;
    let id = keyOf.get(k);
    if (id == null) {
      id = acc.length / 7;
      keyOf.set(k, id);
      acc.push(0, 0, 0, 0, 0, 0, 0);
    }
    const o = id * 7;
    acc[o] += x;
    acc[o + 1] += y;
    acc[o + 2] += z;
    acc[o + 3] += C.getX(i);
    acc[o + 4] += C.getY(i);
    acc[o + 5] += C.getZ(i);
    acc[o + 6] += 1;
    remap[i] = id;
  }
  const n = acc.length / 7;
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  for (let id = 0; id < n; id++) {
    const o = id * 7;
    const w = acc[o + 6];
    pos.set([acc[o] / w, acc[o + 1] / w, acc[o + 2] / w], id * 3);
    col.set([acc[o + 3] / w, acc[o + 4] / w, acc[o + 5] / w], id * 3);
  }
  const tri = [];
  const seen = new Set();
  const count = index ? index.count : P.count;
  for (let t = 0; t < count; t += 3) {
    const a = remap[index ? index.getX(t) : t];
    const b = remap[index ? index.getX(t + 1) : t + 1];
    const c = remap[index ? index.getX(t + 2) : t + 2];
    if (a === b || b === c || a === c) continue;
    const k = [a, b, c].sort((p, q) => p - q).join(',');
    if (seen.has(k)) continue;
    seen.add(k);
    tri.push(a, b, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(tri);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** The wardrobe: distinct dressed passengers, found among the dress generator's outcomes. */
function wardrobe() {
  const want = [
    // [kind, rig, passenger type, how many] — the ten passenger types (HumanModelPool.dressFor)
    ['man', 'man', (d) => d.type === 'commuter', 4],
    ['man', 'man', (d) => d.type === 'traveller', 2],
    ['man', 'man', (d) => d.type === 'kurta', 3],
    ['man', 'man', (d) => d.type === 'pilgrim', 3],
    ['man', 'man', (d) => d.type === 'elderMan', 2],
    ['saree', 'womanA', (d) => d.type === 'saree', 3],
    ['saree', 'womanB', (d) => d.type === 'saree', 3],
    ['saree', 'womanA', (d) => d.type === 'elderWoman', 1],
    ['saree', 'womanB', (d) => d.type === 'elderWoman', 1],
    ['kurta', 'womanA', (d) => d.type === 'salwar', 2],
    ['kurta', 'womanB', (d) => d.type === 'salwar', 2],
    ['kurta', 'womanA', (d) => d.type === 'student', 1],
    ['kurta', 'womanB', (d) => d.type === 'student', 1],
    // Railway track staff (high-visibility vests), out on the formation during the simulation
    ['staff', 'man', (d) => d.type === 'staff', 2],
  ];
  // Young men in everyday casual clothes (Rocketbox people), one variant per avatar (never seated)
  for (let a = 0; a < 6; a++) want.push(['man', `rbMan#${a}`, (d) => d.type === 'commuter', 1]);
  const out = [];
  const used = new Set();
  for (const [kind, rig, ok, n] of want) {
    let got = 0;
    for (let seed = 1; seed < 4000 && got < n; seed++) {
      const d = dressFor(kind, Math.imul(seed, 2654435761) >>> 0);
      if (!ok(d)) continue;
      const sig = `${rig}:${kind}:${d.type}:${JSON.stringify(d.top)}:${d.bottom}:${d.carry}`;
      if (used.has(sig)) continue;
      used.add(sig);
      // Rocketbox people wear their own everyday clothes: young passengers, no luggage pieces
      if (rig.startsWith('rbMan')) Object.assign(d, { type: 'young', carry: null });
      out.push({ kind, rig, dress: d });
      got++;
    }
  }
  return out;
}

export class LifelikeCrowd {
  /**
   * @param {Record<string, THREE.Group>} groups
   * @param {import('./HumanModelPool.js').HumanModelPool} pool
   */
  constructor(groups, pool) {
    this.groups = groups;
    this.pool = pool;
    this.ready = false;
    this.disposed = false;
    this.root = new THREE.Group();
    this.root.name = 'LifelikeCrowd';
    groups.people.add(this.root);
    this.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, side: THREE.DoubleSide });
    /** variants[i] = { kind, lods: [[geometry per pose], …] } */
    this.variants = [];
    this.byKind = { man: [], saree: [], kurta: [], staff: [] };
    /** Variants that can be seated (the Rocketbox people only walk and stand). */
    this.sitters = { man: [], saree: [], kurta: [], staff: [] };
    /** Instanced buckets by `${variant}:${pose}:${lod}`. */
    this.buckets = new Map();
    this.skinRange = SKIN_RANGE;
    this.time = 0;
    this._f = new THREE.Vector3();
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3();
    this._up = new THREE.Vector3(0, 1, 0);
    this._bake();
  }

  /** Wait for the rigged humans, then bake one variant per tick (keeps the page responsive). */
  async _bake() {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    for (let i = 0; i < 400 && !this.pool.ready && !this.disposed; i++) await wait(250);
    if (!this.pool.ready || this.disposed || typeof document === 'undefined') return;
    for (const v of wardrobe()) {
      if (this.disposed) return;
      const full = this.pool.bakeVariant(v.rig, v.dress, POSES);
      if (!full.length) continue;
      const lods = LODS.map((l) => full.map((g) => cluster(g, l.cell)));
      full.forEach((g) => g.dispose());
      let skin = null;
      try {
        skin = this._skinVariant(this.pool.bakeSkinned(v.rig, v.dress, SKIN_POSES));
      } catch {
        skin = null; // far figures stand in near the camera as well
      }
      this.byKind[v.kind].push(this.variants.length);
      if (!v.rig.startsWith('rbMan')) this.sitters[v.kind].push(this.variants.length);
      this.variants.push({ kind: v.kind, lods, skin, cycle: cycleScale(v.dress), dress: v.dress, rig: v.rig });
      await wait(0);
    }
    this.ready = this.byKind.man.length > 0 && this.byKind.saree.length > 0 && this.byKind.kurta.length > 0;
  }

  /** A baked skinned figure ready to draw: GPU-skinned materials (and shadow materials) per part. */
  _skinVariant(baked) {
    if (!baked?.parts.length) return null;
    const parts = baked.parts.map(({ geometry, material, post, own }) => ({
      geometry,
      own,
      material: skinOnGpu(material, baked.anim, post),
      depth: skinOnGpu(new THREE.MeshDepthMaterial(), baked.anim, post),
    }));
    return { parts, anim: baked.anim, meshes: [], matrix: null, frame: null, cap: 0, n: 0 };
  }

  /** Room for one more near passenger of a variant (instance buffers shared by all its parts). */
  _skinRoom(sk) {
    if (sk.n < sk.cap) return;
    const cap = Math.max(32, sk.cap * 2);
    const matrix = new THREE.InstancedBufferAttribute(new Float32Array(cap * 16), 16);
    const frame = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    matrix.setUsage(THREE.DynamicDrawUsage);
    frame.setUsage(THREE.DynamicDrawUsage);
    if (sk.matrix) {
      matrix.array.set(sk.matrix.array.subarray(0, sk.n * 16));
      frame.array.set(sk.frame.array.subarray(0, sk.n * 3));
    }
    if (!sk.meshes.length) {
      for (const part of sk.parts) {
        // Own geometry object (for the instance attribute) over the shared vertex buffers
        const geo = new THREE.BufferGeometry();
        for (const [name, attr] of Object.entries(part.geometry.attributes)) geo.setAttribute(name, attr);
        geo.setIndex(part.geometry.index);
        const mesh = new THREE.InstancedMesh(geo, part.material, 1);
        mesh.customDepthMaterial = part.depth;
        mesh.frustumCulled = false;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.count = 0;
        this.root.add(mesh);
        sk.meshes.push(mesh);
      }
    }
    for (const mesh of sk.meshes) {
      mesh.instanceMatrix = matrix;
      mesh.geometry.setAttribute('aFrame', frame);
    }
    sk.matrix = matrix;
    sk.frame = frame;
    sk.cap = cap;
  }

  /**
   * The look a passenger gets from add() (rig and outfit), so the same person keeps it when drawn
   * as a fully rigged figure close up. Null until the figures are baked.
   * @param {'man' | 'saree' | 'kurta'} kind
   * @param {number} seed
   * @param {'walk' | 'stand' | 'sit'} [mode]
   */
  lookOf(kind, seed, mode = 'walk') {
    if (!this.ready) return null;
    const list = mode === 'sit' ? (this.sitters[kind]?.length ? this.sitters[kind] : this.sitters.man) : this.byKind[kind]?.length ? this.byKind[kind] : this.byKind.man;
    if (!list.length) return null;
    const v = this.variants[list[(seed >>> 0) % list.length]];
    return { rig: v.rig, dress: v.dress };
  }

  /** Near figures only up to `reduced ? 24 : 42` m on slower GPUs. */
  setQuality(reduced) {
    this.skinRange = reduced ? SKIN_RANGE_REDUCED : SKIN_RANGE;
  }

  /** Bucket mesh, grown as needed. */
  _bucket(v, pose, lod) {
    const key = `${v}:${pose}:${lod}`;
    let b = this.buckets.get(key);
    if (!b) {
      b = { mesh: null, cap: 0, n: 0, used: false, geo: this.variants[v].lods[lod][pose], lod };
      this.buckets.set(key, b);
    }
    if (b.n >= b.cap) {
      const cap = Math.max(32, b.cap * 2);
      const mesh = new THREE.InstancedMesh(b.geo, this.material, cap);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.castShadow = lod === 0;
      mesh.receiveShadow = false;
      if (b.mesh) {
        mesh.instanceMatrix.array.set(b.mesh.instanceMatrix.array.subarray(0, b.n * 16));
        this.root.remove(b.mesh);
        b.mesh.dispose();
      }
      this.root.add(mesh);
      b.mesh = mesh;
      b.cap = cap;
    }
    return b;
  }

  /** Start a frame (before the crowds add their passengers). */
  begin() {
    for (const b of this.buckets.values()) b.n = 0;
    for (const v of this.variants) if (v.skin) v.skin.n = 0;
    this.time = typeof performance !== 'undefined' ? performance.now() / 1000 : 0;
  }

  /**
   * One passenger this frame.
   * @param {'man' | 'saree' | 'kurta'} kind
   * @param {number} seed stable per passenger (picks the outfit)
   * @param {number} x @param {number} y @param {number} z world position of the feet
   * @param {number} yaw facing (rotation about +Y; figures face +Z)
   * @param {number} scale
   * @param {'walk' | 'stand' | 'sit'} mode
   * @param {number} phase walk phase (radians)
   * @param {number} d2 squared distance to the camera
   */
  add(kind, seed, x, y, z, yaw, scale, mode, phase, d2) {
    const list = mode === 'sit' ? (this.sitters[kind]?.length ? this.sitters[kind] : this.sitters.man) : this.byKind[kind]?.length ? this.byKind[kind] : this.byKind.man;
    if (!list.length) return;
    const v = list[(seed >>> 0) % list.length];
    const variant = this.variants[v];
    this._q.setFromAxisAngle(this._up, yaw);
    this._m.compose(this._p.set(x, y, z), this._q, this._s.setScalar(scale));
    if (variant.skin && d2 < this.skinRange * this.skinRange) {
      // Near: GPU-skinned figure, pose blended between the two nearest baked poses
      const f = this._f.set(SKIN_SIT, SKIN_SIT, 0);
      if (mode === 'walk') {
        const u = ((((phase * variant.cycle) / TAU) % 1) + 1) % 1;
        const k = u * SKIN_WALK;
        const a = Math.floor(k) % SKIN_WALK;
        f.set(a, (a + 1) % SKIN_WALK, k - Math.floor(k));
      } else if (mode === 'stand') {
        // Each passenger at their own point of the idle loop
        const u = (this.time / IDLE_T + ((seed >>> 0) % 1000) / 1000) % 1;
        const k = u * SKIN_IDLE;
        const a = Math.floor(k) % SKIN_IDLE;
        f.set(SKIN_WALK + a, SKIN_WALK + ((a + 1) % SKIN_IDLE), k - Math.floor(k));
      }
      const sk = variant.skin;
      this._skinRoom(sk);
      this._m.toArray(sk.matrix.array, sk.n * 16);
      f.toArray(sk.frame.array, sk.n * 3);
      sk.n++;
      return;
    }
    let pose = STAND;
    if (mode === 'sit') pose = SIT;
    else if (mode === 'walk') {
      // This outfit's own step cycle, so short strides (saree, elderly) do not slide
      const u = (((phase * this.variants[v].cycle) / (Math.PI * 2)) % 1 + 1) % 1;
      pose = Math.floor(u * WALK_FRAMES) % WALK_FRAMES;
    }
    let lod = 0;
    while (lod < LODS.length - 1 && d2 > LODS[lod].upTo * LODS[lod].upTo) lod++;
    const b = this._bucket(v, pose, lod);
    this._m.toArray(b.mesh.instanceMatrix.array, b.n * 16);
    b.n++;
  }

  /** Finish the frame: upload what was added. */
  end() {
    for (const b of this.buckets.values()) {
      if (!b.mesh) continue;
      if (b.mesh.count !== b.n) b.mesh.count = b.n;
      b.mesh.visible = b.n > 0;
      if (b.n) b.mesh.instanceMatrix.needsUpdate = true;
    }
    for (const v of this.variants) {
      const sk = v.skin;
      if (!sk) continue;
      for (const mesh of sk.meshes) {
        mesh.count = sk.n;
        mesh.visible = sk.n > 0;
      }
      if (sk.n) {
        sk.matrix.needsUpdate = true;
        sk.frame.needsUpdate = true;
      }
    }
  }

  dispose() {
    this.disposed = true;
    for (const b of this.buckets.values()) b.mesh?.dispose();
    for (const v of this.variants) {
      for (const lod of v.lods) for (const g of lod) g.dispose();
      if (!v.skin) continue;
      for (const mesh of v.skin.meshes) {
        mesh.geometry.dispose();
        mesh.dispose();
      }
      for (const part of v.skin.parts) {
        if (part.own) part.geometry.dispose();
        part.material.dispose();
        part.depth.dispose();
      }
      v.skin.anim.dispose();
    }
    this.material.dispose();
    this.root.removeFromParent();
  }
}

import * as THREE from 'three';
import { cycleScale, dressFor } from './HumanModelPool.js';

/**
 * Lifelike figures for every passenger the rigged pool does not cover (SIMULATED crowd).
 *
 * Once the rigged Ready Player Me humans have loaded, a wardrobe of Indian passengers (men in shirt
 * and trousers, kurta-pyjama, saffron pilgrim wear, an elderly man with a stoop; women in sarees
 * of different colours and in salwar kameez; with and without luggage) is posed through a walk
 * cycle, standing and seated, and each pose is baked into a static figure — the same faces, skin,
 * hair and clothes as the rigged ones. Figures are drawn instanced at three detail levels (vertex
 * clustering), so thousands of passengers stay lifelike: the walking crowd, the dense scenario crowd,
 * seated and waiting passengers and people at the vehicles all use them; the nearest few dozen are
 * the fully rigged figures (HumanModelPool).
 */

const WALK_FRAMES = 12; // enough frames for heel strike, knee give and push-off to read
const POSES = [...Array.from({ length: WALK_FRAMES }, (_, k) => ({ mode: 'walk', ph: (k / WALK_FRAMES) * Math.PI * 2 })), { mode: 'stand', ph: 0 }, { mode: 'sit', ph: 0 }];
const STAND = WALK_FRAMES;
const SIT = WALK_FRAMES + 1;
/** Detail levels: vertex-cluster cell (m) and the distance (m) up to which each is used. */
const LODS = [
  { cell: 0.03, upTo: 45 },
  { cell: 0.07, upTo: 140 },
  { cell: 0.14, upTo: Infinity },
];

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
    // [kind, rig, style filter, how many]
    ['man', 'man', (d) => d.style === 'shirt', 5],
    ['man', 'man', (d) => d.style === 'kurta' && d.top[0] !== 0xe0782a && !d.walk.stoop, 3],
    ['man', 'man', (d) => d.top[0] === 0xe0782a, 1],
    ['man', 'man', (d) => d.walk.stoop > 0, 1],
    ['saree', 'womanA', (d) => d.style === 'saree', 3],
    ['saree', 'womanB', (d) => d.style === 'saree', 3],
    ['kurta', 'womanA', (d) => d.style === 'salwar', 2],
    ['kurta', 'womanB', (d) => d.style === 'salwar', 2],
  ];
  const out = [];
  const used = new Set();
  for (const [kind, rig, ok, n] of want) {
    let got = 0;
    for (let seed = 1; seed < 4000 && got < n; seed++) {
      const d = dressFor(kind, Math.imul(seed, 2654435761) >>> 0);
      if (!ok(d)) continue;
      const sig = `${kind}:${d.style}:${JSON.stringify(d.top)}:${d.bottom}:${d.carry}`;
      if (used.has(sig)) continue;
      used.add(sig);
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
    this.byKind = { man: [], saree: [], kurta: [] };
    /** Instanced buckets by `${variant}:${pose}:${lod}`. */
    this.buckets = new Map();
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
      this.byKind[v.kind].push(this.variants.length);
      this.variants.push({ kind: v.kind, lods, cycle: cycleScale(v.dress) });
      await wait(0);
    }
    this.ready = this.byKind.man.length > 0 && this.byKind.saree.length > 0 && this.byKind.kurta.length > 0;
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
    const list = this.byKind[kind] ?? this.byKind.man;
    if (!list.length) return;
    const v = list[(seed >>> 0) % list.length];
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
    this._q.setFromAxisAngle(this._up, yaw);
    this._m.compose(this._p.set(x, y, z), this._q, this._s.setScalar(scale));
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
  }

  dispose() {
    this.disposed = true;
    for (const b of this.buckets.values()) b.mesh?.dispose();
    for (const v of this.variants) for (const lod of v.lods) for (const g of lod) g.dispose();
    this.material.dispose();
    this.root.removeFromParent();
  }
}

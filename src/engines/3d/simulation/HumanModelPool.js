import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getAssetEntry } from '../assets/AssetRegistry.js';
import { applyCycle, findCycle, mocapSource, retargetCycle } from './MocapWalk.js';

/**
 * Lifelike passengers near the camera: rigged Ready Player Me GLB humans from the local
 * 3d-human-model project (`Thanh.glb`, `Tham.glb`, `ThamColor.glb`; full skeleton, fold normal
 * maps, 63 facial morph targets), dressed as Indian passengers and walked by per-bone posing.
 *
 * Every pooled figure is re-dressed when it is given to a new passenger (SIMULATED, not survey):
 *  - men: shirt and trousers; kurta-pyjama; saffron pilgrim kurta (Kumbh); an elderly man in a
 *    white kurta-pyjama
 *  - women: saree (draped skirt with a woven border, pallu over the left shoulder, braid) or
 *    salwar kameez (knee-length printed kameez, salwar, dupatta over both shoulders)
 *  - Indian skin tones and black hair; luggage: backpack, shoulder bag or suitcase in hand
 *    (nothing is carried on the head)
 *  - own way of walking: stride, arm swing, hip sway, an older passenger's stoop, the arm that
 *    carries a suitcase held still; the gait follows measured human joint curves (heel strike,
 *    knee give, push-off) and its cycle matches the passenger's stride so feet do not slide;
 *    eyes blink now and then (morph targets).
 * The outfits keep the models' fold normal maps under new fabric colours and prints. Nearest
 * passengers (walking, waiting, seated) claim a figure; the rest stay instanced figures.
 */

/**
 * Motion-capture walks (Microsoft Rocketbox, MIT) by walking style, put on the passengers by
 * MocapWalk.js. A clip that is missing or fails to load leaves the drawn gait below in its place.
 */
const MOCAP_DIR = '/models/rocketbox/anims/';
const MOCAP = {
  m: ['m_walk_neutral_01', 'm_walk_neutral_02'],
  mSlow: ['m_walk_slow_01'],
  f: ['f_walk_neutral_01', 'f_walk_neutral_02'],
  fSlow: ['f_walk_slow_01'],
};
/** Poses kept per captured gait cycle (blended in between). */
const MOCAP_POSES = 32;
/** Standing idles (Rocketbox people only): poses over the whole clip. */
const MOCAP_IDLE = { m: 'm_idle_neutral_01' };
const IDLE_POSES = 48;

/**
 * Rocketbox men (MIT): everyday shirt and trousers, own faces and Biped skeleton, mixed in among
 * the male passengers when walking or standing. Scaled from their 1.8 m to Indian adult height.
 */
const RB_MEN = ['Male_Adult_02', 'Male_Adult_06', 'Male_Adult_07', 'Male_Adult_08', 'Male_Adult_11', 'Male_Adult_14'];
const RB_DIR = '/models/rocketbox/';
const RB_SCALE = 0.94;
const RB_PER_AVATAR = 2;

const POOL_COUNTS = {
  rbMan: RB_MEN.length * RB_PER_AVATAR,
  man: 16,
  womanA: 10,
  womanB: 10,
};

const BONE_NAMES = [
  'Hips',
  'Spine',
  'Spine1',
  'Spine2',
  'Neck',
  'Head',
  'LeftShoulder',
  'LeftArm',
  'LeftForeArm',
  'LeftHand',
  'RightShoulder',
  'RightArm',
  'RightForeArm',
  'RightHand',
  'LeftUpLeg',
  'LeftLeg',
  'LeftFoot',
  'RightUpLeg',
  'RightLeg',
  'RightFoot',
];

// ---- Indian passenger wardrobe (colours as commonly worn; SIMULATED) ----
const SKIN = [0xd8a888, 0xc8946f, 0xb98364, 0xa9745a, 0xe0b49a, 0xbf8a6a];
const HAIR = 0x2a211c;
const SHIRT = [
  [0xf4f4f0, 'plain'],
  [0xa9cbe8, 'plain'],
  [0x9fb9d9, 'check'],
  [0xe9dfc8, 'plain'],
  [0xcfd3d6, 'stripe'],
  [0x7a2a2a, 'plain'],
  [0x2d3c63, 'check'],
  [0x6d7350, 'plain'],
  [0xe6b8c2, 'plain'],
  [0xd9e8d2, 'stripe'],
];
const TROUSER = [0x2f3236, 0x263048, 0x9a8b6a, 0x1c1c1e, 0x5b6067, 0x3b5070];
const KURTA_M = [0xf2efe6, 0xe8dcc0, 0xcfe0ee, 0xd5e3c9, 0xd1a23a, 0xf1e4e4];
const PYJAMA = [0xf2f0ea, 0xe7dfcc, 0xf4f1e8];
const SAFFRON = 0xe0782a;
/** Saree body and border colours (border woven with a gold line). */
const SAREE = [
  [0xc2185b, 0xf2c14e],
  [0x1e7d4f, 0xd4a017],
  [0x6a1b9a, 0xf0c040],
  [0xe65100, 0x2e7d32],
  [0xd32f2f, 0xffd54f],
  [0x1565c0, 0xffb74d],
  [0xf9a825, 0xb71c1c],
  [0x00838f, 0xf48fb1],
  [0x8d6e63, 0xffcc80],
  [0xad1457, 0x1a237e],
];
const KAMEEZ = [0x26a69a, 0xef6c00, 0x7e57c2, 0xec407a, 0x9ccc65, 0x42a5f5, 0xfdd835, 0x8d1c3a];
const SALWAR = [0xf5f0e6, 0xfce4ec, 0xe0f2f1, 0x2b2b2b, 0xf6e7c8];
const DUPATTA = [0xfff3e0, 0xf8bbd0, 0xb2dfdb, 0xffe082, 0xd1c4e9];
const BAGS = [0x1f2937, 0x7c2d12, 0x374151, 0x1e3a8a, 0x3f3f46, 0x6b4f2a];

/** Small, stable hash of a passenger id (the outfit follows the person, not the pool slot). */
export function seedOf(id, n) {
  let h = 2166136261 ^ n;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return h >>> 0;
}
const pickOf = (seed, list, salt) => list[(Math.imul(seed ^ salt, 2654435761) >>> 0) % list.length];
const frac = (seed, salt) => ((Math.imul(seed ^ salt, 2246822519) >>> 0) % 10000) / 10000;
const TAU = Math.PI * 2;
/** Smooth bump centred at m (width s) on the gait cycle, wrapping around 0 / 1. */
const bump = (v, m, s) => {
  const d = ((((v - m) % 1) + 1.5) % 1) - 0.5;
  return Math.exp(-(d * d) / (2 * s * s));
};
/**
 * Walk-phase factor for a passenger: the crowd advances the phase one cycle per 1.45 m walked (the
 * stride of the 0.44 reference); a shorter stride takes more cycles over the same distance, so the
 * feet stay planted instead of sliding.
 */
/**
 * Natural walking speed (m/s) of each passenger type, as people walk through a station: young
 * people briskly, a traveller with a suitcase or a woman in a saree more steadily, pilgrims at an
 * easy pace, older people slowly. Each person varies a little round it.
 */
export const WALK_SPEED = Object.freeze({
  commuter: 1.38,
  young: 1.42,
  student: 1.35,
  traveller: 1.15,
  kurta: 1.25,
  salwar: 1.2,
  saree: 1.12,
  pilgrim: 1.1,
  elderMan: 0.82,
  elderWoman: 0.78,
  staff: 1.1,
});

/** This passenger's own walking speed (m/s). */
export const walkSpeedFor = (dress, seed) => (WALK_SPEED[dress?.type] ?? 1.25) * (0.92 + frac(seed >>> 0, 97) * 0.16);

export const cycleScale = (dress) =>
  dress?.walk?.cycleDist ? 1.45 / dress.walk.cycleDist : 0.44 / Math.max(0.2, dress?.walk?.stride ?? 0.44);

/** The outfit, luggage and walk for a passenger. */
/** Muted sarees of older women: body and border. */
const SAREE_ELDER = [
  [0xefe6d2, 0x8b1e2d],
  [0x7a5c3e, 0xd4a017],
  [0x5b6b4a, 0xc9a227],
  [0xe8e2d0, 0x2e5b8a],
];
/** Plain kurtis and leggings of young women / students. */
const KURTI = [0xfafafa, 0xfde68a, 0xbfdbfe, 0xfbcfe8, 0xc7f9cc, 0xe9d5ff];
const LEGGINGS = [0x1f2937, 0x374151, 0x111827, 0x7f1d1d, 0x1e3a8a];
/** Cloth shoulder bag (jhola) of pilgrims. */
const JHOLA = [0xd9822b, 0xc2410c, 0xe7d7b5];

/**
 * The ten kinds of passenger at a Kumbh station (SIMULATED), each dressed, built, walking and
 * carrying luggage as a whole — never mixed at random:
 *  1 commuter — shirt and trousers, sometimes a sling bag
 *  2 traveller — shirt and trousers with a suitcase in the right hand
 *  3 man in kurta-pyjama, sometimes a sling bag
 *  4 Kumbh pilgrim — saffron kurta, cream pyjama, cloth jhola bag over the shoulder
 *  5 elderly man — white kurta-pyjama, slow walk with a stoop, no luggage
 *  6 young man in everyday casual clothes (Rocketbox people, see HumanModelPool rbMan)
 *  7 woman in a bright saree with the pallu over the shoulder, sometimes a handbag
 *  8 elderly woman in a muted saree, slow walk with a stoop, no luggage
 *  9 woman in salwar kameez with dupatta, sometimes a handbag
 * 10 young woman / student — plain kurti, dark leggings, backpack
 * @param {'man' | 'saree' | 'kurta' | 'staff'} kind ('staff': railway track staff in a high-visibility vest)
 * @param {number} seed stable per passenger
 */
export function dressFor(kind, seed) {
  const u = frac(seed, 11);
  const bagRoll = frac(seed, 23);
  const walk = {
    arm: 0.22 + frac(seed, 31) * 0.2,
    stride: 0.36 + frac(seed, 37) * 0.12,
    sway: 0.01 + frac(seed, 41) * 0.012,
    stoop: 0,
    // Captured walk: style group and which take within it
    clip: 'm',
    take: (seed >>> 5) % 7,
  };
  const d = { skin: pickOf(seed, SKIN, 3), carry: null, bag: pickOf(seed, BAGS, 5), walk, braid: false };
  if (kind === 'staff') {
    // Railway track maintenance / patrol staff: fluorescent orange high-visibility vest, work trousers
    Object.assign(d, { type: 'staff', style: 'shirt', top: [0xff6a13, 'plain'], bottom: u < 0.5 ? 0x1f2a44 : 0x3b3f46 });
  } else if (kind === 'man') {
    if (u < 0.3) {
      Object.assign(d, { type: 'commuter', style: 'shirt', top: pickOf(seed, SHIRT, 7), bottom: pickOf(seed, TROUSER, 13), carry: bagRoll < 0.3 ? 'sling' : bagRoll < 0.45 ? 'backpack' : null });
    } else if (u < 0.42) {
      Object.assign(d, { type: 'traveller', style: 'shirt', top: pickOf(seed, SHIRT, 7), bottom: pickOf(seed, TROUSER, 13), carry: 'suitcase' });
    } else if (u < 0.66) {
      Object.assign(d, { type: 'kurta', style: 'kurta', top: [pickOf(seed, KURTA_M, 17), 'plain'], bottom: pickOf(seed, PYJAMA, 19), carry: bagRoll < 0.35 ? 'sling' : null });
    } else if (u < 0.84) {
      Object.assign(d, { type: 'pilgrim', style: 'kurta', top: [SAFFRON, 'plain'], bottom: pickOf(seed, PYJAMA, 19), carry: 'sling', bag: pickOf(seed, JHOLA, 5) });
    } else {
      Object.assign(d, { type: 'elderMan', style: 'kurta', top: [0xf4f2ea, 'plain'], bottom: 0xf4f2ea });
      Object.assign(walk, { stoop: 0.13, stride: 0.3, arm: 0.16, clip: 'mSlow' });
    }
  } else if (kind === 'saree') {
    if (u < 0.76) {
      const [body, border] = pickOf(seed, SAREE, 29);
      Object.assign(d, { type: 'saree', style: 'saree', top: [border, 'plain'], bottom: body, saree: [body, border], braid: frac(seed, 43) < 0.7, carry: bagRoll < 0.25 ? 'sling' : null });
      // A saree shortens the step: about half walk a little slower
      Object.assign(walk, { stride: 0.26 + frac(seed, 37) * 0.06, sway: walk.sway + 0.006, clip: frac(seed, 79) < 0.5 ? 'fSlow' : 'f' });
    } else {
      const [body, border] = pickOf(seed, SAREE_ELDER, 29);
      Object.assign(d, { type: 'elderWoman', style: 'saree', top: [border, 'plain'], bottom: body, saree: [body, border] });
      Object.assign(walk, { stride: 0.26, stoop: 0.11, arm: 0.15, clip: 'fSlow' });
    }
  } else if (u < 0.62) {
    Object.assign(d, {
      type: 'salwar',
      style: 'salwar',
      top: [pickOf(seed, KAMEEZ, 53), 'print'],
      bottom: pickOf(seed, SALWAR, 59),
      dupatta: pickOf(seed, DUPATTA, 61),
      braid: frac(seed, 67) < 0.4,
      carry: bagRoll < 0.3 ? 'sling' : null,
    });
    Object.assign(walk, { stride: 0.32 + frac(seed, 37) * 0.08, clip: 'f' });
  } else {
    Object.assign(d, { type: 'student', style: 'salwar', top: [pickOf(seed, KURTI, 53), 'plain'], bottom: pickOf(seed, LEGGINGS, 59), dupatta: null, braid: frac(seed, 67) < 0.5, carry: 'backpack' });
    Object.assign(walk, { stride: 0.36 + frac(seed, 37) * 0.06, clip: 'f' });
  }
  // A suitcase is carried in the right hand: that arm hangs still
  if (d.carry === 'suitcase') walk.arm *= 0.8;
  return d;
}

// ---- Fabric textures (canvas, shared by the pool) ----
const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;
function canvasTex(w, h, draw, repeat = [1, 1]) {
  const c = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  const g = c?.getContext?.('2d');
  if (!g) return null;
  c.width = w;
  c.height = h;
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  return t;
}

/** Light-on-white weave patterns, tinted by the material colour. */
function fabricPattern(kind) {
  return canvasTex(
    64,
    64,
    (g, w, h) => {
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, w, h);
      if (kind === 'check') {
        g.fillStyle = 'rgba(40,40,60,0.28)';
        for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 3, h);
        for (let y = 0; y < h; y += 16) g.fillRect(0, y, w, 3);
      } else if (kind === 'stripe') {
        g.fillStyle = 'rgba(40,40,60,0.22)';
        for (let x = 0; x < w; x += 8) g.fillRect(x, 0, 2, h);
      } else if (kind === 'print') {
        // Small block-print butis
        g.fillStyle = 'rgba(255,255,255,0.9)';
        g.fillRect(0, 0, w, h);
        g.fillStyle = 'rgba(70,30,20,0.35)';
        for (let y = 8; y < h; y += 16) {
          for (let x = (y / 16) % 2 ? 8 : 0; x < w; x += 16) {
            g.beginPath();
            g.arc(x + 4, y, 2.6, 0, Math.PI * 2);
            g.fill();
            g.fillRect(x + 3.4, y - 6, 1.2, 3);
          }
        }
      } else {
        g.fillStyle = 'rgba(0,0,0,0.05)';
        for (let y = 0; y < h; y += 2) g.fillRect(0, y, w, 1);
      }
    },
    kind === 'plain' ? [4, 4] : [6, 6]
  );
}

/** Saree cloth: body colour with small gold butis, a woven border (and gold lines) at v = 0. */
function sareeTexture(body, border, edges) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = hex(body);
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,215,110,0.55)';
    for (let y = 30; y < h; y += 26) {
      for (let x = (y / 26) % 2 ? 13 : 0; x < w; x += 26) {
        g.beginPath();
        g.arc(x, y, 2.4, 0, Math.PI * 2);
        g.fill();
      }
    }
    const band = (y0, y1) => {
      g.fillStyle = hex(border);
      g.fillRect(0, y0, w, y1 - y0);
      g.fillStyle = '#e9c46a';
      g.fillRect(0, y0 + 3, w, 2);
      g.fillRect(0, y1 - 5, w, 2);
      g.fillStyle = 'rgba(255,240,200,0.7)';
      for (let x = 4; x < w; x += 12) g.fillRect(x, (y0 + y1) / 2 - 2, 5, 4);
    };
    // Canvas y grows downwards; texture v = 0 is the bottom row
    band(h - 28, h);
    if (edges) band(0, 28);
  });
}

/**
 * A ribbon (cloth strip) along `path` in model space; `side(i)` gives the across direction and
 * `width` is fixed or `(t) => width` along the strip (t 0 … 1).
 */
function ribbon(path, width, side) {
  const pos = [];
  const uv = [];
  const idx = [];
  let len = 0;
  for (let i = 0; i < path.length; i++) {
    if (i) len += path[i].distanceTo(path[i - 1]);
    const s = side(i).multiplyScalar((typeof width === 'function' ? width(i / (path.length - 1)) : width) / 2);
    const a = path[i].clone().sub(s);
    const b = path[i].clone().add(s);
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
    uv.push(0, len, 1, len);
    if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A garment profile [[radius, y]] resampled to `rows` evenly spaced rows (so it can bend). */
function densify(profile, rows) {
  const out = [];
  const segs = profile.length - 1;
  for (let k = 0; k <= rows; k++) {
    const t = (k / rows) * segs;
    const i = Math.min(segs - 1, Math.floor(t));
    const f = t - i;
    out.push([profile[i][0] + (profile[i + 1][0] - profile[i][0]) * f, profile[i][1] + (profile[i + 1][1] - profile[i][1]) * f]);
  }
  return out;
}

/** Smooth path through control points (Catmull-Rom), `n` samples. */
const smoothPath = (pts, n) => new THREE.CatmullRomCurve3(pts).getPoints(n);

/** Elliptical lathe (skirt, kameez, kurta): profile [[radius, y]] bottom → top. */
function skirt(profile, cz, depthK) {
  const g = new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    20
  );
  g.scale(1, 1, depthK);
  g.translate(0, 0, cz);
  return g;
}

/**
 * Body measurements of a template at rest (model space, feet at y = 0).
 */
function measure(root) {
  root.updateMatrixWorld(true);
  const w = {};
  root.traverse((o) => {
    if (o.isBone && BONE_NAMES.includes(o.name)) w[o.name] = o.getWorldPosition(new THREE.Vector3());
  });
  const hips = w.Hips;
  const sh = w.LeftArm && w.RightArm ? (w.LeftArm.y + w.RightArm.y) / 2 : w.Neck.y - 0.05;
  return {
    hipsY: hips.y,
    hipsZ: hips.z,
    waistY: hips.y + 0.1,
    chestY: w.Spine2.y,
    shoulderY: sh,
    shoulderX: w.LeftArm && w.RightArm ? Math.abs(w.LeftArm.x - w.RightArm.x) / 2 : 0.18,
    kneeY: w.LeftLeg ? w.LeftLeg.y : hips.y * 0.52,
    headY: w.Head.y,
    headZ: w.Head.z,
  };
}

/**
 * Precompute each bone's rest local transform and its local axes corresponding to body-space
 * X (left), Y (up), and Z (forward) so skeletal animation rotates identically across rigs.
 */
function buildRestMeta(root) {
  root.updateMatrixWorld(true);
  const meta = {};
  const qW = new THREE.Quaternion();
  const invW = new THREE.Quaternion();
  root.traverse((obj) => {
    if (!obj.isBone || !BONE_NAMES.includes(obj.name)) return;
    obj.getWorldQuaternion(qW);
    invW.copy(qW).invert();
    meta[obj.name] = {
      restQ: obj.quaternion.clone(),
      restPos: obj.position.clone(),
      axX: new THREE.Vector3(1, 0, 0).applyQuaternion(invW).normalize(),
      axY: new THREE.Vector3(0, 1, 0).applyQuaternion(invW).normalize(),
      axZ: new THREE.Vector3(0, 0, 1).applyQuaternion(invW).normalize(),
    };
  });
  return meta;
}

/**
 * Relaxed hand: how far each finger joint (knuckle, middle, tip) and the thumb fold towards the
 * palm, as a hand hangs or swings loosely (more towards the little finger). The models' rest pose
 * has every finger straight and spread, which reads as stiff and robotic.
 */
const FINGER_CURL = {
  Index: [0.24, 0.38, 0.24],
  Middle: [0.3, 0.48, 0.3],
  Ring: [0.36, 0.52, 0.3],
  Pinky: [0.42, 0.56, 0.32],
  Thumb: [0.12, 0.24, 0.2],
};
/**
 * Fingers drawn together at the knuckles (towards the middle finger; the rest pose has them
 * spread wide) and the thumb brought in beside the index finger, as a hand hangs loosely.
 */
const FINGER_CLOSE = { Index: 0.1, Middle: 0, Ring: 0.06, Pinky: 0.14, Thumb: 0.38 };

/**
 * Per finger bone: rest rotation and the local axis that folds it towards the palm (from the
 * rest pose: palm normal from the knuckle line and finger direction, palms facing down).
 * @param {THREE.Object3D} root
 */
function buildHandMeta(root) {
  root.updateMatrixWorld(true);
  const bones = {};
  root.traverse((o) => {
    if (o.isBone) bones[o.name] = o;
  });
  const wp = (n) => bones[n]?.getWorldPosition(new THREE.Vector3());
  const meta = { fingers: {}, palm: {} };
  const qW = new THREE.Quaternion();
  for (const side of ['Left', 'Right']) {
    const i1 = wp(`${side}HandIndex1`);
    const p1 = wp(`${side}HandPinky1`);
    const m1 = wp(`${side}HandMiddle1`);
    const m4 = wp(`${side}HandMiddle4`);
    if (!i1 || !p1 || !m1 || !m4) continue;
    const palm = new THREE.Vector3().crossVectors(p1.sub(i1), m4.sub(m1)).normalize();
    if (palm.y > 0) palm.negate();
    const hand = bones[`${side}Hand`];
    if (hand) meta.palm[side] = palm.clone().applyQuaternion(hand.getWorldQuaternion(qW).invert());
    for (const [finger, curl] of Object.entries(FINGER_CURL)) {
      for (let k = 1; k <= 3; k++) {
        const bone = bones[`${side}Hand${finger}${k}`];
        const tip = wp(`${side}Hand${finger}${k + 1}`);
        if (!bone || !tip) continue;
        const dir = tip.sub(bone.getWorldPosition(new THREE.Vector3()));
        const axis = new THREE.Vector3().crossVectors(dir, palm);
        if (axis.lengthSq() < 1e-10) continue;
        bone.getWorldQuaternion(qW).invert();
        axis.normalize().applyQuaternion(qW);
        // Knuckle joint only: close the spread (towards the middle finger, the thumb towards the index)
        let close = null;
        if (k === 1 && FINGER_CLOSE[finger]) {
          const to = finger === 'Thumb' ? wp(`${side}HandIndex2`).sub(wp(`${side}HandIndex1`)) : wp(`${side}HandMiddle1`).sub(bone.getWorldPosition(new THREE.Vector3()));
          const ax = new THREE.Vector3().crossVectors(dir, to);
          if (ax.lengthSq() > 1e-10) close = { axis: ax.normalize().applyQuaternion(qW), angle: FINGER_CLOSE[finger] };
        }
        meta.fingers[bone.name] = { restQ: bone.quaternion.clone(), axis, curl: curl[k - 1], close, right: side === 'Right' };
      }
    }
  }
  return meta;
}

/**
 * Draw the model's trousers in a little (along their normals) where a saree, kameez or kurta
 * hangs over them, so the legs never poke through the cloth as ragged patches.
 * @param {THREE.Object3D} root template at rest (feet at y = 0)
 * @param {{ kneeY: number, waistY: number }} B body measurements
 * @param {number} inset metres above the knee (half as much below)
 */
function fitUnderGarments(root, B, inset) {
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh || o.name !== 'Wolf3D_Outfit_Bottom' || o.userData.fitted) return;
    o.userData.fitted = true;
    const P = o.geometry.attributes.position;
    const N = o.geometry.attributes.normal;
    if (!P || !N) return;
    const k = inset / (o.matrixWorld.getMaxScaleOnAxis() || 1);
    const v = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld);
      const w = (0.5 + 0.5 * THREE.MathUtils.smoothstep(v.y, B.kneeY - 0.1, B.kneeY + 0.08)) * (1 - THREE.MathUtils.smoothstep(v.y, B.waistY - 0.02, B.waistY + 0.06));
      if (w <= 0) continue;
      P.setXYZ(i, P.getX(i) - N.getX(i) * k * w, P.getY(i) - N.getY(i) * k * w, P.getZ(i) - N.getZ(i) * k * w);
    }
    P.needsUpdate = true;
    o.geometry.computeBoundingSphere();
  });
}

/** A stable small number from an outfit (each baked crowd figure stands its own way). */
function dressHash(dress) {
  const s = JSON.stringify(dress ?? '');
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) >>> 0;
  return h % 1000;
}

export class HumanModelPool {
  /**
   * @param {Record<string, THREE.Group>} groups
   * @param {THREE.WebGLRenderer | null} renderer
   */
  constructor(groups, renderer = null) {
    this.groups = groups;
    this.container = new THREE.Group();
    this.container.name = 'LifelikeHumans';
    groups.people.add(this.container);

    this.ready = false;
    this.disposed = false;
    this.maxActive = POOL_COUNTS.man + POOL_COUNTS.womanA + POOL_COUNTS.womanB + POOL_COUNTS.rbMan;

    /** @type {{ man: any[], womanA: any[], womanB: any[], rbMan: any[] }} */
    this.slots = { man: [], womanA: [], womanB: [], rbMan: [] };
    /** Finger bones of each rig (relaxed hands). */
    this.handMeta = {};
    /** Sticky slot lookup so a person keeps the same figure between frames. @type {Map<string, any>} */
    this.sticky = new Map();
    this.usedThisFrame = new Set();
    /** Shared fabric textures and per-colour saree cloths. */
    this.textures = new Map();

    // Scratch objects (zero per-frame allocations)
    this._q1 = new THREE.Quaternion();
    this._v1 = new THREE.Vector3();
    this._v2 = new THREE.Vector3();
    this._hand = { fp: new THREE.Vector3(), hp: new THREE.Vector3(), axis: new THREE.Vector3(), pw: new THREE.Vector3(), want: new THREE.Vector3(), qa: new THREE.Quaternion(), qb: new THREE.Quaternion(), bx: new THREE.Vector3(), bz: new THREE.Vector3() };
    this._m1 = new THREE.Matrix4();

    this.loader = new GLTFLoader();
    this.loader.setMeshoptDecoder(MeshoptDecoder);
    this.ktx2Loader = new KTX2Loader();
    this.ktx2Loader.setTranscoderPath('/wasm/basis/');
    if (renderer) this.ktx2Loader.detectSupport(renderer);
    this.loader.setKTX2Loader(this.ktx2Loader);
    this.dracoLoader = new DRACOLoader();
    this.dracoLoader.setDecoderPath('/wasm/draco/');
    this.loader.setDRACOLoader(this.dracoLoader);

    this._loadAll();
  }

  /** Cached texture by key. */
  _tex(key, make) {
    if (!this.textures.has(key)) this.textures.set(key, make());
    return this.textures.get(key);
  }

  async _loadAll() {
    const entries = {
      man: getAssetEntry('human_thanh'),
      womanA: getAssetEntry('human_tham'),
      womanB: getAssetEntry('human_tham_color'),
    };
    if (!entries.man || !entries.womanA || !entries.womanB) return;

    try {
      const results = await Promise.all(
        Object.entries(entries).map(async ([key, entry]) => {
          const gltf = await this.loader.loadAsync(entry.url);
          const scene = gltf.scene || gltf.scenes?.[0];
          return [key, scene];
        })
      );
      if (this.disposed) return;

      for (const [key, template] of results) {
        if (!template) continue;
        // Normalize feet to y = 0 and extract rest-pose bone metadata
        const box = new THREE.Box3().setFromObject(template);
        if (Number.isFinite(box.min.y) && Math.abs(box.min.y) > 0.002) {
          template.position.y -= box.min.y;
        }
        template.traverse((node) => {
          if (node.isMesh) {
            node.castShadow = true;
            node.receiveShadow = true;
            node.frustumCulled = false;
            if (node.material) node.material.depthWrite = !node.material.transparent;
          }
        });
        const restMeta = buildRestMeta(template);
        this.handMeta[key] = buildHandMeta(template);
        const body = measure(template);
        fitUnderGarments(template, body, key === 'man' ? 0.008 : 0.02);
        const armTuck = key === 'man' ? -0.44 : -0.5;
        const count = POOL_COUNTS[key];

        for (let i = 0; i < count; i++) {
          const clone = SkeletonUtils.clone(template);
          clone.visible = false;
          this.container.add(clone);
          this.slots[key].push(this._makeSlot(key, clone, restMeta, body, armTuck));
        }
      }
      const rb = await this._loadRocketbox();
      await this._loadMocap(rb.length ? [...results, ['rbMan', rb[0].template]] : results);
      this.ready = this.slots.man.length > 0;
    } catch {
      // Headless / offline test environments without model files keep procedural fallbacks active
      this.ready = false;
    }
  }

  /**
   * Load the Rocketbox men (a missing file is skipped) and make their pool slots.
   * @returns {Promise<Array<{ template: THREE.Object3D, avatar: number }>>}
   */
  async _loadRocketbox() {
    const out = [];
    await Promise.all(
      RB_MEN.map(async (name, avatar) => {
        try {
          const gltf = await this.loader.loadAsync(`${RB_DIR}${name}.glb`);
          if (this.disposed) return;
          const template = gltf.scene;
          // Their own scene root carries the height scale, so the pool can reset the outer root
          for (const c of template.children) c.scale.multiplyScalar(RB_SCALE);
          template.updateMatrixWorld(true);
          template.traverse((node) => {
            if (node.isMesh) {
              node.castShadow = true;
              node.receiveShadow = true;
              node.frustumCulled = false;
            }
          });
          out.push({ template, avatar });
        } catch {
          // Avatar not available: the other passengers cover for it
        }
      })
    );
    out.sort((a, b) => a.avatar - b.avatar);
    for (const { template, avatar } of out) {
      for (let i = 0; i < RB_PER_AVATAR; i++) {
        const clone = SkeletonUtils.clone(template);
        clone.visible = false;
        this.container.add(clone);
        this.slots.rbMan.push(this._makeRbSlot(clone, avatar));
      }
    }
    return out;
  }

  /** A pooled Rocketbox figure: own clothes and face; walks and stands by captured motion. */
  _makeRbSlot(clone, avatar) {
    const allBones = {};
    clone.traverse((n) => {
      if (n.isBone || /bip0?\d/i.test(n.name)) allBones[n.name] = n;
    });
    const find = (suffix) => Object.values(allBones).find((b) => b.name.replace(/[^a-z0-9]/gi, '').toLowerCase().endsWith(suffix));
    const pelvis = find('bip01pelvis');
    const rHand = find('rhand');
    const bones = { Hips: pelvis, RightHand: rHand };
    const restMeta = pelvis ? { Hips: { restPos: pelvis.position.clone(), restQ: pelvis.quaternion.clone() } } : {};
    // Shared code paths expect an (empty) suitcase holder
    const suitcase = new THREE.Group();
    suitcase.visible = false;
    clone.add(suitcase);
    return { key: 'rbMan', rb: true, avatar, root: clone, bones, allBones, cycle: null, idle: null, restMeta, armTuck: 0, mats: {}, orig: {}, acc: { suitcase }, accMat: {}, blinks: [], female: false, ownerId: null, dress: null, seed: 0 };
  }

  /** The pool slot a key names: 'rbMan#3' is a given Rocketbox avatar, otherwise the last of a rig. */
  _slotOf(key) {
    const [k, a] = key.split('#');
    const list = this.slots[k] ?? [];
    return a != null ? list.find((sl) => sl.avatar === Number(a)) : list[list.length - 1];
  }

  /**
   * Load the captured walks and resample one gait cycle of each onto each rig (men's takes on the
   * man, women's on both women). Missing clips are skipped.
   * @param {Array<[string, THREE.Object3D]>} rigs
   */
  async _loadMocap(rigs) {
    this.mocap = { man: {}, womanA: {}, womanB: {}, rbMan: {} };
    const names = [...new Set([...Object.values(MOCAP).flat(), ...Object.values(MOCAP_IDLE)])];
    const idles = new Set(Object.values(MOCAP_IDLE));
    await Promise.all(
      names.map(async (name) => {
        try {
          const gltf = await this.loader.loadAsync(`${MOCAP_DIR}${name}.glb`);
          const clip = gltf.animations?.[0];
          if (!clip || this.disposed) return;
          const src = mocapSource(gltf.scene, clip);
          const cyc = findCycle(src);
          // Each clip is one seamless gait cycle; its captured root motion (stored in the file when
          // the walk was put in place) is the true distance per cycle
          const rm = gltf.parser?.json?.animations?.[0]?.extras?.rootMotion;
          if (rm?.cycleDistance > 0.3) Object.assign(cyc, { t0: 0, period: clip.duration, cycleDist: rm.cycleDistance });
          for (const [key, template] of rigs) {
            const male = key === 'man' || key === 'rbMan';
            if (male !== name.startsWith('m_')) continue;
            if (idles.has(name)) {
              // Standing idle for the Rocketbox people: the whole clip as one slow loop
              if (key !== 'rbMan') continue;
              this.mocap[key][name] = retargetCycle(src, { ...cyc, t0: 0, period: clip.duration, cycleDist: 1 }, template, 0, IDLE_POSES);
              this.mocap[key][name].duration = clip.duration;
              continue;
            }
            this.mocap[key][name] = retargetCycle(src, cyc, template, key === 'rbMan' ? 0 : 1, MOCAP_POSES);
          }
          src.mixer.stopAllAction();
        } catch {
          // Clip not available: that style keeps the drawn gait
        }
      })
    );
  }

  /** The captured walk cycle for a dressed figure, or null (drawn gait). */
  _cycleFor(slot, d) {
    const takes = (MOCAP[d.walk?.clip] ?? []).filter((n) => this.mocap?.[slot.key]?.[n]);
    return takes.length ? this.mocap[slot.key][takes[(d.walk.take ?? 0) % takes.length]] : null;
  }

  /** One pooled figure: own material copies, Indian dress pieces and luggage (shown as worn). */
  _makeSlot(key, clone, restMeta, body, armTuck) {
    clone.updateMatrixWorld(true);
    const bones = {};
    /** Every bone by name (captured walks also turn toes and the like). */
    const allBones = {};
    const mats = {};
    const blinks = [];
    clone.traverse((node) => {
      if (node.isBone && restMeta[node.name]) bones[node.name] = node;
      if (node.isBone) allBones[node.name] = node;
      if (!node.isMesh || !node.material) return;
      const name = node.name;
      if (['Wolf3D_Outfit_Top', 'Wolf3D_Outfit_Bottom', 'Wolf3D_Body', 'Wolf3D_Head', 'Wolf3D_Hair', 'Wolf3D_Outfit_Footwear'].includes(name)) {
        node.material = node.material.clone();
        mats[name] = node.material;
      }
      const dict = node.morphTargetDictionary;
      if (dict && dict.eyeBlinkLeft != null) blinks.push([node, dict.eyeBlinkLeft, dict.eyeBlinkRight, dict.mouthSmile]);
    });
    // Keep the original prints for the default (shirt) look; fabric replaces them when re-dressed
    const orig = {};
    for (const [n, m] of Object.entries(mats)) orig[n] = { map: m.map, color: m.color.clone() };

    const fabric = (opts = {}) => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86, metalness: 0, side: THREE.DoubleSide, ...opts });
    /** Attach a model-space mesh to a bone so it moves with it. */
    const attach = (boneName, mesh) => {
      const bone = bones[boneName];
      if (!bone) return mesh;
      mesh.applyMatrix4(this._m1.copy(bone.matrixWorld).invert());
      mesh.castShadow = true;
      mesh.visible = false;
      bone.add(mesh);
      return mesh;
    };
    const B = body;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const out = (i, path) => {
      // Across direction for a cloth strip lying on the body: tangent × outward normal. The
      // normal turns upwards over the shoulder, so the strip lies flat across it instead of
      // standing up on edge
      const a = path[Math.max(0, i - 1)];
      const b = path[Math.min(path.length - 1, i + 1)];
      const t = b.clone().sub(a).normalize();
      const p = path[i];
      const n = V(p.x * 1.4, Math.max(0, p.y - (B.shoulderY - 0.16)) * 1.6, p.z - B.hipsZ).normalize();
      return t.cross(n).normalize();
    };
    const female = key !== 'man';
    const acc = {};
    const accMat = {};

    // Long garments below the waist (saree skirt; kurta / kameez / kurti skirt), skinned so the
    // cloth moves with the legs instead of standing as a rigid bell the legs poke through
    const garment = (profile, mat, name, legK, kneeK) => this._garment(clone, skirt(densify(profile, 12), B.hipsZ, 0.8), mat, name, B, legK, kneeK);
    accMat.lower = fabric();
    acc.saree = garment(
      [
        [0.25, 0.05],
        [0.235, 0.3],
        [0.2, B.kneeY],
        [0.175, B.hipsY - 0.05],
        [0.155, B.waistY],
      ],
      accMat.lower,
      'Garment_Saree',
      0.72,
      0.5
    );
    accMat.long = fabric();
    // Kurta / kameez / kurti skirt: straight and close-fitting to just above the knee (a gentle
    // flare only), following the legs moderately so the hem moves with the stride without tenting
    acc.long = garment(
      [
        [0.19, B.kneeY + 0.03],
        [0.182, (B.hipsY + B.kneeY) / 2],
        [0.172, B.hipsY - 0.08],
        [0.162, B.waistY],
      ],
      accMat.long,
      'Garment_Long',
      0.55,
      0
    );

    // Pallu: from the right of the waist, up across the chest, over the left shoulder, down the back
    if (female) {
      const sy = B.shoulderY;
      const pallu = smoothPath(
        [V(0.1, B.waistY, B.hipsZ + 0.135), V(0.01, B.chestY, B.hipsZ + 0.145), V(-0.11, sy + 0.035, B.hipsZ + 0.02), V(-0.11, sy - 0.25, B.hipsZ - 0.125), V(-0.06, B.hipsY + 0.05, B.hipsZ - 0.14)],
        32
      );
      accMat.pallu = fabric();
      // Gathered narrow where it is tucked at the waist, pleated over the shoulder, open behind
      const palluW = (t) => 0.09 + 0.11 * THREE.MathUtils.smoothstep(t, 0, 0.45) + 0.04 * THREE.MathUtils.smoothstep(t, 0.55, 1);
      acc.pallu = attach('Spine2', new THREE.Mesh(ribbon(pallu, palluW, (i) => out(i, pallu)), accMat.pallu));
      // Dupatta worn as a stole over the left shoulder, hanging close to the body front and back
      const dup = smoothPath(
        [
          V(-0.075, B.waistY + 0.02, B.hipsZ + 0.115),
          V(-0.1, B.chestY, B.hipsZ + 0.125),
          V(-0.125, sy + 0.04, B.hipsZ + 0.01),
          V(-0.11, B.chestY, B.hipsZ - 0.12),
          V(-0.085, B.waistY - 0.04, B.hipsZ - 0.13),
        ],
        24
      );
      accMat.dupatta = fabric();
      acc.dupatta = attach('Spine2', new THREE.Mesh(ribbon(dup, (t) => 0.12 + 0.04 * Math.sin(Math.PI * t), (i) => out(i, dup)), accMat.dupatta));
      // Braid down the back from the head
      const braid = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.018, 0.42, 8), new THREE.MeshStandardMaterial({ color: 0x17110d, roughness: 0.7 }));
      braid.position.set(0, B.headY - 0.22, B.headZ - 0.1);
      braid.rotation.x = 0.12;
      acc.braid = attach('Head', braid);
    }

    // Luggage: soft-cornered bags with straps (nothing on the head)
    accMat.bag = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.75 });
    accMat.trim = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.6 });
    const backpack = new THREE.Group();
    const packBody = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.4, 0.13, 3, 0.05), accMat.bag);
    packBody.position.set(0, B.chestY - 0.1, B.hipsZ - 0.17);
    const pocket = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.16, 0.05, 2, 0.02), accMat.bag);
    pocket.position.set(0, B.chestY - 0.2, B.hipsZ - 0.245);
    backpack.add(packBody, pocket);
    for (const sx of [-1, 1]) {
      // Shoulder straps: over the shoulder and down the front of the chest
      const sp = smoothPath([V(sx * 0.08, B.chestY - 0.24, B.hipsZ - 0.11), V(sx * 0.09, B.shoulderY + 0.03, B.hipsZ - 0.06), V(sx * 0.1, B.shoulderY + 0.02, B.hipsZ + 0.06), V(sx * 0.11, B.chestY - 0.06, B.hipsZ + 0.12), V(sx * 0.12, B.chestY - 0.2, B.hipsZ + 0.1)], 14);
      backpack.add(new THREE.Mesh(ribbon(sp, 0.045, (i) => out(i, sp)), accMat.trim));
    }
    acc.backpack = attach('Spine2', backpack);
    const sling = new THREE.Group();
    const slingBag = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.21, 0.08, 2, 0.03), accMat.bag);
    slingBag.position.set(0.2, B.hipsY + 0.02, B.hipsZ + 0.02);
    const flap = new THREE.Mesh(new RoundedBoxGeometry(0.265, 0.09, 0.085, 2, 0.02), accMat.trim);
    flap.position.set(0.2, B.hipsY + 0.085, B.hipsZ + 0.022);
    const strapPath = smoothPath([V(0.2, B.hipsY + 0.12, B.hipsZ + 0.06), V(0.02, B.chestY, B.hipsZ + 0.13), V(-0.12, B.shoulderY + 0.03, B.hipsZ), V(-0.02, B.chestY, B.hipsZ - 0.13), V(0.2, B.hipsY + 0.12, B.hipsZ - 0.03)], 20);
    const strap = new THREE.Mesh(ribbon(strapPath, 0.035, (i) => out(i, strapPath)), accMat.trim);
    sling.add(slingBag, flap, strap);
    acc.sling = attach('Spine2', sling);
    // Suitcase: placed at the right hand every frame (upright, whatever the arm does)
    const suitcase = new THREE.Group();
    const caseBody = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.5, 0.38, 3, 0.035), accMat.bag);
    caseBody.position.y = -0.31;
    const handle = new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.03, 0.14, 2, 0.01), accMat.trim);
    handle.position.y = -0.04;
    suitcase.add(caseBody, handle);
    for (const sz of [-0.15, 0.15]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.03, 10), accMat.trim);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(0, -0.565, sz);
      suitcase.add(wheel);
    }
    suitcase.traverse((o) => {
      if (o.isMesh) o.castShadow = true;
    });
    suitcase.visible = false;
    clone.add(suitcase);
    acc.suitcase = suitcase;

    return { key, root: clone, bones, allBones, cycle: null, restMeta, armTuck, mats, orig, acc, accMat, blinks, female, ownerId: null, dress: null, seed: 0 };
  }

  /**
   * A skirt-like garment (model-space geometry) as a skinned mesh on the figure's own skeleton:
   * the waistband stays with the hips; lower down each side follows its thigh (the centre front
   * and back shared by both legs, like a kurta's slit panels), and below the knee by `kneeK`
   * also the shin.
   * @returns {THREE.SkinnedMesh | THREE.Object3D}
   */
  _garment(clone, geo, mat, name, B, legK, kneeK) {
    let body = null;
    clone.traverse((o) => {
      if (!body && o.isSkinnedMesh && o.skeleton) body = o;
    });
    const sk = body?.skeleton;
    const ix = (n) => sk?.bones.findIndex((b) => b.name === n) ?? -1;
    const iH = ix('Hips');
    const legs = ['LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg'].map(ix);
    if (!sk || iH < 0 || legs.some((i) => i < 0)) return new THREE.Object3D();
    clone.updateMatrixWorld(true);
    // Rest skinning transform (shared by every bone at rest): model space → skin space
    const C = new THREE.Matrix4().multiplyMatrices(sk.bones[iH].matrixWorld, sk.boneInverses[iH]);
    const toSkin = C.clone().invert();
    const hipX = sk.bones[iH].getWorldPosition(new THREE.Vector3()).x;
    const leftSign = Math.sign(sk.bones[legs[0]].getWorldPosition(new THREE.Vector3()).x - hipX) || 1;
    const P = geo.attributes.position;
    let hemY = Infinity;
    for (let i = 0; i < P.count; i++) hemY = Math.min(hemY, P.getY(i));
    const n = P.count;
    const idx = new Uint16Array(n * 4);
    const wts = new Float32Array(n * 4);
    const v = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(P, i);
      const h = THREE.MathUtils.clamp((B.waistY - v.y) / Math.max(0.05, B.waistY - hemY), 0, 1);
      const left = THREE.MathUtils.smoothstep((v.x - hipX) * leftSign, -0.05, 0.05);
      const leg = legK * h * h * (3 - 2 * h);
      const knee = v.y < B.kneeY ? kneeK * THREE.MathUtils.clamp((B.kneeY - v.y) / Math.max(0.05, B.kneeY - hemY), 0, 1) : 0;
      const w = [
        [iH, 1 - leg],
        [legs[0], leg * (1 - knee) * left],
        [legs[1], leg * (1 - knee) * (1 - left)],
        [legs[2], leg * knee * left],
        [legs[3], leg * knee * (1 - left)],
      ]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4);
      const sum = w.reduce((a, q) => a + q[1], 0) || 1;
      w.forEach(([b, x], k) => {
        idx[i * 4 + k] = b;
        wts[i * 4 + k] = x / sum;
      });
      v.applyMatrix4(toSkin);
      P.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(wts, 4));
    const m = new THREE.SkinnedMesh(geo, mat);
    m.name = name;
    m.frustumCulled = false;
    m.castShadow = true;
    m.visible = false;
    clone.add(m);
    m.bind(sk, new THREE.Matrix4());
    return m;
  }

  /** Re-dress a figure for its new passenger. */
  _dress(slot, d) {
    const { mats, orig, acc, accMat } = slot;
    // Captured walk for this passenger; its cycle length keeps the feet planted
    slot.cycle = this._cycleFor(slot, d);
    if (slot.cycle) d.walk.cycleDist = slot.cycle.cycleDist;
    if (slot.rb) {
      // Rocketbox people keep their own clothes; they stand with a captured idle
      slot.idle = this.mocap?.rbMan?.[MOCAP_IDLE.m] ?? null;
      return;
    }
    const top = mats.Wolf3D_Outfit_Top;
    const bottom = mats.Wolf3D_Outfit_Bottom;
    const setFabric = (m, color, pattern) => {
      if (!m) return;
      const tex = pattern ? this._tex(`f:${pattern}`, () => fabricPattern(pattern)) : null;
      m.map = tex ?? null;
      m.color.setHex(color);
      m.roughness = 0.86;
      m.metalness = 0;
      m.needsUpdate = true;
    };
    // Skin and hair (multiplied over the models' own textures)
    mats.Wolf3D_Body?.color.setHex(d.skin);
    mats.Wolf3D_Head?.color.setHex(d.skin);
    mats.Wolf3D_Hair?.color.setHex(HAIR);
    if (mats.Wolf3D_Outfit_Footwear) {
      mats.Wolf3D_Outfit_Footwear.color.setHex(d.style === 'shirt' ? 0xffffff : 0x8a6a4a);
    }

    for (const m of Object.values(acc)) m.visible = false;
    if (d.style === 'shirt' && d.top[1] === 'plain' && frac(slot.seed, 71) < 0.25) {
      // Some keep the model's own office shirt, tinted
      top.map = orig.Wolf3D_Outfit_Top.map;
      top.color.setHex(d.top[0]);
      top.needsUpdate = true;
    } else {
      setFabric(top, d.top[0], d.top[1]);
    }
    setFabric(bottom, d.bottom, 'plain');

    if (d.style === 'kurta' || d.style === 'salwar') {
      setFabric(accMat.long, d.top[0], d.top[1]);
      acc.long.visible = true;
    }
    if (d.style === 'saree') {
      const [body, border] = d.saree;
      accMat.lower.map = this._tex(`s:${body}:${border}`, () => sareeTexture(body, border, false));
      accMat.lower.color.setHex(0xffffff);
      accMat.lower.needsUpdate = true;
      acc.saree.visible = true;
      if (acc.pallu) {
        accMat.pallu.map = this._tex(`p:${body}:${border}`, () => {
          const t = sareeTexture(body, border, true);
          if (t) t.rotation = Math.PI / 2;
          return t;
        });
        accMat.pallu.color.setHex(0xffffff);
        accMat.pallu.needsUpdate = true;
        acc.pallu.visible = true;
      }
    }
    if (d.style === 'salwar' && d.dupatta && acc.dupatta) {
      accMat.dupatta.color.setHex(d.dupatta);
      acc.dupatta.visible = true;
    }
    if (acc.braid) acc.braid.visible = d.braid;
    accMat.bag.color.setHex(d.bag);
    if (d.carry && acc[d.carry]) acc[d.carry].visible = true;
  }

  /**
   * Bake one dressed figure in several poses into static geometry (for the instanced lifelike
   * crowd): each pose's skinned vertices, with colours from the outfit and the models' textures.
   * @param {'man' | 'womanA' | 'womanB'} key
   * @param {ReturnType<typeof dressFor>} dress
   * @param {Array<{ mode: 'walk' | 'stand' | 'sit', ph: number }>} poses
   * @returns {THREE.BufferGeometry[]} one geometry per pose (position, normal, color), feet at y = 0
   */
  bakeVariant(key, dress, poses) {
    const slot = this._borrow(key, dress);
    if (!slot) return [];
    const root = slot.root;
    const out = [];
    for (const pose of poses) {
      this._poseSlot(slot, pose.ph, pose.mode, 0, dressHash(dress));
      root.updateMatrixWorld(true);
      if (slot.acc.suitcase.visible) {
        this._placeSuitcase(slot);
        root.updateMatrixWorld(true);
      }
      out.push(this._bakeGeometry(slot));
    }
    this._giveBack(slot);
    return out;
  }

  /**
   * Borrow the last figure of a rig, dressed and at the origin (eyes open, no smile); it is
   * re-dressed when a passenger claims it again. Hand it back with `_giveBack`.
   */
  _borrow(key, dress) {
    const slot = this._slotOf(key);
    if (!slot) return null;
    if (slot.ownerId && this.sticky.get(slot.ownerId) === slot) this.sticky.delete(slot.ownerId);
    slot.ownerId = null;
    slot.dress = dress;
    this._dress(slot, dress);
    const root = slot.root;
    slot.saved = { pos: root.position.clone(), rot: root.rotation.y, sc: root.scale.x };
    root.position.set(0, 0, 0);
    root.rotation.set(0, 0, 0);
    root.scale.setScalar(1);
    for (const [mesh, l, r, sm] of slot.blinks) {
      const inf = mesh.morphTargetInfluences;
      if (inf) for (const i of [l, r, sm]) if (i != null) inf[i] = 0;
    }
    return slot;
  }

  _giveBack(slot) {
    const { pos, rot, sc } = slot.saved;
    slot.root.position.copy(pos);
    slot.root.rotation.y = rot;
    slot.root.scale.setScalar(sc);
    slot.dress = null;
    slot.saved = null;
  }

  /**
   * One dressed figure for the GPU-skinned instanced crowd: its visible meshes as they are (faces,
   * hair, fold normal maps and fabric textures intact) with skin weights, plus a bone-matrix
   * texture holding the figure in every pose (one row per pose, 4 texels per bone). Garments and
   * luggage worn on a bone are weighted fully to that bone.
   * @param {'man' | 'womanA' | 'womanB'} key
   * @param {ReturnType<typeof dressFor>} dress
   * @param {Array<{ mode: 'walk' | 'stand' | 'sit', ph: number, t?: number }>} poses
   * @returns {{ parts: Array<{ geometry: THREE.BufferGeometry, material: THREE.Material, post: THREE.Matrix4, own?: boolean }>, anim: THREE.DataTexture } | null} `own`: geometry made for this figure (the caller disposes it); the rest are shared per rig
   */
  bakeSkinned(key, dress, poses) {
    let skinned = null;
    const slot0 = this._slotOf(key);
    slot0?.root.traverse((o) => {
      if (!skinned && o.isSkinnedMesh && o.skeleton) skinned = o;
    });
    if (!skinned) return null;
    const slot = this._borrow(key, dress);
    const root = slot.root;
    const { bones, boneInverses } = skinned.skeleton;
    const R = new THREE.Matrix4();
    const Rinv = new THREE.Matrix4();
    const m = new THREE.Matrix4();
    const pose = (p) => {
      this._poseSlot(slot, p.ph, p.mode, p.t ?? 0, dressHash(dress));
      if (slot.acc.suitcase.visible) this._placeSuitcase(slot);
      root.updateMatrixWorld(true);
      Rinv.copy(root.matrixWorld);
      R.copy(Rinv).invert();
    };
    /** Bone j's skinning matrix in figure space for the current pose. */
    const boneMat = (j, into) => into.multiplyMatrices(R, bones[j].matrixWorld).multiply(boneInverses[j]);

    // The meshes, taken in the first pose (rigid pieces keep their place on their bone)
    pose(poses[0]);
    const shown = (o) => {
      for (let p = o; p && p !== root; p = p.parent) if (!p.visible) return false;
      return true;
    };
    const parts = [];
    /** Rigid pieces by material (a bag's body, pocket and straps draw as one). */
    const rigid = new Map();
    root.traverse((o) => {
      if (!o.isMesh || !shown(o) || o.name === 'Wolf3D_Teeth') return;
      const src = Array.isArray(o.material) ? o.material[0] : o.material;
      const material = src.clone();
      if (o.isSkinnedMesh) {
        const post = new THREE.Matrix4().multiplyMatrices(R, o.matrixWorld).multiply(o.bindMatrixInverse).multiply(Rinv);
        parts.push({ geometry: this._skinGeometry(key, o, bones), material, post });
        return;
      }
      let bone = null;
      for (let p = o.parent; p && p !== root && !bone; p = p.parent) if (p.isBone && bones.includes(p)) bone = p;
      bone ??= slot.bones.RightHand; // the suitcase hangs from the right hand
      const j = bones.indexOf(bone);
      if (j < 0) return;
      const X = boneMat(j, new THREE.Matrix4()).invert().multiply(R).multiply(o.matrixWorld);
      const g = o.geometry.clone();
      g.morphAttributes = {};
      for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
      g.applyMatrix4(X);
      const n = g.attributes.position.count;
      g.setAttribute('aSkinIdx', new THREE.Float32BufferAttribute(new Float32Array(n * 4).fill(j), 4));
      const w = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) w[i * 4] = 1;
      g.setAttribute('aSkinW', new THREE.Float32BufferAttribute(w, 4));
      if (!rigid.has(src)) rigid.set(src, { material, geos: [] });
      rigid.get(src).geos.push(g.index ? g.toNonIndexed() : g);
    });
    for (const { material, geos } of rigid.values()) {
      const geometry = geos.length > 1 ? mergeGeometries(geos) : geos[0];
      if (!geometry) continue;
      if (geos.length > 1) geos.forEach((g) => g.dispose());
      parts.push({ geometry, material, post: new THREE.Matrix4(), own: true });
    }

    // Bone matrices for every pose
    const width = bones.length * 4;
    const data = new Float32Array(width * poses.length * 4);
    poses.forEach((p, row) => {
      pose(p);
      for (let j = 0; j < bones.length; j++) data.set(boneMat(j, m).elements, (row * width + j * 4) * 4);
    });
    const anim = new THREE.DataTexture(data, width, poses.length, THREE.RGBAFormat, THREE.FloatType);
    anim.minFilter = anim.magFilter = THREE.NearestFilter;
    anim.needsUpdate = true;
    this._giveBack(slot);
    return { parts, anim };
  }

  /** A skinned mesh's geometry in bind space with weights on the shared bone list (cached per rig). */
  _skinGeometry(key, mesh, bones) {
    this.skinGeos ??= new Map();
    const ck = `${key}:${mesh.name}`;
    if (this.skinGeos.has(ck)) return this.skinGeos.get(ck);
    const src = mesh.geometry;
    const g = new THREE.BufferGeometry();
    /** Own (de-interleaved) copy of an attribute. */
    const copy = (a) => {
      const out = new THREE.BufferAttribute(new Float32Array(a.count * a.itemSize), a.itemSize);
      for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) out.setComponent(i, c, a.getComponent(i, c));
      return out;
    };
    const pos = copy(src.attributes.position);
    pos.applyMatrix4(mesh.bindMatrix);
    g.setAttribute('position', pos);
    if (src.attributes.normal) {
      const nrm = copy(src.attributes.normal);
      nrm.applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(mesh.bindMatrix));
      g.setAttribute('normal', nrm);
    }
    if (src.attributes.uv) g.setAttribute('uv', src.attributes.uv);
    if (src.index) g.setIndex(src.index);
    const map = mesh.skeleton.bones.map((b) => Math.max(0, bones.indexOf(b)));
    const si = src.attributes.skinIndex;
    const idx = new Float32Array(si.count * 4);
    for (let i = 0; i < si.count; i++) {
      idx[i * 4] = map[si.getX(i)] ?? 0;
      idx[i * 4 + 1] = map[si.getY(i)] ?? 0;
      idx[i * 4 + 2] = map[si.getZ(i)] ?? 0;
      idx[i * 4 + 3] = map[si.getW(i)] ?? 0;
    }
    g.setAttribute('aSkinIdx', new THREE.Float32BufferAttribute(idx, 4));
    g.setAttribute('aSkinW', copy(src.attributes.skinWeight));
    this.skinGeos.set(ck, g);
    return g;
  }

  /** The visible meshes of a posed figure as one geometry (world = figure space). */
  _bakeGeometry(slot) {
    const pos = [];
    const col = [];
    const idx = [];
    const v = new THREE.Vector3();
    const c = new THREE.Color();
    const shown = (o) => {
      for (let p = o; p && p !== slot.root; p = p.parent) if (!p.visible) return false;
      return true;
    };
    slot.root.traverse((o) => {
      if (!o.isMesh || !shown(o) || o.name === 'Wolf3D_Teeth') return;
      const g = o.geometry;
      const P = g.attributes.position;
      const uv = g.attributes.uv;
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      const texel = this._sampler(m?.map ?? null);
      const base = pos.length / 3;
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i);
        if (o.isSkinnedMesh) o.applyBoneTransform(i, v);
        v.applyMatrix4(o.matrixWorld);
        pos.push(v.x, v.y, v.z);
        c.copy(m?.color ?? c.setRGB(1, 1, 1));
        if (texel && uv) texel(uv.getX(i), uv.getY(i), c);
        col.push(c.r, c.g, c.b);
      }
      if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(base + g.index.getX(i));
      else for (let i = 0; i < P.count; i++) idx.push(base + i);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }

  /**
   * Texel lookup for a texture (multiplies `c` by the linear colour at uv), cached per image.
   * @returns {((u: number, v: number, c: THREE.Color) => void) | null}
   */
  _sampler(map) {
    const img = map?.image;
    if (!img || typeof document === 'undefined') return null;
    this.samplers ??= new Map();
    if (!this.samplers.has(img)) {
      let data = null;
      let w = 0;
      let h = 0;
      try {
        w = Math.min(256, img.width || 256);
        h = Math.min(256, img.height || 256);
        const cv = document.createElement('canvas');
        cv.width = w;
        cv.height = h;
        const g = cv.getContext('2d');
        g.drawImage(img, 0, 0, w, h);
        data = g.getImageData(0, 0, w, h).data;
      } catch {
        data = null;
      }
      const lin = (b) => Math.pow(b / 255, 2.2);
      this.samplers.set(
        img,
        data
          ? (u, vv, c) => {
              const rx = map.repeat?.x ?? 1;
              const ry = map.repeat?.y ?? 1;
              let x = (u * rx + (map.offset?.x ?? 0)) % 1;
              let y = (vv * ry + (map.offset?.y ?? 0)) % 1;
              if (x < 0) x += 1;
              if (y < 0) y += 1;
              if (map.flipY) y = 1 - y;
              const px = Math.min(w - 1, Math.floor(x * w));
              const py = Math.min(h - 1, Math.floor(y * h));
              const o = (py * w + px) * 4;
              c.r *= lin(data[o]);
              c.g *= lin(data[o + 1]);
              c.b *= lin(data[o + 2]);
            }
          : null
      );
    }
    return this.samplers.get(img);
  }

  /** Cap total active lifelike slots on reduced-quality GPUs. */
  setQualityBudget(reduced) {
    this.maxActive = reduced ? 16 : POOL_COUNTS.man + POOL_COUNTS.womanA + POOL_COUNTS.womanB + POOL_COUNTS.rbMan;
  }

  /** Call once at the start of each frame before claiming people. */
  beginFrame() {
    this.usedThisFrame.clear();
  }

  /**
   * Claim a lifelike rigged GLB human for a person near the camera.
   * @param {{ id: string, kind: 'man' | 'saree' | 'kurta', hash: number, pos: THREE.Vector3, yaw: number, scale: number, phase: number, mode: 'walk' | 'stand' | 'sit', time: number }} p
   * @returns {boolean} true if a lifelike model was assigned this frame
   */
  claim(p) {
    if (!this.ready || this.disposed || !this.groups.people.visible) return false;
    if (this.usedThisFrame.size >= this.maxActive) return false;

    const seed = seedOf(p.id, p.hash);
    // The passenger's own look when the crowd gives one (the same person drawn further off),
    // otherwise about one man in three walking or standing is a Rocketbox person
    const [lookRig, lookAvatar] = p.look?.rig?.split('#') ?? [];
    const rb = lookRig ? lookRig === 'rbMan' && this.slots.rbMan.length > 0 : p.kind === 'man' && p.mode !== 'sit' && this.slots.rbMan.length > 0 && seed % 3 === 0;
    const primaryKey = lookRig && this.slots[lookRig]?.length ? lookRig : rb ? 'rbMan' : p.kind === 'man' ? 'man' : seed % 2 === 0 ? 'womanA' : 'womanB';
    const altKey = primaryKey === 'womanA' ? 'womanB' : primaryKey === 'womanB' ? 'womanA' : primaryKey === 'rbMan' ? 'man' : null;

    let slot = this.sticky.get(p.id);
    if (slot && this.usedThisFrame.has(slot)) slot = null;
    if (!slot || (slot.key !== primaryKey && slot.key !== altKey)) {
      // A Rocketbox man is the avatar his own seed picks (so all of them appear), if it is free
      const want = rb ? (lookAvatar != null ? Number(lookAvatar) : seed % RB_MEN.length) : -1;
      slot = (rb && this.slots.rbMan.find((s) => s.avatar === want && !this.usedThisFrame.has(s) && !s.ownerId))
        || this.slots[primaryKey].find((s) => !this.usedThisFrame.has(s) && !s.ownerId)
        || this.slots[primaryKey].find((s) => !this.usedThisFrame.has(s))
        || (altKey && (this.slots[altKey].find((s) => !this.usedThisFrame.has(s) && !s.ownerId) || this.slots[altKey].find((s) => !this.usedThisFrame.has(s))));
    }
    if (!slot) return false;

    if (slot.ownerId !== p.id) {
      if (slot.ownerId && this.sticky.get(slot.ownerId) === slot) this.sticky.delete(slot.ownerId);
      slot.ownerId = p.id;
      slot.seed = seed;
      this.sticky.set(p.id, slot);
      slot.dress = p.look?.dress ?? dressFor(p.kind === 'man' ? 'man' : p.kind, seed);
      this._dress(slot, slot.dress);
    }

    this.usedThisFrame.add(slot);
    slot.root.visible = true;
    slot.root.position.copy(p.pos);
    slot.root.rotation.set(0, p.yaw, 0);
    slot.root.scale.setScalar(p.scale);
    this._poseSlot(slot, p.phase * cycleScale(slot.dress), p.mode, p.time, seed);
    this._face(slot, p.time, seed);
    if (slot.acc.suitcase.visible) this._placeSuitcase(slot);
    return true;
  }

  /** Hide any pool slots not claimed this frame. */
  endFrame() {
    if (!this.ready) return;
    for (const group of Object.values(this.slots)) {
      for (const s of group) {
        if (!this.usedThisFrame.has(s) && s.root.visible) {
          s.root.visible = false;
        }
      }
    }
  }

  /** Eyes blink every few seconds (morph targets); a few passengers smile slightly. */
  _face(slot, t, seed) {
    const period = 2.8 + (seed % 9) * 0.35;
    const ph = (t + (seed % 997) * 0.37) % period;
    const blink = ph < 0.15 ? Math.sin((ph / 0.15) * Math.PI) : 0;
    const smile = seed % 5 === 0 ? 0.25 : 0;
    for (const [mesh, l, r, s] of slot.blinks) {
      const inf = mesh.morphTargetInfluences;
      if (!inf) continue;
      inf[l] = blink;
      if (r != null) inf[r] = blink;
      if (s != null) inf[s] = smile;
    }
  }

  /** Keep the suitcase upright under the right hand. */
  _placeSuitcase(slot) {
    const hand = slot.bones.RightHand;
    if (!hand) return;
    slot.root.updateMatrixWorld(true);
    const p = hand.getWorldPosition(this._v1);
    slot.root.worldToLocal(p);
    slot.acc.suitcase.position.copy(p);
    slot.acc.suitcase.position.x -= 0.1; // clear of the hip and the drape
  }

  /** Add a bend about body +X (and optionally +Z) to bone `name` on top of its current pose. */
  _turn(slot, name, aX, aZ = 0) {
    const bone = slot.bones[name];
    const m = slot.restMeta[name];
    if (!bone || !m) return;
    if (aX) bone.quaternion.multiply(this._q1.setFromAxisAngle(m.axX, aX));
    if (aZ) bone.quaternion.multiply(this._q1.setFromAxisAngle(m.axZ, aZ));
  }

  /** Bring bone `name` back towards its rest rotation so it is turned at most `max` radians. */
  _limitBend(slot, name, max) {
    const bone = slot.bones[name];
    const m = slot.restMeta[name];
    if (!bone || !m) return;
    const ang = bone.quaternion.angleTo(m.restQ);
    if (ang > max) bone.quaternion.slerp(m.restQ, 1 - max / ang);
  }

  /** Rotate bone `name` relative to rest pose by `aX` around body +X, `aY` around +Y, `aZ` around +Z. */
  _rot(slot, name, aX, aY, aZ) {
    const bone = slot.bones[name];
    const m = slot.restMeta[name];
    if (!bone || !m) return;
    bone.quaternion.copy(m.restQ);
    if (aZ) bone.quaternion.multiply(this._q1.setFromAxisAngle(m.axZ, aZ));
    if (aY) bone.quaternion.multiply(this._q1.setFromAxisAngle(m.axY, aY));
    if (aX) bone.quaternion.multiply(this._q1.setFromAxisAngle(m.axX, aX));
  }

  _poseSlot(slot, ph, mode, t, hash) {
    this._poseBody(slot, ph, mode, t, hash);
    if (!slot.rb) this._relaxHands(slot, mode, hash);
  }

  /** Fingers loosely folded (a firmer grip on the suitcase handle), a little different per person. */
  _relaxHands(slot, mode, hash) {
    const meta = this.handMeta[slot.key];
    if (!meta) return;
    if (mode !== 'sit') this._palmsIn(slot, meta.palm);
    const k = 0.85 + ((hash * 0.618) % 1) * 0.3;
    const grip = slot.dress?.carry === 'suitcase' && mode !== 'sit';
    for (const [name, m] of Object.entries(meta.fingers)) {
      const bone = slot.allBones[name];
      if (!bone) continue;
      const a = m.curl * (m.right && grip ? 2.6 : mode === 'sit' ? 1.25 : k);
      bone.quaternion.copy(m.restQ);
      if (m.close) bone.quaternion.multiply(this._q1.setFromAxisAngle(m.close.axis, m.close.angle));
      bone.quaternion.multiply(this._q1.setFromAxisAngle(m.axis, Math.min(a, 1.4)));
    }
  }

  /**
   * Turn each hanging hand so its palm faces the thigh, as a relaxed arm does (the rest pose
   * leaves palms facing forward, which looks posed): a twist about the forearm, shared between
   * forearm and wrist so the skin does not wring.
   */
  _palmsIn(slot, palm) {
    const hips = slot.allBones.Hips;
    if (!hips) return;
    slot.root.updateMatrixWorld(true);
    const centre = hips.getWorldPosition(this._v1);
    const bx = this._hand.bx.set(1, 0, 0).applyQuaternion(slot.root.quaternion);
    const bz = this._hand.bz.set(0, 0, 1).applyQuaternion(slot.root.quaternion);
    const { fp, hp, axis, pw, want, qa, qb } = this._hand;
    for (const side of ['Left', 'Right']) {
      const fore = slot.allBones[`${side}ForeArm`];
      const hand = slot.allBones[`${side}Hand`];
      if (!fore || !hand || !palm[side]) continue;
      fore.getWorldPosition(fp);
      hand.getWorldPosition(hp);
      axis.subVectors(hp, fp).normalize();
      pw.copy(palm[side]).applyQuaternion(hand.getWorldQuaternion(qa));
      // Palm towards the side of the thigh, turned a touch backwards
      const s = Math.sign(this._v2.subVectors(hp, centre).dot(bx)) || 1;
      want.copy(bx).multiplyScalar(-s).addScaledVector(bz, -0.2);
      // Project both on the plane across the forearm
      pw.addScaledVector(axis, -pw.dot(axis));
      want.addScaledVector(axis, -want.dot(axis));
      if (pw.lengthSq() < 1e-6 || want.lengthSq() < 1e-6) continue;
      pw.normalize();
      want.normalize();
      const th = THREE.MathUtils.clamp(Math.atan2(axis.dot(this._v2.crossVectors(pw, want)), pw.dot(want)), -1.5, 1.5);
      // Forearm share: about the forearm's own long axis (expressed in its frame)
      fore.getWorldQuaternion(qa);
      const handW = hand.getWorldQuaternion(qb);
      fore.quaternion.multiply(this._q1.setFromAxisAngle(this._v2.copy(axis).applyQuaternion(qa.invert()), th * 0.55));
      // Wrist share: the hand's world rotation after the forearm turn, then the rest of the twist
      handW.premultiply(this._q1.setFromAxisAngle(axis, th * 0.55));
      hand.quaternion.multiply(this._q1.setFromAxisAngle(this._v2.copy(axis).applyQuaternion(handW.invert()), th * 0.45));
    }
  }

  _poseBody(slot, ph, mode, t, hash) {
    const { Hips } = slot.bones;
    const hMeta = slot.restMeta.Hips;
    if (slot.rb) {
      // Rocketbox people: captured walk, captured standing idle (each at their own point of it)
      if (!Hips || !hMeta) return;
      if (mode === 'walk' && slot.cycle) applyCycle(slot.allBones, Hips, hMeta.restPos, slot.cycle, (((ph / TAU) % 1) + 1) % 1);
      else if (slot.idle) applyCycle(slot.allBones, Hips, hMeta.restPos, slot.idle, (t + (hash % 97) * 0.37) / slot.idle.duration);
      else if (slot.cycle) applyCycle(slot.allBones, Hips, hMeta.restPos, slot.cycle, 0.25);
      return;
    }
    const tuck = slot.armTuck;
    const W = slot.dress?.walk ?? { arm: 0.36, stride: 0.44, sway: 0.012, stoop: 0 };
    const suitcase = slot.dress?.carry === 'suitcase';

    if (mode === 'sit') {
      if (Hips && hMeta) {
        Hips.position.set(hMeta.restPos.x, hMeta.restPos.y - 0.48, hMeta.restPos.z - 0.06);
      }
      const look = 0.14 * Math.sin(t * 0.45 + hash);
      this._rot(slot, 'Hips', 0, 0, 0);
      this._rot(slot, 'Spine', -0.06 - W.stoop * 0.5, 0, 0);
      this._rot(slot, 'Spine1', -0.04, 0, 0);
      for (const b of ['Spine2', 'Neck', 'LeftShoulder', 'RightShoulder']) this._rot(slot, b, 0, 0, 0);
      this._rot(slot, 'Head', 0.04, look, 0);
      // Thighs forward ~85 deg, knees bent ~85 deg down
      this._rot(slot, 'LeftUpLeg', -1.46, 0.06, 0);
      this._rot(slot, 'RightUpLeg', -1.46, -0.06, 0);
      this._rot(slot, 'LeftLeg', 1.46, 0, 0);
      this._rot(slot, 'RightLeg', 1.46, 0, 0);
      this._rot(slot, 'LeftFoot', 0.05, 0, 0);
      this._rot(slot, 'RightFoot', 0.05, 0, 0);
      // Arms tucked down and resting lightly forward on lap
      this._rot(slot, 'LeftArm', -0.32, 0, tuck * 0.92);
      this._rot(slot, 'RightArm', -0.32, 0, -tuck * 0.92);
      this._rot(slot, 'LeftForeArm', -0.58, 0, 0);
      this._rot(slot, 'RightForeArm', -0.58, 0, 0);
      return;
    }

    if (mode === 'stand') {
      // Relaxed standing: weight settled on one leg (chosen per person), that hip pushed out a
      // little, the other knee soft, pelvis and shoulders gently counter-tilted, slow breathing,
      // a small sway and glances around; the arms hang loosely and not mirror-alike. All motions
      // repeat within one idle loop (multiples of 0.2 rad/s).
      const side = hash % 2 ? 1 : -1; // +1: weight on the left leg
      const w = side * (0.75 + 0.25 * Math.sin(t * 0.2 + hash));
      const sway = Math.sin(t * 0.8 + hash) * 0.008;
      const breath = Math.sin(t * 1.6 + hash);
      const look = 0.22 * Math.sin(t * 0.4 + hash * 1.7);
      const lean = 0.02 * Math.sin(t * 0.6 + hash * 0.7);
      if (Hips && hMeta) {
        Hips.position.set(hMeta.restPos.x + w * 0.028 + sway, hMeta.restPos.y - 0.008 - Math.abs(w) * 0.004, hMeta.restPos.z);
      }
      this._rot(slot, 'Hips', 0, w * 0.05, -w * 0.045);
      this._rot(slot, 'Spine', W.stoop * 0.8 + lean, look * 0.15 - w * 0.03, w * 0.03);
      this._rot(slot, 'Spine1', W.stoop * 0.4 - 0.008 * breath, look * 0.1, w * 0.018);
      this._rot(slot, 'Spine2', -0.006 * breath, 0, w * 0.01);
      this._rot(slot, 'Neck', 0.02, look * 0.3, -w * 0.02);
      this._rot(slot, 'Head', 0.02 * Math.sin(t * 0.6 + hash) - W.stoop * 0.6, look * 0.7, -w * 0.02);
      // Stance leg straight under the shifted hip; free leg a touch forward and out, knee soft
      const stanceL = w > 0;
      const free = Math.abs(w);
      this._rot(slot, 'LeftUpLeg', stanceL ? 0 : -0.1 * free, stanceL ? 0 : 0.06, stanceL ? 0.02 * free : 0.03 * free);
      this._rot(slot, 'RightUpLeg', stanceL ? -0.1 * free : 0, stanceL ? -0.06 : 0, stanceL ? -0.03 * free : -0.02 * free);
      this._rot(slot, 'LeftLeg', stanceL ? 0.02 : 0.2 * free, 0, 0);
      this._rot(slot, 'RightLeg', stanceL ? 0.2 * free : 0.02, 0, 0);
      this._rot(slot, 'LeftFoot', stanceL ? 0 : -0.06 * free, stanceL ? 0 : 0.12, 0);
      this._rot(slot, 'RightFoot', stanceL ? -0.06 * free : 0, stanceL ? 0 : -0.12, 0);
      // Arms hang loosely, slightly forward, elbows softly bent by different amounts
      const swing = 0.02 * Math.sin(t * 0.6 + hash);
      this._rot(slot, 'LeftShoulder', 0, 0, -0.03 * breath * 0.3 + w * 0.02);
      this._rot(slot, 'RightShoulder', 0, 0, -0.03 * breath * 0.3 + w * 0.02);
      this._rot(slot, 'LeftArm', -0.09 + swing, 0, tuck * 1.06);
      this._rot(slot, 'RightArm', suitcase ? 0 : -0.07 - swing, 0, -tuck * (suitcase ? 1.08 : 1.06));
      this._rot(slot, 'LeftForeArm', -0.26 - 0.08 * (hash % 3) / 2, 0, 0);
      this._rot(slot, 'RightForeArm', suitcase ? -0.04 : -0.22 - 0.06 * ((hash >>> 2) % 3) / 2, 0, 0);
      return;
    }

    /*
     * Walking: one gait cycle per `ph` turn (u = 0 left heel strike, 0.5 right heel strike), joint
     * curves after normal human gait data (sagittal plane):
     *  - hip: flexed ≈25° at heel strike, extended ≈10° at push-off
     *  - knee: a small give (≈15°) as the foot takes the weight, nearly straight in mid-stance,
     *    ≈60° in early swing to clear the floor, straight again just before heel strike
     *  - ankle: foot lowered flat after heel strike, shin rolls over it, push-off, toes up in swing
     *  - pelvis lowest at double support and highest in mid-stance, shifted over the stance leg
     *  - arms swing opposite the legs, slightly behind them, elbows bending more going forward
     * Scaled to the passenger's own stride, arm swing, sway and stoop.
     */
    const u = (((ph / TAU) % 1) + 1) % 1;
    if (slot.cycle && Hips && hMeta) {
      // Captured walk (heel strike at u = 0), then this passenger's own stoop and luggage arm
      applyCycle(slot.allBones, Hips, hMeta.restPos, slot.cycle, u);
      // Women in saree or kameez carry their arms a little away from the body, so the hands
      // swing clear of the cloth instead of sinking into it
      // The captured female walks hold the elbows well bent (a catwalk swing); everyday walkers
      // keep a soft elbow, so the bend is limited to about 30 degrees
      if (slot.female) for (const n of ['LeftForeArm', 'RightForeArm']) this._limitBend(slot, n, 0.52);
      if (slot.female && (slot.dress?.style === 'saree' || slot.dress?.style === 'salwar')) {
        this._turn(slot, 'LeftArm', 0, 0.09);
        this._turn(slot, 'RightArm', 0, -0.09);
      }
      if (W.stoop) {
        this._turn(slot, 'Spine', W.stoop);
        this._turn(slot, 'Head', -W.stoop * 0.7);
      }
      if (suitcase) {
        this._rot(slot, 'RightArm', 0.015 * Math.cos(TAU * u), 0, -tuck * 1.08);
        this._rot(slot, 'RightForeArm', -0.04, 0, 0);
      }
      return;
    }
    for (const b of ['Spine2', 'Neck', 'LeftShoulder', 'RightShoulder']) this._rot(slot, b, 0, 0, 0);
    const kS = W.stride / 0.44;
    const kK = 0.7 + 0.3 * kS;
    const leg = (v) => ({
      hip: 0.13 * kS + 0.31 * kS * Math.cos(TAU * v),
      knee: 0.05 + 0.24 * kK * bump(v, 0.13, 0.06) + 1.0 * kK * bump(v, 0.72, 0.1),
      ankle: 0.12 * bump(v, 0.06, 0.04) - 0.17 * bump(v, 0.42, 0.11) + 0.3 * kS * bump(v, 0.62, 0.06) - 0.08 * bump(v, 0.8, 0.08),
    });
    const L = leg(u);
    const R = leg(u + 0.5);
    const c = Math.cos(TAU * u); // +1: left leg forward
    const lift = (1 - Math.cos(2 * TAU * u)) / 2; // 0 at double support, 1 in mid-stance
    const shift = Math.cos(TAU * (u - 0.2)); // over the stance leg
    if (Hips && hMeta) {
      Hips.position.set(hMeta.restPos.x + shift * W.sway, hMeta.restPos.y - 0.012 * kS + lift * 0.022 * kS, hMeta.restPos.z);
    }
    this._rot(slot, 'Hips', 0, c * 0.07 * kS, -shift * (0.025 + W.sway));
    this._rot(slot, 'Spine', -0.02 + W.stoop, -c * 0.05 * kS, shift * 0.012);
    this._rot(slot, 'Spine1', W.stoop * 0.5, -c * 0.035 * kS, shift * 0.01);
    this._rot(slot, 'Head', 0.02 - W.stoop * 0.7, c * 0.02, -shift * 0.01);

    this._rot(slot, 'LeftUpLeg', -L.hip, 0, 0.015);
    this._rot(slot, 'RightUpLeg', -R.hip, 0, -0.015);
    this._rot(slot, 'LeftLeg', L.knee, 0, 0);
    this._rot(slot, 'RightLeg', R.knee, 0, 0);
    this._rot(slot, 'LeftFoot', L.ankle, 0, 0);
    this._rot(slot, 'RightFoot', R.ankle, 0, 0);

    // Arms: opposite the legs, a little behind them in time, a little more forward than back
    const ca = Math.cos(TAU * (u - 0.04));
    const lArm = ca * W.arm - 0.03;
    const rArm = suitcase ? 0.015 * ca : -ca * W.arm - 0.03;
    this._rot(slot, 'LeftArm', lArm, 0, tuck);
    this._rot(slot, 'RightArm', rArm, 0, -tuck * (suitcase ? 1.08 : 1));
    this._rot(slot, 'LeftForeArm', -0.2 - Math.max(0, -lArm) * 0.75, 0, 0);
    this._rot(slot, 'RightForeArm', suitcase ? -0.04 : -0.2 - Math.max(0, -rArm) * 0.75, 0, 0);
  }

  dispose() {
    this.disposed = true;
    for (const group of Object.values(this.slots)) {
      for (const s of group) {
        for (const m of Object.values(s.mats)) m.dispose();
        for (const m of Object.values(s.accMat)) m.dispose();
        this.container.remove(s.root);
      }
      group.length = 0;
    }
    for (const g of this.skinGeos?.values() ?? []) g.dispose();
    this.skinGeos?.clear();
    for (const t of this.textures.values()) t?.dispose();
    this.textures.clear();
    this.sticky.clear();
    this.usedThisFrame.clear();
    this.ktx2Loader.dispose();
    this.dracoLoader.dispose();
    this.container.removeFromParent();
  }
}

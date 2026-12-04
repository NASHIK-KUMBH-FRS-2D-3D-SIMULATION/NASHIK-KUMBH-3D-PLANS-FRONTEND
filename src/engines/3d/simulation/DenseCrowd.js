import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FOBS } from '../../../data/fobs.js';
import { AREAS } from '../../../data/site.js';
import { PF1_BLOCKS, shelterSegments } from '../../../data/structures.js';
import { FACES } from './platformLanes.js';
import { DT, PH, ZS } from '../builders/helpers3d.js';
import { HAIR, KURTA, SAREE, SHIRT, SHOE, SKIN, TROUSER } from './peoplePalette.js';

/**
 * Dense crowd for the crowd simulation (SIMULATED): people packed on a 0.9 m grid over the
 * platforms (under the shelters, clear of the column line, the FOB stairs and the PF-1
 * buildings), the FOB decks, the entry forecourts and the holding areas. `setCover` fills each
 * area to a share of its grid — about ¼–⅓ for a light crowd, ½ moderate, ¾ heavy.
 *
 * Everyone is a proper human figure (head, hair, torso, arms, legs, shoes; men in shirt and
 * trousers, women in saree or kurta) animated on the GPU: walkers swing their legs and arms and
 * really move — streaming both ways across the FOB decks, pacing on the platforms, milling in the
 * forecourts and holding areas — while those waiting shift their weight and look around. One
 * instanced mesh per figure type; full figures near the camera, light stand-ins further off and
 * from high above, so tens of thousands stay cheap.
 */

const STEP = 0.9; // metres between people at full packing
/** Stride: one full gait cycle (two steps) per metre and a half. */
const STRIDE_M = 1.5;
/** Above this camera height the light stand-ins are drawn instead of the animated figures. */
const FAR_Y = 140;
/** Full figures within this distance of the camera (m); light stand-ins beyond. */
const NEAR_R = 160;

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Joints in body space (feet at y = 0, facing +z); left side is −x
const HIP = [0.085, 0.94];
const KNEE = [0.085, 0.53];
const SHOULDER = [0.2, 1.5];
const ELBOW = [0.2, 1.2];

/** Segment ids (vertex attribute): 0 body, 1/2 thigh L/R, 3/4 shin L/R, 5/6 upper arm L/R, 7/8 forearm L/R. */
/** Material ids (vertex attribute): 0 skin, 1 top, 2 bottom, 3 hair, 4 shoes. */
function tag(geo, seg, mat) {
  const n = geo.attributes.position.count;
  geo.setAttribute('aSeg', new THREE.BufferAttribute(new Float32Array(n).fill(seg), 1));
  geo.setAttribute('aMat', new THREE.BufferAttribute(new Float32Array(n).fill(mat), 1));
  return geo;
}

const lathe = (pts, seg = 6) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
/** Capsule hanging down from a joint at the origin. */
const limb = (r, len) => new THREE.CapsuleGeometry(r, len, 1, 4).translate(0, -len / 2 - r * 0.4, 0);

/** Arms and legs, both sides, hung from their joints. */
function limbs(legMat, sleeveMat) {
  const out = [];
  for (const [s, x] of [
    [0, -1],
    [1, 1],
  ]) {
    out.push(tag(limb(0.062, 0.34).translate(x * HIP[0], HIP[1], 0), 1 + s, legMat));
    out.push(tag(limb(0.05, 0.33).translate(x * KNEE[0], KNEE[1], 0), 3 + s, legMat));
    out.push(tag(new THREE.SphereGeometry(0.06, 5, 3).scale(0.8, 0.5, 1.9).translate(x * KNEE[0], 0.11, 0.05), 3 + s, 4));
    out.push(tag(limb(0.043, 0.24).translate(x * SHOULDER[0], SHOULDER[1], 0), 5 + s, sleeveMat));
    out.push(tag(limb(0.036, 0.22).translate(x * ELBOW[0], ELBOW[1], 0), 7 + s, 0));
    out.push(tag(new THREE.SphereGeometry(0.04, 5, 3).scale(0.8, 1.15, 0.6).translate(x * ELBOW[0], ELBOW[1] - 0.33, 0), 7 + s, 0));
  }
  return out;
}

const head = () => [
  tag(new THREE.CylinderGeometry(0.045, 0.052, 0.1, 5, 1, true).translate(0, 1.63, 0), 0, 0),
  tag(new THREE.SphereGeometry(0.1, 6, 4).scale(0.88, 1.08, 0.98).translate(0, 1.745, 0.005), 0, 0),
];

/** Man: shirt with short sleeves, trousers, short hair. */
function manGeometry() {
  return mergeGeometries([
    tag(lathe([[0, -0.27], [0.135, -0.26], [0.148, -0.16], [0.142, 0], [0.162, 0.14], [0.172, 0.23], [0.125, 0.3], [0, 0.32]]).scale(1, 1, 0.7).translate(0, 1.29, 0), 0, 1),
    tag(new THREE.SphereGeometry(0.14, 7, 4).scale(1, 0.68, 0.78).translate(0, 0.95, 0), 0, 2),
    ...head(),
    tag(new THREE.SphereGeometry(0.106, 7, 3, 0, Math.PI * 2, 0, Math.PI * 0.52).scale(0.93, 1.05, 1.02).translate(0, 1.765, -0.008), 0, 3),
    ...limbs(2, 1),
  ]);
}

/** Woman: blouse / kurta top, long saree or kurta skirt to the shins, long hair with a bun. */
function womanGeometry() {
  return mergeGeometries([
    tag(lathe([[0, -0.27], [0.13, -0.26], [0.14, -0.16], [0.135, 0], [0.155, 0.14], [0.16, 0.23], [0.12, 0.3], [0, 0.32]]).scale(1, 1, 0.7).translate(0, 1.29, 0), 0, 1),
    tag(lathe([[0.13, 0.02], [0.18, -0.25], [0.23, -0.62], [0.25, -0.78], [0, -0.78]]).translate(0, 1.0, 0), 0, 2),
    tag(new THREE.BoxGeometry(0.03, 0.55, 0.22).rotateZ(0.42).translate(0.06, 1.32, 0.09), 0, 2),
    ...head(),
    tag(new THREE.SphereGeometry(0.106, 7, 3, 0, Math.PI * 2, 0, Math.PI * 0.64).scale(0.93, 1.05, 1.02).translate(0, 1.765, -0.008), 0, 3),
    tag(new THREE.SphereGeometry(0.055, 5, 3).translate(0, 1.72, -0.1), 0, 3),
    ...limbs(2, 1),
  ]);
}

/** GPU posing: gait, turnaround pacing and idle weight shift, all from per-person attributes. */
const POSE_GLSL = /* glsl */ `
attribute float aSeg;
attribute float aMat;
attribute float aPhase;
attribute vec2 aWalk;   // speed m/s (0 = standing), pacing range m
attribute vec3 aTop;
attribute vec3 aBottom;
attribute vec3 aSkin;
uniform float uTime;
uniform vec3 uHair;
uniform vec3 uShoe;
varying vec3 vTint;
mat3 dcRotX(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
mat3 dcRotY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
mat3 dcRotZ(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0); }
// Pose one point (w = 1) or normal (w = 0) of this person
vec3 dcPose(vec3 p, float w) {
  float seg = aSeg;
  float right = mod(seg, 2.0) < 0.5 && seg > 0.5 ? 1.0 : 0.0;
  float side = right > 0.5 ? 1.0 : -1.0;
  float spd = aWalk.x;
  float walking = step(0.01, spd);
  float still = 1.0 - walking;
  float t = uTime;
  // Walkers pace to and fro over their range, turning round at each end
  float u = fract(t * spd / max(aWalk.y * 2.0, 0.1) + aPhase);
  float back = step(0.5, u);
  float along = ((u < 0.5 ? u * 2.0 : (1.0 - u) * 2.0) - 0.5) * aWalk.y;
  float ph = t * spd / ${STRIDE_M.toFixed(2)} * 6.2832 + aPhase * 6.2832;
  // Gait: legs swing, knees bend on the swing-through, arms swing opposite
  float sw = walking * sin(ph);
  // Waiting: shift weight now and then, small fidget of a leg, look around
  float fid = still * 0.05 * sin(t * 1.3 + aPhase * 17.0) * step(0.6, fract(aPhase * 7.3));
  float legSw = (right > 0.5 ? -sw : sw) + (right > 0.5 ? fid : 0.0);
  float knee = walking * (0.08 + max(0.0, -cos(ph + (right > 0.5 ? 3.1416 : 0.0))) * 0.65) + still * 0.04;
  float elbow = -0.22 - walking * max(0.0, legSw) * 0.25 - still * 0.1 * (0.5 + 0.5 * sin(t * 0.5 + aPhase * 5.0));
  float look = still * 0.25 * sin(t * 0.35 + aPhase * 11.0);
  float lean = still * 0.025 * sin(t * 0.6 + aPhase * 6.2832);
  float bob = walking * abs(cos(ph)) * 0.028;

  vec3 hip = vec3(side * ${HIP[0]}, ${HIP[1]}, 0.0);
  vec3 kneeP = vec3(side * ${KNEE[0]}, ${KNEE[1]}, 0.0);
  vec3 sh = vec3(side * ${SHOULDER[0]}, ${SHOULDER[1]}, 0.0);
  vec3 el = vec3(side * ${ELBOW[0]}, ${ELBOW[1]}, 0.0);
  vec3 q = p;
  if (seg > 2.5 && seg < 4.5) q = dcRotX(knee) * (q - kneeP * w) + kneeP * w;
  if (seg > 0.5 && seg < 4.5) q = dcRotX(legSw * 0.42) * (q - hip * w) + hip * w;
  if (seg > 6.5) q = dcRotX(elbow) * (q - el * w) + el * w;
  if (seg > 4.5) q = dcRotZ(-side * (0.06 + still * 0.04)) * (dcRotX(-legSw * 0.34) * (q - sh * w)) + sh * w;
  // Body: hip sway and bob while walking, weight shift and looking around while waiting
  q = dcRotZ(lean) * dcRotY(sw * 0.05 + look) * q + vec3(sw * 0.015, bob, 0.0) * w;
  // Pacing back: turned round
  if (back > 0.5) q.xz = -q.xz;
  q.z += along * w;
  return q;
}
`;

/**
 * @param {{ groups: Record<string, THREE.Group>, materials: any }} deps
 */
export function buildDenseCrowd({ groups, materials, lifelike = null }) {
  const r = rng(77);
  /** @type {Record<string, Array<{ x: number, h: number, z: number, yaw: number, walk: [number, number] }>>} */
  const cells = { PF1: [], PF23: [], PF4: [], FOB: [], HALL: [], HOLD: [] };
  const band = { PF1: 'PF1', ISL: 'PF23', PF4: 'PF4' };
  const jitter = () => (r() - 0.5) * STEP * 0.45;
  const stepY = STEP / ZS;
  const along = (r() < 0.5 ? 1 : -1) * Math.PI / 2;

  // Platforms: most wait facing the nearest track; some pace up and down the platform
  const faces = FACES;
  for (const seg of shelterSegments()) {
    for (let x = seg.x0 + 1; x <= seg.x1 - 1; x += STEP) {
      for (let y = seg.y0 + 1; y <= seg.y1 - 1; y += stepY) {
        if (Math.abs(y - seg.yc) < 1.4) continue;
        if (seg.band === 'PF1' && PF1_BLOCKS.some((b) => x > b.x0 - 1.5 && x < b.x1 + 1.5 && y > b.y0 - 1.5)) continue;
        const face = faces[seg.band].reduce((a, b) => (Math.abs(b - y) < Math.abs(a - y) ? b : a));
        const walks = r() < 0.2;
        cells[band[seg.band]].push({
          x: x + jitter(),
          h: PH,
          z: (y + jitter() / ZS) * ZS,
          yaw: walks ? (r() < 0.5 ? 1 : -1) * Math.PI / 2 : (face < y ? Math.PI : 0) + (r() - 0.5) * 1.4,
          walk: walks ? [0.65 + r() * 0.4, 2 + r() * 4] : [0, 0],
        });
      }
    }
  }
  // FOB decks: people walking across both ways, keeping to their side of the deck
  for (const f of FOBS) {
    const len = (f.bot - f.top - 8) * ZS;
    for (let x = f.x - 3; x <= f.x + 3; x += STEP) {
      for (let y = f.top + 4; y <= f.bot - 4; y += stepY) {
        const towards = x < f.x ? 0 : Math.PI;
        const walks = r() < 0.9;
        cells.FOB.push({
          x: x + jitter() * 0.5,
          h: DT,
          z: (y + jitter() / ZS) * ZS,
          yaw: towards + (r() - 0.5) * 0.15,
          walk: walks ? [1.0 + r() * 0.45, Math.min(len, 10 + r() * 14)] : [0, 0],
        });
      }
    }
  }
  // Entry forecourts and the pilgrim holding areas: people milling about, many waiting
  for (const [id, x0, y0, x1, y1] of AREAS) {
    if (!['ENT1', 'ENT2', 'HA1', 'HA2'].includes(id)) continue;
    for (let x = x0 + 3; x <= x1 - 3; x += STEP) {
      for (let y = y0 + 6; y <= y1 - 6; y += stepY) {
        const walks = r() < 0.35;
        // The holding areas fill with the people held there (their own scenario area)
        cells[id.startsWith('HA') ? 'HOLD' : 'HALL'].push({
          x: x + jitter(),
          h: 0.1,
          z: (y + jitter() / ZS) * ZS,
          yaw: walks ? along + Math.floor(r() * 4) * (Math.PI / 2) + (r() - 0.5) * 0.4 : r() * Math.PI * 2,
          walk: walks ? [0.8 + r() * 0.5, 3 + r() * 6] : [0, 0],
        });
      }
    }
  }
  // Shuffle each area once, so any fill level is spread evenly over it; then dress everyone
  const col = new THREE.Color();
  const lin = (hex) => col.setHex(hex).toArray();
  const pick = (list) => list[Math.floor(r() * list.length)];
  for (const list of Object.values(cells)) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    for (const c of list) {
      c.man = r() < 0.55;
      const saree = !c.man && r() < 0.6;
      c.top = lin(c.man ? pick(SHIRT) : saree ? pick(SAREE) : pick(KURTA));
      c.bottom = c.man ? lin(pick(TROUSER)) : saree ? [...c.top] : lin(pick(TROUSER.slice(3)));
      c.skin = lin(pick(SKIN));
      c.phase = r();
      c.scale = c.man ? 0.97 + r() * 0.09 : 0.9 + r() * 0.08;
      // Lifelike outfit for this person (stable)
      c.kind = c.man ? 'man' : saree ? 'saree' : 'kurta';
      c.seed = Math.floor(r() * 4294967295);
    }
  }
  const total = Object.values(cells).reduce((a, l) => a + l.length, 0);
  const totalMen = Object.values(cells).reduce((a, l) => a + l.filter((c) => c.man).length, 0);

  // ---- Animated figures (near) ----
  const uniforms = {
    uTime: { value: 0 },
    uHair: { value: new THREE.Color(HAIR) },
    uShoe: { value: new THREE.Color(SHOE) },
  };
  const figureMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  figureMat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${POSE_GLSL}`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(dcPose(normal, 0.0));')
      .replace(
        '#include <begin_vertex>',
        `vec3 transformed = dcPose(position, 1.0);
         vTint = aMat < 0.5 ? aSkin : aMat < 1.5 ? aTop : aMat < 2.5 ? aBottom : aMat < 3.5 ? uHair : uShoe;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTint;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vTint;');
  };
  figureMat.customProgramCacheKey = () => 'dense-crowd-figure';
  materials.trackMaterial?.(figureMat);

  /** One instanced figure type with its per-person attributes. */
  const figures = (geo, n) => {
    const m = new THREE.InstancedMesh(geo, figureMat, Math.max(1, n));
    const attr = (size) => new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, n) * size), size).setUsage(THREE.DynamicDrawUsage);
    m.userData.attrs = { aPhase: attr(1), aWalk: attr(2), aTop: attr(3), aBottom: attr(3), aSkin: attr(3) };
    for (const [k, a] of Object.entries(m.userData.attrs)) geo.setAttribute(k, a);
    return m;
  };
  const men = figures(manGeometry(), totalMen);
  const women = figures(womanGeometry(), total - totalMen);

  // ---- Light stand-ins (far, from high above) ----
  const bodyGeo = mergeGeometries([
    new THREE.CylinderGeometry(0.15, 0.19, 0.95, 6).translate(0, 1.0, 0),
    new THREE.CylinderGeometry(0.13, 0.11, 0.55, 6).translate(0, 0.28, 0),
  ]);
  const headGeo = new THREE.SphereGeometry(0.11, 6, 4).translate(0, 1.6, 0);
  const bodies = new THREE.InstancedMesh(bodyGeo, materials.standard(0xffffff, { roughness: 0.9 }), total);
  const heads = new THREE.InstancedMesh(headGeo, materials.standard(0xffffff, { roughness: 0.7 }), total);

  for (const m of [men, women, bodies, heads]) {
    m.frustumCulled = false;
    m.count = 0;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    groups.people.add(m);
  }
  const mat = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3();
  const sc = new THREE.Vector3();
  let shown = {};
  /** People currently in the crowd (by the cover), and whether instances need rewriting. */
  let active = [];
  let dirty = false;
  const lastCam = new THREE.Vector3(1e9, 0, 0);
  let lastNear = null;
  let clock = 0;
  let lastElapsed = 0;
  let walkK = 1;
  let lifeShown = false;

  /** Put one person in the next slot of a figure mesh. */
  const place = (m, slot, c) => {
    m.setMatrixAt(slot, mat);
    const a = m.userData.attrs;
    a.aPhase.setX(slot, c.phase);
    a.aWalk.setXY(slot, ...c.walk);
    a.aTop.setXYZ(slot, ...c.top);
    a.aBottom.setXYZ(slot, ...c.bottom);
    a.aSkin.setXYZ(slot, ...c.skin);
  };

  /**
   * Fill each area to a share of its grid (0 empty … 1 packed); null clears the crowd.
   * @param {Record<string, number> | null} cover
   */
  const setCover = (cover) => {
    const want = Object.fromEntries(Object.keys(cells).map((k) => [k, Math.round(Math.max(0, Math.min(0.92, cover?.[k] ?? 0)) * cells[k].length)]));
    // Rewrite only when some area changes noticeably
    if (Object.keys(want).every((k) => Math.abs((shown[k] ?? 0) - want[k]) < Math.max(20, cells[k].length * 0.02))) return;
    shown = want;
    active = Object.entries(cells).flatMap(([k, list]) => list.slice(0, want[k]));
    dirty = true;
  };

  /** Write the instances: full figures near the camera (when low enough), stand-ins for the rest. */
  const rebuild = (camPos, near) => {
    let n = 0;
    let nm = 0;
    let nw = 0;
    const r2 = NEAR_R * NEAR_R;
    for (const c of active) {
      q.setFromAxisAngle(up, c.yaw);
      mat.compose(pos.set(c.x, c.h, c.z), q, sc.setScalar(c.scale));
      if (near && (c.x - camPos.x) ** 2 + (c.z - camPos.z) ** 2 < r2) {
        if (c.man) place(men, nm++, c);
        else place(women, nw++, c);
        continue;
      }
      bodies.setMatrixAt(n, mat);
      heads.setMatrixAt(n, mat);
      bodies.setColorAt(n, col.fromArray(c.top));
      heads.setColorAt(n, col.fromArray(c.skin));
      n++;
    }
    bodies.count = heads.count = n;
    men.count = nm;
    women.count = nw;
    for (const m of [men, women, bodies, heads]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      for (const a of Object.values(m.userData.attrs ?? {})) a.needsUpdate = true;
    }
  };

  /**
   * Each frame: advance the animation clock; re-split near figures / far stand-ins when the crowd
   * changes or the camera has moved on.
   * @param {number} elapsed seconds
   * @param {THREE.Vector3} camPos
   */
  const update = (elapsed, camPos) => {
    // Own clock, so a change of walking speed carries on smoothly instead of jumping
    clock += Math.max(0, Math.min(0.25, elapsed - lastElapsed)) * walkK;
    lastElapsed = elapsed;
    uniforms.uTime.value = clock;
    if (lifelike?.ready) {
      // Lifelike figures for everyone: the same pacing as the shader (to and fro over the range,
      // turning round at each end), worked out here
      if (!lifeShown) {
        lifeShown = true;
        for (const m of [men, women, bodies, heads]) m.visible = false;
      }
      for (const c of active) {
        const [spd, range] = c.walk;
        let x = c.x;
        let z = c.z;
        let yaw = c.yaw;
        let ph = 0;
        if (spd > 0.01) {
          const u = (((clock * spd) / Math.max(range * 2, 0.1) + c.phase) % 1 + 1) % 1;
          const along = ((u < 0.5 ? u * 2 : (1 - u) * 2) - 0.5) * range;
          x += Math.sin(c.yaw) * along;
          z += Math.cos(c.yaw) * along;
          if (u >= 0.5) yaw += Math.PI;
          ph = ((clock * spd) / STRIDE_M) * Math.PI * 2 + c.phase * Math.PI * 2;
        }
        const dx = x - camPos.x;
        const dz = z - camPos.z;
        const dy = c.h - camPos.y;
        lifelike.add(c.kind, c.seed, x, c.h, z, yaw, c.scale, spd > 0.01 ? 'walk' : 'stand', ph, dx * dx + dy * dy + dz * dz);
      }
      return;
    }
    const near = camPos.y < FAR_Y;
    const moved = near && (camPos.x - lastCam.x) ** 2 + (camPos.z - lastCam.z) ** 2 > 25 * 25;
    if (!dirty && !moved && near === lastNear) return;
    dirty = false;
    lastNear = near;
    lastCam.copy(camPos);
    rebuild(camPos, near);
  };

  /** Walking speed for everyone (1 normal). */
  const setSpeed = (k) => {
    walkK = k;
  };

  /**
   * People shown now (for the crowd heat map): calls `fn(x, z, area)` in world metres.
   * @param {(x: number, z: number, area: string) => void} fn
   */
  const eachPerson = (fn) => {
    for (const [k, list] of Object.entries(cells)) {
      const n = shown[k] ?? 0;
      for (let i = 0; i < n; i++) fn(list[i].x, list[i].z, k);
    }
  };

  return { setCover, update, setSpeed, eachPerson, capacity: Object.fromEntries(Object.entries(cells).map(([k, l]) => [k, l.length])) };
}

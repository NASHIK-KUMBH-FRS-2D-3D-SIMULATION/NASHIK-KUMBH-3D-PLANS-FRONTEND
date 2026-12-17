import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FOBS } from '../../../data/fobs.js';
import { KY, LCS, MAIN_LINES_Y, X_LIMITS } from '../../../data/frame.js';
import { AREAS, BLDS, PLATS, YARD_TRACKS } from '../../../data/site.js';
import { MAIN_HALL, PF1_BLOCKS, shelterSegments } from '../../../data/structures.js';
import { FACES } from './platformLanes.js';
import { deckSpan, END_RAMP, OBSTACLE_SPACE, stairFeet, trackFaces, WALK_SPACE } from './walkSpace.js';
import { DT, PH, ZS } from '../builders/helpers3d.js';
import { HAIR, KURTA, SAREE, SHIRT, SHOE, SKIN, TROUSER } from './peoplePalette.js';
import { walkSpeedFor } from './HumanModelPool.js';
import { FOB_TRIPS, LIFT_WAIT_S, tripDuration, tripPose } from './fobTrips.js';

/**
 * Dense crowd for the crowd simulation (SIMULATED): people packed on a 0.9 m grid over the
 * platforms (under the shelters, clear of the column line, the FOB stairs and the PF-1
 * buildings), the FOB decks, the entry forecourts and the holding areas. `setCover` fills each
 * area to a share of its grid — about ¼–⅓ for a light crowd, ½ moderate, ¾ heavy.
 *
 * Everyone is a proper human figure (head, hair, torso, arms, legs, shoes; men in shirt and
 * trousers, women in saree or kurta) animated on the GPU: walkers swing their legs and arms and
 * really move — over the FOB decks on whole journeys (fobTrips: up from one place, across keeping
 * left, down to another; standing on the one-way escalators, a few by lift); walking long
 * lanes along the platforms between the bench line and the platform edge; strolling to and from
 * the station in the forecourts and holding areas — and at the end of a lane turn round in a
 * smooth half-circle onto the next lane over, never flipping on the spot. Those waiting shift
 * their weight and look around. One instanced mesh per figure type; full figures near the camera,
 * light stand-ins further off and from high above, so tens of thousands stay cheap.
 */

/** Radius of the half-circle in which a walker turns round at the end of a lane (m). */
const TURN_R = 0.7;

/**
 * Where a walker is on their lane loop at walking distance `d` (m): along / lateral offsets in
 * the person's own frame and the heading turned from it. `walk` = [speed, lane length, mode]:
 * mode 0 / 1 out along the lane and back on the lane to the left / right of it (half-circle turns
 * at both ends), 2 a one-way stream that starts again at the lane's beginning.
 * @param {number[]} walk
 * @param {number} d
 * @param {{ along: number, lat: number, hd: number }} out
 */
export function laneAt(walk, d, out) {
  const L = Math.max(0.5, walk[1]);
  if (walk[2] > 1.5) {
    const u = ((d / L) % 1 + 1) % 1;
    return Object.assign(out, { along: (u - 0.5) * L, lat: 0, hd: 0 });
  }
  const R = TURN_R;
  const P = 2 * L + 2 * Math.PI * R;
  const sl = ((d % P) + P) % P;
  let along;
  let lat;
  let hd;
  if (sl < L) [along, lat, hd] = [sl - L / 2, 0, 0];
  else if (sl < L + Math.PI * R) {
    const th = (sl - L) / R;
    [along, lat, hd] = [L / 2 + R * Math.sin(th), R * (1 - Math.cos(th)), th];
  } else if (sl < 2 * L + Math.PI * R) [along, lat, hd] = [L / 2 - (sl - L - Math.PI * R), 2 * R, Math.PI];
  else {
    const th = (sl - 2 * L - Math.PI * R) / R;
    [along, lat, hd] = [-L / 2 - R * Math.sin(th), R * (1 + Math.cos(th)), Math.PI + th];
  }
  const sg = walk[2] > 0.5 ? -1 : 1;
  return Object.assign(out, { along, lat: (lat - R) * sg, hd: hd * sg });
}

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
attribute vec3 aWalk;   // speed m/s (0 = standing), lane length m, lane mode (see laneAt)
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
  // Walkers follow their lane loop (see laneAt): out, a half-circle turn, back on the next lane
  float L = max(0.5, aWalk.y);
  float dist = t * spd + aPhase * (2.0 * L + 6.2832 * ${TURN_R.toFixed(2)});
  float along = 0.0;
  float lat = 0.0;
  float hd = 0.0;
  if (aWalk.z > 2.5) {
    // Placed and turned every frame by the CPU (bridge journeys): the gait only
  } else if (aWalk.z > 1.5) {
    along = (fract(dist / L) - 0.5) * L;
  } else {
    float R = ${TURN_R.toFixed(2)};
    float P = 2.0 * L + 6.2832 * R;
    float sl = mod(dist, P);
    if (sl < L) {
      along = sl - 0.5 * L;
    } else if (sl < L + 3.1416 * R) {
      float th = (sl - L) / R;
      along = 0.5 * L + R * sin(th); lat = R * (1.0 - cos(th)); hd = th;
    } else if (sl < 2.0 * L + 3.1416 * R) {
      along = 0.5 * L - (sl - L - 3.1416 * R); lat = 2.0 * R; hd = 3.1416;
    } else {
      float th = (sl - 2.0 * L - 3.1416 * R) / R;
      along = -0.5 * L - R * sin(th); lat = R * (1.0 + cos(th)); hd = 3.1416 + th;
    }
    float sg = aWalk.z > 0.5 ? -1.0 : 1.0;
    lat = (lat - R) * sg; hd *= sg;
  }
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
  // Heading on the lane loop, then the place on it
  float laneMove = walking * step(aWalk.z, 2.5);
  q = dcRotY(laneMove * hd) * q;
  q.x += laneMove * lat * w;
  q.z += laneMove * along * w;
  return q;
}
`;

/**
 * @param {{ groups: Record<string, THREE.Group>, materials: any }} deps
 */
export function buildDenseCrowd({ groups, materials, lifelike = null }) {
  const r = rng(77);
  /** @type {Record<string, Array<{ x: number, h: number, z: number, yaw: number, walk: [number, number] }>>} */
  const cells = { PF1: [], PF23: [], PF4: [], FOB: [], HALL: [], HOLD: [], STAFF: [] };
  const band = { PF1: 'PF1', ISL: 'PF23', PF4: 'PF4' };
  const jitter = () => (r() - 0.5) * STEP * 0.45;
  const stepY = STEP / ZS;
  // The landing at the foot of every FOB stair and escalator stays clear, so people coming down
  // can step off (walkSpace.stairFeet)
  const FEET = stairFeet();
  const offFoot = (x, y, r = 0.3) => !FEET.some((o) => x > o.x0 - r && x < o.x1 + r && y > o.y0 - r / KY && y < o.y1 + r / KY);
  /** A walker's to-and-fro along the platform (x0…x1 at y, turns 0.7 m either side) misses every stair foot. */
  const laneOffFeet = (x0, x1, y) => !FEET.some((o) => o.x1 > x0 - 0.3 && o.x0 < x1 + 0.3 && y + 1.0 / KY > o.y0 && y - 1.0 / KY < o.y1);

  // Platforms: most wait facing the nearest track; some pace up and down the platform
  const faces = FACES;
  const WS = WALK_SPACE;
  if (WS) {
    // Generated stations: the whole platform, every place checked against what stands there and
    // the yellow line; a walker's whole loop (along the platform, half-circle turns 0.7 m either
    // side) must be clear too, or they wait where they are
    const loopClear = (x, y, L) => laneOffFeet(x - L / 2 - 0.8, x + L / 2 + 0.8, y) && [-0.7, 0, 0.7].every((d) => WS.walkClear(x - L / 2 - 0.8, y + d / KY, x + L / 2 + 0.8, y + d / KY, 'p', 0.3));
    for (const p of PLATS) {
      if (!cells[p.z]) continue;
      const fl = trackFaces(p);
      for (let x = p.x0 + 1; x <= p.x1 - 1; x += STEP) {
        for (let y0 = p.y0 + 1; y0 <= p.y1 - 1; y0 += stepY) {
          const cx = x + jitter();
          const y = y0 + jitter() / ZS;
          if (!WS.standOn(cx, y) || !offFoot(cx, y)) continue;
          const face = fl.length ? fl.reduce((a, b) => (Math.abs(b - y) < Math.abs(a - y) ? b : a)) : p.y0;
          let L = 0;
          if (r() < 0.28) for (L = 60; L >= 8 && !loopClear(cx, y, L); L /= 2);
          const walks = L >= 8;
          cells[p.z].push({
            x: cx,
            h: PH,
            z: y * ZS,
            yaw: walks ? (r() < 0.5 ? 1 : -1) * Math.PI / 2 : (face < y ? Math.PI : 0) + (r() - 0.5) * 1.4,
            walk: walks ? [0.65 + r() * 0.4, L, r() < 0.5 ? 0 : 1] : [0, 0, 0],
          });
        }
      }
    }
  }
  /**
   * Longest to-and-fro (up to `L` m, halving) a platform walker at (x, y) can pace clear of what
   * stands on the platform and behind the yellow line (half-circle turns 0.7 m either side); 0 if
   * not even 8 m.
   */
  const walkRoom = (x, y, L) => {
    for (; L >= 8; L /= 2) if (laneOffFeet(x - L / 2 - 0.8, x + L / 2 + 0.8, y) && [-0.7, 0, 0.7].every((d) => OBSTACLE_SPACE.walkClear(x - L / 2 - 0.8, y + d / KY, x + L / 2 + 0.8, y + d / KY, 'p', 0.45))) return L;
    return 0;
  };
  for (const seg of WS ? [] : shelterSegments()) {
    for (let x = seg.x0 + 1; x <= seg.x1 - 1; x += STEP) {
      for (let y = seg.y0 + 1; y <= seg.y1 - 1; y += stepY) {
        if (Math.abs(y - seg.yc) < 1.4) continue;
        if (seg.band === 'PF1' && PF1_BLOCKS.some((b) => x > b.x0 - 1.5 && x < b.x1 + 1.5 && y > b.y0 - 1.5)) continue;
        // Behind the yellow line and clear of the benches, stalls, plinths, stairs and poles
        // (0.2 m spare for the jitter)
        if (!OBSTACLE_SPACE.standOn(x, y, 0.5) || !offFoot(x, y, 0.5)) continue;
        const face = faces[seg.band].reduce((a, b) => (Math.abs(b - y) < Math.abs(a - y) ? b : a));
        // Walkers keep to the band between the bench / column line and the yellow line, on a
        // long lane along the platform within their shelter section
        const clear = Math.abs(y - seg.yc) * ZS > 2.6 && Math.abs(face - y) * ZS > 2.4;
        const room = Math.min(x - seg.x0, seg.x1 - x) * 2 - 3;
        const wants = clear && room > 8 && r() < 0.28;
        const L = wants ? walkRoom(x, y, Math.min(90, room)) : 0;
        const walks = wants && L >= 8;
        cells[band[seg.band]].push({
          x: x + jitter(),
          h: PH,
          z: (y + jitter() / ZS) * ZS,
          yaw: walks ? (r() < 0.5 ? 1 : -1) * Math.PI / 2 : (face < y ? Math.PI : 0) + (r() - 0.5) * 1.4,
          walk: walks ? [0.65 + r() * 0.4, L, r() < 0.5 ? 0 : 1] : [0, 0, 0],
        });
      }
    }
  }
  // The open stretches of each platform beyond the shelters (its ends, and round the FOBs, where
  // the shelters stop): the same waiting crowd and walkers, so a crowded platform fills its whole
  // length instead of stopping where a roof ends. People stand right up beside the FOB stairs,
  // escalators, lifts and piers and under the decks, as on a real platform: every place is checked
  // against the footprints the 3D model draws (OBSTACLE_SPACE), not a wide band round each FOB,
  // and the landing at each stair or escalator foot is kept clear; also clear of the PF-1
  // buildings and the edge strip by the yellow line
  const segsAll = shelterSegments();
  const bandOfPlat = { PF1: 'PF1', PF23: 'ISL', PF4: 'PF4' };
  for (const p of WS ? [] : PLATS) {
    const bd = bandOfPlat[p.z];
    if (!bd || !cells[p.z]) continue;
    // Under a shelter the shelter fill above places people (a metre either side to spare)
    const blocks = segsAll.filter((g) => g.band === bd).map((g) => [g.x0 - 1, g.x1 + 1]);
    let open = [[p.x0 + 6, p.x1 - 6]];
    for (const [a, b] of blocks) open = open.flatMap(([u, v]) => (b <= u || a >= v ? [[u, v]] : [[u, a], [b, v]].filter(([m, n]) => n - m > 1)));
    const faceList = faces[bd] ?? [];
    for (const [u, v] of open) {
      for (let x = u + 0.5; x <= v - 0.5; x += STEP) {
        for (let y = p.y0 + 3; y <= p.y1 - 3; y += stepY) {
          if (p.z === 'PF1' && PF1_BLOCKS.some((b) => x > b.x0 - 1.5 && x < b.x1 + 1.5 && y > b.y0 - 1.5)) continue;
          if (!OBSTACLE_SPACE.standOn(x, y, 0.5) || !offFoot(x, y, 0.5)) continue;
          const face = faceList.length ? faceList.reduce((a, b) => (Math.abs(b - y) < Math.abs(a - y) ? b : a)) : p.y0;
          // Not in the danger strip inside the yellow line
          if (Math.abs(face - y) * ZS < 1.6) continue;
          const room = Math.min(x - u, v - x) * 2 - 3;
          const wants = Math.abs(face - y) * ZS > 2.4 && room > 8 && r() < 0.3;
          const L = wants ? walkRoom(x, y, Math.min(60, room)) : 0;
          const walks = wants && L >= 8;
          cells[p.z].push({
            x: x + jitter(),
            h: PH,
            z: (y + jitter() / ZS) * ZS,
            yaw: walks ? (r() < 0.5 ? 1 : -1) * Math.PI / 2 : (face < y ? Math.PI : 0) + (r() - 0.5) * 1.4,
            walk: walks ? [0.65 + r() * 0.4, L, r() < 0.5 ? 0 : 1] : [0, 0, 0],
          });
        }
      }
    }
  }
  // Railway staff on the track formation beyond the island platform's ends (never passengers:
  // walking on the line is trespass): small gangs of track maintenance staff in high-visibility
  // vests at work, and staff patrolling along the formation, all at least 3 m from a track centre
  const isl = PLATS.find((p) => p.z === 'PF23');
  const below = isl && MAIN_LINES_Y.filter((y) => y < isl.y0).sort((a, b) => b - a)[0];
  const above = isl && MAIN_LINES_Y.filter((y) => y > isl.y1).sort((a, b) => a - b)[0];
  if (isl && below != null && above != null) {
    const ya = below + 3 / ZS;
    const yb = above - 3 / ZS;
    const strips = [
      [Math.max(X_LIMITS[0] + 20, isl.x0 - 170), isl.x0 - 14],
      [isl.x1 + 14, Math.min(X_LIMITS[1] - 20, isl.x1 + 170)],
    ];
    for (const [u, v] of strips) {
      for (let x = u + 10; x < v - 10; x += 52) {
        const yc = ya + (yb - ya) * (0.25 + r() * 0.5);
        for (let k = 0; k < 5; k++) {
          const walks = k >= 3;
          const y = Math.min(yb, Math.max(ya, yc + (r() - 0.5) * 7));
          // Clear of a level crossing's road and of any yard line between the mains
          if (WS && (LCS.some((l) => Math.abs(x - l.x) < 16) || YARD_TRACKS.some((t) => x > t.x0 - 5 && x < t.x1 + 5 && Math.abs(y - t.y) * KY < 3))) continue;
          cells.STAFF.push({
            x: x + (r() - 0.5) * 6,
            h: 0.02,
            z: y * ZS,
            yaw: walks ? (r() < 0.5 ? 1 : -1) * Math.PI / 2 : r() * Math.PI * 2,
            walk: walks ? [0.9 + r() * 0.25, 18, r() < 0.5 ? 0 : 1] : [0, 0, 0],
          });
        }
      }
    }
  }
  // FOB decks: people on their way over the bridges (fobTrips) — up from one place, across keeping
  // left, down to a different one; standing on the escalators, a few waiting for a lift. Each one's
  // place along the journey is worked out every frame. A few stop by the parapets (not in the way).
  const tripsOf = Object.fromEntries(FOB_TRIPS.map((F) => [F.fob, F.trips]));
  for (const f of FOBS) {
    // Only the deck people can reach: up to a building the deck runs into (Nashik Road's new
    // station building) and, at the generated stations, between its outermost stairs
    const [ya, yb] = deckSpan(f);
    const trips = tripsOf[f.id] ?? [];
    const wSum = trips.reduce((t, q) => t + q.w, 0);
    for (let x = f.x - 3; x <= f.x + 3; x += STEP) {
      for (let y = ya; y <= yb; y += stepY) {
        const byParapet = Math.abs(x - f.x) > 2.6;
        if ((byParapet && r() < 0.35) || !trips.length) {
          cells.FOB.push({ fob: f.id, x: x + jitter() * 0.3, h: DT, z: (y + jitter() / ZS) * ZS, yaw: (x < f.x ? -1 : 1) * Math.PI / 2 + (r() - 0.5) * 1.2, walk: [0, 0, 0] });
          continue;
        }
        let w = r() * wSum;
        const trip = trips.find((q) => (w -= q.w) <= 0) ?? trips[0];
        cells.FOB.push({ fob: f.id, trip, x, h: DT, z: y * ZS, yaw: 0, u: r(), waitS: LIFT_WAIT_S[0] + r() * (LIFT_WAIT_S[1] - LIFT_WAIT_S[0]), walk: [1.0 + r() * 0.45, 0, 3] });
      }
    }
  }
  // Entry forecourts and the pilgrim holding areas: people milling about, many waiting
  const CAMS = OBSTACLE_SPACE.G_OBS.filter((o) => o.kind === 'camera');
  /** A straight stretch on the ground (plan) keeps r (m) off every CCTV pole. */
  const camClear = (ax, ay, bx, by, r) => {
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, (by - ay) * KY) / 0.4));
    for (let i = 0; i <= n; i++) {
      const [px, py] = [ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n];
      if (CAMS.some((o) => px > o.x0 - r && px < o.x1 + r && py > o.y0 - r / KY && py < o.y1 + r / KY)) return false;
    }
    return true;
  };
  for (const [id, x0, y0, x1, y1, kind] of AREAS) {
    if (WS ? kind !== 'pave' : !['ENT1', 'ENT2', 'HA1', 'HA2'].includes(id)) continue;
    for (let x = x0 + 3; x <= x1 - 3; x += STEP) {
      for (let y = y0 + 6; y <= y1 - 6; y += stepY) {
        // Generated stations: the place (jittered first) off the buildings, the entrance
        // structures, poles, roads and parking
        const jx = jitter();
        const jy = jitter() / ZS;
        if (WS && !WS.standOnGround(x + jx, y + jy)) continue;
        // Nashik Road: off the CCTV poles standing in the holding areas and forecourts
        if (!WS && !camClear(x + jx, y + jy, x + jx, y + jy, 0.4)) continue;
        const hold = id.startsWith('HA');
        // Strolling to and from the station (forecourts) or along the rows (holding areas) on a
        // long lane that fits inside the area; most people in a holding area wait
        let room = hold ? Math.min(x - x0 - 3, x1 - 3 - x) * 2 : Math.min(y - y0 - 6, y1 - 6 - y) * ZS * 2;
        // Generated stations: the stroll (to and fro, half-circle turns) must be clear as well
        if (WS && room > 6) {
          const L = Math.min(40, room);
          const ok = [-0.7, 0, 0.7].every((d) => WS.walkClear(x + jx + d, y + jy - (L / 2 + 0.8) / ZS, x + jx + d, y + jy + (L / 2 + 0.8) / ZS, 'g', 0.3));
          if (!ok) room = 0;
        }
        if (!WS && room > 6) {
          const L = Math.min(40, room) / 2 + 0.8;
          const ok = hold ? camClear(x + jx - L, y + jy, x + jx + L, y + jy, 0.4) : camClear(x + jx, y + jy - L / ZS, x + jx, y + jy + L / ZS, 0.4);
          if (!ok) room = 0;
        }
        const walks = room > 6 && r() < (hold ? 0.2 : 0.35);
        // The holding areas fill with the people held there (their own scenario area)
        cells[hold ? 'HOLD' : 'HALL'].push({
          hold,
          x: x + jx,
          h: 0.1,
          z: (y + jy) * ZS,
          yaw: walks ? (hold ? Math.PI / 2 : 0) + (r() < 0.5 ? 0 : Math.PI) : r() * Math.PI * 2,
          walk: walks ? [hold ? 0.55 + r() * 0.25 : 0.8 + r() * 0.45, Math.min(40, room), r() < 0.5 ? 0 : 1] : [0, 0, 0],
        });
      }
    }
  }
  // Nashik Road's halls: the glass-walled waiting halls, lobby, booking / reservation hall and 2nd
  // entry hall (seen through their walls from outside) and the main station building's concourse
  // fill with the 'Entrance & halls' crowd too, instead of standing empty during a Kumbh run.
  // People wait and queue on the hall floor 0.8 m off the walls and the room partitions, clear of
  // the concourse columns and wall benches and of every camera mount; the doorway mouths and an
  // aisle through the concourse from the entrance to the platform door stay clear for the walkers
  const halls = [];
  if (!WS) {
    for (const b of BLDS) if (b.indoor) halls.push({ x0: b.x0, x1: b.x1, y0: b.y0, y1: b.y1, rooms: b.rooms ?? 1 });
    const main = MAIN_HALL && BLDS.find((b) => b.n === 'Main station building');
    if (main) halls.push({ x0: MAIN_HALL.x0, x1: MAIN_HALL.x1, y0: main.y0, y1: main.y1, rooms: 1, main: true });
  }
  for (const H of halls) {
    const keep = [];
    if (H.main) {
      // Columns (0.7 m square), the benches along both side walls, the two doorway mouths (2.5 m
      // deep) and the aisle between them (6 m wide)
      for (const x of [H.x0 + 6, H.x1 - 6]) for (const y of [H.y0 + 14, H.y1 - 14]) keep.push([x - 0.35, x + 0.35, y - 0.35 / ZS, y + 0.35 / ZS]);
      for (const x of [H.x0 + 1.2, H.x1 - 1.6]) for (let y = H.y0 + 8; y < H.y1 - 8; y += 9) keep.push([x, x + 0.45, y, y + 2 / ZS]);
      keep.push([MAIN_HALL.door0, MAIN_HALL.door1, H.y0, H.y0 + 2.5 / ZS], [MAIN_HALL.door0, MAIN_HALL.door1, H.y1 - 2.5 / ZS, H.y1]);
      const mid = (MAIN_HALL.door0 + MAIN_HALL.door1) / 2;
      keep.push([mid - 3, mid + 3, H.y0, H.y1]);
    }
    const w = (H.x1 - H.x0) / H.rooms;
    const R = 0.45; // body half-width and a little spare
    for (let x = H.x0 + 0.8 + R; x <= H.x1 - 0.8 - R; x += STEP) {
      for (let y = H.y0 + (0.8 + R) / ZS; y <= H.y1 - (0.8 + R) / ZS; y += stepY) {
        const jx = jitter() * 0.6;
        const jy = (jitter() * 0.6) / ZS;
        const px = x + jx;
        const py = y + jy;
        // Room partitions (0.2 m walls) with 0.8 m to spare either side
        let partition = false;
        for (let i = 1; i < H.rooms; i++) if (Math.abs(px - (H.x0 + w * i)) < 0.1 + 0.8 + R - 0.3) partition = true;
        if (partition) continue;
        if (keep.some(([a, b, c, d]) => px > a - R && px < b + R && py > c - R / ZS && py < d + R / ZS)) continue;
        if (!camClear(px, py, px, py, 0.6)) continue;
        cells.HALL.push({ x: px, h: 0.05, z: py * ZS, yaw: r() * Math.PI * 2, walk: [0, 0, 0] });
      }
    }
  }
  // Generated stations: places between the yellow line and the platform edge, used only for the
  // people the crowd model says stand there (setEdge) — none at all unless it reports some
  /** @type {Record<string, Array<any>>} */
  const edgeCells = {};
  if (WS) {
    for (const p of PLATS) {
      const list = (edgeCells[p.z] ??= []);
      for (const face of trackFaces(p)) {
        const dir = face === p.y0 ? 1 : -1;
        for (const d of [0.95, 1.45]) {
          for (let x = p.x0 + END_RAMP + 1; x <= p.x1 - END_RAMP - 1; x += 0.8) {
            const cx = x + (r() - 0.5) * 0.3;
            const y = face + (dir * (d + (r() - 0.5) * 0.15)) / KY;
            if (!WS.clearOnPlatform(cx, y, 0.25) || !offFoot(cx, y, 0.25)) continue;
            list.push({ x: cx, h: PH, z: y * ZS, yaw: (dir > 0 ? Math.PI : 0) + (r() - 0.5) * 0.8, walk: [0, 0, 0] });
          }
        }
      }
    }
  }
  // Shuffle each area once, so any fill level is spread evenly over it; then dress everyone
  const col = new THREE.Color();
  const lin = (hex) => col.setHex(hex).toArray();
  const pick = (list) => list[Math.floor(r() * list.length)];
  for (const [key, list] of [...Object.entries(cells), ...Object.entries(edgeCells)]) {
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
      if (key === 'STAFF') {
        Object.assign(c, { man: true, kind: 'staff', top: lin(0xff6a13), bottom: lin(0x1f2a44), scale: 0.97 + r() * 0.08 });
      }
    }
  }
  const allLists = [...Object.values(cells), ...Object.values(edgeCells)];
  const total = allLists.reduce((a, l) => a + l.length, 0);
  const totalMen = allLists.reduce((a, l) => a + l.filter((c) => c.man).length, 0);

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
    m.userData.attrs = { aPhase: attr(1), aWalk: attr(3), aTop: attr(3), aBottom: attr(3), aSkin: attr(3) };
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
  const laneOut = { along: 0, lat: 0, hd: 0 };

  /** Put one person in the next slot of a figure mesh. */
  const place = (m, slot, c) => {
    m.setMatrixAt(slot, mat);
    const a = m.userData.attrs;
    a.aPhase.setX(slot, c.phase);
    a.aWalk.setXYZ(slot, ...c.walk);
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
    // Railway staff are out on the formation whenever the simulation runs
    want.STAFF = cover ? cells.STAFF.length : 0;
    // Rewrite only when some area changes noticeably
    if (Object.keys(want).every((k) => Math.abs((shown[k] ?? 0) - want[k]) < Math.max(20, cells[k].length * 0.02))) return;
    shown = want;
    refresh();
  };
  /** People shown past the yellow line per platform (generated stations). */
  let edgeShown = {};
  /** Bridges and single ways up / down out of use (setClosed): nobody there. */
  let closedFobs = new Set();
  let closedAssets = new Set();
  const closedCell = (c) => !!c.fob && (closedFobs.has(c.fob) || (c.trip?.assets ?? []).some((a) => closedAssets.has(a)));
  const refresh = () => {
    active = [...Object.entries(cells).flatMap(([k, list]) => list.slice(0, shown[k] ?? 0)), ...Object.entries(edgeCells).flatMap(([k, list]) => list.slice(0, edgeShown[k] ?? 0))].filter((c) => !closedCell(c));
    dirty = true;
  };
  /**
   * Closed bridges (maintenance, a blocked deck) and closed stairs, escalators or lifts (asset ids):
   * nobody on them. null opens everything again.
   * @param {{ fobs?: string[], assets?: string[] } | null} closed
   */
  let closedKey = '';
  const setClosed = (closed) => {
    const key = [...(closed?.fobs ?? [])].sort().join() + '|' + [...(closed?.assets ?? [])].sort().join();
    if (key === closedKey) return;
    closedKey = key;
    closedFobs = new Set(closed?.fobs ?? []);
    closedAssets = new Set(closed?.assets ?? []);
    refresh();
  };

  // ---- Walkers on the bridges: placed every frame along their journey ----
  const poseOut = { x: 0, h: 0, z: 0, yaw: 0, mode: 'walk', s: 0 };
  /** Where a bridge walker is now (also kept on the cell for the heat map). */
  const moverPose = (c) => {
    const v = c.walk[0];
    const T = (c.T ??= tripDuration(c.trip, v, c.waitS));
    const t = (((clock + c.phase * T) % T) + T) % T;
    tripPose(c.trip, v, t, c.u, c.waitS, poseOut);
    c.px = poseOut.x;
    c.pz = poseOut.z;
    c.hidden = poseOut.mode === 'hidden';
    return poseOut;
  };
  /** Instance slots of the bridge walkers written by the last rebuild: [cell, mesh, slot, full figure]. */
  let moverSlots = [];
  const hideM = new THREE.Matrix4().makeScale(0, 0, 0);
  const updateMovers = () => {
    let walkChanged = false;
    const touched = new Set();
    for (const [c, m, slot, full] of moverSlots) {
      const P = moverPose(c);
      if (P.mode === 'hidden') m.setMatrixAt(slot, hideM);
      else {
        q.setFromAxisAngle(up, P.yaw);
        m.setMatrixAt(slot, mat.compose(pos.set(P.x, P.h, P.z), q, sc.setScalar(c.scale)));
      }
      if (!full) heads.setMatrixAt(slot, P.mode === 'hidden' ? hideM : mat);
      touched.add(m);
      if (!full) touched.add(heads);
      // Standing on an escalator or waiting for a lift: no stepping
      if (full) {
        const spd = P.mode === 'walk' ? c.walk[0] : 0;
        const a = m.userData.attrs.aWalk;
        if (a.getX(slot) !== spd) {
          a.setX(slot, spd);
          walkChanged = true;
          touched.add(m);
        }
      }
    }
    for (const m of touched) {
      m.instanceMatrix.needsUpdate = true;
      if (walkChanged && m.userData.attrs) m.userData.attrs.aWalk.needsUpdate = true;
    }
  };
  /**
   * People standing between the yellow line and the platform edge, as many as the crowd model
   * reports for each platform (generated stations; Nashik Road's crowd shows them itself).
   * @param {Record<string, { n: number }> | null} edge
   */
  const setEdge = (edge) => {
    if (!WS) return;
    const want = Object.fromEntries(Object.entries(edgeCells).map(([k, l]) => [k, edge ? Math.min(l.length, Math.round(edge[k]?.n ?? 0)) : 0]));
    if (Object.keys(want).every((k) => Math.abs((edgeShown[k] ?? 0) - want[k]) < Math.max(3, want[k] * 0.05))) return;
    edgeShown = want;
    refresh();
  };

  /** Write the instances: full figures near the camera (when low enough), stand-ins for the rest. */
  const rebuild = (camPos, near) => {
    let n = 0;
    let nm = 0;
    let nw = 0;
    const r2 = NEAR_R * NEAR_R;
    moverSlots = [];
    for (const c of active) {
      q.setFromAxisAngle(up, c.yaw);
      mat.compose(pos.set(c.x, c.h, c.z), q, sc.setScalar(c.scale));
      if (c.trip) {
        // A bridge walker: near or far by where they are now (moved every frame)
        const P = moverPose(c);
        if (near && (P.x - camPos.x) ** 2 + (P.z - camPos.z) ** 2 < r2) {
          const [m, slot] = c.man ? [men, nm++] : [women, nw++];
          place(m, slot, c);
          moverSlots.push([c, m, slot, true]);
        } else {
          bodies.setColorAt(n, col.fromArray(c.top));
          heads.setColorAt(n, col.fromArray(c.skin));
          moverSlots.push([c, bodies, n, false]);
          n++;
        }
        continue;
      }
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
    updateMovers();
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
        // Once: this person's natural walking speed for their kind (slower in a holding area)
        if (c.walk[0] > 0.01 && !c.paced) {
          c.paced = true;
          const look = lifelike.lookOf(c.kind, c.seed, 'walk');
          if (look) c.walk[0] = walkSpeedFor(look.dress, c.seed) * (c.hold ? 0.6 : 1);
          c.T = undefined;
        }
        if (c.trip) {
          // A bridge walker: along their journey, standing on an escalator or at a lift door
          const P = moverPose(c);
          if (P.mode === 'hidden') continue;
          const walking = P.mode === 'walk';
          const phb = walking ? ((clock * c.walk[0]) / STRIDE_M) * Math.PI * 2 + c.phase * Math.PI * 2 : 0;
          const ddx = P.x - camPos.x;
          const ddz = P.z - camPos.z;
          const ddy = P.h - camPos.y;
          lifelike.add(c.kind, c.seed, P.x, P.h, P.z, P.yaw, c.scale, walking ? 'walk' : 'stand', phb, ddx * ddx + ddy * ddy + ddz * ddz);
          continue;
        }
        const [spd, range] = c.walk;
        let x = c.x;
        let z = c.z;
        let yaw = c.yaw;
        let ph = 0;
        if (spd > 0.01) {
          // Same lane loop as the GPU figures (laneAt): along the lane, half-circle turns
          const L = Math.max(0.5, range);
          const lane = laneAt(c.walk, clock * spd + c.phase * (2 * L + 2 * Math.PI * TURN_R), laneOut);
          const s = Math.sin(c.yaw);
          const co = Math.cos(c.yaw);
          x += co * lane.lat + s * lane.along;
          z += -s * lane.lat + co * lane.along;
          yaw += lane.hd;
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
    if (!dirty && !moved && near === lastNear) {
      if (moverSlots.length) updateMovers();
      return;
    }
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
      if (k === 'STAFF') continue; // railway staff, not passengers
      const n = shown[k] ?? 0;
      for (let i = 0; i < n; i++) {
        const c = list[i];
        if (c.trip) {
          if (closedCell(c) || c.hidden) continue;
          if (c.px == null) moverPose(c);
          fn(c.px, c.pz, k);
        } else if (!closedCell(c)) fn(c.x, c.z, k);
      }
    }
    for (const [k, list] of Object.entries(edgeCells)) for (let i = 0; i < (edgeShown[k] ?? 0); i++) fn(list[i].x, list[i].z, k);
  };

  /** Every place in the dense crowd by area (read-only; for checks). */
  const cellsForAudit = () => ({ ...cells, ...Object.fromEntries(Object.entries(edgeCells).map(([k, l]) => ['EDGE_' + k, l])) });

  return { setCover, setEdge, setClosed, update, setSpeed, eachPerson, cellsForAudit, capacity: Object.fromEntries(Object.entries(cells).map(([k, l]) => [k, l.length])) };
}

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BAND_NAMES, LANE } from '../../../data/frame.js';
import { PF1_BLOCKS, shelterSegments } from '../../../data/structures.js';
import { PLAN } from '../../../domain/plan.js';
import { HAIR, KURTA, SAREE, SHIRT, SHOE, SKIN, TROUSER } from '../simulation/peoplePalette.js';
import { PLATS } from '../../../data/site.js';
import { isDeckAt, PH, shelterProfile, ZS } from './helpers3d.js';
import { buildRoofSteel, underSteel } from './roofKit.js';
import { verandahRoofAt } from './EntranceBuilder.js';
import { buildCoachGuidance, stairBoxes } from './CoachGuidanceBuilder.js';
import { columnBoardXs } from './StationIdentityBuilder.js';
import { trainOn } from './displayRoster.js';

/**
 * Everyday station detail that makes an Indian platform read as real (SIMULATED furniture and
 * crowd, not surveyed): galvanized butterfly roof trusses, benches, platform-number boards,
 * red LED platform display boards and coach guidance boards, and passengers seated on benches.
 * Station name boards are on the shelter columns, under the eaves and at the platform ends
 * (StationIdentityBuilder / PlatformBuilder), not hung across the walkway.
 */

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Bake a flat colour into a geometry (vertex colours) so many parts merge into one mesh. */
function tint(geo, hex) {
  const c = new THREE.Color(hex);
  const n = geo.attributes.position.count;
  const cols = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(cols, i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return geo.index ? geo.toNonIndexed() : geo;
}


/**
 * One baked passenger (≈1.6 m): man in shirt and trousers, woman in a sari, or woman in a
 * salwar-kurta; standing or seated.
 */
export function personGeometry(r, seated) {
  const kind = r() < 0.45 ? 'man' : r() < 0.55 ? 'saree' : 'kurta';
  const pick = (arr) => arr[Math.floor(r() * arr.length)];
  const skin = pick(SKIN);
  const top = kind === 'man' ? pick(SHIRT) : kind === 'saree' ? pick(SAREE) : pick(KURTA);
  const lower = kind === 'man' ? pick(TROUSER) : kind === 'saree' ? top : pick(SAREE);
  const parts = [];
  const add = (geo, hex) => parts.push(tint(geo, hex));
  const lathe = (pts, seg = 8) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
  /** Rounded limb from a to b. */
  const limb = (rad, a, b, hex) => {
    const A = new THREE.Vector3(...a);
    const B = new THREE.Vector3(...b);
    const g = new THREE.CapsuleGeometry(rad, Math.max(0.01, A.distanceTo(B) - rad), 2, 6);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
    g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
    add(g, hex);
  };
  const hip = seated ? 0.47 : 0.9;

  // Legs and feet (seated: thighs forward on the bench, shins down)
  const legHex = kind === 'saree' ? top : lower;
  for (const x of [-0.085, 0.085]) {
    if (seated) {
      limb(0.064, [x, hip, 0], [x, hip, 0.42], lower);
      limb(0.05, [x, hip, 0.42], [x, 0.08, 0.46], legHex);
      add(new THREE.SphereGeometry(0.06, 5, 3).scale(0.85, 0.5, 1.9).translate(x, 0.035, 0.52), SHOE);
    } else {
      if (kind !== 'saree') limb(0.06, [x, hip, 0], [x, 0.08, 0.01], lower);
      add(new THREE.SphereGeometry(0.06, 5, 3).scale(0.85, 0.5, 1.9).translate(x, 0.035, 0.05), SHOE);
    }
  }
  // Hips and lower garment
  add(new THREE.SphereGeometry(0.145, 8, 5).scale(1, 0.62, 0.8).translate(0, hip, seated ? 0.04 : 0), lower);
  if (kind === 'saree' && !seated) add(lathe([[0.14, hip + 0.02], [0.2, hip - 0.25], [0.25, 0.25], [0.27, 0.04], [0, 0.04]]), lower);
  if (kind === 'kurta' && !seated) add(lathe([[0.19, hip + 0.1], [0.215, hip - 0.12], [0.23, hip - 0.36], [0, hip - 0.36]]), top);

  // Torso: waist, chest, shoulders
  const t0 = hip + 0.05;
  add(
    lathe([[0, t0], [0.135, t0], [0.145, t0 + 0.12], [0.14, t0 + 0.26], [0.16, t0 + 0.4], [0.17, t0 + 0.5], [0.12, t0 + 0.57], [0, t0 + 0.59]]).scale(1, 1, 0.7),
    top
  );
  if (kind === 'saree') add(new THREE.BoxGeometry(0.035, 0.58, 0.26).rotateZ(0.42).translate(0.06, t0 + 0.3, 0.1), top); // pallu across the chest
  const sh = t0 + 0.5;

  // Arms: shoulder, elbow, wrist; seated hands rest on the knees
  for (const sx of [-1, 1]) {
    const elbow = [sx * 0.205, sh - 0.28, seated ? 0.08 : 0.02];
    const wrist = seated ? [sx * 0.14, hip + 0.06, 0.32] : [sx * 0.21, sh - 0.54, 0.05];
    limb(0.046, [sx * 0.18, sh, 0], elbow, kind === 'man' && r() < 0.6 ? skin : top);
    limb(0.037, elbow, wrist, skin);
    add(new THREE.SphereGeometry(0.045, 5, 3).scale(0.8, 1.15, 0.6).translate(wrist[0], wrist[1] - 0.05, wrist[2]), skin);
  }

  // Neck and head with nose, ears and hair
  const hy = sh + 0.2;
  add(new THREE.CylinderGeometry(0.048, 0.056, 0.1, 6, 1, true).translate(0, sh + 0.06, 0), skin);
  add(new THREE.SphereGeometry(0.097, 10, 7).scale(0.88, 1.1, 0.98).translate(0, hy, 0.01), skin);
  add(new THREE.ConeGeometry(0.018, 0.04, 5).rotateX(Math.PI / 2).translate(0, hy - 0.01, 0.1), skin);
  for (const sx of [-1, 1]) add(new THREE.SphereGeometry(0.022, 4, 2).scale(0.5, 1, 0.8).translate(sx * 0.085, hy, 0), skin);
  add(new THREE.SphereGeometry(0.103, 10, 4, 0, Math.PI * 2, 0, Math.PI * (kind === 'man' ? 0.48 : 0.6)).scale(0.92, 1.08, 1).translate(0, hy + 0.02, -0.008), HAIR);
  if (kind !== 'man') add(new THREE.SphereGeometry(0.058, 5, 3).translate(0, hy - 0.03, -0.1), HAIR); // bun / plait

  // Some carry a bag
  if (!seated && r() < 0.35) add(new THREE.BoxGeometry(0.28, 0.34, 0.13).translate(0, t0 + 0.28, -0.2), pick([0x3d3d45, 0x6d4c41, 0x1e3a5f]));

  const g = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  g.userData.top = top;
  g.userData.kind = kind;
  return g;
}

/** Distance either side of a shelter's column line at which benches and stalls stand (m). */
export const FURNITURE_OFFSET_M = 1.6;

/**
 * Benches, stalls and drinking-water booths between the shelter columns of one shelter segment:
 * mostly benches back to back, a stall in every fifth bay and a water booth two bays on, each on one side of the column line (drawn by `r`), none
 * next to a camera. Shared by the 3D model and the crowd, so people keep clear of them.
 * `r` is consumed exactly as the model has always drawn it (one draw per bay that is not next to
 * a camera). On a narrow strip behind the column line, where a bench would overhang the platform's
 * back edge, the bench goes on the other side.
 * @param {{ x0: number, x1: number, y0: number, y1: number, yc: number }} seg
 * @param {() => number} r
 * @param {(x: number, y: number, m: number) => boolean} nearCamera
 * @returns {{ benches: Array<[number, number]>, stalls: Array<[number, number, number]>, water: Array<[number, number, number]> }} x and world z (and yaw)
 */
export function shelterFurniture(seg, r, nearCamera) {
  const zc = seg.yc * ZS;
  const benches = [];
  const stalls = [];
  const water = [];
  const plat = PLATS.find((p) => seg.x0 >= p.x0 - 1 && seg.x1 <= p.x1 + 1 && seg.yc >= p.y0 && seg.yc <= p.y1);
  // Room from the column line to each long edge of the platform (m)
  const roomLo = plat ? (seg.yc - plat.y0) * ZS : Infinity;
  const roomHi = plat ? (plat.y1 - seg.yc) * ZS : Infinity;
  const NEED = FURNITURE_OFFSET_M + 0.75 + 0.15; // bench pair / stall half-depth and a margin
  let slot = 0;
  for (let x = seg.x0 + 11.5; x <= seg.x1 - 6; x += 15, slot++) {
    if (nearCamera(x, seg.yc, 4)) continue;
    let s = r() < 0.5 ? -1 : 1;
    if (s < 0 && roomLo < NEED && roomHi >= NEED) s = 1;
    else if (s > 0 && roomHi < NEED && roomLo >= NEED) s = -1;
    const z = zc + s * FURNITURE_OFFSET_M;
    // Counter / taps face the walking lane. Catering and book stalls in every fifth bay; a
    // drinking-water booth two bays on from each (SIMULATED locations: amenity positions are not
    // in the survey)
    if (slot % 5 === 2) stalls.push([x, z, z > zc ? 0 : Math.PI]);
    else if (slot % 5 === 4) water.push([x, z, z > zc ? 0 : Math.PI]);
    else benches.push([x, z]);
  }
  return { benches, stalls, water };
}

/**
 * Twin-head lamp posts on the open (uncovered) platform stretches, on the column / cable line,
 * every 25 m, clear of cameras, the FOB decks, the verandah and the PF-1 buildings.
 * @param {(x: number, y: number, m: number) => boolean} nearCamera
 * @returns {Array<[number, number]>} plan x, plan y
 */
export function lampPosts(nearCamera) {
  const segs = shelterSegments();
  const out = [];
  for (const p of PLATS.filter((q) => !q.ext)) {
    const band = p.z === 'PF23' ? 'ISL' : p.z;
    const yc = { PF4: LANE.cam4, ISL: LANE.ofc23, PF1: LANE.cam1 }[band];
    const covered = (x) => segs.some((g) => g.band === band && x >= g.x0 - 4 && x <= g.x1 + 4);
    for (let x = p.x0 + 14; x <= p.x1 - 14; x += 25) {
      const onBlock = p.z === 'PF1' && PF1_BLOCKS.some((b) => x > b.x0 - 2 && x < b.x1 + 2);
      if (!covered(x) && verandahRoofAt(x, yc) == null && !nearCamera(x, yc, 5) && !isDeckAt(x, yc) && !onBlock) out.push([x, yc]);
    }
  }
  return out;
}

/** Keep furniture and crowds clear of camera points (2D plan units → metres). */
export const nearCameraPoint = (x, y, m) => PLAN.points.some((p) => Math.abs(p.x - x) < m && Math.abs(p.y - y) * ZS < m);

/**
 * @param {{ groups: Record<string, THREE.Group>, materials: import('../visualization/MaterialManager.js').MaterialManager, humans?: import('../simulation/HumanModelPool.js').HumanModelPool | null }} deps
 */
export function buildStationDetail({ groups, materials, humans = null, lifelike = null }) {
  const r = rng(404);
  const dummy = new THREE.Object3D();
  const unit = new THREE.BoxGeometry(1, 1, 1);

  // Keep furniture and crowds clear of camera points (2D plan units → metres)
  const nearCamera = nearCameraPoint;
  /** Shelter roof trusses: the first 4 m in from the shelter end, then every 7.5 m. */
  const TRUSS_START = 4;
  const TRUSS_SPACING = 7.5;

  const beams = [];
  const beam = (ax, ay, az, bx, by, bz, t) => {
    const a = new THREE.Vector3(ax, ay, az);
    const b = new THREE.Vector3(bx, by, bz);
    dummy.position.copy(a).add(b).multiplyScalar(0.5);
    dummy.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), b.clone().sub(a).normalize());
    dummy.scale.set(a.distanceTo(b), t, t);
    dummy.updateMatrix();
    beams.push(dummy.matrix.clone());
    dummy.quaternion.identity();
  };

  // ---- Shelter roof steelwork, as drawn for the station: lattice girder bents every 7.5 m
  // following the M-shaped roof (chords parallel to the sheets, verticals and diagonal bracing,
  // a short lattice drop at each edge), a lattice spine girder under the valley on the column
  // line (columns every 15 m, knee braces), purlins, end-bay bracing (roofKit.js). Chords blue,
  // bracing maroon. Member sizes and spacing: ENGINEERING REFERENCE REQUIRED – NOT VERIFIED.
  const segs = shelterSegments();
  /** FOB stair / escalator footprints on the platforms: no display board hangs over one. */
  const openings = stairBoxes();
  const benches = [];
  const stalls = [];
  const water = [];
  const battens = [];
  const boards = [];
  const webs = [];
  /** A bracing member, drawn in the web colour. */
  const web = (ax, ay, az, bx, by, bz, t) => {
    beam(ax, ay, az, bx, by, bz, t);
    webs.push(beams.pop());
  };
  for (const seg of segs) {
    const pr = shelterProfile(seg);
    const zc = seg.yc * ZS;
    buildRoofSteel({ x0: seg.x0, x1: seg.x1, pr, start: TRUSS_START, spacing: TRUSS_SPACING, colSpacing: 15, beam, web });
    // Between the columns: mostly benches, with a stall in some bays (shared with the crowd)
    const fit = shelterFurniture(seg, r, nearCamera);
    benches.push(...fit.benches);
    stalls.push(...fit.stalls);
    water.push(...fit.water);
    for (let x = seg.x0 + 7.75; x <= seg.x1 - 3; x += 7.5) {
      for (const k of [-0.5, 0.5]) {
        const z = pr.zr + (pr.z1 - pr.zr) * k * 2 * 0.55;
        battens.push([x, underSteel(pr, z) - 0.25, z]); // hung under the roof steel
      }
    }
    // Platform display boards on the centre line about every 45 m (every third column bay), each
    // half-way between a column and the next truss, so it hangs from the spine girder and never
    // meets a column; never over a FOB stair or escalator opening, clear of the name boards at
    // the columns
    const colBoards = columnBoardXs(seg);
    for (let x = seg.x0 + TRUSS_START + 15 + TRUSS_SPACING / 2; x < seg.x1 - 6; x += 45) {
      const ok = (bx) =>
        bx < seg.x1 - 6 && !colBoards.some((c) => Math.abs(c - bx) < 3) && !openings.some(([a, b, c, d]) => bx > a && bx < b && seg.yc > c && seg.yc < d);
      const bx = [x, x + 15, x - 15].find(ok);
      if (bx != null) boards.push({ x: bx, z: zc, band: seg.band, pr, idx: boards.length, x0: seg.x0, x1: seg.x1 });
    }
  }
  const frameMat = materials.standard(0xaab2bc, { metalness: 0.55, roughness: 0.4 });
  const frames = new THREE.InstancedMesh(unit, frameMat, beams.length);
  beams.forEach((m, i) => frames.setMatrixAt(i, m));
  frames.castShadow = true;
  groups.struct.add(frames);
  const webMesh = new THREE.InstancedMesh(unit, materials.standard(0x969fa8, { metalness: 0.5, roughness: 0.45 }), Math.max(1, webs.length));
  webs.forEach((m, i) => webMesh.setMatrixAt(i, m));
  webMesh.count = webs.length;
  webMesh.castShadow = true;
  groups.struct.add(webMesh);

  // ---- Benches (steel frame, maroon slats) ----
  const benchGeo = mergeGeometries(
    [
      tint(new THREE.BoxGeometry(1.8, 0.05, 0.42).translate(0, 0.45, 0), 0x8e2a2a),
      tint(new THREE.BoxGeometry(1.8, 0.4, 0.05).rotateX(-0.12).translate(0, 0.72, -0.2), 0x8e2a2a),
      ...[-0.8, 0.8].flatMap((x) => [
        tint(new THREE.BoxGeometry(0.05, 0.45, 0.4).translate(x, 0.22, 0), 0x6b7280),
        tint(new THREE.BoxGeometry(0.05, 0.4, 0.05).translate(x, 0.65, -0.2), 0x6b7280),
      ]),
    ],
    false
  );
  const benchMat = materials.standard(0xffffff, { vertexColors: true, metalness: 0.3, roughness: 0.6 });
  const benchIM = new THREE.InstancedMesh(benchGeo, benchMat, benches.length * 2);
  benches.forEach(([x, z], i) => {
    for (const k of [0, 1]) {
      dummy.position.set(x, PH, z);
      dummy.rotation.set(0, k ? 0 : Math.PI, 0); // backrests meet in the middle
      dummy.position.z += k ? 0.45 : -0.45;
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      benchIM.setMatrixAt(i * 2 + k, dummy.matrix);
    }
  });
  benchIM.castShadow = true;
  groups.struct.add(benchIM);

  // ---- Platform catering / book stalls (SIMULATED locations), as on Indian Railways platforms ----
  // A closed steel kiosk: plinth, steel cabinet with a red fascia band, granite counter with a glass
  // display case, shelves of goods behind, side panels, roof with the roller-shutter box over the
  // counter, and a bilingual name board on top. Counter faces the walking lane (+z before yaw).
  // Within the 2.6 m × 1.9 m footprint the crowd keeps clear of (walkSpace).
  const goods = [0xd97706, 0x16a34a, 0xdc2626, 0x2563eb, 0xfacc15, 0x7c3aed, 0xf97316, 0x0ea5e9];
  const shelfGoods = [];
  for (const [h, k0] of [[1.37, 0], [1.72, 3], [2.07, 5]]) {
    for (let k = 0; k < 7; k++) {
      const w = 0.16 + ((k * 7 + k0) % 3) * 0.05;
      const ht = 0.16 + ((k + k0) % 3) * 0.06;
      shelfGoods.push(tint(new THREE.BoxGeometry(w, ht, 0.22).translate(-0.95 + k * 0.31, h + ht / 2, -0.52), goods[(k + k0) % goods.length]));
    }
  }
  const stallGeo = mergeGeometries(
    [
      tint(new THREE.BoxGeometry(2.3, 0.1, 1.6).translate(0, 0.05, 0), 0x8b8f94), // plinth
      tint(new THREE.BoxGeometry(2.3, 0.88, 1.5).translate(0, 0.54, 0), 0xc2c8cf), // steel cabinet
      tint(new THREE.BoxGeometry(2.32, 0.2, 0.02).translate(0, 0.82, 0.76), 0xb91c1c), // fascia band
      tint(new THREE.BoxGeometry(2.4, 0.05, 1.6).translate(0, 1.0, 0), 0x2b2b2e), // granite counter
      tint(new THREE.BoxGeometry(0.9, 0.42, 0.48).translate(-0.55, 1.24, 0.45), 0xa9d3ea), // display case
      tint(new THREE.BoxGeometry(2.3, 1.42, 0.06).translate(0, 1.73, -0.72), 0xd7dbe0), // back panel
      ...[1.35, 1.7, 2.05].map((h) => tint(new THREE.BoxGeometry(2.2, 0.03, 0.36).translate(0, h, -0.52), 0x9aa1a9)),
      ...shelfGoods,
      ...[-1.16, 1.16].map((x) => tint(new THREE.BoxGeometry(0.05, 1.42, 1.5).translate(x, 1.73, 0), 0xc2c8cf)), // sides
      tint(new THREE.BoxGeometry(2.5, 0.12, 1.8).translate(0, 2.5, 0), 0xf3f4f6), // roof
      tint(new THREE.BoxGeometry(2.4, 0.24, 0.24).translate(0, 2.32, 0.78), 0x6b7280), // shutter box
    ],
    false
  );
  const stallIM = new THREE.InstancedMesh(stallGeo, benchMat, Math.max(1, stalls.length));
  stallIM.count = stalls.length;
  stalls.forEach(([x, z, yaw], i) => {
    dummy.position.set(x, PH, z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    stallIM.setMatrixAt(i, dummy.matrix);
  });
  stallIM.castShadow = true;
  groups.struct.add(stallIM);

  /** A bilingual board texture: Hindi line over English, on `bg`. */
  const signTex = (bg, fg, hi, en) =>
    materials.canvasTexture(512, 96, (g, w, h) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.fillStyle = fg;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = 'bold 40px "Noto Sans Devanagari", "Mangal", sans-serif';
      g.fillText(hi, w / 2, 30, w - 24);
      g.font = '800 30px "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif';
      g.fillText(en, w / 2, 72, w - 24);
    });
  // Stall name boards: tea & snacks and book stalls alternate
  const stallSigns = [
    materials.standard(0xffffff, { map: signTex('#b91c1c', '#ffffff', 'चाय · नाश्ता · शीतल पेय', 'TEA · SNACKS · COLD DRINKS'), roughness: 0.6 }),
    materials.standard(0xffffff, { map: signTex('#14532d', '#ffffff', 'पुस्तकें · समाचार पत्र', 'BOOKS · NEWSPAPERS'), roughness: 0.6 }),
  ];
  const signGeo = new THREE.PlaneGeometry(2.3, 0.43).translate(0, 2.79, 0.87);
  for (const [k, sMat] of stallSigns.entries()) {
    const list = stalls.filter((_, i) => i % 2 === k);
    const im = new THREE.InstancedMesh(signGeo, sMat, Math.max(1, list.length));
    im.count = list.length;
    list.forEach(([x, z, yaw], i) => {
      dummy.position.set(x, PH, z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    });
    groups.struct.add(im);
  }
  const signBackGeo = new THREE.BoxGeometry(2.34, 0.47, 0.04).translate(0, 2.79, 0.84);
  const signBackIM = new THREE.InstancedMesh(signBackGeo, materials.standard(0x374151, { roughness: 0.6 }), Math.max(1, stalls.length));
  signBackIM.count = stalls.length;
  stalls.forEach(([x, z, yaw], i) => {
    dummy.position.set(x, PH, z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    signBackIM.setMatrixAt(i, dummy.matrix);
  });
  groups.struct.add(signBackIM);

  // ---- Drinking-water booths (SIMULATED locations), as on Indian Railways platforms ----
  // A white-tiled back wall with a row of push taps over a stainless trough on a granite plinth,
  // a stainless water cooler at one end, and the blue "पेय जल · DRINKING WATER" board on the wall.
  // Taps face the walking lane. Within the 2.6 m × 1.2 m footprint the crowd keeps clear of.
  const taps = [];
  for (let k = 0; k < 4; k++) {
    const x = -0.95 + k * 0.42;
    taps.push(tint(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 8).rotateX(Math.PI / 2).translate(x, 1.12, -0.27), 0xd1d5db));
    taps.push(tint(new THREE.CylinderGeometry(0.018, 0.018, 0.1, 6).translate(x, 1.06, -0.2), 0xd1d5db));
    taps.push(tint(new THREE.BoxGeometry(0.05, 0.04, 0.06).translate(x, 1.18, -0.24), 0x1f2937)); // push button
  }
  const waterGeo = mergeGeometries(
    [
      tint(new THREE.BoxGeometry(2.4, 0.12, 1.0).translate(0, 0.06, 0), 0x3f3f46), // granite plinth
      tint(new THREE.BoxGeometry(2.4, 2.0, 0.16).translate(0, 1.0, -0.42), 0xeef2f5), // tiled back wall
      tint(new THREE.BoxGeometry(2.4, 0.08, 0.17).translate(0, 2.04, -0.42), 0x9ca3af), // coping
      tint(new THREE.BoxGeometry(1.7, 0.14, 0.42).translate(-0.33, 0.82, -0.13), 0xc7cdd4), // trough
      tint(new THREE.BoxGeometry(1.7, 0.7, 0.06).translate(-0.33, 0.42, 0.06), 0x9ca3af), // trough apron
      tint(new THREE.BoxGeometry(1.7, 0.04, 0.12).translate(-0.33, 0.14, 0.22), 0x52525b), // drain channel
      ...taps,
      tint(new THREE.BoxGeometry(0.55, 1.35, 0.5).translate(0.85, 0.8, -0.1), 0xc7cdd4), // water cooler
      tint(new THREE.BoxGeometry(0.4, 0.3, 0.02).translate(0.85, 1.2, 0.16), 0x1e3a8a), // cooler panel
    ],
    false
  );
  const waterIM = new THREE.InstancedMesh(waterGeo, benchMat, Math.max(1, water.length));
  waterIM.count = water.length;
  water.forEach(([x, z, yaw], i) => {
    dummy.position.set(x, PH, z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    waterIM.setMatrixAt(i, dummy.matrix);
  });
  waterIM.castShadow = true;
  groups.struct.add(waterIM);
  const waterSign = materials.standard(0xffffff, { map: signTex('#1d4ed8', '#ffffff', 'पेय जल', 'DRINKING WATER'), roughness: 0.6 });
  const waterSignIM = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.0, 0.38).translate(-0.2, 1.68, -0.335), waterSign, Math.max(1, water.length));
  waterSignIM.count = water.length;
  water.forEach(([x, z, yaw], i) => {
    dummy.position.set(x, PH, z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    waterSignIM.setMatrixAt(i, dummy.matrix);
  });
  groups.struct.add(waterSignIM);

  // ---- LED battens under the shelter rafters (lux levels per RB letter 2008/Elect(G)/172/1/Pt.I —
  // NOT VERIFIED; fitting type and spacing are assumptions) ----
  const battenIM = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.12, 0.06, 1.2),
    materials.standard(0xf8fafc, { emissive: 0xfff8e1, emissiveIntensity: 0.6 }),
    Math.max(1, battens.length)
  );
  battenIM.count = battens.length;
  battens.forEach(([x, y, z], i) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    battenIM.setMatrixAt(i, dummy.matrix);
  });
  groups.struct.add(battenIM);

  // ---- Twin-head lamp posts on the open (uncovered) platform stretches (SIMULATED locations) ----
  const lampPts = lampPosts(nearCamera).map(([x, y]) => [x, y * ZS]);
  const lampGeo = mergeGeometries(
    [
      tint(new THREE.CylinderGeometry(0.07, 0.11, 6, 8).translate(0, 3, 0), 0x9aa3ad),
      tint(new THREE.BoxGeometry(0.06, 0.06, 1.4).translate(0, 5.9, 0), 0x9aa3ad),
      ...[-0.68, 0.68].map((z) => tint(new THREE.BoxGeometry(0.28, 0.1, 0.5).translate(0, 5.85, z), 0xe5e7eb)),
      tint(new THREE.BoxGeometry(0.4, 0.04, 0.4).translate(0, 0.02, 0), 0x4b5563),
    ],
    false
  );
  const lampIM = new THREE.InstancedMesh(lampGeo, benchMat, Math.max(1, lampPts.length));
  lampIM.count = lampPts.length;
  lampPts.forEach(([x, z], i) => {
    dummy.position.set(x, PH, z);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    lampIM.setMatrixAt(i, dummy.matrix);
  });
  lampIM.castShadow = true;
  groups.struct.add(lampIM);

  // ---- Inside-platform naming boards, platform-number boards, and red LED dot-matrix display boards (Image 3) ----
  const boardTex = (label) =>
    materials.canvasTexture(128, 128, (g, w, h) => {
      g.fillStyle = '#1f4e9a';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#ffffff';
      g.lineWidth = 4;
      g.strokeRect(4, 4, w - 8, h - 8);
      g.fillStyle = '#ffffff';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = 'bold 20px sans-serif';
      g.fillText('PF', w / 2, 26);
      g.font = 'bold 74px sans-serif';
      g.fillText(label, w / 2, h / 2 + 16);
    });

  /** Platform display board (one train at a time): number and name, arrival / departure time, platform. */
  const pdbTex = (t, pf) =>
    materials.canvasTexture(512, 224, (g, w, h) => {
      g.fillStyle = '#090b0e';
      g.fillRect(0, 0, w, h);
      g.textBaseline = 'middle';
      g.shadowBlur = 8;
      g.shadowColor = '#ff8a00';
      g.fillStyle = '#ffb020';
      g.textAlign = 'left';
      g.font = 'bold 62px monospace';
      g.fillText(t.no, 18, 58);
      g.shadowColor = '#ff1a1a';
      g.fillStyle = '#ff3030';
      g.font = 'bold 44px monospace';
      g.fillText(t.name, 214, 58, w - 230);
      g.font = 'bold 54px monospace';
      g.fillText(`${t.ad === 'A' ? 'ARR' : 'DEP'} ${t.time}`, 18, 160);
      g.fillStyle = '#ffb020';
      g.textAlign = 'right';
      g.fillText(`PF ${pf}`, w - 18, 160);
      g.shadowBlur = 0;
      g.fillStyle = 'rgba(7, 9, 12, 0.72)';
      for (let x = 0; x < w; x += 6) g.fillRect(x, 0, 2, h);
      for (let y = 0; y < h; y += 6) g.fillRect(0, y, w, 2);
      g.strokeStyle = '#1e232a';
      g.lineWidth = 8;
      g.strokeRect(4, 4, w - 8, h - 8);
    });

  const housingMat = materials.standard(0x14171c, { metalness: 0.45, roughness: 0.5 });
  const rodMat = materials.standard(0x6b7280, { metalness: 0.65, roughness: 0.38 });

  // Platform numbers from the station's platform names ("Platform 2" → "2")
  const num = (b) => (BAND_NAMES[b]?.en.match(/\d+/) ?? [''])[0];
  const labelFor = { PF4: [num('PF4')], ISL: [num('PF2'), num('PF3')], PF1: [num('PF1')] };
  const boardMats = {};
  const ledMats = {};
  /** LED board material for a texture made once per key. */
  const ledMatFor = (key, make, intensity = 0.85) => {
    if (!ledMats[key]) {
      const t = make();
      ledMats[key] = materials.standard(0x111111, { map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: intensity, roughness: 0.4 });
    }
    return ledMats[key];
  };

  /** Drop rods from a hung item's top up to the roof underside at that point. */
  const hang = (pr, x, z, topY, rad = 0.022) => {
    const L = underSteel(pr, z) - topY;
    if (L <= 0.02) return;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, L, 6), rodMat);
    rod.position.set(x, topY + L / 2, z);
    groups.struct.add(rod);
  };

  /**
   * The roof truss nearest `x` on a board's shelter. Off-centre boards hang in a truss's own plane
   * on drop rods to its bottom chord, as on Indian Railways platforms, never mid-bay where there is
   * no steel to hang from; a truss carrying a CCTV camera near `z` passes the board to a neighbour.
   */
  const onTruss = (bd, x, z) => {
    const at = (k) => bd.x0 + TRUSS_START + k * TRUSS_SPACING;
    const ok = (tx) => tx >= bd.x0 + TRUSS_START && tx <= bd.x1 - 2 && !nearCamera(tx, z / ZS, 1.5);
    const n = Math.round((x - bd.x0 - TRUSS_START) / TRUSS_SPACING);
    return [n, n + 1, n - 1, n + 2, n - 2].map(at).find(ok) ?? at(n);
  };

  // Hung platform boards keep 2.5 m clear headroom (Railway Board "Standard Signages at
  // Stations", para 2.9); bottom edges at 2.6 m, or higher where the roof steel comes lower
  const CLEAR = 2.6;
  /** Top of a hung board of height `h` across z0…z1: at the standard height, under the steel. */
  const hungTop = (pr, z0, z1, h) => Math.min(PH + CLEAR + h, Math.min(underSteel(pr, z0), underSteel(pr, z1), underSteel(pr, (z0 + z1) / 2)) - 0.3);

  for (const bd of boards) {
    const nums = labelFor[bd.band];
    // Island platform boards alternate between its two platforms' trains
    const pf = nums[bd.idx % nums.length];
    const train = trainOn(pf);

    // 1) Platform display board on the platform's centre line: the due train, double-sided
    const ledTop = hungTop(bd.pr, bd.z - 0.8, bd.z + 0.8, 0.64);
    const ledMat = ledMatFor(`pdb|${pf}`, () => pdbTex(train, pf));

    const box = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.64, 1.48), housingMat);
    box.position.set(bd.x, ledTop - 0.32, bd.z);
    groups.struct.add(box);
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 1.56), housingMat);
    hood.position.set(bd.x, ledTop - 0.01, bd.z);
    groups.struct.add(hood);
    for (const sx of [-1, 1]) {
      const face = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 0.54), ledMat);
      face.position.set(bd.x + sx * 0.085, ledTop - 0.32, bd.z);
      face.rotation.y = (sx * Math.PI) / 2;
      groups.struct.add(face);
    }
    for (const dz of [-0.55, 0.55]) hang(bd.pr, bd.x, bd.z + dz, ledTop);

    // 2) Platform number boards (white on dark blue) beside every display board
    {
      const bx = onTruss(bd, bd.x + 5, bd.z);
      nums.forEach((n, k) => {
        boardMats[n] = boardMats[n] ?? materials.standard(0xffffff, { map: boardTex(n), roughness: 0.6 });
        const off = nums.length > 1 ? (k ? 3.2 : -3.2) : 2.2;
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.64, 0.64), boardMats[n]);
        const top = hungTop(bd.pr, bd.z + off - 0.32, bd.z + off + 0.32, 0.64);
        m.position.set(bx, top - 0.32, bd.z + off);
        groups.struct.add(m);
        for (const dz of [-0.22, 0.22]) hang(bd.pr, bx, bd.z + off + dz, top);
      });
    }

  }

  // 4) Coach guidance boards along each platform edge with a track
  buildCoachGuidance({
    groups,
    materials,
    housingMat,
    rodMat,
    segs: segs.map((seg) => ({ ...seg, pr: shelterProfile(seg) })),
    snap: (seg, x, z) => onTruss(seg, x, z),
    nearCamera,
  });

  // ---- Passengers seated on the benches (everyone else walks: see CrowdSimulation) ----
  const seated = Array.from({ length: 6 }, () => personGeometry(r, true));
  const crowdMat = materials.standard(0xffffff, { vertexColors: true, roughness: 0.82 });
  const spots = { sit: [] };
  for (const [x, z] of benches) {
    for (const k of [-0.55, 0, 0.55]) {
      if (r() < 0.45) spots.sit.push([x + k, z - 0.5, PH, Math.PI]);
      if (r() < 0.45) spots.sit.push([x + k, z + 0.5, PH, 0]);
    }
  }
  const crowdMeshes = [];
  const seatedRecords = [];
  const place = (variants, list) => {
    variants.forEach((geo, v) => {
      const mine = list.map((s, idx) => ({ s, idx })).filter(({ idx }) => idx % variants.length === v);
      if (!mine.length) return;
      const im = new THREE.InstancedMesh(geo, crowdMat, mine.length);
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mine.forEach(({ s: [x, z, y, rot], idx }, i) => {
        const sc = 0.92 + r() * 0.14;
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, rot, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
        seatedRecords.push({
          id: `sit-${idx}`,
          kind: geo.userData.kind ?? 'man',
          hash: idx,
          pos: new THREE.Vector3(x, y, z),
          yaw: rot,
          scale: sc,
          im,
          slot: i,
          matrix: dummy.matrix.clone(),
          hidden: false,
        });
      });
      im.computeBoundingSphere();
      groups.people.add(im);
      crowdMeshes.push(im);
    });
  };
  place(seated, spots.sit);

  // Far stand-in: one light figure per person, coloured by clothing, drawn in a single call
  const farGeo = mergeGeometries([
    new THREE.CylinderGeometry(0.17, 0.2, 1.45, 5).translate(0, 0.72, 0),
    new THREE.SphereGeometry(0.11, 5, 3).translate(0, 1.55, 0),
  ]);
  const all = [
    ...spots.sit.map((s, i) => [s, seated[i % seated.length].userData.top, 0.75]),
  ];
  const far = new THREE.InstancedMesh(farGeo, materials.standard(0xffffff, { roughness: 0.85 }), all.length);
  const col = new THREE.Color();
  all.forEach(([[x, z, y, rot], top, h], i) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.set(1, h, 1);
    dummy.updateMatrix();
    far.setMatrixAt(i, dummy.matrix);
    far.setColorAt(i, col.setHex(top));
  });
  far.visible = false;
  groups.people.add(far);

  const zeroM = new THREE.Matrix4().makeScale(0, 0, 0);
  let near = true;
  /** Detailed figures near the ground; lifelike GLB seated humans close-up; light stand-ins from high above. */
  let lifeShown = false;
  const update = (camPos, elapsed = 0) => {
    if (lifelike?.ready) {
      // Lifelike seated passengers everywhere: rigged close up, baked figures beyond
      if (!lifeShown) {
        lifeShown = true;
        for (const m of crowdMeshes) m.visible = false;
        far.visible = false;
      }
      for (const rec of seatedRecords) {
        const d2 = rec.pos.distanceToSquared(camPos);
        const claimed = humans?.ready && d2 < 30 * 30 && humans.claim({ id: rec.id, kind: rec.kind, hash: rec.hash, pos: rec.pos, yaw: rec.yaw, scale: rec.scale, phase: 0, mode: 'sit', time: elapsed });
        if (!claimed) lifelike.add(rec.kind, Math.imul(rec.hash + 7, 2654435761) >>> 0, rec.pos.x, rec.pos.y, rec.pos.z, rec.yaw, rec.scale, 'sit', 0, d2);
      }
      return;
    }
    const n = camPos.y < 140;
    if (n !== near) {
      near = n;
      for (const m of crowdMeshes) m.visible = n;
      far.visible = !n;
    }
    if (!n || !humans?.ready) {
      let restored = false;
      for (const rec of seatedRecords) {
        if (rec.hidden) {
          rec.im.setMatrixAt(rec.slot, rec.matrix);
          rec.hidden = false;
          restored = true;
        }
      }
      if (restored) for (const m of crowdMeshes) m.instanceMatrix.needsUpdate = true;
      return;
    }
    const r2 = 30 * 30;
    let changed = false;
    for (const rec of seatedRecords) {
      const want = rec.pos.distanceToSquared(camPos) < r2;
      const claimed =
        want &&
        humans.claim({
          id: rec.id,
          kind: rec.kind,
          hash: rec.hash,
          pos: rec.pos,
          yaw: rec.yaw,
          scale: rec.scale,
          phase: 0,
          mode: 'sit',
          time: elapsed,
        });
      if (claimed && !rec.hidden) {
        rec.im.setMatrixAt(rec.slot, zeroM);
        rec.hidden = true;
        changed = true;
      } else if (!claimed && rec.hidden) {
        rec.im.setMatrixAt(rec.slot, rec.matrix);
        rec.hidden = false;
        changed = true;
      }
    }
    if (changed) for (const m of crowdMeshes) m.instanceMatrix.needsUpdate = true;
  };

  return { crowdMeshes, update };
}

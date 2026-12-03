import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LCS, MAIN_LINES_Y } from '../../../data/frame.js';
import { CONTACT_WIRE_HEIGHT_M } from '../../../data/structures.js';
import { decks } from '../../../data/fobs.js';
import { GOODS_START, PARCEL_SIDING, YARD_LINKS, YD1_END, YD1_START, YTRK } from '../../../data/site.js';
import { addBox, RL, toXZ } from './helpers3d.js';

/** Vertical layout of the permanent way (m above ground); rail top is the model's rail level. */
export const RAIL_TOP = RL;
export const SLEEPER_TOP = RL - 0.16;
export const BALLAST_TOP = RL - 0.26;

/**
 * Broad gauge 1676 mm measured between the running (inner) faces of the rail heads
 * (IRSOD BG 2022). Rail centres therefore sit half a head width (36 mm) further out.
 */
export const GAUGE = 1.676;
export const RAIL_OFFSET = GAUGE / 2 + 0.036;

/** Main lines (plan y) that carry 25 kV overhead equipment, with the side the masts stand on. */
const OHE_LINES = [
  { y: 116, mastY: 110 },
  { y: 128, mastY: 134 },
  { y: 212, mastY: 206 },
  { y: 224, mastY: 230 },
];
/** Contact wire above rail level (IRSOD BG 2022 Ch V-A item 2(ii) / item 5; VERIFIED). */
export const CONTACT_H = RL + CONTACT_WIRE_HEIGHT_M;
/** Catenary (messenger) height — system height 0.85 m: ENGINEERING REFERENCE REQUIRED – NOT VERIFIED. */
const MESSENGER_H = CONTACT_H + 0.85;
const MAST_H = 7.6;

/** Ballast bed cross-section: wide base, sloped shoulders, flat crib (metres). */
function ballastShape() {
  const s = new THREE.Shape();
  s.moveTo(-2.05, -0.02);
  s.lineTo(2.05, -0.02);
  s.lineTo(1.55, BALLAST_TOP);
  s.lineTo(-1.55, BALLAST_TOP);
  s.closePath();
  return s;
}

/** Flat-bottom rail (60 kg profile, simplified): foot, web, head. */
function railShape() {
  const s = new THREE.Shape();
  const pts = [
    [-0.075, 0],
    [0.075, 0],
    [0.075, 0.012],
    [0.01, 0.03],
    [0.01, 0.12],
    [0.036, 0.13],
    [0.036, 0.16],
    [-0.036, 0.16],
    [-0.036, 0.13],
    [-0.01, 0.12],
    [-0.01, 0.03],
    [-0.075, 0.012],
  ];
  s.moveTo(pts[0][0], pts[0][1]);
  for (const [x, y] of pts.slice(1)) s.lineTo(x, y);
  s.closePath();
  return s;
}

/**
 * Builds ballast beds, flat-bottom rails, PSC sleepers, buffer stops and the overhead
 * electrification (masts, cantilevers, catenary, droppers) for all main and yard lines.
 */
export function buildTracks({ groups, materials }) {
  const ballastTex = materials.trackTexture(materials.tex.ballast().clone());
  ballastTex.needsUpdate = true;
  ballastTex.repeat.set(0.7, 0.7);
  const ballastMat = materials.standard(0xffffff, { map: ballastTex, bumpMap: ballastTex, bumpScale: 2.5, roughness: 1 });
  const railMat = materials.standard(0x8a8f96, { metalness: 0.85, roughness: 0.38 });
  const sleeperMat = materials.standard(0xb9b5ae, { roughness: 0.9 });
  const steelMat = materials.standard(0x9aa3ad, { metalness: 0.7, roughness: 0.45 });
  const wireMat = materials.standard(0x8b5a2b, { metalness: 0.6, roughness: 0.5 });
  const footMat = materials.standard(0xa8a39b, { roughness: 0.95 });
  const red = materials.standard(0xdc2626);

  const bedShape = ballastShape();
  const rShape = railShape();
  const sleepers = [];
  // Beds and rails are merged into one mesh each (curves are many short pieces)
  const bedGeos = [];
  const railGeos = [];
  const place = new THREE.Matrix4();

  const track = (pts) => {
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = toXZ(...pts[i - 1]);
      const [bx, by] = toXZ(...pts[i]);
      const L = Math.hypot(bx - ax, by - ay);
      const ang = Math.atan2(by - ay, bx - ax);
      const cx = (ax + bx) / 2;
      const cz = (ay + by) / 2;

      // Ballast bed (extruded along its length, then laid along the segment)
      const bed = new THREE.ExtrudeGeometry(bedShape, { depth: L + 1.2, bevelEnabled: false });
      bed.translate(0, 0, -(L + 1.2) / 2);
      bed.rotateY(Math.PI / 2);
      bedGeos.push(bed.applyMatrix4(place.makeRotationY(-ang).setPosition(cx, 0, cz)));

      // Two rails on the sleepers (a hair longer than the piece, so curves have no gaps)
      for (const o of [-RAIL_OFFSET, RAIL_OFFSET]) {
        const rg = new THREE.ExtrudeGeometry(rShape, { depth: L + 0.06, bevelEnabled: false });
        rg.translate(o, 0, -(L + 0.06) / 2);
        rg.rotateY(Math.PI / 2);
        railGeos.push(rg.applyMatrix4(place.makeRotationY(-ang).setPosition(cx, SLEEPER_TOP, cz)));
      }

      for (let s = 0.3; s < L; s += 0.6) {
        sleepers.push([ax + ((bx - ax) * s) / L, ay + ((by - ay) * s) / L, ang]);
      }
    }
  };

  for (const y of MAIN_LINES_Y) track([[-640, y], [1300, y]]);
  for (const y of YTRK.YD1) track([[YD1_START[y], y], [YD1_END[y], y]]);
  addBox(YD1_END[290], 286, YD1_END[290] + 3, 294, 0, 1.2, red, groups.rail);
  for (const l of YARD_LINKS) track(l.pts);
  track([[880, 248], [1268, 248]]);
  addBox(1268, 244, 1271, 252, 0, 1.2, red, groups.rail);

  // Goods-shed lines: one continuous run through Yards 2 and 3
  for (const y of YTRK.YD2) track([[GOODS_START[y], y], [870, y]]);
  for (const y of YTRK.YD4) track([[720, y], [940, y]]);
  addBox(717, 82, 720, 90, 0, 1.2, red, groups.rail);
  for (const y of YTRK.YD2) addBox(870, y - 4, 873, y + 4, 0, 1.2, red, groups.rail);
  // Parcel siding with its buffer stop at the parcel office end
  track(PARCEL_SIDING);
  addBox(-337, 268, -334, 276, 0, 1.2, red, groups.rail);

  const beds = new THREE.Mesh(mergeGeometries(bedGeos), ballastMat);
  beds.receiveShadow = true;
  const railsMesh = new THREE.Mesh(mergeGeometries(railGeos), railMat);
  groups.rail.add(beds, railsMesh);
  [...bedGeos, ...railGeos].forEach((g) => g.dispose());

  // Pre-stressed concrete sleepers, bedded into the ballast
  const sleeperIM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.25, 0.2, 2.75), sleeperMat, sleepers.length);
  const dummy = new THREE.Object3D();
  sleepers.forEach(([x, z, a], i) => {
    dummy.position.set(x, SLEEPER_TOP - 0.1, z);
    dummy.rotation.set(0, -a, 0);
    dummy.updateMatrix();
    sleeperIM.setMatrixAt(i, dummy.matrix);
  });
  sleeperIM.receiveShadow = true;
  groups.rail.add(sleeperIM);

  // ---- 25 kV overhead equipment on the main lines ----
  const clear = (x) =>
    decks.every((d) => Math.abs(x - d) > 10) && LCS.every((l) => Math.abs(x - l.x) > 9);
  const spanXs = [];
  for (let x = -610; x <= 1280; x += 54) if (clear(x)) spanXs.push(x);

  const footGeo = new THREE.BoxGeometry(0.9, 0.5, 0.9);
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const masts = [];
  const feet = [];
  const arms = [];
  const wires = [];

  const pushBeam = (list, ax, ay, az, bx, by, bz, t) => {
    const a = new THREE.Vector3(ax, ay, az);
    const b = new THREE.Vector3(bx, by, bz);
    const len = a.distanceTo(b);
    dummy.position.copy(a).add(b).multiplyScalar(0.5);
    dummy.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), b.clone().sub(a).normalize());
    dummy.scale.set(len, t, t);
    dummy.updateMatrix();
    list.push(dummy.matrix.clone());
    dummy.quaternion.identity();
  };

  /** Contact-wire stagger at each mast, alternating sides: IRSOD Ch V-A item 3(i) limits it to 200 mm. */
  const STAGGER = 0.2;
  const insulators = [];

  for (const line of OHE_LINES) {
    const zT = line.y * 0.4;
    const zM = line.mastY * 0.4;
    const s = Math.sign(zT - zM); // from the mast towards the track
    spanXs.forEach((x, i) => {
      const st = (i % 2 ? 1 : -1) * STAGGER;
      // Lattice mast: two channel uprights laced with zig-zag bracing, as on Indian main lines
      for (const dx of [-0.17, 0.17]) pushBeam(masts, x + dx, 0.5, zM, x + dx, MAST_H, zM, 0.1);
      for (let h = 0.5, k = 0; h < MAST_H - 0.4; h += 0.45, k++) {
        const s0 = k % 2 ? 0.17 : -0.17;
        pushBeam(masts, x + s0, h, zM, x - s0, h + 0.45, zM, 0.035);
      }
      pushBeam(masts, x - 0.24, MAST_H, zM, x + 0.24, MAST_H, zM, 0.14);
      dummy.scale.set(1, 1, 1);
      dummy.position.set(x, 0.25, zM);
      dummy.updateMatrix();
      feet.push(dummy.matrix.clone());
      // Cantilever: bracket and register tubes off insulators at the mast, diagonal stay, and a
      // steady arm holding the contact wire at its stagger. Assembly dimensions: ENGINEERING
      // REFERENCE REQUIRED – NOT VERIFIED (RDSO OHE drawings / TI-IN-0042 not obtained).
      const zi = zM + s * 0.85;
      pushBeam(insulators, x, MESSENGER_H + 0.35, zM + s * 0.2, x, MESSENGER_H + 0.33, zi, 1);
      pushBeam(insulators, x, CONTACT_H + 0.25, zM + s * 0.2, x, CONTACT_H + 0.24, zi, 1);
      pushBeam(arms, x, MESSENGER_H + 0.33, zi, x, MESSENGER_H + 0.15, zT + s * 0.3, 0.07);
      pushBeam(arms, x, CONTACT_H + 0.24, zi, x, CONTACT_H + 0.12, zT - s * 0.6, 0.06);
      pushBeam(arms, x, CONTACT_H + 0.24, zi + s * 0.3, x, MESSENGER_H + 0.3, zM + (zT - zM) * 0.6, 0.04);
      pushBeam(arms, x, CONTACT_H + 0.12, zT - s * 0.6, x, CONTACT_H + 0.02, zT + st, 0.025); // steady arm
      pushBeam(arms, x, MESSENGER_H + 0.15, zT + s * 0.3, x, MESSENGER_H, zT, 0.03); // messenger support
    });
    // Contact wire (straight) and messenger (sagging between masts) with droppers
    for (let i = 1; i < spanXs.length; i++) {
      const xa = spanXs[i - 1];
      const xb = spanXs[i];
      const sa = (i - 1) % 2 ? STAGGER : -STAGGER;
      pushBeam(wires, xa, CONTACT_H, zT + sa, xb, CONTACT_H, zT - sa, 0.014);
      // Earth wire along the mast tops, on the field side
      pushBeam(wires, xa, MAST_H - 0.15, zM - s * 0.2, xb, MAST_H - 0.15, zM - s * 0.2, 0.012);
      const sag = (u) => MESSENGER_H - 0.45 * 4 * u * (1 - u);
      const n = 6;
      for (let k = 0; k < n; k++) {
        const u0 = k / n;
        const u1 = (k + 1) / n;
        pushBeam(wires, xa + (xb - xa) * u0, sag(u0), zT, xa + (xb - xa) * u1, sag(u1), zT, 0.016);
        const xd = xa + (xb - xa) * u1;
        const zc = zT + sa - 2 * sa * u1;
        if (k < n - 1) pushBeam(wires, xd, CONTACT_H, zc, xd, sag(u1), zT, 0.007);
      }
    }
  }

  const inst = (geo, mat, list, shadow) => {
    if (!list.length) return;
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((m, i) => im.setMatrixAt(i, m));
    im.castShadow = shadow;
    groups.rail.add(im);
  };
  inst(unit, steelMat, masts, true);
  inst(footGeo, footMat, feet, false);
  inst(unit, steelMat, arms, false);
  inst(unit, wireMat, wires, false);
  // Brown porcelain insulators: core with five sheds, unit length along x (scaled per instance)
  const insGeo = mergeGeometries([
    new THREE.CylinderGeometry(0.035, 0.035, 1, 6).rotateZ(Math.PI / 2),
    ...[-0.36, -0.18, 0, 0.18, 0.36].map((u) => new THREE.CylinderGeometry(0.085, 0.085, 0.035, 10).rotateZ(Math.PI / 2).translate(u, 0, 0)),
  ]);
  inst(insGeo, materials.standard(0x7a4128, { roughness: 0.35 }), insulators, false);
}

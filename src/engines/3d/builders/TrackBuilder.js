import * as THREE from 'three';
import { LCS } from '../../../data/frame.js';
import { decks } from '../../../data/fobs.js';
import { YTRK } from '../../../data/site.js';
import { addBox, toXZ } from './helpers3d.js';

/** Vertical layout of the permanent way (m above ground). */
export const BALLAST_TOP = 0.1;
export const SLEEPER_TOP = 0.2;
export const RAIL_TOP = 0.36;

/** Broad gauge 1676 mm: rail centres ±0.838 m. */
const RAIL_OFFSET = 0.838;

/** Main lines (plan y) that carry 25 kV overhead equipment, with the side the masts stand on. */
const OHE_LINES = [
  { y: 116, mastY: 110 },
  { y: 128, mastY: 134 },
  { y: 212, mastY: 206 },
  { y: 224, mastY: 230 },
];
const CONTACT_H = 5.5;
const MESSENGER_H = 6.35;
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
      const bedMesh = new THREE.Mesh(bed, ballastMat);
      bedMesh.position.set(cx, 0, cz);
      bedMesh.rotation.y = -ang;
      bedMesh.receiveShadow = true;
      groups.rail.add(bedMesh);

      // Two rails on the sleepers
      for (const o of [-RAIL_OFFSET, RAIL_OFFSET]) {
        const rg = new THREE.ExtrudeGeometry(rShape, { depth: L, bevelEnabled: false });
        rg.translate(o, 0, -L / 2);
        rg.rotateY(Math.PI / 2);
        const r = new THREE.Mesh(rg, railMat);
        r.position.set(cx, SLEEPER_TOP, cz);
        r.rotation.y = -ang;
        r.castShadow = false;
        groups.rail.add(r);
      }

      for (let s = 0.3; s < L; s += 0.6) {
        sleepers.push([ax + ((bx - ax) * s) / L, ay + ((by - ay) * s) / L, ang]);
      }
    }
  };

  for (const y of [116, 128, 212, 224]) track([[-640, y], [1300, y]]);
  for (const y of YTRK.YD1) track([[330, y], [880, y]]);
  track([[290, 224], [318, 236], [330, 248]]);
  track([[880, 248], [1268, 248]]);
  addBox(1268, 244, 1271, 252, 0, 1.2, red, groups.rail);

  for (const z of ['YD2', 'YD3']) {
    for (const y of YTRK[z]) {
      track([[z === 'YD2' ? 470 : 680, y], [z === 'YD2' ? 660 : 870, y]]);
    }
  }
  for (const y of YTRK.YD4) track([[700, y], [960, y]]);
  track([[680, 116], [696, 96], [700, 86]]);
  track([[-300, 224], [-330, 236], [-334, 316], [-476, 316]]);
  addBox(-479, 312, -476, 320, 0, 1.2, red, groups.rail);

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

  for (const line of OHE_LINES) {
    const zT = line.y * 0.4;
    const zM = line.mastY * 0.4;
    for (const x of spanXs) {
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
      // Cantilever: top tube to the messenger, lower tube to the contact wire, diagonal stay
      pushBeam(arms, x, MESSENGER_H + 0.35, zM, x, MESSENGER_H + 0.15, zT, 0.07);
      pushBeam(arms, x, CONTACT_H + 0.25, zM, x, CONTACT_H + 0.05, zT, 0.06);
      pushBeam(arms, x, CONTACT_H + 0.25, zM, x, MESSENGER_H + 0.3, zM + (zT - zM) * 0.6, 0.04);
    }
    // Contact wire (straight) and messenger (sagging between masts) with droppers
    for (let i = 1; i < spanXs.length; i++) {
      const xa = spanXs[i - 1];
      const xb = spanXs[i];
      pushBeam(wires, xa, CONTACT_H, zT, xb, CONTACT_H, zT, 0.014);
      const sag = (u) => MESSENGER_H - 0.45 * 4 * u * (1 - u);
      const n = 6;
      for (let k = 0; k < n; k++) {
        const u0 = k / n;
        const u1 = (k + 1) / n;
        pushBeam(wires, xa + (xb - xa) * u0, sag(u0), zT, xa + (xb - xa) * u1, sag(u1), zT, 0.016);
        const xd = xa + (xb - xa) * u1;
        if (k < n - 1) pushBeam(wires, xd, CONTACT_H, zT, xd, sag(u1), zT, 0.007);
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
}

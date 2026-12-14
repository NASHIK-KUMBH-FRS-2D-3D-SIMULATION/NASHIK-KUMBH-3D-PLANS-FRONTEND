import * as THREE from 'three';
import { STATION_ID } from '../../../data/station.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LCS, MAIN_LINES_Y, OHE_LINES, X_LIMITS } from '../../../data/frame.js';
import { CONTACT_WIRE_HEIGHT_M } from '../../../data/structures.js';
import { decks } from '../../../data/fobs.js';
import { PARCEL_BUFFER_X, PARCEL_SIDING, YARD_LINKS, YARD_TRACKS } from '../../../data/site.js';
import { addBox, RL, toXZ } from './helpers3d.js';

/** Vertical layout of the permanent way (m above ground); rail top is the model's rail level. */
export const RAIL_TOP = RL;
export const SLEEPER_TOP = RL - 0.16;
export const BALLAST_TOP = RL - 0.18;

/**
 * Broad gauge 1676 mm measured between the running (inner) faces of the rail heads
 * (IRSOD BG 2022). Rail centres therefore sit half a head width (36 mm) further out.
 */
export const GAUGE = 1.676;
export const RAIL_OFFSET = GAUGE / 2 + 0.036;

/** Contact wire above rail level (IRSOD BG 2022 Ch V-A item 2(ii) / item 5; VERIFIED). */
export const CONTACT_H = RL + CONTACT_WIRE_HEIGHT_M;
/** Catenary (messenger) height — system height 0.85 m: ENGINEERING REFERENCE REQUIRED – NOT VERIFIED. */
const MESSENGER_H = CONTACT_H + 0.85;
const MAST_H = 7.6;

/**
 * Ballast bed cross-section (metres), as laid on Indian Railways broad gauge: crib ballast filled up
 * to the sleeper tops, the shoulder heaped to sleeper level and carried ≈ 0.5 m beyond the sleeper
 * ends, then a long sloping toe out to a wide base.
 */
function ballastShape() {
  const s = new THREE.Shape();
  const half = [
    [2.55, -0.02],
    [1.95, BALLAST_TOP - 0.01],
    [1.62, SLEEPER_TOP + 0.012],
    [1.42, SLEEPER_TOP + 0.004],
    [1.36, BALLAST_TOP + 0.012],
  ];
  s.moveTo(-half[0][0], half[0][1]);
  for (const [x, y] of half) s.lineTo(x, y);
  for (const [x, y] of [...half].reverse()) s.lineTo(-x, y);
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
 * electrification (twin-channel battened masts, OHE plates, cantilevers, catenary, droppers).
 */
export function buildTracks({ groups, materials }) {
  const ballastTex = materials.trackTexture(materials.tex.ballast().clone());
  ballastTex.needsUpdate = true;
  // One repeat ≈ 2 m, so the drawn stones are real 40–65 mm track ballast, not grit
  ballastTex.repeat.set(0.5, 0.5);
  const ballastMat = materials.standard(0xffffff, { map: ballastTex, bumpMap: ballastTex, bumpScale: 0.32, roughness: 0.96 });
  const railMat = materials.standard(0x8a8f96, { metalness: 0.85, roughness: 0.36 });
  const sleeperMat = materials.standard(0xc2beb6, { roughness: 0.88 });
  const clipMat = materials.standard(0x2d333b, { metalness: 0.7, roughness: 0.5 });
  const steelMat = materials.standard(0xa9b2bc, { metalness: 0.72, roughness: 0.38 });
  const clampMat = materials.standard(0x6b7280, { metalness: 0.75, roughness: 0.42 });
  const wireMat = materials.standard(0x7c5028, { metalness: 0.65, roughness: 0.45 });
  const footMat = materials.standard(0xb8b3aa, { roughness: 0.95 });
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

  for (const y of MAIN_LINES_Y) track([[X_LIMITS[0], y], [X_LIMITS[1], y]]);
  // Railway formation: compacted light-brown earth and fines along the whole main-line corridor
  // (under the platforms too), so no bare ground shows between platform walls and ballast toes
  {
    const zs = MAIN_LINES_Y.map((y) => toXZ(0, y)[1]);
    const z0 = Math.min(...zs) - 3.4;
    const z1 = Math.max(...zs) + 3.4;
    const len = X_LIMITS[1] - X_LIMITS[0] + 1.2;
    const formTex = materials.trackTexture(materials.tex.gravel().clone());
    formTex.needsUpdate = true;
    formTex.repeat.set(len / 2, (z1 - z0) / 2);
    const formation = new THREE.Mesh(new THREE.BoxGeometry(len, 0.016, z1 - z0), materials.standard(0xd9ccb6, { map: formTex, roughness: 0.97 }));
    formation.position.set((X_LIMITS[0] + X_LIMITS[1]) / 2, 0.008, (z0 + z1) / 2);
    formation.receiveShadow = true;
    groups.ground.add(formation);
  }
  // Continuous inter-track aggregate bed between closely paired parallel main lines
  const sortedMain = [...MAIN_LINES_Y].sort((a, b) => a - b);
  for (let i = 1; i < sortedMain.length; i++) {
    const [, za] = toXZ(0, sortedMain[i - 1]);
    const [, zb] = toXZ(0, sortedMain[i]);
    const gap = zb - za;
    if (gap > 2.5 && gap < 6.0) {
      const len = X_LIMITS[1] - X_LIMITS[0] + 1.2;
      const w = gap - 2.6;
      const cx = (X_LIMITS[0] + X_LIMITS[1]) / 2;
      const cz = (za + zb) / 2;
      const apron = new THREE.BoxGeometry(len, 0.11, w);
      const uv = apron.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * len, uv.getY(k) * w);
      apron.translate(cx, 0.035, cz);
      bedGeos.push(apron);
    }
  }

  // Yard tracks and their turnouts (OSM positions), buffer stops at the dead ends. Nashik Road
  // has no such buffer stops at its stabling lines, goods line, yards or parcel siding (station
  // team, 14-12-2026), so none are drawn there
  const stops = STATION_ID !== 'nashik';
  for (const t of YARD_TRACKS) {
    track([[t.x0, t.y], [t.x1, t.y]]);
    if (stops && t.stop0) addBox(t.x0 - 3, t.y - 4, t.x0, t.y + 4, 0, 1.2, red, groups.rail);
    if (stops && t.stop1) addBox(t.x1, t.y - 4, t.x1 + 3, t.y + 4, 0, 1.2, red, groups.rail);
  }
  for (const l of YARD_LINKS) track(l.pts);
  // Parcel siding with its buffer stop at the parcel office end (Nashik Road)
  if (PARCEL_SIDING.length) {
    const yb = PARCEL_SIDING[0][1];
    track(PARCEL_SIDING);
    if (stops) addBox(PARCEL_BUFFER_X - 1, yb - 4, PARCEL_BUFFER_X + 2, yb + 4, 0, 1.2, red, groups.rail);
  }

  // Normalize attributes before merging ExtrudeGeometry + BoxGeometry
  const normBeds = bedGeos.map((g) => (g.index ? g.toNonIndexed() : g));
  const beds = new THREE.Mesh(mergeGeometries(normBeds, false), ballastMat);
  beds.receiveShadow = true;
  const railsMesh = new THREE.Mesh(mergeGeometries(railGeos, false), railMat);
  groups.rail.add(beds, railsMesh);
  [...bedGeos, ...normBeds, ...railGeos].forEach((g) => g.dispose());

  // Pre-stressed concrete sleepers, bedded neatly into the aggregate, plus Pandrol-style fastening clips
  const sleeperIM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.25, 0.2, 2.75), sleeperMat, sleepers.length);
  const clipGeo = mergeGeometries([
    new THREE.BoxGeometry(0.22, 0.035, 0.24).translate(0, 0.11, -RAIL_OFFSET),
    new THREE.BoxGeometry(0.22, 0.035, 0.24).translate(0, 0.11, RAIL_OFFSET),
  ]);
  const clipIM = new THREE.InstancedMesh(clipGeo, clipMat, sleepers.length);
  const dummy = new THREE.Object3D();
  sleepers.forEach(([x, z, a], i) => {
    dummy.position.set(x, SLEEPER_TOP - 0.1, z);
    dummy.rotation.set(0, -a, 0);
    dummy.updateMatrix();
    sleeperIM.setMatrixAt(i, dummy.matrix);
    clipIM.setMatrixAt(i, dummy.matrix);
  });
  sleeperIM.receiveShadow = true;
  groups.rail.add(sleeperIM, clipIM);

  // ---- 25 kV overhead equipment on the main lines (twin-channel battened masts, Image 1) ----
  const clear = (x) =>
    decks.every((d) => Math.abs(x - d) > 10) && LCS.every((l) => Math.abs(x - l.x) > 9);
  const spanXs = [];
  for (let x = X_LIMITS[0] + 30; x <= X_LIMITS[1] - 20; x += 54) if (clear(x)) spanXs.push(x);

  const footGeo = new THREE.BoxGeometry(0.9, 0.52, 0.9);
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const masts = [];
  const feet = [];
  const clamps = [];
  const arms = [];
  const wires = [];
  const ohePlates = [];

  const pushBox = (list, cx, cy, cz, sx, sy, sz) => {
    dummy.quaternion.identity();
    dummy.position.set(cx, cy, cz);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    list.push(dummy.matrix.clone());
  };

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
    const xs = spanXs.filter((x) => x >= line.x0 && x <= line.x1);
    const zT = line.y * 0.4;
    const zM = line.mastY * 0.4;
    const s = Math.sign(zT - zM); // from the mast towards the track
    xs.forEach((x, i) => {
      const st = (i % 2 ? 1 : -1) * STAGGER;

      // Twin-channel battened OHE mast: two parallel steel uprights with regular horizontal
      // rectangular batten plates (ladder openings) and gusseted base plate on concrete plinth
      for (const dx of [-0.17, 0.17]) {
        pushBox(masts, x + dx, (0.52 + MAST_H) / 2, zM, 0.095, MAST_H - 0.52, 0.24);
      }
      // Horizontal rectangular batten plates on both front & back faces (clean rectangular windows)
      for (let h = 0.85; h <= MAST_H - 0.25; h += 0.56) {
        for (const dz of [-0.105, 0.105]) {
          pushBox(masts, x, h, zM + dz, 0.44, 0.16, 0.035);
        }
      }
      // Top cap plate and gusseted steel base plate at foot
      pushBox(masts, x, MAST_H + 0.03, zM, 0.48, 0.06, 0.30);
      pushBox(clamps, x, 0.54, zM, 0.62, 0.05, 0.56);
      for (const dx of [-0.24, 0.24]) pushBox(clamps, x + dx, 0.68, zM, 0.05, 0.28, 0.42);

      // Concrete foundation plinth
      dummy.scale.set(1, 1, 1);
      dummy.quaternion.identity();
      dummy.position.set(x, 0.26, zM);
      dummy.updateMatrix();
      feet.push(dummy.matrix.clone());

      // Yellow OHE number plate around the mast at y = 2.95 m
      dummy.position.set(x, 2.95, zM);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      ohePlates.push(dummy.matrix.clone());

      // Mast clamp brackets on the track-side face
      const yUpper = MESSENGER_H + 0.36;
      const yLower = CONTACT_H + 0.18;
      pushBox(clamps, x, yUpper, zM + s * 0.15, 0.46, 0.16, 0.14);
      pushBox(clamps, x, yLower, zM + s * 0.15, 0.46, 0.18, 0.14);

      // Cantilever assembly matching Image 1:
      // 1) Upper horizontal stay arm: stub -> ribbed insulator -> galvanized stay tube
      const zInsEnd = zM + s * 1.05;
      const yStayOut = MESSENGER_H + 0.16;
      const zOut = zT + s * 0.32;
      pushBeam(arms, x, yUpper, zM + s * 0.18, x, yUpper, zM + s * 0.30, 0.055);
      pushBeam(insulators, x, yUpper, zM + s * 0.30, x, yUpper - 0.01, zInsEnd, 1);
      pushBeam(arms, x, yUpper - 0.01, zInsEnd, x, yStayOut, zOut, 0.052);

      // 2) Lower inclined bracket boom: stub -> angled ribbed insulator -> inclined boom tube
      const boomEndY = yStayOut;
      const boomEndZ = zOut;
      const boomStartY = yLower;
      const boomStartZ = zM + s * 0.18;
      const lerpBoom = (u) => [
        boomStartY + (boomEndY - boomStartY) * u,
        boomStartZ + (boomEndZ - boomStartZ) * u,
      ];
      const [yBoom0, zBoom0] = lerpBoom(0.04);
      const [yBoom1, zBoom1] = lerpBoom(0.24);
      pushBeam(arms, x, boomStartY, boomStartZ, x, yBoom0, zBoom0, 0.06);
      pushBeam(insulators, x, yBoom0, zBoom0, x, yBoom1, zBoom1, 1);
      pushBeam(arms, x, yBoom1, zBoom1, x, boomEndY, boomEndZ, 0.062);

      // 3) Register arm, diagonal dropper tie, steady arm and messenger support
      const regZ = zT - s * 0.72;
      const regY = CONTACT_H + 0.14;
      const [yMid, zMid] = lerpBoom(0.62);
      pushBeam(arms, x, yMid, zMid, x, regY, regZ, 0.036);
      pushBeam(arms, x, yUpper - 0.06, zM + s * 1.65, x, yMid, zMid, 0.032);
      pushBeam(arms, x, regY, regZ, x, CONTACT_H + 0.02, zT + st, 0.026); // steady arm to contact wire
      pushBeam(arms, x, yStayOut, zOut, x, MESSENGER_H, zT, 0.03); // messenger clamp
    });

    // Contact wire (straight) and messenger (sagging between masts) with droppers
    for (let i = 1; i < xs.length; i++) {
      const xa = xs[i - 1];
      const xb = xs[i];
      const sa = (i - 1) % 2 ? STAGGER : -STAGGER;
      pushBeam(wires, xa, CONTACT_H, zT + sa, xb, CONTACT_H, zT - sa, 0.015);
      // Earth wire along the mast tops, on the field side
      pushBeam(wires, xa, MAST_H - 0.15, zM - s * 0.18, xb, MAST_H - 0.15, zM - s * 0.18, 0.012);
      const sag = (u) => MESSENGER_H - 0.45 * 4 * u * (1 - u);
      const n = 6;
      for (let k = 0; k < n; k++) {
        const u0 = k / n;
        const u1 = (k + 1) / n;
        pushBeam(wires, xa + (xb - xa) * u0, sag(u0), zT, xa + (xb - xa) * u1, sag(u1), zT, 0.016);
        const xd = xa + (xb - xa) * u1;
        const zc = zT + sa - 2 * sa * u1;
        if (k < n - 1) pushBeam(wires, xd, CONTACT_H, zc, xd, sag(u1), zT, 0.008);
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
  inst(unit, clampMat, clamps, false);
  inst(footGeo, footMat, feet, false);
  inst(unit, steelMat, arms, false);
  inst(unit, wireMat, wires, false);

  // Yellow OHE 1024 mast identification plates
  if (ohePlates.length) {
    const oheTex = materials.canvasTexture(128, 128, (g, w, h) => {
      g.fillStyle = '#f5c400';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#111827';
      g.lineWidth = 4;
      g.strokeRect(2, 2, w - 4, h - 4);
      g.fillStyle = '#111827';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = 'bold 36px sans-serif';
      g.fillText('OHE', w / 2, 42);
      g.font = 'bold 40px sans-serif';
      g.fillText('1024', w / 2, 90);
    });
    const plateMat = materials.standard(0xffffff, { map: oheTex, roughness: 0.55 });
    inst(new THREE.BoxGeometry(0.46, 0.52, 0.28), plateMat, ohePlates, false);
  }

  // Brown porcelain ribbed insulators: 8 sheds + end clevis collars, unit length along x
  const insGeo = mergeGeometries([
    new THREE.CylinderGeometry(0.038, 0.038, 1, 8).rotateZ(Math.PI / 2),
    ...[-0.45, 0.45].map((u) => new THREE.CylinderGeometry(0.055, 0.055, 0.08, 8).rotateZ(Math.PI / 2).translate(u, 0, 0)),
    ...[-0.36, -0.26, -0.16, -0.06, 0.06, 0.16, 0.26, 0.36].map((u) =>
      new THREE.CylinderGeometry(0.102, 0.092, 0.032, 12).rotateZ(Math.PI / 2).translate(u, 0, 0)
    ),
  ]);
  inst(insGeo, materials.standard(0x5c3622, { roughness: 0.32 }), insulators, false);
}

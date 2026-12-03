import * as THREE from 'three';
import { cy } from '../../../data/frame.js';
import { FOBS } from '../../../data/fobs.js';
import { addBox, addMesh, addSlope, baseAt, DT, PH, ZS } from './helpers3d.js';

/**
 * Builds the 5 Indian Railways FOBs: concrete decks, steel railings, solid roof sheets,
 * round columns, glass lifts with moving cars, standard staircases (also used where the survey
 * records a ramp or slope) and escalators with moving treads.
 */
export function buildFobs({ groups, materials, labels }) {
  // Palette after Indian Railways FOBs: maroon girders and piers, pale walking surface, white
  // lattice parapets, blue steel roof frame over light sheets
  const deckMat = materials.standard(0xdce8e2, { roughness: 0.9 });
  const girderMat = materials.standard(0x8a3b2e, { roughness: 0.7, metalness: 0.2 });
  const frameMat = materials.standard(0x2f5d8a, { metalness: 0.5, roughness: 0.45 });
  const roofSheetMat = materials.standard(0xa9c8e6, {
    roughness: 0.5,
    metalness: 0.4,
  });
  const railFMat = materials.standard(0xe9edf0, { metalness: 0.4, roughness: 0.45 });
  const colMat = materials.standard(0x8a3b2e, { metalness: 0.2, roughness: 0.65 });
  const glassMat = materials.trackMaterial(
    new THREE.MeshStandardMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.45,
      roughness: 0.1,
      metalness: 0.1,
    })
  );
  const liftGlassMat = materials.trackMaterial(
    new THREE.MeshStandardMaterial({ color: 0x7fb8d6, transparent: true, opacity: 0.55, roughness: 0.08, metalness: 0.3 })
  );
  const liftHeadMat = materials.standard(0xb4573f, { roughness: 0.7 });
  const stepMat = materials.standard(0xe5e7eb);
  const stairSlabMat = materials.standard(0x94a3b8);
  const escMat = materials.standard(0x334155, { metalness: 0.4, roughness: 0.4 });
  const carMat = materials.standard(0xcbd5e1, { metalness: 0.5 });

  const footH = (b, x, y) => (b === 'END' ? 0 : baseAt(x, y));

  /** @type {THREE.Mesh[]} */
  const lifts = [];
  /** @type {Array<{ pts: [number, number, number][], col: number, n: number, back: number }>} */
  const journeys = [];

  /**
   * Standard staircase from the deck edge `xs` running `Lx` metres along track down to `fh`,
   * across plan band [a0, a1]: instanced concrete steps, waist slab and two handrails.
   */
  const buildStair = (g, xs, Lx, a0, a1, fh) => {
    const n = Math.round(Math.abs(Lx) / 0.6);
    const im = new THREE.InstancedMesh(
      new THREE.BoxGeometry(Math.abs(Lx) / n + 0.02, 0.18, (a1 - a0) * ZS),
      stepMat,
      n
    );
    const dummy = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      const xx = xs + (Lx * (i + 0.5)) / n;
      const h = DT - ((DT - fh) * (i + 0.5)) / n;
      dummy.position.set(xx, h - 0.09, ((a0 + a1) / 2) * ZS);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    }
    im.castShadow = true;
    im.receiveShadow = true;
    g.add(im);

    addSlope(xs, xs + Lx, DT - 0.2, fh, a0, a1, 0.25, stairSlabMat, g);
    for (const yy of [a0 + 0.2, a1 - 0.2]) {
      addSlope(xs, xs + Lx, DT + 1, fh + 1, yy - 0.15, yy + 0.15, 0.07, railFMat, g);
    }
    return {
      yc: (a0 + a1) / 2,
      up: [
        [xs + Lx, (a0 + a1) / 2, fh],
        [xs, (a0 + a1) / 2, DT],
      ],
    };
  };

  /** Moving escalator treads, animated every frame. @type {Array<{ im: THREE.InstancedMesh, xa: number, xb: number, ha: number, hb: number, z: number, n: number, dir: number }>} */
  const escalators = [];
  const escStepGeo = new THREE.BoxGeometry(0.42, 0.12, 1);
  const escStepMat = materials.standard(0xd1d5db, { metalness: 0.6, roughness: 0.35 });
  const escEdgeMat = materials.standard(0xfacc15, { roughness: 0.6 });

  /** Thin steel members for the lattice parapets, one instanced mesh for all FOBs. */
  const lattice = [];
  const ld = new THREE.Object3D();
  const latticeBeam = (ax, ay, az, bx, by, bz, t) => {
    const a = new THREE.Vector3(ax, ay, az);
    const b = new THREE.Vector3(bx, by, bz);
    ld.position.copy(a).add(b).multiplyScalar(0.5);
    ld.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), b.clone().sub(a).normalize());
    ld.scale.set(a.distanceTo(b), t, t);
    ld.updateMatrix();
    lattice.push(ld.matrix.clone());
  };

  for (const f of FOBS) {
    const g = new THREE.Group();
    groups.fob.add(g);
    const x0 = f.x - 4;
    const x1 = f.x + 4;
    const ends = [];

    addBox(x0, f.top, x1, f.bot, DT - 0.7, DT - 0.06, girderMat, g);
    addBox(x0, f.top, x1, f.bot, DT - 0.06, DT, deckMat, g);
    addBox(x0 - 0.4, f.top, x1 + 0.4, f.bot, DT + 3.3, DT + 3.4, roofSheetMat, g, false);
    // Blue roof frame: edge beams along the bridge and cross rafters on top of the sheets
    for (const x of [x0 - 0.3, x1 + 0.3]) addBox(x - 0.12, f.top, x + 0.12, f.bot, DT + 3.25, DT + 3.62, frameMat, g, false);
    for (let y = f.top; y <= f.bot; y += 15) addBox(x0 - 0.4, y - 0.3, x1 + 0.4, y + 0.3, DT + 3.4, DT + 3.56, frameMat, g, false);

    // Lattice parapet as on Indian Railways FOBs: kick plate, top and mid rails, posts and diagonals
    for (const x of [x0 + 0.15, x1 - 0.15]) {
      addBox(x - 0.06, f.top, x + 0.06, f.bot, DT, DT + 0.15, railFMat, g, false);
      const z0 = f.top * ZS;
      const z1 = f.bot * ZS;
      latticeBeam(x, DT + 1.1, z0, x, DT + 1.1, z1, 0.09);
      latticeBeam(x, DT + 0.6, z0, x, DT + 0.6, z1, 0.05);
      const n = Math.max(1, Math.round((z1 - z0) / 1.2));
      for (let k = 0; k <= n; k++) {
        const z = z0 + ((z1 - z0) * k) / n;
        latticeBeam(x, DT + 0.15, z, x, DT + 1.1, z, 0.05);
        if (k < n) {
          const zn = z0 + ((z1 - z0) * (k + 1)) / n;
          latticeBeam(x, DT + 0.15, z, x, DT + 0.6, zn, 0.03);
          latticeBeam(x, DT + 0.6, z, x, DT + 1.1, zn, 0.03);
        }
      }
    }
    for (let y = f.top; y <= f.bot; y += 12) {
      for (const x of [x0 + 0.2, x1 - 0.2]) {
        addBox(x - 0.07, y - 0.2, x + 0.07, y + 0.2, DT, DT + 3.3, frameMat, g, false);
      }
    }

    const colYs = [f.top + 2, f.bot - 2, 102, 170, 238, 30, 60, 290].filter(
      (y) => y >= f.top && y <= f.bot && !(y > 106 && y < 138) && !(y > 202 && y < 234)
    );
    for (const y of colYs) {
      for (const x of [x0 + 0.6, x1 - 0.6]) {
        const b = baseAt(x, y);
        addMesh(new THREE.CylinderGeometry(0.35, 0.35, DT - 0.7 - b, 10), colMat, x, b + (DT - 0.7 - b) / 2, y * ZS, g);
      }
    }

    for (const c of f.connectors) {
      if (c.kind === 'framp') {
        // Shown as a standard railway staircase (survey records a folded ramp here)
        const [a0, a1] = [cy(c.band) - 4, cy(c.band) + 4];
        const Lx = c.side * 24;
        const xs = c.side > 0 ? x1 : x0;
        ends.push(buildStair(g, xs, Lx, a0, a1, footH(c.band, xs + Lx, (a0 + a1) / 2)));
      }

      if (c.kind === 'lift') {
        const center = cy(c.band);
        const lx = c.side > 0 ? x1 : x0 - 8;
        const bl = baseAt(lx + 4, center);
        // Lift tower: maroon steel frame, glazed shaft, solid machine room with a capping roof
        addBox(lx + 0.15, center - 3.9, lx + 7.85, center + 3.9, bl, DT + 3.3, liftGlassMat, g, false);
        for (const [x, y] of [
          [lx, center - 4],
          [lx + 8, center - 4],
          [lx, center + 4],
          [lx + 8, center + 4],
        ]) {
          addBox(x - 0.18, y - 0.45, x + 0.18, y + 0.45, bl, DT + 4.4, colMat, g);
        }
        for (let h = bl + 3; h < DT + 3; h += 3) addBox(lx, center - 4, lx + 8, center + 4, h, h + 0.18, colMat, g, false);
        addBox(lx, center - 4, lx + 8, center + 4, DT + 3.3, DT + 4.4, liftHeadMat, g);
        addBox(lx - 0.3, center - 4.75, lx + 8.3, center + 4.75, DT + 4.4, DT + 4.6, colMat, g);
        const car = addBox(lx + 1, center - 3, lx + 7, center + 3, bl, bl + 2.6, carMat, g);
        car.userData.lift = { lo: bl, hi: DT, ph: lifts.length * 1.7 };
        lifts.push(car);
        labels.add('Lift', lx + 4, center, DT + 5.6, 'lk', f.id, g);
      }

      if (c.kind === 'esc') {
        // Escalator: dark truss, glass balustrades, yellow comb plates and moving steel treads
        addSlope(x1, x1 + 28, DT - 0.35, PH - 0.25, c.y0, c.y1, 0.6, escMat, g);
        for (const yy of [c.y0, c.y1]) {
          addSlope(x1, x1 + 28, DT + 0.9, PH + 0.9, yy - 0.2, yy + 0.2, 1.0, glassMat, g);
          addSlope(x1, x1 + 28, DT + 1.05, PH + 1.05, yy - 0.12, yy + 0.12, 0.08, escMat, g);
        }
        const zc = ((c.y0 + c.y1) / 2) * ZS;
        const width = (c.y1 - c.y0) * ZS - 0.7;
        addBox(x1 - 1.2, c.y0 + 0.6, x1, c.y1 - 0.6, DT - 0.05, DT + 0.02, escEdgeMat, g, false);
        addBox(x1 + 28, c.y0 + 0.6, x1 + 29.2, c.y1 - 0.6, PH - 0.05, PH + 0.02, escEdgeMat, g, false);
        const nSteps = 64;
        const im = new THREE.InstancedMesh(escStepGeo, escStepMat, nSteps);
        g.add(im);
        escalators.push({ im, xa: x1, xb: x1 + 28, ha: DT, hb: PH, z: zc, w: width, n: nSteps, dir: escalators.length % 2 ? 1 : -1 });
        labels.add('Escalator', x1 + 14, (c.y0 + c.y1) / 2, (DT + PH) / 2 + 2.4, 'lk', f.id, g);
        ends.push({
          yc: (c.y0 + c.y1) / 2,
          up: [
            [x1 + 28, (c.y0 + c.y1) / 2, PH],
            [x1, (c.y0 + c.y1) / 2, DT],
          ],
        });
      }

      if (c.kind === 'stair') {
        const [a0, a1] = c.y0 != null ? [c.y0, c.y1] : [cy(c.band) - 4, cy(c.band) + 4];
        const Lx = c.side * (c.length || (c.side > 0 ? 20 : 24));
        const xs = c.side > 0 ? x1 : x0;
        ends.push(buildStair(g, xs, Lx, a0, a1, footH(c.band, xs + Lx, (a0 + a1) / 2)));
      }

      if (c.kind === 'slope') {
        // Shown as a standard staircase down to the PF-4 back road (survey records a slope)
        ends.push(buildStair(g, x0, -24, 28, 36, 0));
      }
    }

    labels.add(f.id.replace('FOB', 'FOB-'), f.x, f.top, DT + 5.2, 'lf', f.id, g);

    ends.sort((a, b) => a.yc - b.yc);
    for (let i = 1; i < ends.length; i++) {
      const A = ends[i - 1];
      const B = ends[i];
      journeys.push({
        pts: [...A.up, [f.x, A.yc, DT], [f.x, B.yc, DT], ...B.up.slice().reverse()],
        col: 0x7c3aed,
        n: 1,
        back: 1,
      });
    }
    if (f.id === 'FOB1' || f.id === 'FOB4') {
      journeys.push({
        pts: [
          [f.x, f.top + 4, DT],
          [f.x, f.bot - 4, DT],
        ],
        col: 0x7c3aed,
        n: 2,
        back: 1,
      });
    }
  }

  const latticeIM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), railFMat, lattice.length);
  lattice.forEach((m, i) => latticeIM.setMatrixAt(i, m));
  groups.fob.add(latticeIM);

  const dummy = new THREE.Object3D();
  /** Advance escalator treads (one tread every 0.45 m along the incline). */
  const update = (elapsed) => {
    for (const e of escalators) {
      const L = Math.hypot(e.xb - e.xa, e.ha - e.hb);
      const ang = Math.atan2(e.hb - e.ha, e.xb - e.xa);
      const shift = ((elapsed * 0.5 * e.dir) % (L / e.n) + L / e.n) % (L / e.n);
      for (let i = 0; i < e.n; i++) {
        const t = ((i * L) / e.n + shift) / L;
        dummy.position.set(e.xa + (e.xb - e.xa) * t, e.ha + (e.hb - e.ha) * t + 0.02, e.z);
        dummy.rotation.set(0, 0, ang);
        dummy.scale.set(1, 1, e.w);
        dummy.updateMatrix();
        e.im.setMatrixAt(i, dummy.matrix);
      }
      e.im.instanceMatrix.needsUpdate = true;
    }
  };
  update(0);

  return { lifts, journeys, update };
}

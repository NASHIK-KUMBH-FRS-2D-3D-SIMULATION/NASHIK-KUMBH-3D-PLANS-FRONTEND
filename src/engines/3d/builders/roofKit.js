import * as THREE from 'three';
import { addBox, ZS } from './helpers3d.js';

/**
 * Roof parts shared by the platform shelters and the goods sheds, for the butterfly (V-shaped)
 * profile of `roofProfile` (helpers3d): valley on the column line, wings rising outward to the
 * edges with curved fascia eave brackets.
 *  - cover: profiled-sheet planes (soft muted pale slate-blue-grey top, light galvanized silver-grey
 *    underside), ridge/eave gutters, gable ends;
 *  - steelwork: tapered butterfly cantilever lattice trusses (deeper at the central column gusset,
 *    tapering towards the outer eaves), curved eave fascia brackets, central lattice spine girder,
 *    and open-web longitudinal lattice purlin trusses running down each wing.
 * Member sizes and spacing: ENGINEERING REFERENCE REQUIRED – NOT VERIFIED.
 */

/** Depth of the tapered V-truss at the central valley (m) and at the outer wing tip (m). */
export const TRUSS_D_CENTER = 0.88;
export const TRUSS_D_EDGE = 0.46;
export const TRUSS_D = 0.6;

/** Tapered truss depth at world z for profile `pr`. */
export function trussDepthAt(pr, z) {
  const half = Math.max(1e-3, Math.max(Math.abs(pr.zp0 - pr.zc), Math.abs(pr.zp1 - pr.zc)));
  const t = Math.min(1, Math.abs(z - pr.zc) / half);
  return TRUSS_D_CENTER + (TRUSS_D_EDGE - TRUSS_D_CENTER) * t;
}

/** Levels under the valley: the spine girder's top / bottom (columns stop at the bottom). */
export function spineLevels(pr) {
  const top = pr.valley - 0.08 - TRUSS_D_CENTER;
  return { top, bottom: top - 0.52 };
}

/** Height under the roof steel at world z (for hanging lights, cameras and signs). */
export function underSteel(pr, z) {
  return Math.abs(z - pr.zc) < 1.3 ? spineLevels(pr).bottom : pr.underside(z) - 0.08 - trussDepthAt(pr, z);
}

/**
 * Roof covering over x0…x1 for profile `pr`.
 * @param {{ x0: number, x1: number, pr: ReturnType<import('./helpers3d.js').roofProfile>, group: THREE.Object3D,
 *   mats: { sheet: THREE.Material, underSheet?: THREE.Material, gable: THREE.Material, trim: THREE.Material, gutter: THREE.Material } }} o
 */
export function buildRoofCover({ x0, x1, pr, group, mats }) {
  const len = x1 - x0;
  const cx = (x0 + x1) / 2;
  const legs = pr.pts.slice(1).map((b, i) => [pr.pts[i], b]);
  const sheetMat = mats.underSheet
    ? [mats.sheet, mats.sheet, mats.sheet, mats.underSheet, mats.sheet, mats.sheet]
    : mats.sheet;
  for (const [[za, ya], [zb, yb]] of legs) {
    const L = Math.hypot(zb - za, yb - ya);
    const ang = -Math.atan2(yb - ya, zb - za);
    // Sheet plane, ribs running down the slope (underside light galvanized silver-grey)
    const geo = new THREE.BoxGeometry(len, 0.045, L + 0.12);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (len / 0.9), uv.getY(i));
    const m = new THREE.Mesh(geo, sheetMat);
    m.position.set(cx, (ya + yb) / 2 + 0.04, (za + zb) / 2);
    m.rotation.x = ang;
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    // Barge boards along this leg at both gable ends
    for (const x of [x0 - 0.04, x1 + 0.04]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, L + 0.1), mats.trim);
      b.position.set(x, (ya + yb) / 2 + 0.03, (za + zb) / 2);
      b.rotation.x = ang;
      group.add(b);
    }
  }
  const v = pr.shape === 'v';
  // Valley gutter on the column line (the V drains to it); M roofs: peak caps and eave gutters,
  // V roofs: a fascia board along each high outer edge
  addBox(x0, pr.zc / ZS - 0.25 / ZS, x1, pr.zc / ZS + 0.25 / ZS, pr.valley - 0.14, pr.valley + 0.04, mats.gutter, group, false);
  if (v) {
    for (const [z, s] of [
      [pr.z0, -1],
      [pr.z1, 1],
    ]) {
      addBox(x0 - 0.04, z / ZS + (s * 0.02) / ZS, x1 + 0.04, z / ZS + (s * 0.08) / ZS, pr.eave - 0.22, pr.eave + 0.1, mats.trim, group, false);
    }
  } else {
    for (const z of [pr.zp0, pr.zp1]) addBox(x0, z / ZS - 0.2 / ZS, x1, z / ZS + 0.2 / ZS, pr.peak + 0.04, pr.peak + 0.13, mats.trim, group, false);
    for (const z of [pr.z0, pr.z1]) addBox(x0, z / ZS - 0.12 / ZS, x1, z / ZS + 0.12 / ZS, pr.eave - 0.12, pr.eave + 0.04, mats.gutter, group, false);
  }
  // Ends: a steel end tie just under the valley; M roofs also clad the gable above it (V shelters
  // stay open at the ends, as on platforms)
  const foot = pr.valley - 0.3;
  const shape = new THREE.Shape([...pr.pts.map(([z, y]) => new THREE.Vector2(z, y - 0.02)), new THREE.Vector2(pr.z1, foot), new THREE.Vector2(pr.z0, foot)]);
  for (const [x, dir] of [
    [x0, -1],
    [x1, 1],
  ]) {
    if (!v) {
      const gable = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateY(-Math.PI / 2), mats.gable);
      gable.position.x = x + dir * 0.02;
      gable.receiveShadow = true;
      group.add(gable);
    }
    addBox(x + dir * 0.03 - 0.05, pr.z0 / ZS, x + dir * 0.03 + 0.05, pr.z1 / ZS, foot - 0.18, foot + 0.02, mats.trim, group, false);
  }
}

/**
 * Tapered butterfly lattice girder bents & longitudinal open-web lattice purlin trusses over x0…x1.
 * @param {{ x0: number, x1: number, pr: any, start: number, spacing: number, colSpacing: number,
 *   beam: (ax: number, ay: number, az: number, bx: number, by: number, bz: number, t: number) => void,
 *   web: (ax: number, ay: number, az: number, bx: number, by: number, bz: number, t: number) => void }} o
 */
export function buildRoofSteel({ x0, x1, pr, start, spacing, colSpacing, beam, web }) {
  const u = (z) => pr.underside(z) - 0.08;
  const botAt = (z) => u(z) - trussDepthAt(pr, z);

  // Panel points along each leg (≈1.15 m), shared at the peaks and the valley
  const nodes = [pr.pts[0][0]];
  for (let i = 1; i < pr.pts.length; i++) {
    const za = pr.pts[i - 1][0];
    const zb = pr.pts[i][0];
    const n = Math.max(1, Math.round(Math.abs(zb - za) / 1.15));
    for (let k = 1; k <= n; k++) nodes.push(za + ((zb - za) * k) / n);
  }

  for (let x = x0 + start; x <= x1 - 2; x += spacing) {
    // Tapered V-wing cantilever truss chords (double-chord look via crisp 0.11m / 0.095m chords)
    for (let i = 1; i < nodes.length; i++) {
      const za = nodes[i - 1];
      const zb = nodes[i];
      beam(x, u(za), za, x, u(zb), zb, 0.105); // top chord
      beam(x, botAt(za), za, x, botAt(zb), zb, 0.095); // tapered bottom chord
      // Alternating Warren / Pratt diagonal web bracing
      if (i % 2 === 1) web(x, u(za), za, x, botAt(zb), zb, 0.048);
      else web(x, botAt(za), za, x, u(zb), zb, 0.048);
    }
    for (const z of nodes) web(x, u(z), z, x, botAt(z), z, 0.046); // verticals

    // Curved/angled fascia eave brackets at both outer wing tips (M roofs; V wings end at the fascia)
    for (const [ze, s] of pr.shape === 'v' ? [] : [
      [pr.z0, 1],
      [pr.z1, -1],
    ]) {
      const zi = ze + s * 0.48;
      const midY = u(ze) - 0.55;
      const bot = botAt(ze) - 0.65;
      beam(x, u(ze), ze, x, midY, ze - s * 0.08, 0.085);
      beam(x, midY, ze - s * 0.08, x, bot, ze + s * 0.14, 0.08);
      beam(x, bot, ze + s * 0.14, x, botAt(zi), zi, 0.075);
      web(x, botAt(ze), ze, x, bot, ze + s * 0.14, 0.042);
    }
  }

  // Central lattice spine girder under the valley along the column line
  const { top, bottom } = spineLevels(pr);
  const zc = pr.zc;
  beam(x0 + 2, top, zc, x1 - 2, top, zc, 0.13);
  beam(x0 + 2, bottom, zc, x1 - 2, bottom, zc, 0.13);
  for (let x = x0 + 2, k = 0; x < x1 - 3.5; x += 1.35, k++) {
    web(x, k % 2 ? top : bottom, zc, x + 1.35, k % 2 ? bottom : top, zc, 0.048);
  }

  // Open-web longitudinal lattice purlin trusses along each wing (Image 2 & Image 3)
  const wingLatticeZs = [
    zc + (pr.zp0 - zc) * 0.48,
    zc + (pr.zp0 - zc) * 0.88,
    zc + (pr.zp1 - zc) * 0.48,
    zc + (pr.zp1 - zc) * 0.88,
  ];
  for (const zl of wingLatticeZs) {
    const tY = u(zl) + 0.02;
    const bY = tY - 0.36;
    beam(x0 + 1, tY, zl, x1 - 1, tY, zl, 0.075);
    beam(x0 + 1, bY, zl, x1 - 1, bY, zl, 0.07);
    for (let x = x0 + 1, k = 0; x < x1 - 2.3; x += 1.2, k++) {
      web(x, k % 2 ? tY : bY, zl, x + 1.2, k % 2 ? bY : tY, zl, 0.036);
    }
  }

  // Knee braces & central V-head gusset collar from each column up to the spine / truss
  for (let x = x0 + start; x <= x1 - 3; x += colSpacing) {
    for (const dx of [-1.8, 1.8]) beam(x, bottom - 1.2, zc, x + dx, bottom, zc, 0.07);
    // Steel gusset plate at column head connecting V-wings
    for (const dz of [-0.45, 0, 0.45]) web(x, bottom - 0.15, zc + dz, x, u(zc + dz), zc + dz, 0.08);
  }

  // Secondary purlins at every top-chord node, end to end
  for (const z of nodes) beam(x0 - 0.2, u(z) + 0.04, z, x1 + 0.2, u(z) + 0.04, z, 0.058);

  // Roof-plane X-bracing in the two end bays, on each leg
  const last = x0 + start + spacing * Math.floor((x1 - 3 - x0 - start) / spacing) - spacing;
  for (const xa of [x0 + start, Math.max(x0 + start, last)]) {
    const xb = xa + spacing;
    if (xb > x1 - 2) continue;
    for (let i = 1; i < pr.pts.length; i++) {
      const za = pr.pts[i - 1][0];
      const zb = pr.pts[i][0];
      beam(xa, u(za) + 0.02, za, xb, u(zb) + 0.02, zb, 0.032);
      beam(xa, u(zb) + 0.02, zb, xb, u(za) + 0.02, za, 0.032);
    }
  }
}

import * as THREE from 'three';
import { addBox, ZS } from './helpers3d.js';

/**
 * Roof parts shared by the platform shelters and the goods sheds, for the M-shaped (butterfly)
 * profile of `roofProfile` (helpers3d): valley on the column line, peaks near the edges, short
 * turn-down to the eaves.
 *  - cover: profiled-sheet planes for each leg, maroon caps on the peaks, a valley gutter and
 *    eave gutters, gable ends closed in blue sheet with maroon barge boards along the profile;
 *  - steelwork: lattice girder bents of constant depth following the profile (top and bottom
 *    chords parallel to the roof, verticals and diagonal bracing), a short lattice drop at each
 *    edge, a lattice spine girder under the valley on the column line, purlins, end-bay bracing.
 * Member sizes and spacing: ENGINEERING REFERENCE REQUIRED – NOT VERIFIED.
 */

/** Depth of the lattice girders (m). */
export const TRUSS_D = 0.6;

/** Levels under the valley: the spine girder's top / bottom (columns stop at the bottom). */
export function spineLevels(pr) {
  const top = pr.valley - 0.08 - TRUSS_D - 0.05;
  return { top, bottom: top - 0.9 };
}

/** Height under the roof steel at world z (for hanging lights, cameras and signs). */
export function underSteel(pr, z) {
  return Math.abs(z - pr.zc) < 1.6 ? spineLevels(pr).bottom : pr.underside(z) - 0.08 - TRUSS_D;
}

/**
 * Roof covering over x0…x1 for profile `pr`.
 * @param {{ x0: number, x1: number, pr: ReturnType<import('./helpers3d.js').roofProfile>, group: THREE.Object3D,
 *   mats: { sheet: THREE.Material, gable: THREE.Material, trim: THREE.Material, gutter: THREE.Material } }} o
 */
export function buildRoofCover({ x0, x1, pr, group, mats }) {
  const len = x1 - x0;
  const cx = (x0 + x1) / 2;
  const legs = pr.pts.slice(1).map((b, i) => [pr.pts[i], b]);
  for (const [[za, ya], [zb, yb]] of legs) {
    const L = Math.hypot(zb - za, yb - ya);
    const ang = -Math.atan2(yb - ya, zb - za);
    // Sheet plane, ribs running down the slope
    const geo = new THREE.BoxGeometry(len, 0.045, L + 0.12);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (len / 0.9), uv.getY(i));
    const m = new THREE.Mesh(geo, mats.sheet);
    m.position.set(cx, (ya + yb) / 2 + 0.04, (za + zb) / 2);
    m.rotation.x = ang;
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    // Maroon barge boards along this leg at both gable ends
    for (const x of [x0 - 0.04, x1 + 0.04]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.3, L + 0.1), mats.trim);
      b.position.set(x, (ya + yb) / 2 + 0.03, (za + zb) / 2);
      b.rotation.x = ang;
      group.add(b);
    }
  }
  // Maroon caps on both peaks, the valley gutter and the eave gutters
  for (const z of [pr.zp0, pr.zp1]) addBox(x0, z / ZS - 0.22 / ZS, x1, z / ZS + 0.22 / ZS, pr.peak + 0.04, pr.peak + 0.15, mats.trim, group, false);
  addBox(x0, pr.zc / ZS - 0.25 / ZS, x1, pr.zc / ZS + 0.25 / ZS, pr.valley - 0.14, pr.valley + 0.04, mats.gutter, group, false);
  for (const z of [pr.z0, pr.z1]) addBox(x0, z / ZS - 0.12 / ZS, x1, z / ZS + 0.12 / ZS, pr.eave - 0.12, pr.eave + 0.04, mats.gutter, group, false);
  // Gable ends: blue sheet from the profile down to a maroon tie just under the valley
  const foot = pr.valley - 0.3;
  const shape = new THREE.Shape([...pr.pts.map(([z, y]) => new THREE.Vector2(z, y - 0.02)), new THREE.Vector2(pr.z1, foot), new THREE.Vector2(pr.z0, foot)]);
  for (const [x, dir] of [
    [x0, -1],
    [x1, 1],
  ]) {
    const gable = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateY(-Math.PI / 2), mats.gable);
    gable.position.x = x + dir * 0.02;
    gable.receiveShadow = true;
    group.add(gable);
    addBox(x + dir * 0.03 - 0.05, pr.z0 / ZS, x + dir * 0.03 + 0.05, pr.z1 / ZS, foot - 0.22, foot + 0.02, mats.trim, group, false);
  }
}

/**
 * Lattice girder bents for the roof over x0…x1, every `spacing` m from `start`.
 * @param {{ x0: number, x1: number, pr: any, start: number, spacing: number, colSpacing: number,
 *   beam: (ax: number, ay: number, az: number, bx: number, by: number, bz: number, t: number) => void,
 *   web: (ax: number, ay: number, az: number, bx: number, by: number, bz: number, t: number) => void }} o
 */
export function buildRoofSteel({ x0, x1, pr, start, spacing, colSpacing, beam, web }) {
  const u = (z) => pr.underside(z) - 0.08;
  const D = TRUSS_D;
  // Panel points along each leg (≈1.2 m), shared at the peaks and the valley
  const nodes = [pr.pts[0][0]];
  for (let i = 1; i < pr.pts.length; i++) {
    const za = pr.pts[i - 1][0];
    const zb = pr.pts[i][0];
    const n = Math.max(1, Math.round(Math.abs(zb - za) / 1.2));
    for (let k = 1; k <= n; k++) nodes.push(za + ((zb - za) * k) / n);
  }
  for (let x = x0 + start; x <= x1 - 2; x += spacing) {
    for (let i = 1; i < nodes.length; i++) {
      const za = nodes[i - 1];
      const zb = nodes[i];
      beam(x, u(za), za, x, u(zb), zb, 0.11); // top chord
      beam(x, u(za) - D, za, x, u(zb) - D, zb, 0.1); // bottom chord (parallel)
      web(x, u(za), za, x, u(zb) - D, zb, 0.05); // diagonal bracing, one hand, as drawn
    }
    for (const z of nodes) web(x, u(z), z, x, u(z) - D, z, 0.05); // verticals
    // Short lattice drop at each edge
    for (const [ze, s] of [
      [pr.z0, 1],
      [pr.z1, -1],
    ]) {
      const zi = ze + s * 0.45;
      const bot = u(ze) - D - 0.7;
      beam(x, u(ze), ze, x, bot, ze, 0.09);
      beam(x, u(zi) - D, zi, x, bot, zi, 0.08);
      beam(x, bot, ze, x, bot, zi, 0.07);
      web(x, u(ze) - D, ze, x, bot, zi, 0.04);
    }
  }
  // Lattice spine girder under the valley along the column line, knee braces from each column
  const { top, bottom } = spineLevels(pr);
  const zc = pr.zc;
  beam(x0 + 2, top, zc, x1 - 2, top, zc, 0.14);
  beam(x0 + 2, bottom, zc, x1 - 2, bottom, zc, 0.14);
  for (let x = x0 + 2, k = 0; x < x1 - 3.5; x += 1.5, k++) web(x, k % 2 ? top : bottom, zc, x + 1.5, k % 2 ? bottom : top, zc, 0.05);
  for (let x = x0 + start; x <= x1 - 3; x += colSpacing) {
    for (const dx of [-1.8, 1.8]) beam(x, bottom - 1.3, zc, x + dx, bottom, zc, 0.07);
  }
  // Purlins at every top-chord node, end to end
  for (const z of nodes) beam(x0 - 0.2, u(z) + 0.04, z, x1 + 0.2, u(z) + 0.04, z, 0.07);
  // Roof-plane X-bracing in the two end bays, on each leg
  const last = x0 + start + spacing * Math.floor((x1 - 3 - x0 - start) / spacing) - spacing;
  for (const xa of [x0 + start, Math.max(x0 + start, last)]) {
    const xb = xa + spacing;
    if (xb > x1 - 2) continue;
    for (let i = 1; i < pr.pts.length; i++) {
      const za = pr.pts[i - 1][0];
      const zb = pr.pts[i][0];
      beam(xa, u(za) + 0.02, za, xb, u(zb) + 0.02, zb, 0.035);
      beam(xa, u(zb) + 0.02, zb, xb, u(za) + 0.02, za, 0.035);
    }
  }
}

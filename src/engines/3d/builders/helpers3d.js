import * as THREE from 'three';
import { KY } from '../../../data/frame.js';
import { FOBS } from '../../../data/fobs.js';
import { PLATS } from '../../../data/site.js';
import { FOB_DECK_LEVEL_M, PLATFORM_LEVEL_M, SHELTER_ROOF_LEVEL_M } from '../../../data/structures.js';

export const ZS = KY; // 0.4
export const PH = PLATFORM_LEVEL_M;
export const DT = FOB_DECK_LEVEL_M;
export const ROOF = SHELTER_ROOF_LEVEL_M;
export const EYE = 1.7;

export const toXZ = (x, y) => [x, y * ZS];

export const isDeckAt = (x, y) =>
  FOBS.find((f) => x >= f.x - 4.5 && x <= f.x + 4.5 && y >= f.top - 0.5 && y <= f.bot + 0.5) ||
  null;

export const onPlat = (x, y) =>
  PLATS.some((p) => x >= p.x0 && x <= p.x1 && y >= p.y0 && y <= p.y1);

export const baseAt = (x, y) => (onPlat(x, y) ? PH : 0);

/**
 * Create a Mesh at `(x, y, z)`, add to `parent`, and return it.
 * @param {THREE.BufferGeometry} geo
 * @param {THREE.Material | THREE.Material[]} mat
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {THREE.Object3D} parent
 * @param {boolean} [shadow]
 */
export function addMesh(geo, mat, x, y, z, parent, shadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/**
 * Create an axis-aligned box spanning plan `[x0..x1, y0..y1]` and height `[h0..h1]`.
 */
export function addBox(x0, y0, x1, y1, h0, h1, mat, parent, shadow = true) {
  const a = Math.min(x0, x1);
  const b = Math.max(x0, x1);
  const c = Math.min(y0, y1) * ZS;
  const d = Math.max(y0, y1) * ZS;
  const geo = new THREE.BoxGeometry(
    Math.max(0.05, b - a),
    Math.max(0.02, h1 - h0),
    Math.max(0.05, d - c)
  );
  return addMesh(geo, mat, (a + b) / 2, (h0 + h1) / 2, (c + d) / 2, parent, shadow);
}

/**
 * Create an inclined slab between `(xa, ha)` and `(xb, hb)` over `[y0..y1]`.
 */
export function addSlope(xa, xb, ha, hb, y0, y1, th, mat, parent) {
  const L = Math.hypot(xb - xa, hb - ha);
  const geo = new THREE.BoxGeometry(L, th, Math.abs(y1 - y0) * ZS);
  const m = addMesh(geo, mat, (xa + xb) / 2, (ha + hb) / 2 - th / 2, ((y0 + y1) / 2) * ZS, parent);
  m.rotation.z = Math.atan2(hb - ha, xb - xa);
  return m;
}

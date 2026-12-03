import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { KY } from '../../../data/frame.js';
import { FOBS } from '../../../data/fobs.js';
import { PLATS } from '../../../data/site.js';
import { FOB_DECK_LEVEL_M, FOB_DECK_SLAB_M, PLATFORM_LEVEL_M, SHELTER_ROOF_LEVEL_M } from '../../../data/structures.js';

export const ZS = KY; // 0.4
/**
 * Rail level (top of rail) above the 3D ground / cess datum, in metres: ballast cushion, sleeper
 * and rail sit on the formation. The data levels (platform, FOB deck, shelter roof) are defined
 * above RAIL level, as the Schedule of Dimensions measures them, so the 3D adds this datum.
 * Model assumption — ENGINEERING REFERENCE REQUIRED – NOT VERIFIED (track structure depth).
 */
export const RL = 0.36;
export const PH = RL + PLATFORM_LEVEL_M;
export const DT = RL + FOB_DECK_LEVEL_M;
export const ROOF = RL + SHELTER_ROOF_LEVEL_M;
/** FOB deck structural depth (girders + slab), shared with the coverage engine. */
export const DECK_D = FOB_DECK_SLAB_M;
export const EYE = 1.7;

export const toXZ = (x, y) => [x, y * ZS];

export const isDeckAt = (x, y) =>
  FOBS.find((f) => x >= f.x - 4.5 && x <= f.x + 4.5 && y >= f.top - 0.5 && y <= f.bot + 0.5) ||
  null;

export const onPlat = (x, y) =>
  PLATS.some((p) => x >= p.x0 && x <= p.x1 && y >= p.y0 && y <= p.y1);

export const baseAt = (x, y) => (onPlat(x, y) ? PH : 0);

/**
 * Pitched (gable) platform-shelter roof over a shelter segment: ridge along the roof centreline,
 * eaves at ROOF on both long edges. ROOF stays the eave underside used by the coverage engine.
 * Rise ≈ 0.15 of the half-width (0.5–1.7 m), the pitch seen on the station's shelters
 * (photographed): ENGINEERING REFERENCE REQUIRED – NOT VERIFIED.
 * @param {{ y0: number, y1: number }} seg plan y extents
 */
export function shelterProfile(seg) {
  const z0 = seg.y0 * ZS;
  const z1 = seg.y1 * ZS;
  const zr = (z0 + z1) / 2;
  const rise = THREE.MathUtils.clamp(0.15 * (zr - z0), 0.5, 1.7);
  /** Underside height of the roof sheets at world z. */
  const underside = (z) => ROOF + rise * (1 - Math.min(1, Math.abs(z - zr) / (zr - z0)));
  return { z0, z1, zr, rise, ridge: ROOF + rise, underside };
}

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

/**
 * Merge the static meshes under `root` into one mesh per material (and shadow flag), to cut
 * draw calls. Instanced meshes, multi-material meshes and anything `keep` selects (moving parts)
 * are left as they are. Call once at build time, before the first render.
 * @param {THREE.Object3D} root
 * @param {(o: THREE.Mesh) => boolean} [keep]
 */
export function mergeStatic(root, keep = () => false) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const victims = [];
  root.traverse((o) => {
    if (o.isMesh && !o.isInstancedMesh && !Array.isArray(o.material) && !keep(o)) victims.push(o);
  });
  const buckets = new Map();
  for (const o of victims) {
    const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const name of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(name)) geo.deleteAttribute(name);
    geo.morphAttributes = {};
    geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    const key = `${o.material.uuid}|${o.castShadow}|${Object.keys(geo.attributes).sort().join()}`;
    if (!buckets.has(key)) buckets.set(key, { mat: o.material, shadow: o.castShadow, geos: [] });
    buckets.get(key).geos.push(geo);
    o.removeFromParent();
  }
  for (const { mat, shadow, geos } of buckets.values()) {
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    const m = new THREE.Mesh(merged, mat);
    m.castShadow = shadow;
    m.receiveShadow = true;
    root.add(m);
  }
}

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
 * Butterfly roofs on a central column line that carries the valley (`base` is the valley underside).
 * Profile points across the roof (world z, underside height):
 *  - 'v' (platform shelters, the Indian Railways single-column butterfly shelter): straight wings
 *    from the valley gutter up to the outer edges, edge → valley → edge; rise 1 in 10 of the
 *    valley-to-edge run (0.45–1.1 m);
 *  - 'm' (goods sheds): the wings rise to a peak near each edge, then turn down a short way to the
 *    eave, eave → peak → valley → peak → eave; rise ≈ 0.12 of the valley-to-peak run (0.5–1.4 m).
 * Slopes: ENGINEERING REFERENCE REQUIRED – NOT VERIFIED.
 * @param {number} z0 @param {number} z1 roof edges (world z)
 * @param {number} zc column line / valley (world z)
 * @param {number} base valley underside height (m)
 * @param {'v' | 'm'} [shape]
 */
export function roofProfile(z0, z1, zc, base, shape = 'm') {
  const v = shape === 'v';
  const zp0 = v ? z0 : zc + (z0 - zc) * 0.85;
  const zp1 = v ? z1 : zc + (z1 - zc) * 0.85;
  const run = Math.max(Math.abs(zp0 - zc), Math.abs(zp1 - zc));
  const rise = v ? THREE.MathUtils.clamp(0.1 * run, 0.45, 1.1) : THREE.MathUtils.clamp(0.12 * run, 0.5, 1.4);
  const valley = base;
  const peak = base + rise;
  const eave = v ? peak : peak - 0.35;
  const pts = v
    ? [
        [z0, eave],
        [zc, valley],
        [z1, eave],
      ]
    : [
        [z0, eave],
        [zp0, peak],
        [zc, valley],
        [zp1, peak],
        [z1, eave],
      ];
  /** Underside height of the roof sheets at world z (piecewise linear along the profile). */
  const underside = (z) => {
    if (z <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) {
      const [za, ya] = pts[i - 1];
      const [zb, yb] = pts[i];
      if (z <= zb) return ya + ((yb - ya) * (z - za)) / Math.max(1e-6, zb - za);
    }
    return pts[pts.length - 1][1];
  };
  return { shape: v ? 'v' : 'm', z0, z1, zc, zr: zc, zp0, zp1, rise, ridge: peak, peak, valley, eave, pts, underside };
}

/**
 * Platform-shelter roof over a shelter segment (V butterfly profile, valley on the column line at
 * ROOF — the old eave level, so headroom on the platform is unchanged).
 * @param {{ y0: number, y1: number, yc: number }} seg plan y extents and column line
 */
export function shelterProfile(seg) {
  return roofProfile(seg.y0 * ZS, seg.y1 * ZS, seg.yc * ZS, ROOF, 'v');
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

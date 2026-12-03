import * as THREE from 'three';

/**
 * Obstacle avoidance for the Inside walk: the route keeps a person's clearance from whatever
 * actually stands on the walking levels in the 3D scene — buildings and kiosks on the platforms,
 * shelter columns, camera and lamp poles, benches, stair bases, parapets — so the eye-level
 * camera never walks into a wall or a pole.
 *
 * How: footprints of the scene's objects that occupy body height (0.25–1.9 m above a walking
 * level: ground, platform deck, FOB deck) are rasterised on a 25 cm grid around the route. The
 * route is sampled every 0.5 m; samples on a level step out of any obstruction to the nearest free
 * spot, then alternate passes of smoothing and clearance keep them ≥ 0.9 m from obstructions
 * while the line stays smooth like a person's path. Stair runs (between levels) and anchor points
 * (segment ends, stair feet and heads) are not moved. Very large merged objects (trains, halls,
 * decks, whole parking yards, longer than 22 m) are left out: the route passes through halls
 * and over decks on purpose.
 */

const CELL = 0.25;
const CLEAR = 0.9;
const BAND = [0.25, 1.9];
const MAX_SPAN = 22;

/**
 * @param {Array<{ p: THREE.Vector3[] }>} segments route parts (points at eye height)
 * @param {THREE.Object3D[]} roots scene groups holding obstacles
 * @param {number[]} levels walking floor heights (m)
 * @param {number} eye eye height above the floor
 * @param {THREE.Vector3[]} anchors points that must not move (stair feet / heads)
 */
export function avoidObstacles(segments, roots, levels, eye, anchors = []) {
  // ---- Grid over the route (with a margin) ----
  const all = segments.flatMap((s) => s.p);
  const x0 = Math.min(...all.map((p) => p.x)) - 12;
  const x1 = Math.max(...all.map((p) => p.x)) + 12;
  const z0 = Math.min(...all.map((p) => p.z)) - 12;
  const z1 = Math.max(...all.map((p) => p.z)) + 12;
  const nx = Math.ceil((x1 - x0) / CELL);
  const nz = Math.ceil((z1 - z0) / CELL);
  const grids = levels.map(() => new Uint8Array(nx * nz));
  const ix = (x) => Math.floor((x - x0) / CELL);
  const iz = (z) => Math.floor((z - z0) / CELL);

  const box = new THREE.Box3();
  const m = new THREE.Matrix4();
  const mark = (b) => {
    const sx = b.max.x - b.min.x;
    const sz = b.max.z - b.min.z;
    if (sx > MAX_SPAN || sz > MAX_SPAN) return;
    if (b.max.x < x0 || b.min.x > x1 || b.max.z < z0 || b.min.z > z1) return;
    levels.forEach((h, li) => {
      if (b.max.y < h + BAND[0] || b.min.y > h + BAND[1]) return;
      const a0 = Math.max(0, ix(b.min.x));
      const a1 = Math.min(nx - 1, ix(b.max.x));
      const c0 = Math.max(0, iz(b.min.z));
      const c1 = Math.min(nz - 1, iz(b.max.z));
      const g = grids[li];
      for (let a = a0; a <= a1; a++) for (let c = c0; c <= c1; c++) g[c * nx + a] = 1;
    });
  };
  for (const root of roots) {
    root.updateMatrixWorld(true);
    root.traverseVisible((o) => {
      // Real geometry only: skip invisible click targets and see-through overlays
      if (!o.isMesh || !o.geometry || o.material?.visible === false || o.material?.transparent) return;
      const geo = o.geometry;
      if (!geo.boundingBox) geo.computeBoundingBox();
      if (o.isInstancedMesh) {
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, m);
          m.premultiply(o.matrixWorld);
          mark(box.copy(geo.boundingBox).applyMatrix4(m));
        }
      } else {
        mark(box.copy(geo.boundingBox).applyMatrix4(o.matrixWorld));
      }
    });
  }

  const levelOf = (y) => {
    const h = y - eye;
    const li = levels.findIndex((l) => Math.abs(h - l) < 0.35);
    return li;
  };
  const blocked = (li, a, c) => a < 0 || c < 0 || a >= nx || c >= nz || grids[li][c * nx + a] === 1;
  /** Nearest blocked cell within `r` cells: distance (m) and direction away from it. */
  const nearestBlocked = (li, x, z, r) => {
    const a0 = ix(x);
    const c0 = iz(z);
    let best = null;
    for (let da = -r; da <= r; da++) {
      for (let dc = -r; dc <= r; dc++) {
        if (!blocked(li, a0 + da, c0 + dc)) continue;
        const cx = x0 + (a0 + da + 0.5) * CELL;
        const cz = z0 + (c0 + dc + 0.5) * CELL;
        const d = Math.hypot(x - cx, z - cz);
        if (!best || d < best.d) best = { d, ux: (x - cx) / (d || 1), uz: (z - cz) / (d || 1) };
      }
    }
    return best;
  };
  /** Nearest free cell centre to a point inside an obstruction (spiral search up to 15 m). */
  const nearestFree = (li, x, z) => {
    const a0 = ix(x);
    const c0 = iz(z);
    for (let r = 1; r <= 60; r++) {
      let best = null;
      for (let da = -r; da <= r; da++) {
        for (const dc of Math.abs(da) === r ? Array.from({ length: 2 * r + 1 }, (_, k) => k - r) : [-r, r]) {
          if (blocked(li, a0 + da, c0 + dc)) continue;
          const cx = x0 + (a0 + da + 0.5) * CELL;
          const cz = z0 + (c0 + dc + 0.5) * CELL;
          const d = Math.hypot(x - cx, z - cz);
          if (!best || d < best.d) best = { d, x: cx, z: cz };
        }
      }
      if (best) return best;
    }
    return null;
  };

  const rad = Math.ceil((CLEAR + 0.3) / CELL);
  return segments.map((s) => {
    const curve = new THREE.CatmullRomCurve3(s.p, false, s.curve ?? 'centripetal', 0.5);
    const n = Math.max(4, Math.round(curve.getLength() / 0.5));
    const pts = curve.getSpacedPoints(n);
    const li = pts.map((p) => levelOf(p.y));
    const fixed = pts.map((p, i) => i === 0 || i === pts.length - 1 || li[i] < 0 || anchors.some((a) => Math.hypot(a.x - p.x, a.z - p.z) < 2.5 && Math.abs(a.y - p.y) < 1));
    const push = () => {
      for (let i = 0; i < pts.length; i++) {
        if (fixed[i]) continue;
        const p = pts[i];
        if (blocked(li[i], ix(p.x), iz(p.z))) {
          const f = nearestFree(li[i], p.x, p.z);
          if (f) {
            p.x = f.x;
            p.z = f.z;
          }
        }
        const b = nearestBlocked(li[i], p.x, p.z, rad);
        if (b && b.d < CLEAR) {
          p.x += b.ux * (CLEAR - b.d);
          p.z += b.uz * (CLEAR - b.d);
        }
      }
    };
    const smooth = (k) => {
      for (let i = 1; i < pts.length - 1; i++) {
        if (fixed[i]) continue;
        const p = pts[i];
        p.x += k * ((pts[i - 1].x + pts[i + 1].x) / 2 - p.x);
        p.z += k * ((pts[i - 1].z + pts[i + 1].z) / 2 - p.z);
      }
    };
    for (let it = 0; it < 40; it++) {
      push();
      smooth(0.45);
    }
    for (let it = 0; it < 4; it++) push();
    // Back to a light control polygon (about every 2 m) for the walking curve
    const step = 4;
    const out = pts.filter((_, i) => i % step === 0 || i === pts.length - 1);
    return { ...s, p: out };
  });
}

import { KY } from '../data/frame.js';
import { CR } from '../data/ofc.js';
import { BLDS } from '../data/site.js';
import { getCameraOpticalProfile } from './cameraSpecs.js';

/**
 * Spatial 2D/3D Camera FOV, Ray-Cast Obstruction, and Blind-Spot Analysis Engine.
 * Coordinates match plan space (x in metres along-track, y in plan units where 1 unit = 0.4 m).
 */

/**
 * Extract solid physical wall/building/control-room obstruction rectangles in plan coordinates.
 * Indoor buildings with transparent glass (`indoor: 1`) still block exterior sightlines across walls
 * unless a camera is mounted inside that same building.
 */
export function getObstructionBoxes() {
  const boxes = BLDS.map((b) => ({
    id: b.n,
    x0: b.x0,
    y0: b.y0,
    x1: b.x1,
    y1: b.y1,
    indoor: !!b.indoor,
    rooms: b.rooms ?? 1,
  }));
  boxes.push({
    id: 'CCTV Control Room',
    x0: CR.x,
    y0: CR.y,
    x1: CR.x + CR.w,
    y1: CR.y + CR.h,
    indoor: false,
  });
  return boxes;
}

/**
 * Ray-AABB intersection test in plan coordinates (returns t in [0, 1] along segment A->B, or null).
 * @param {number} ax
 * @param {number} ay
 * @param {number} bx
 * @param {number} by
 * @param {{ x0: number, y0: number, x1: number, y1: number }} box
 */
function rayBoxHit(ax, ay, bx, by, box) {
  const dx = bx - ax;
  const dy = by - ay;
  let tmin = 0;
  let tmax = 1;

  if (Math.abs(dx) < 1e-9) {
    if (ax < box.x0 || ax > box.x1) return null;
  } else {
    const inv = 1 / dx;
    let t1 = (box.x0 - ax) * inv;
    let t2 = (box.x1 - ax) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (Math.abs(dy) < 1e-9) {
    if (ay < box.y0 || ay > box.y1) return null;
  } else {
    const inv = 1 / dy;
    let t1 = (box.y0 - ay) * inv;
    let t2 = (box.y1 - ay) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  return tmin > 1e-4 && tmin < 1 ? tmin : null;
}

/**
 * Fraction along A→B at which a ray starting inside `box` leaves it (1 when B is still inside).
 */
function rayBoxExit(ax, ay, bx, by, box) {
  let t = 1;
  const dx = bx - ax;
  const dy = by - ay;
  if (dx > 1e-9) t = Math.min(t, (box.x1 - ax) / dx);
  if (dx < -1e-9) t = Math.min(t, (box.x0 - ax) / dx);
  if (dy > 1e-9) t = Math.min(t, (box.y1 - ay) / dy);
  if (dy < -1e-9) t = Math.min(t, (box.y0 - ay) / dy);
  return Math.max(0, t);
}

/**
 * Check if line of sight from camera (cx, cy) to target (tx, ty) is unobstructed by buildings.
 * @param {number} cx
 * @param {number} cy
 * @param {number} tx
 * @param {number} ty
 * @param {ReturnType<typeof getObstructionBoxes>} boxes
 * @returns {number} fraction in (0, 1] of the ray before first obstruction (1 = clear)
 */
export function castSightRay(cx, cy, tx, ty, boxes) {
  let best = 1;
  for (const box of boxes) {
    // Camera mounted inside this building: its own walls (or its room's partitions, for halls
    // divided into rooms) stop the view; it does not see through them to the outside
    if (cx > box.x0 && cx < box.x1 && cy > box.y0 && cy < box.y1) {
      const n = box.rooms ?? 1;
      const w = (box.x1 - box.x0) / n;
      const k = Math.min(n - 1, Math.floor((cx - box.x0) / w));
      const exit = rayBoxExit(cx, cy, tx, ty, { x0: box.x0 + k * w, x1: box.x0 + (k + 1) * w, y0: box.y0, y1: box.y1 });
      if (exit < best) best = exit;
      continue;
    }
    // Camera on the wall face just outside (within 0.5): the wall does not block its own view
    if (cx >= box.x0 - 0.5 && cx <= box.x1 + 0.5 && cy >= box.y0 - 0.5 && cy <= box.y1 + 0.5) {
      continue;
    }
    const hit = rayBoxHit(cx, cy, tx, ty, box);
    if (hit !== null && hit < best) best = hit;
  }
  return best;
}

/**
 * Compute an obstruction-clipped 2D coverage polygon (in plan coordinates) for a camera.
 * Same angular sweep and range drives the 3D coverage sector so 2D & 3D match.
 * @param {import('../data/types.js').CameraPoint} point
 * @param {import('../data/types.js').Camera} cam
 * @param {ReturnType<typeof getObstructionBoxes>} boxes
 * @param {{ dirOverride?: number, focalMmOverride?: number, steps?: number }} [opts]
 * @returns {{ polygon: [number, number][], hfovDeg: number, rangeM: number, obstructed: boolean }}
 */
export function computeCameraCoveragePolygon(point, cam, boxes, opts = {}) {
  const profile = getCameraOpticalProfile(cam.type, point.zone, opts.focalMmOverride);
  const rangeM = profile.rangeM;
  const steps = opts.steps ?? (cam.type === 'B' || cam.type === 'F' ? 15 : 28);
  const isOmni = cam.type === 'D' || cam.type === 'P';

  const centerRad = ((opts.dirOverride ?? cam.dir ?? 0) * Math.PI) / 180;
  const halfAngleRad = isOmni ? Math.PI : (profile.instantHfovDeg * Math.PI) / 360;

  /** @type {[number, number][]} */
  const polygon = [];
  if (!isOmni) polygon.push([point.x, point.y]);

  let obstructed = false;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const ang = isOmni ? u * Math.PI * 2 : centerRad - halfAngleRad + u * halfAngleRad * 2;
    const tx = point.x + Math.cos(ang) * rangeM;
    const ty = point.y + (Math.sin(ang) * rangeM) / KY;
    const frac = castSightRay(point.x, point.y, tx, ty, boxes);
    if (frac < 0.99) obstructed = true;
    polygon.push([point.x + (tx - point.x) * frac, point.y + (ty - point.y) * frac]);
  }

  return {
    polygon,
    hfovDeg: isOmni ? 360 : profile.instantHfovDeg,
    rangeM,
    obstructed,
  };
}

/**
 * Angle difference in radians within [-PI, PI].
 */
function angleDiff(a, b) {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

/**
 * Evaluate a single surveillance region on a uniform metric grid for blind spots,
 * overlap, and obstruction.
 * @param {import('../data/types.js').Zone} zone
 * @param {readonly import('../data/types.js').CameraPoint[]} points
 * @param {ReturnType<typeof getObstructionBoxes>} boxes
 * @param {{ cellSizeM?: number, dirOverrides?: Record<string, number>, extraPoints?: import('../data/types.js').CameraPoint[] }} [opts]
 */
export function analyzeRegionCoverage(zone, points, boxes, opts = {}) {
  const cellSizeM = opts.cellSizeM ?? (zone.id.startsWith('FOB') ? 3 : 8);
  const [x0, y0, x1, y1] = zone.box;
  const stepX = cellSizeM;
  const stepY = cellSizeM / KY;

  // Include cameras in the region plus neighboring platform/adjacent cameras whose range overlaps the box
  const allPts = opts.extraPoints ? [...points, ...opts.extraPoints] : points;
  const candidates = allPts.filter(
    (p) => p.x >= x0 - 55 && p.x <= x1 + 55 && p.y >= y0 - 140 && p.y <= y1 + 140
  );

  /** @type {Array<{ x: number, y: number, count: number, status: 'covered'|'overlap'|'marginal'|'blind', obstructed: boolean }>} */
  const cells = [];
  let covered = 0;
  let overlap = 0;
  let marginal = 0;
  let blind = 0;
  let obstructedCount = 0;

  for (let x = x0 + stepX * 0.5; x < x1; x += stepX) {
    for (let y = y0 + stepY * 0.5; y < y1; y += stepY) {
      // Skip cells strictly inside solid non-indoor buildings
      const insideBuilding = boxes.some(
        (b) => !b.indoor && x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1
      );
      if (insideBuilding) continue;

      let camHits = 0;
      let marginalHits = 0;
      let cellObstructed = false;

      for (const pt of candidates) {
        const dx = x - pt.x;
        const dyM = (y - pt.y) * KY;
        const dist = Math.hypot(dx, dyM);

        for (const cam of pt.cameras) {
          const prof = getCameraOpticalProfile(cam.type, pt.zone);
          if (dist > prof.rangeM * 1.15) continue;

          if (cam.type === 'B' || cam.type === 'F') {
            const dirDeg = opts.dirOverrides?.[cam.id] ?? cam.dir ?? 0;
            const targetAng = Math.atan2(dyM, dx);
            const camAng = (dirDeg * Math.PI) / 180;
            if (angleDiff(targetAng, camAng) > (prof.instantHfovDeg * Math.PI) / 360) continue;
          }

          const sight = castSightRay(pt.x, pt.y, x, y, boxes);
          if (sight < 0.99) {
            cellObstructed = true;
            continue;
          }

          if (dist <= prof.rangeM) camHits++;
          else marginalHits++;
        }
      }

      /** @type {'covered'|'overlap'|'marginal'|'blind'} */
      let status = 'blind';
      if (camHits >= 2) {
        status = 'overlap';
        covered++;
        overlap++;
      } else if (camHits === 1) {
        status = 'covered';
        covered++;
      } else if (marginalHits > 0) {
        status = 'marginal';
        marginal++;
      } else {
        blind++;
        if (cellObstructed) obstructedCount++;
      }

      cells.push({ x, y, count: camHits, status, obstructed: cellObstructed && camHits === 0 });
    }
  }

  const totalCells = cells.length || 1;
  const cellAreaM2 = cellSizeM * cellSizeM;
  const coveragePct = +((covered / totalCells) * 100).toFixed(1);
  const overlapPct = +((overlap / totalCells) * 100).toFixed(1);

  return {
    zoneId: zone.id,
    zoneName: zone.name,
    totalCells: cells.length,
    coveredCells: covered,
    overlapCells: overlap,
    marginalCells: marginal,
    blindCells: blind,
    obstructedCells: obstructedCount,
    totalAreaM2: Math.round(cells.length * cellAreaM2),
    coveredAreaM2: Math.round(covered * cellAreaM2),
    uncoveredAreaM2: Math.round((blind + marginal) * cellAreaM2),
    coveragePct,
    overlapPct,
    cells,
  };
}

/**
 * Evaluate coverage across all 24 regions of the plan.
 * @param {ReturnType<import('./plan.js').buildPlan>} plan
 */
export function analyzeStationCoverage(plan) {
  const boxes = getObstructionBoxes();
  const byRegion = plan.zones.map((z) => analyzeRegionCoverage(z, plan.points, boxes));
  const totalCells = byRegion.reduce((s, r) => s + r.totalCells, 0) || 1;
  const coveredCells = byRegion.reduce((s, r) => s + r.coveredCells, 0);
  const overlapCells = byRegion.reduce((s, r) => s + r.overlapCells, 0);
  const blindCells = byRegion.reduce((s, r) => s + r.blindCells, 0);

  return {
    byRegion,
    overallCoveragePct: +((coveredCells / totalCells) * 100).toFixed(1),
    overallOverlapPct: +((overlapCells / totalCells) * 100).toFixed(1),
    totalBlindCells: blindCells,
  };
}

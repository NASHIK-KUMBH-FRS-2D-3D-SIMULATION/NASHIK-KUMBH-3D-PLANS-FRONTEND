/**
 * Pure region-level aggregation and tour navigation helpers.
 */

const up10 = (n) => Math.ceil(n / 10) * 10;

/**
 * Compute per-region camera, pole, JB, OFC, and Cat-6E summary rows in tour order.
 * @param {readonly import('../data/types.js').Zone[]} zones
 * @param {readonly import('../data/types.js').CameraPoint[]} points
 * @param {readonly import('../data/types.js').Camera[]} cameras
 * @param {readonly import('../data/types.js').JunctionBox[]} jbs
 * @param {Record<string, number>} ofcByZone
 */
export function computeRegionRows(zones, points, cameras, jbs, ofcByZone) {
  const pointZone = new Map(points.map((p) => [p.id, p.zone]));

  return zones.map((zone) => {
    const zCams = cameras.filter((c) => pointZone.get(c.pointId) === zone.id);
    const B = zCams.filter((c) => c.type === 'B').length;
    const D = zCams.filter((c) => c.type === 'D').length;
    const P = zCams.filter((c) => c.type === 'P').length;
    const F = zCams.filter((c) => c.type === 'F').length;
    const zPts = points.filter((p) => p.zone === zone.id);
    const zJbs = jbs.filter((j) => j.zone === zone.id);

    return {
      zone,
      B,
      D,
      P,
      F,
      n: zCams.length,
      poles: zPts.filter((p) => p.pole).length,
      jb: zJbs.length,
      ofc: ofcByZone[zone.id] || 0,
      cat6: up10(zJbs.reduce((acc, j) => acc + j.cat6M, 0)),
    };
  });
}

/**
 * Step to previous/next region in tour order (wrapping around).
 * @param {string | null} currentRegionId
 * @param {-1 | 1} delta
 * @param {readonly import('../data/types.js').Zone[]} zones
 * @returns {import('../data/types.js').ZoneId}
 */
export function stepRegionId(currentRegionId, delta, zones) {
  const idx = zones.findIndex((z) => z.id === currentRegionId);
  const next =
    idx < 0 ? (delta > 0 ? 0 : zones.length - 1) : (idx + delta + zones.length) % zones.length;
  return zones[next].id;
}

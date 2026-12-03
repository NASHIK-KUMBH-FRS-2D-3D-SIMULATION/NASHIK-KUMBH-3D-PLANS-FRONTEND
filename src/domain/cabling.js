import { KY } from '../data/frame.js';

/**
 * Single Cat-6E cable run length (in metres) from a junction box to one camera at a point.
 * @param {{ x: number, y: number }} point
 * @param {{ x: number, y: number }} jb
 * @returns {number}
 */
export function pointCat6RunM(point, jb) {
  return Math.abs(point.x - jb.x) + Math.abs(point.y - jb.y) * KY + 8;
}

/**
 * Total Cat-6E cable (in metres) for all cameras mounted at a point.
 * @param {{ x: number, y: number, cameras: unknown[] }} point
 * @param {{ x: number, y: number }} jb
 * @returns {number}
 */
export function pointCat6TotalM(point, jb) {
  return Math.round(point.cameras.length * pointCat6RunM(point, jb));
}

/**
 * Compute Cat-6E, pole, and OFC summaries across the station.
 * @param {readonly import('../data/types.js').CameraPoint[]} points
 * @param {readonly import('../data/types.js').JunctionBox[]} jbs
 * @param {readonly import('../data/types.js').OfcRoute[]} ofcRoutes
 */
export function computeCablingSummary(points, jbs, ofcRoutes) {
  const jbById = new Map(jbs.map((j) => [j.id, j]));
  let maxCat6HorizontalM = 0;
  let maxCat6RunM = 0;
  for (const p of points) {
    const jb = jbById.get(p.jbId);
    if (!jb) continue;
    const horiz = Math.round(Math.abs(p.x - jb.x) + Math.abs(p.y - jb.y) * KY);
    const run = Math.round(pointCat6RunM(p, jb));
    if (horiz > maxCat6HorizontalM) maxCat6HorizontalM = horiz;
    if (run > maxCat6RunM) maxCat6RunM = run;
  }

  const cat6TotalM = Math.ceil(jbs.reduce((acc, j) => acc + j.cat6M, 0) / 10) * 10;
  const poles = points.filter((p) => p.pole).length;

  /** @type {Record<string, number>} */
  const ofcByZone = {};
  let surveyOfc = 0;
  let estimatedOfc = 0;
  for (const r of ofcRoutes) {
    ofcByZone[r.zones[0]] = (ofcByZone[r.zones[0]] || 0) + r.lengthM;
    if (r.basis === 'survey') surveyOfc += r.lengthM;
    else estimatedOfc += r.lengthM;
  }

  return {
    cat6TotalM,
    maxCat6HorizontalM,
    maxCat6RunM,
    poles,
    ofcByZone,
    ofcTotals: {
      survey: surveyOfc,
      estimated: estimatedOfc,
      total: surveyOfc + estimatedOfc,
    },
  };
}

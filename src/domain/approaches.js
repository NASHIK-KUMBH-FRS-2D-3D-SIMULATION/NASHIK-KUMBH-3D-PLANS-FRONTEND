import { ENDS, KY } from '../data/frame.js';
import { GATES } from '../data/gates.js';
import { ROADS } from '../data/site.js';

/**
 * Routes to the station (tender Ch. IV item 1: "unified view of entire station, en routes to
 * stations, entry and exit of the station"): the roads of the station's own plan that people walk
 * in along — each named road running along the line, from both of its ends, to the entries on it.
 * Only roads in the plan data are used; the route from the Simhastha Ghat (State Govt data) is not
 * in the project data and is not drawn.
 *
 * Flow along a road is the people coming in by its entries (from the simulation), shared equally
 * between its two ends (ENGINEERING REFERENCE REQUIRED – NOT VERIFIED: no count of which end people
 * come from).
 */

/** How far out along the road the approach is shown, beyond the outermost entry (m). */
const LEAD_M = 280;

/** '← MANMAD (north)' → 'Manmad'; 'DEVLALI / MUMBAI (LTT) (south) →' → 'Devlali / Mumbai (LTT)'. */
export function endName(raw) {
  return String(raw ?? '')
    .replace(/[←→]/g, '')
    .replace(/\((north|south|east|west)[^)]*\)/gi, '')
    .trim()
    .toLowerCase()
    .replace(/\b([a-z])/g, (c) => c.toUpperCase())
    .replace(/\(([a-z]+)\)/gi, (_, w) => `(${w.toUpperCase()})`);
}

/** Named roads along the line (long in x), with the plan y of their middle. */
const ALONG = ROADS.filter(([x0, y0, x1, y1, name]) => name && (x1 - x0) > (y1 - y0) * KY * 3).map(([x0, y0, x1, y1, name]) => ({ name, x0, x1, y: (y0 + y1) / 2 }));

/** Road names as people say them: 'STATION ROAD' → 'Station Road'. */
const roadName = (n) => n.toLowerCase().replace(/\b([a-z])/g, (c) => c.toUpperCase()).replace(/\bPf\b/g, 'PF');

/**
 * @typedef {{ road: string, y: number, gates: string[], ends: Array<{ end: string, from: number, to: number }>, legs: Array<{ gate: string, x: number, y: number }> }} Approach
 */

/** @returns {Approach[]} */
function buildApproaches() {
  if (!ALONG.length) return [];
  // Each entry goes with the nearest road along the line
  const byRoad = new Map();
  for (const g of GATES) {
    if (g.use === 'out') continue;
    const road = ALONG.reduce((best, r) => (Math.abs(r.y - g.y) < Math.abs(best.y - g.y) ? r : best));
    if (!byRoad.has(road)) byRoad.set(road, []);
    byRoad.get(road).push(g);
  }
  return [...byRoad].map(([r, gates]) => {
    const gx0 = Math.min(...gates.map((g) => g.x));
    const gx1 = Math.max(...gates.map((g) => g.x));
    return {
      road: roadName(r.name),
      y: r.y,
      gates: gates.map((g) => g.id),
      // Plan −x is the Manmad end of the line
      ends: [
        { end: endName(ENDS[0]) || 'Manmad', from: Math.max(r.x0, gx0 - LEAD_M), to: gx0 },
        { end: endName(ENDS[1]) || 'Mumbai', from: Math.min(r.x1, gx1 + LEAD_M), to: gx1 },
      ],
      legs: gates.map((g) => ({ gate: g.id, x: g.x, y: g.y })),
    };
  });
}

/** @type {readonly Approach[]} */
export const APPROACHES = Object.freeze(buildApproaches());

/**
 * People per minute arriving along each road and from each end, from the gates' inflow.
 * @param {Record<string, number>} inPerMin people per minute coming in at each gate
 */
export function approachFlows(inPerMin) {
  return APPROACHES.map((a) => {
    const total = a.gates.reduce((s, id) => s + (inPerMin[id] ?? 0), 0);
    return { road: a.road, total: Math.round(total), ends: a.ends.map((e) => ({ end: e.end, perMin: Math.round(total / 2) })) };
  });
}

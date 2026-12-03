import { KY, LANE } from "../data/frame.js";

export const JB_MAX_CAMS = 4;
export const JB_EQUIPMENT =
  "9U wall-mount rack · 8-port L2 managed PoE switch (2 SFP; 4 cameras + spare) · 12-port LIU";

/**
 * Find the closest point on any OFC route serving the region using scaled Manhattan distance.
 * @param {readonly import('../data/types.js').OfcRoute[]} routes
 * @param {number} x
 * @param {number} y
 * @returns {{ x: number, y: number, d: number, route: import('../data/types.js').OfcRoute } | null}
 */
export function nearestOn(routes, x, y) {
  let best = null;
  for (const route of routes) {
    for (const seg of route.segments) {
      for (let i = 1; i < seg.length; i++) {
        const a = seg[i - 1];
        const b = seg[i];
        const qx = Math.max(
          Math.min(a[0], b[0]),
          Math.min(Math.max(a[0], b[0]), x),
        );
        const qy = Math.max(
          Math.min(a[1], b[1]),
          Math.min(Math.max(a[1], b[1]), y),
        );
        const d = Math.abs(qx - x) + Math.abs(qy - y) * KY;
        if (!best || d < best.d) {
          best = { x: qx, y: qy, d, route };
        }
      }
    }
  }
  return best;
}

/**
 * Group camera points into Junction Boxes (max 4 cameras per JB, max 100 m span),
 * place platform JBs under the roof on shelter-column lanes with OFC taps, and assign Cat-6E lengths.
 * @param {import('../data/types.js').CameraPoint[]} points
 * @param {{
 *   zones: readonly import('../data/types.js').Zone[],
 *   zroute: Record<string, readonly import('../data/types.js').OfcRoute[]>,
 *   fobs: readonly import('../data/types.js').Fob[],
 *   plats: readonly { z: string, x0: number, y0: number, x1: number, y1: number }[],
 * }} deps
 * @returns {import('../data/types.js').JunctionBox[]}
 */
export function assignJunctionBoxes(points, { zones, zroute, fobs, plats }) {
  /** @type {import('../data/types.js').JunctionBox[]} */
  const jbs = [];
  const pointById = new Map(points.map((p) => [p.id, p]));

  for (const zone of zones) {
    const vert = zone.id.startsWith("FOB");
    const axisKey = (p) => (vert ? p.y * KY + p.x * 0.01 : p.x);
    // Full HD cameras first, then the 4K face-recognition cameras on their own JBs (their own PoE
    // switch for the 4K streams), so adding them leaves the surveyed JBs exactly as they were
    const sets = [
      points.filter((p) => p.zone === zone.id && p.src !== "F"),
      points.filter((p) => p.zone === zone.id && p.src === "F"),
    ];
    for (const zPts of sets) {
      if (!zPts.length) continue;
      zPts.sort((a, b) => axisKey(a) - axisKey(b));

      let group = [];
      let ports = 0;

      const flush = () => {
        if (!group.length) return;
        const mid = (k) =>
          (Math.min(...group.map((p) => p[k])) +
            Math.max(...group.map((p) => p[k]))) /
          2;
        const cx = mid("x");
        const cyy = mid("y");
        const at = nearestOn(zroute[zone.id] || [], cx, cyy);
        if (!at) {
          throw new Error(`No OFC route found for zone ${zone.id}`);
        }
        const seq = jbs.filter((j) => j.zone === zone.id).length + 1;
        /** @type {import('../data/types.js').JunctionBox} */
        const jb = {
          id: `JB-${zone.id}-${seq}`,
          zone: zone.id,
          x: at.x,
          y: at.y,
          underRoof: false,
          routeId: at.route.id,
          pointIds: group.map((p) => p.id),
          cameras: ports,
          cat6M: 0,
          equipment: JB_EQUIPMENT,
        };
        jbs.push(jb);
        for (const p of group) {
          p.jbId = jb.id;
          p.routeId = jb.routeId;
        }
        group = [];
        ports = 0;
      };

      for (const p of zPts) {
        const pCount = p.cameras.length;
        if (
          group.length &&
          (ports + pCount > JB_MAX_CAMS ||
            Math.abs(axisKey(p) - axisKey(group[0])) > 100)
        ) {
          flush();
        }
        group.push(p);
        ports += pCount;
      }
      flush();
    }
  }

  // Platform shelter-column placement & short fibre tap rule
  for (const jb of jbs) {
    const onDeck = fobs.some(
      (f) => Math.abs(jb.x - f.x) <= 4.5 && jb.y >= f.top && jb.y <= f.bot,
    );
    const plat = plats.find(
      (q) => jb.x >= q.x0 && jb.x <= q.x1 && jb.y >= q.y0 && jb.y <= q.y1,
    );
    if (plat && !onDeck) {
      const lane =
        plat.z === "PF4"
          ? LANE.cam4
          : plat.z === "PF23"
            ? LANE.ofc23
            : LANE.cam1;
      if (lane !== jb.y) {
        jb.tap = { x: jb.x, y: jb.y };
        jb.y = lane;
      }
      if (
        points.some((p) => Math.abs(p.x - jb.x) < 4 && Math.abs(p.y - jb.y) < 4)
      ) {
        jb.x += 5;
      }
      jb.underRoof = true;
    }

    jb.cat6M = jb.pointIds.reduce((sum, pid) => {
      const p = pointById.get(pid);
      if (!p) return sum;
      return (
        sum +
        p.cameras.length *
          (Math.abs(p.x - jb.x) + Math.abs(p.y - jb.y) * KY + 8)
      );
    }, 0);
  }

  return jbs;
}

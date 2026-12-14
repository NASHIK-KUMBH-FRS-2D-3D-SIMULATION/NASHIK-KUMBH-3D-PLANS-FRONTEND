import { KY, LANE } from "../data/frame.js";

export const JB_MAX_CAMS = 4;
/** Longest Cat-6E run from a JB to a camera (m, with the 8 m riser): 90 m permanent link + patch cords within the 100 m Ethernet channel. */
export const CAT6_MAX_RUN_M = 90;
/** Furthest a platform JB moves from where the grouping put it to reach a mount (m). */
export const MOUNT_REACH_M = 12;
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
export function assignJunctionBoxes(points, { zones, zroute, fobs, plats, segs = null }) {
  /** @type {import('../data/types.js').JunctionBox[]} */
  const jbs = [];
  const pointById = new Map(points.map((p) => [p.id, p]));

  for (const zone of zones) {
    const vert = zone.id.startsWith("FOB");
    const axisKey = (p) => (vert ? p.y * KY + p.x * 0.01 : p.x);
    // Full HD cameras first, then the 4K analytics cameras on their own JBs (their own PoE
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
        let at = nearestOn(zroute[zone.id] || [], cx, cyy);
        if (!at) {
          throw new Error(`No OFC route found for zone ${zone.id}`);
        }
        // A long group (e.g. approach-road poles) whose farthest camera would be more than
        // CAT6_MAX_RUN_M of cable from the box: slide the box along its OFC route (1 m steps) to
        // where its longest run is shortest, so every run stays within the Cat-6E limit
        const runAt = (x, y) => Math.max(...group.map((p) => Math.abs(p.x - x) + Math.abs(p.y - y) * KY + 8));
        if (runAt(at.x, at.y) > CAT6_MAX_RUN_M) {
          let best = { ...at, worst: runAt(at.x, at.y) };
          for (const seg of at.route.segments) {
            for (let i = 1; i < seg.length; i++) {
              const [ax, ay] = seg[i - 1];
              const [bx, by] = seg[i];
              const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, (by - ay) * KY)));
              for (let k = 0; k <= n; k++) {
                const x = ax + ((bx - ax) * k) / n;
                const y = ay + ((by - ay) * k) / n;
                const worst = runAt(x, y);
                if (worst < best.worst - 1e-9) best = { x, y, d: 0, route: at.route, worst };
              }
            }
          }
          at = best;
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

  // Platform JBs: fixed to a structure already standing on the platform, as a field team mounts
  // them — a shelter column under the roof, or the pole of a camera (one it serves first) — never
  // on an extra pole of their own in the passenger area (a JB pole is not a GI pole in the BOM).
  // The mount is the one that keeps the box's Cat-6E shortest, within MOUNT_REACH_M of where the
  // grouping put it, without making any of its camera runs longer than the 90 m Cat-6E limit; two
  // JBs never share a mount. Only where nothing suitable stands does a JB keep its own pole. The
  // fibre tap then runs from the nearest point of the JB's OFC route to the box.
  const segsOf = (z) => (segs ?? []).filter((g) => g.band === (z === 'PF23' ? 'ISL' : z));
  const roofedAt = (x, y) => (segs ?? []).some((g) => x >= g.x0 && x <= g.x1 && y >= g.y0 && y <= g.y1);
  const onDeckAt = (x, y) => fobs.some((f) => Math.abs(x - f.x) <= 4.5 && y >= f.top - 0.5 && y <= f.bot + 0.5);
  const platAt = (x, y) => plats.find((q) => x >= q.x0 && x <= q.x1 && y >= q.y0 && y <= q.y1);
  const runsM = (jb, x, y) =>
    jb.pointIds.map((pid) => pointById.get(pid)).filter(Boolean).map((p) => ({ n: p.cameras.length, run: Math.abs(p.x - x) + Math.abs(p.y - y) * KY + 8 }));
  const taken = new Set();
  for (const jb of jbs) {
    if (onDeckAt(jb.x, jb.y)) continue;
    const plat = platAt(jb.x, jb.y);
    if (!plat) continue;
    const lane = plat.z === "PF4" ? LANE.cam4 : plat.z === "PF23" ? LANE.ofc23 : LANE.cam1;
    const home = { x: jb.x, y: lane };
    /** @type {Array<{ x: number, y: number, kind: string, pointId?: string }>} */
    const cands = [];
    for (const g of segsOf(plat.z)) for (let x = g.x0 + 4; x <= g.x1 - 3; x += 15) cands.push({ x, y: g.yc, kind: "shelter column" });
    for (const p of points) {
      if (!platAt(p.x, p.y) || platAt(p.x, p.y) !== plat || onDeckAt(p.x, p.y)) continue;
      if (/indoor|ceiling|lift wall/i.test(p.mount ?? "")) continue;
      if (p.pole || !roofedAt(p.x, p.y)) cands.push({ x: p.x, y: p.y, kind: "camera pole", pointId: p.id });
    }
    const limit = Math.max(90, ...runsM(jb, home.x, home.y).map((r) => r.run));
    let best = null;
    for (const c of cands) {
      const key = `${c.x.toFixed(2)}:${c.y.toFixed(2)}`;
      if (taken.has(key)) continue;
      if (Math.hypot(c.x - home.x, (c.y - home.y) * KY) > MOUNT_REACH_M) continue;
      const runs = runsM(jb, c.x, c.y);
      if (runs.some((r) => r.run > limit)) continue;
      const cost = runs.reduce((s, r) => s + r.n * r.run, 0) - (c.pointId && jb.pointIds.includes(c.pointId) ? 0.5 : 0);
      if (!best || cost < best.cost) best = { ...c, key, cost };
    }
    if (best) {
      taken.add(best.key);
      jb.x = best.x;
      jb.y = best.y;
      jb.mount = { kind: best.kind, ...(best.pointId ? { pointId: best.pointId } : {}) };
      jb.underRoof = roofedAt(best.x, best.y);
    } else {
      // Nothing to fix it to: its own pole on the column line, clear of the cameras (as before)
      jb.x = home.x;
      jb.y = home.y;
      if (points.some((p) => Math.abs(p.x - jb.x) < 4 && Math.abs(p.y - jb.y) < 4)) jb.x += 5;
      jb.mount = { kind: "own pole" };
      jb.underRoof = true;
    }
    // Fibre tap from the nearest point of its OFC route to the box (none when the box is on it)
    const at = nearestOn((zroute[jb.zone] || []).filter((r) => r.id === jb.routeId), jb.x, jb.y) ?? nearestOn(zroute[jb.zone] || [], jb.x, jb.y);
    delete jb.tap;
    if (at && (Math.abs(at.x - jb.x) > 0.01 || Math.abs(at.y - jb.y) > 0.01)) jb.tap = { x: at.x, y: at.y };
  }

  // No two boxes in one place: a JB that would sit on (or within 1.2 m of) another — e.g. a 4K
  // analytics JB grouped onto the same route point as its Full HD JB — moves along its own OFC
  // route (or, on its own pole, along the column line) in 1.5 m steps until it is clear
  const clearOf = (jb, x, y) => jbs.every((o) => o === jb || o._placed !== true || Math.hypot(o.x - x, (o.y - y) * KY) >= 1.2);
  for (const jb of jbs) {
    if (!clearOf(jb, jb.x, jb.y)) {
      const own = jb.mount?.kind === "own pole";
      const mounted = jb.mount && !own;
      const routes = (zroute[jb.zone] || []).filter((r) => r.id === jb.routeId);
      for (const k of [1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6]) {
        if (mounted) break; // on a column or camera pole: already a mount of its own
        const tries = own ? [[jb.x + 1.5 * k, jb.y]] : [[jb.x + 1.5 * k, jb.y], [jb.x, jb.y + (1.5 * k) / KY]];
        const ok = tries.find(([x, y]) => {
          if (!clearOf(jb, x, y)) return false;
          if (own) return !points.some((p) => Math.abs(p.x - x) < 4 && Math.abs(p.y - y) < 4);
          const at = nearestOn(routes, x, y);
          return at && at.d < 0.01;
        });
        if (ok) {
          if (jb.tap && own) jb.tap = { x: ok[0], y: jb.tap.y };
          [jb.x, jb.y] = ok;
          break;
        }
      }
    }
    jb._placed = true;
  }
  for (const jb of jbs) delete jb._placed;

  for (const jb of jbs) {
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

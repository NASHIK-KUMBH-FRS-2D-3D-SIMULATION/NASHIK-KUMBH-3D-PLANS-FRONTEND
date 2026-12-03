import { CR, OFC } from '../data/ofc.js';
import { PLAN } from './plan.js';

/**
 * OFC joint locations, derived from the planned route geometry (no extra survey data):
 * - 'branch'  — T-joint where a feeder / riser meets another cable along its length
 * - 'through' — straight-through joint where one route continues as the next
 * - 'splice'  — fusion splice at a junction box tap (the design loops the 6-fibre OFC JB to JB
 *               through a 12-port LIU in each box; see BOM)
 * Route starts inside the control room are ODF terminations, not joints. Open route ends are
 * cable ends. Joint closure type, chamber size and drum lengths: ENGINEERING REFERENCE REQUIRED –
 * NOT VERIFIED (RDSO / railway OFC specification not obtained). Positions are plan units (x m, y).
 */

/** Plan-unit tolerance for "this end touches that cable" (parallel cables 2 units apart are not joined). */
const TOL = 1;

const inCR = ([x, y]) => x >= CR.x - 1 && x <= CR.x + CR.w + 1 && y >= CR.y - 1 && y <= CR.y + CR.h + 1;

/** Closest point on segment ab to p, and its distance. */
function nearestOnSeg(p, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const L2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2));
  const q = [a[0] + dx * t, a[1] + dy * t];
  return { q, d: Math.hypot(p[0] - q[0], p[1] - q[1]), t };
}

/**
 * @param {readonly any[]} routes OFC routes ({ id, segments })
 * @param {readonly any[]} [jbs] planned JBs ({ id, tap, routeId, zone })
 * @returns {Array<{ id: string, kind: 'branch' | 'through' | 'splice', x: number, y: number, routes: string[], zone: string | null, label: string }>}
 */
export function computeOfcJoints(routes = OFC, jbs = []) {
  const polys = routes.flatMap((r) => r.segments.map((s, si) => ({ r, si, pts: s })));
  const found = [];
  for (const P of polys) {
    for (const end of [P.pts[0], P.pts[P.pts.length - 1]]) {
      if (inCR(end)) continue;
      for (const Q of polys) {
        if (Q === P) continue;
        let best = null;
        for (let i = 1; i < Q.pts.length; i++) {
          const n = nearestOnSeg(end, Q.pts[i - 1], Q.pts[i]);
          if (n.d <= TOL && (!best || n.d < best.d)) best = { ...n, i };
        }
        if (!best) continue;
        const qEnds = [Q.pts[0], Q.pts[Q.pts.length - 1]];
        const atEnd = qEnds.some((e) => Math.hypot(e[0] - best.q[0], e[1] - best.q[1]) <= TOL);
        found.push({ kind: atEnd ? 'through' : 'branch', x: best.q[0], y: best.q[1], routes: [...new Set([P.r.id, Q.r.id])], zone: P.r.zones?.[0] ?? null });
      }
    }
  }
  // Merge duplicates found from both sides of the same joint
  const joints = [];
  for (const f of found) {
    const same = joints.find((j) => Math.hypot(j.x - f.x, j.y - f.y) <= TOL);
    if (same) {
      for (const r of f.routes) if (!same.routes.includes(r)) same.routes.push(r);
      if (f.kind === 'branch') same.kind = 'branch';
    } else joints.push({ ...f, routes: [...f.routes] });
  }
  joints.sort((a, b) => a.x - b.x || a.y - b.y);
  const out = joints.map((j, i) => ({
    ...j,
    routes: j.routes.sort(),
    id: `JT-${String(i + 1).padStart(2, '0')}`,
    label: `${j.kind === 'branch' ? 'Branch joint' : 'Straight-through joint'} · ${j.routes.sort().join(' / ')}`,
  }));
  for (const jb of jbs) {
    if (!jb.tap) continue;
    out.push({ id: `SP-${jb.id}`, kind: 'splice', x: jb.tap.x, y: jb.tap.y, routes: jb.routeId ? [jb.routeId] : [], zone: jb.zone ?? null, label: `Fusion splice (LIU) · ${jb.id}` });
  }
  return out;
}

/** Joints for the current plan (route joints + JB splices), shared by the 2D plan and the 3D model. */
export const OFC_JOINTS = computeOfcJoints(PLAN.ofcRoutes, PLAN.jbs);

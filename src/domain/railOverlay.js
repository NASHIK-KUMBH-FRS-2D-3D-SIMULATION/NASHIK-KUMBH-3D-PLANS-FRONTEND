import { RAIL } from '../data/railPlan.js';
import { buildBomItems } from './bom.js';
import { camSummary } from './cameras.js';
import { OFC_JOINTS } from './ofcJoints.js';
import { PLAN } from './plan.js';

/**
 * The CCTV plan placed on the railway's own line diagram (see data/stations/<station>/railPlan.js):
 * every camera point, GI pole, junction box, Cat-6E drop, OFC route and OFC joint of the planning
 * model, at its place on the drawing. One model for the portal's 2D plan and the PDF export, so the
 * two always show the same thing. Quantities are the planning model's (as in Details), unchanged.
 */

/** What the railway's drawing calls each plan region, where it names it differently (Nasik Road). */
export const RAIL_NAMES = Object.freeze({
  FOB1: 'FOB 2, 6 m wide, CH(+)113.60 m on the railway drawing',
  FOB2: 'Existing FOB beside the station building on the railway drawing',
  FOB3: 'FOB 1, 12 m wide, CH(−)201.00 m on the railway drawing',
  HA1: 'Holding area No. 1 (2100 m²) on the railway drawing',
  HA2: 'Holding area No. 2 (2100 m²) on the railway drawing',
});

/** Short region names for the tags on the drawing (shared; a station's railPlan may add its own). */
export const REGION_TAG = Object.freeze({
  PCL: 'Parcel office',
  STB: 'Stabling lines',
  STN: 'Station building',
  PF1: 'PF 1',
  PF23: 'PF 2 / 3',
  PF4: 'PF 4',
  PF4B: 'PF 4 back side',
  FOB1: 'FOB-1',
  FOB2: 'FOB-2',
  FOB3: 'FOB-3',
  ENT1: 'First entry',
  ENT2: 'Second entry',
  NBLD: 'New stn. building',
  EXPK: 'PF 1 exit, parking',
  HOP: 'HA parking',
  HA1: 'Holding area 1',
  HA2: 'Holding area 2',
  YD1: 'Yard 1',
  YD2: 'Yard 2',
  YD3: 'Yard 3',
  YD4: 'Yard 4',
  GDS: 'Goods office, end shunt',
  LCR: 'LC road, PF 4 end',
});

/**
 * The caution note for Nasik Road, shown with the totals on the plan and on every exported sheet.
 * Plain words, about this place.
 */
export const RAIL_CAUTION = Object.freeze({
  title: 'Caution',
  lines: Object.freeze([
    'Quantities and positions are as per the site survey and the CCTV plan. They may vary with the actual ground conditions at Nasik Road station: final pole positions, cable routes and road / track crossings, existing services, obstructions and the railway’s approvals.',
    'The base is the railway’s line diagram, which is not to scale: CCTV items are shown at their place (platform, FOB, building, area), not at measured distances. Confirm every position at the joint site survey before execution.',
  ]),
});

const round = (v) => Math.round(v * 100) / 100;
const at = (x, y, zone) => RAIL.toRail(x, y, zone).map(round);

/** Main camera type at a point (what its symbol shows): PTZ > 4K > dome > bullet. */
function mainType(p) {
  if (p.ptz) return 'P';
  if (p.frs?.length && !p.bullets.length && !p.domes) return 'F';
  if (p.domes && !p.bullets.length) return 'D';
  return p.bullets.length ? 'B' : p.domes ? 'D' : 'F';
}

/**
 * Build the overlay. Returns null when the station has no railway plan in use.
 */
export function buildRailOverlay(plan = PLAN, joints = OFC_JOINTS) {
  if (!RAIL) return null;

  const points = plan.points.map((p) => {
    const counts = { B: 0, D: 0, P: 0, F: 0 };
    for (const c of p.cameras) counts[c.type]++;
    return {
      id: p.id,
      zone: p.zone,
      label: p.label,
      at: at(p.x, p.y, p.zone),
      type: mainType(p),
      counts,
      cams: p.cameras.map((c) => ({ id: c.id, type: c.type, heading: c.dir == null ? null : RAIL.railHeading(c.dir) })),
      pole: !!p.pole,
      mount: p.mount,
      jbId: p.jbId,
      routeId: p.routeId,
      summary: camSummary(p),
    };
  });
  const pointById = Object.fromEntries(points.map((p) => [p.id, p]));

  const jbs = plan.jbs.map((j) => ({
    id: j.id,
    zone: j.zone,
    at: at(j.x, j.y, j.zone),
    tap: j.tap ? at(j.tap.x, j.tap.y, null) : null,
    routeId: j.routeId,
    cameras: j.cameras,
    cat6M: j.cat6M,
    pointIds: [...j.pointIds],
  }));

  // Cat-6E: routed as in the plan (and as its length is worked out) — from the JB along the line,
  // then across to the camera — and placed on the drawing like the OFC, so each run keeps to its
  // platform, deck or area instead of cutting across the drawing
  const planJb = Object.fromEntries(plan.jbs.map((j) => [j.id, j]));
  const cat6 = [];
  for (const j of jbs) {
    const pj = planJb[j.id];
    for (const pid of j.pointIds) {
      const p = pointById[pid];
      const pp = plan.pointById[pid];
      if (!p || !pp) continue;
      if (Math.hypot(p.at[0] - j.at[0], p.at[1] - j.at[1]) < 0.05) continue;
      const zone = pj.zone === pp.zone ? pp.zone : null;
      const run = RAIL.railPolyline(
        [
          [pj.x, pj.y],
          [pp.x, pj.y],
          [pp.x, pp.y],
        ],
        zone
      ).map(([x, y]) => [round(x), round(y)]);
      // Ends exactly on the JB and the camera point as drawn
      run[0] = j.at;
      run[run.length - 1] = p.at;
      cat6.push({ jbId: j.id, pointId: pid, zone: p.zone, from: j.at, to: p.at, path: run });
    }
  }

  const ofc = plan.ofcRoutes.map((r) => ({
    id: r.id,
    name: r.name,
    basis: r.basis,
    zones: [...(r.zones ?? [])],
    lengthM: r.lengthM,
    paths: r.segments.map((s) => RAIL.railPolyline(s).map(([x, y]) => [round(x), round(y)])),
  }));

  const ofcJoints = joints.map((j) => ({ id: j.id, kind: j.kind, zone: j.zone, at: at(j.x, j.y, null), label: j.label, routes: [...j.routes] }));

  // Region tags: where each region's items are on the drawing, and what it has
  const rowByZone = Object.fromEntries(plan.regionRows.map((r) => [r.zone.id, r]));
  const regions = plan.zones
    .map((z) => {
      const items = [...points.filter((p) => p.zone === z.id).map((p) => p.at), ...jbs.filter((j) => j.zone === z.id).map((j) => j.at)];
      if (!items.length) return null;
      const xs = items.map((q) => q[0]);
      const ys = items.map((q) => q[1]);
      const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map(round);
      const row = rowByZone[z.id];
      return {
        id: z.id,
        name: z.name,
        tag: RAIL.REGION_TAG?.[z.id] ?? REGION_TAG[z.id] ?? z.name,
        railName: (RAIL.RAIL_NAMES ?? RAIL_NAMES)[z.id] ?? null,
        box,
        centre: [round((box[0] + box[2]) / 2), round((box[1] + box[3]) / 2)],
        counts: row ? { B: row.B, D: row.D, P: row.P, F: row.F, n: row.n, poles: row.poles, jbs: row.jb, ofcM: row.ofc, cat6M: row.cat6 } : null,
        points: points.filter((p) => p.zone === z.id).length,
      };
    })
    .filter(Boolean);

  // Totals: what the plan draws (as Details → Region-wise Quantities), and for the network items the
  // station's LOA reserve and the quantity as per the LOA (drawn + reserve, as Details → Materials)
  const bom = buildBomItems(plan);
  const bomRow = (schA) => bom.find((b) => b.schA === schA) ?? { drawn: 0, reserve: 0, qty: 0 };
  const bomQty = (schA) => bomRow(schA).drawn;
  const loa = (schA) => ({ drawn: bomRow(schA).drawn, reserve: bomRow(schA).reserve, qty: bomRow(schA).qty });
  const t = plan.totals;
  const jk = { branch: 0, through: 0, splice: 0 };
  for (const j of joints) jk[j.kind] = (jk[j.kind] ?? 0) + 1;
  const totals = {
    B: t.all.B,
    D: t.all.D,
    P: t.all.P,
    F: t.all.F,
    cameras: t.all.n,
    points: plan.points.length,
    poles: t.poles,
    jbs: t.jbs,
    cat6M: bomQty('25'),
    ofcM: bomQty('27'),
    ofcSurveyM: t.ofc.survey,
    ofcEstimatedM: t.ofc.estimated,
    jointsBranch: jk.branch,
    jointsThrough: jk.through,
    splices: jk.splice,
    /** As per Details → Materials (LOA): drawn + the station's LOA reserve. */
    loa: { jbs: loa('18'), switches: loa('19'), lius: loa('21'), cat6M: loa('25'), ofcM: loa('27'), ductM: loa('29') },
  };

  return { rail: RAIL.RAIL_PLAN, points, pointById, jbs, cat6, ofc, joints: ofcJoints, regions, totals, caution: RAIL.RAIL_CAUTION ?? RAIL_CAUTION };
}

/** The overlay for this page load (null when the station's 2D plan is not the railway's drawing). */
export const RAIL_OVERLAY = buildRailOverlay();

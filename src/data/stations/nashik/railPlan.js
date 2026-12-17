/**
 * Nasik Road: the railway's own line diagram as the 2D plan, and how the CCTV plan is placed on it.
 *
 * The base drawing is "Nashik Railway Station" (line diagram issued by the railway officials,
 * received 17-12-2026), kept exactly as received in public/plans/railway/ (see
 * docs/RAILWAY_LINE_DIAGRAMS.md). Units here are the drawing's own: PDF points on its A3 sheet
 * (1191 × 842), x to the right, y downwards, as in the SVG.
 *
 * The line diagram is a SCHEMATIC, NOT TO SCALE (e.g. the station CL to the FOB at CH(−)201 m is
 * drawn shorter than the CL to the FOB at CH(+)113.6 m). The CCTV plan stays in true chainage
 * (plan x = metres from the station building, + towards Devlali / CSMT; plan y = 0.4 m units,
 * + towards the station building). It is placed on the drawing by matching what each item belongs
 * to — the same platform, FOB, building, area and end — between reference points read off the
 * drawing's own vectors (below). Between two reference points the placement is linear.
 *
 * The drawing is the old 2D plan turned round: CSMT end on the left, BSL (Manmad) end on the
 * right, station building at the top, PF 4 at the bottom.
 */

/** The railway's drawing. */
export const RAIL_PLAN = Object.freeze({
  station: 'nashik',
  title: 'Nashik Railway Station',
  source: 'Line diagram issued by the railway officials (received 17-12-2026)',
  pdf: '/plans/railway/Nasik_Road_Line_Diagram.pdf',
  /** On-screen copy: the same drawing without the sheet frame, border and heading box. */
  svg: '/plans/railway/Nasik_Road_Line_Diagram.svg',
  /** Sheet size (PDF points, A3 landscape). */
  page: Object.freeze([1191, 842]),
  /** The railway's drawing frame on the sheet [x0, y0, x1, y1]; the margins above and below are blank. */
  frame: Object.freeze([15, 169, 1176, 673]),
  /** The part of the sheet the drawing occupies (outer border) [x0, y0, x1, y1]. */
  border: Object.freeze([0, 154, 1191, 688]),
  /**
   * What the whole-plan view frames on screen: the drawing's content, edge to edge (the on-screen
   * copy leaves out the sheet frame, its border and the "Nashik Railway Station" heading box).
   */
  view: Object.freeze([8, 203, 1183, 677]),
});

/**
 * Reference points read off the drawing (x in drawing points), with what they are on the railway's
 * drawing and the plan chainage they match.
 */
export const RAIL_REFS = Object.freeze({
  stationCL: { x: 673.1, planX: 0, what: 'C.L. STN. BLDG., KM 187.080' },
  fob12: { x: 622.0, planX: 185, what: 'CL of FOB 1, 12 m wide, at CH(−)201.00 m (plan FOB-3)' },
  fobExist: { x: 662.05, planX: 73, what: 'Existing FOB beside the station building (plan FOB-2)' },
  fob6: { x: 794.6, planX: -116, what: 'CL of FOB 2, 6 m wide, at CH(+)113.60 m (plan FOB-1)' },
  fobDismantle: { x: 850.1, planX: -232, what: 'CL of existing FOB at CH(+)232.00 m, to be dismantled' },
  lc88: { x: 171.3, planX: 1209, what: 'LC 88 (CSMT end)' },
  lc90: { x: 1149.2, planX: -549, what: 'CL of existing LC No. 90 (BSL end)' },
});

const R = RAIL_REFS;
/** Reference points shared by every band (plan x → drawing x). */
const COMMON = [
  [R.lc90.planX, R.lc90.x],
  [R.fob6.planX, R.fob6.x],
  [R.stationCL.planX, R.stationCL.x],
  [R.fobExist.planX, R.fobExist.x],
  [R.fob12.planX, R.fob12.x],
  [R.lc88.planX, R.lc88.x],
];
const sorted = (rows) => Object.freeze([...rows].sort((a, b) => a[0] - b[0]).map((r) => Object.freeze(r)));

/**
 * Along the line: plan x → drawing x, one table per band across the line (each platform is drawn
 * with its own ends). Platform ends as drawn: PF 4 413.9 – 801.1, PF 2 / 3 421.1 – 964.4,
 * PF 1 593.2 – 873.7 (with its CSMT-end extension in red).
 */
export const X_TABLES = Object.freeze({
  /** PF 4, its back side and everything on the PF-4 side (plan y ≤ 110). */
  pf4: sorted([...COMMON, [-232, R.fobDismantle.x], [-132, 801.1], [479, 413.9]]),
  /** Island platform PF 2 / 3 and the lines either side (plan y 140 – 200). */
  isl: sorted([...COMMON, [-258, 964.4], [380, 421.1]]),
  /** PF 1, the station building and everything on the station side (plan y ≥ 236). */
  pf1: sorted([...COMMON, [-232, R.fobDismantle.x], [-331, 873.7], [204, 593.2]]),
});

/**
 * Across the line: plan y → drawing y. PF 4 517.0 – 530.0, loop lines 511.3 / 493.6, UP ML 476.5,
 * PF 2 / 3 446.5 – 469.5, DN ML 440.2, DN LL 416.5, PF 1 375.9 – 414.0, station building
 * 362.3 – 375.9, circulating area and bus stop area above it; the east side (booking office,
 * east side station building) below PF 4.
 */
export const Y_TABLE = sorted([
  [0, 600],
  // PF-4 back road and the BSL-end stabling lines: kept above the railway's legend (x > 965, y > 550)
  [40, 545],
  [54, 541.5],
  [66, 538],
  // PF 4's back edge (plan y 70) just outside the drawn edge (530), so the PF-4 OFC along it does
  // not cover the railway's line
  [70, 533],
  [104, 517.5],
  [116, 511.3],
  [128, 480],
  [140, 469.5],
  [200, 446.5],
  [212, 440.2],
  [224, 418],
  [236, 414],
  [270, 377],
  [282, 375],
  [330, 362.3],
  [348, 356],
  [440, 300],
  [458, 290],
  [484, 280],
]);

/**
 * Areas the railway draws in their own place and shape: everything in these plan regions is placed
 * inside the area as drawn. `plan` [x0, y0, x1, y1] in plan units → `rail` [x at plan x0, y at plan
 * y0, x at plan x1, y at plan y1] on the drawing.
 */
export const AREA_FITS = Object.freeze({
  // HOLDING AREA NO. 1 – 2100 m² (105 m × 20 m), drawn upright left of the station building
  // (579 – 604 wide): its cameras spread a little either side of the narrow strip, to stay readable
  HA1: Object.freeze({ plan: [200, 276, 352, 478], rail: [618, 330, 566, 259] }),
  // HOLDING AREA NO. 2 – 2100 m², drawn by the CSMT-end turnouts
  HA2: Object.freeze({ plan: [346, 276, 462, 478], rail: [584, 396, 530, 352] }),
});

/** Linear interpolation in a sorted [[from, to], …] table, carrying the end slopes on beyond it. */
export function lerpTable(tab, v) {
  let i = 0;
  if (v >= tab[tab.length - 1][0]) i = tab.length - 2;
  else if (v > tab[0][0]) while (i < tab.length - 2 && v > tab[i + 1][0]) i++;
  const [a0, b0] = tab[i];
  const [a1, b1] = tab[i + 1];
  return b0 + ((b1 - b0) * (v - a0)) / (a1 - a0);
}

/** Drawing x for plan (x, y): the band tables, blended between the bands. */
function railX(x, y) {
  const a = lerpTable(X_TABLES.pf4, x);
  if (y <= 110) return a;
  const b = lerpTable(X_TABLES.isl, x);
  if (y < 140) return a + ((b - a) * (y - 110)) / 30;
  if (y <= 200) return b;
  const c = lerpTable(X_TABLES.pf1, x);
  if (y < 236) return b + ((c - b) * (y - 200)) / 36;
  return c;
}

/**
 * Place a plan point on the railway's drawing.
 * @param {number} x plan x (m from the station building, + towards Devlali / CSMT)
 * @param {number} y plan y (0.4 m units, + towards the station building)
 * @param {string | null} [zone] the plan region the item belongs to (areas drawn in their own place)
 * @returns {[number, number]} drawing point
 */
export function toRail(x, y, zone = null) {
  const fit = zone ? AREA_FITS[zone] : null;
  if (fit) {
    const [px0, py0, px1, py1] = fit.plan;
    const [rx0, ry0, rx1, ry1] = fit.rail;
    const u = Math.min(1, Math.max(0, (x - px0) / (px1 - px0)));
    const v = Math.min(1, Math.max(0, (y - py0) / (py1 - py0)));
    return [rx0 + (rx1 - rx0) * u, ry0 + (ry1 - ry0) * v];
  }
  return [railX(x, y), lerpTable(Y_TABLE, y)];
}

/**
 * Place a plan polyline on the drawing, following the drawing's bends (long runs are divided into
 * ≈ 2 m steps first, so a cable keeps to its platform or road on the drawing).
 * @param {ReadonlyArray<readonly [number, number]>} pts plan points
 * @param {string | null} [zone]
 * @returns {Array<[number, number]>}
 */
export function railPolyline(pts, zone = null) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay) * 0.4) / 2));
    for (let k = 0; k < n; k++) out.push(toRail(ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n, zone));
  }
  if (pts.length) out.push(toRail(pts[pts.length - 1][0], pts[pts.length - 1][1], zone));
  // Drop points that land on top of the one before (straight runs inside an area fit)
  return out.filter((p, i) => i === 0 || Math.hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1]) > 0.05 || i === out.length - 1);
}

/**
 * Camera heading on the drawing (degrees, SVG convention: 0 = right, 90 = down). The drawing is the
 * plan turned round, so a plan heading turns by 180°.
 * @param {number} dir plan heading (0 = towards Devlali, 90 = towards the station side)
 */
export const railHeading = (dir) => (dir + 180) % 360;

/**
 * The station in three parts along the line, end to end (the drawing's full height), the same in
 * the portal (sidebar: CSMT end · Station centre · BSL end) and in the exported PDF (one page each).
 * Split at the holding areas and past the FOB 2 / existing FOB at CH(+)232: [x0, y0, x1, y1].
 */
export const RAIL_PARTS = Object.freeze([
  Object.freeze({ id: 'csmt', label: 'CSMT end', name: 'CSMT end: goods yard, holding area 2, sidings, LC 88', box: Object.freeze([10, 203, 576, 677]) }),
  Object.freeze({ id: 'centre', label: 'Station centre', name: 'Station centre: holding area 1, station building, platforms 1 – 4, FOBs', box: Object.freeze([560, 203, 888, 677]) }),
  Object.freeze({ id: 'bsl', label: 'BSL end', name: 'BSL end: platform ends, parcel office, east side, stabling, LC 90', box: Object.freeze([872, 203, 1183, 677]) }),
]);

/**
 * The export's plan page: the railway's page cropped to the drawing (inside the sheet frame, below
 * the "Nashik Railway Station" heading box), with the railway's "Legends of proposed structures"
 * block masked out of the plan and shown, word for word, under it.
 */
export const RAIL_EXPORT = Object.freeze({
  /** [x0, y0, x1, y1] on the railway's page: just inside the frame, below the heading box. */
  crop: Object.freeze([16.6, 196, 1174.4, 672]),
  /** Outline round the railway's legend block (clear of the road text "NASHIK SHIRDI" beside it). */
  legendHole: Object.freeze([
    [969.5, 551],
    [1135, 551],
    [1135, 560.8],
    [1174.4, 560.8],
    [1174.4, 662],
    [969.5, 662],
    [969.5, 626],
    [974, 626],
    [974, 613],
    [969.5, 613],
  ]),
  /** The railway's legend, line for line as on their drawing (true: a continuation line, indented). */
  railLegend: Object.freeze([
    ['1. HOLDING AREA (105m*20m)= 2100 Sqm', false],
    ['(Capacity=5000 persons)', true],
    ['2. HOLDING AREA =2100 Sqm(Capacity=5000 persons)', false],
    ['3. TEMPORARY HOLDING AREA', false],
    ['(232m*18.40m)= 4278 Sqm', true],
    ['4. PLATFORM ENTRY', false],
    ['5. PLATFORM EXIT', false],
    ['6. FOB 1- 12m WIDE', false],
    ['7. FOB 2- 6m WIDE', false],
    ['8. TOILET', false],
    ['9. NEW STATION BUILDING (75M*20M)', false],
  ]),
});

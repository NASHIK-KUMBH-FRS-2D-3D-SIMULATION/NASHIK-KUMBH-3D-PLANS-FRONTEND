/**
 * Kasbe Sukene: the railway's own line diagram as the 2D plan, and how the CCTV plan is placed on it.
 *
 * Base drawing: "Kasbe Sukene" line diagram issued by the railway officials (received 17-12-2026),
 * kept exactly as received in public/plans/railway/ (docs/RAILWAY_LINE_DIAGRAMS.md). Units are the
 * drawing's own: PDF points on its A3 sheet (1191 × 842), x to the right, y downwards.
 *
 * As drawn: CSMT end on the left, BSL end on the right, the station building (C.L. KM 212.410) at the
 * top. Existing DN H.L. PF No. 1 (241.40 × 10.5 m) with the proposed extension to 555 m (PF 1 here),
 * the UP L.L. PF (288 × 10 m) with proposed PF 2 / 3 (555 m) below the main lines, FOB 1 (6 m) at
 * CH(−)256.60 m and FOB 2 (6 m) at CH(+)115.00 m, holding areas 1 and 2 (700 m² each) beside the
 * goods platform. The line diagram is NOT TO SCALE; placement is by what each item belongs to (see
 * railPlanKit.js). The drawing's FOB 1 stands beyond the CSMT end of the drawn platforms; the plan's
 * FOB-1 (on Platform 1, from the site survey) is placed on the platform, as surveyed.
 */
import { cautionFor, makeRail, sorted } from '../railPlanKit.js';

export const RAIL_PLAN = Object.freeze({
  station: 'kasbe',
  title: 'Kasbe Sukene',
  source: 'Line diagram issued by the railway officials (received 17-12-2026)',
  pdf: '/plans/railway/Kasbe_Sukene_Line_Diagram.pdf',
  /** On-screen copy: the same drawing without the sheet frame (scripts/railplan/make_svg.py). */
  svg: '/plans/railway/Kasbe_Sukene_Line_Diagram.svg',
  page: Object.freeze([1191, 842]),
  /** The railway's drawing frame on the sheet [x0, y0, x1, y1]. */
  frame: Object.freeze([0, 172.5, 1190.4, 669.8]),
  border: Object.freeze([0, 172.5, 1190.4, 669.8]),
  /** What the whole-plan view frames on screen: the drawing's content, edge to edge. */
  view: Object.freeze([2, 176, 1188, 666]),
});

/** Reference points read off the drawing (x in drawing points) and the plan chainage they match. */
export const RAIL_REFS = Object.freeze({
  stationBldg: { x: 452, planX: 56, what: 'Station building (C.L. of stn. bldg. @ KMS 212.410)' },
  fob2: { x: 536, planX: -40, what: 'CL of FOB 2, 6 m wide, at CH(+)115.00 m (plan FOB-2)' },
  pf1Csmt: { x: 358, planX: 180, what: 'CSMT end of DN H.L. PF No. 1' },
  pf1Bsl: { x: 626, planX: -470, what: 'BSL end of proposed H.L. PF No. 1 (555 m)' },
  pf23Csmt: { x: 347, planX: 180, what: 'CSMT end of UP L.L. PF / proposed PF 2 – 3' },
  pf23Bsl: { x: 643, planX: -420, what: 'BSL end of proposed PF 2 – 3 (555 m)' },
});

const R = RAIL_REFS;
/** Shared by every band: station building, FOB 2, the approaches out to both ends of the sheet. */
const COMMON = [
  [-1900, 1150],
  [-800, 790],
  [R.fob2.planX, R.fob2.x],
  [R.stationBldg.planX, R.stationBldg.x],
  [340, 200],
  [1000, 25],
];

export const X_TABLES = Object.freeze({
  /** PF 2 / 3 and everything on the far side (plan y ≤ 200). */
  isl: sorted([...COMMON, [R.pf23Csmt.planX, R.pf23Csmt.x], [R.pf23Bsl.planX, R.pf23Bsl.x]]),
  /** PF 1, the station building and the station side (plan y ≥ 222). */
  pf1: sorted([...COMMON, [R.pf1Csmt.planX, R.pf1Csmt.x], [R.pf1Bsl.planX, R.pf1Bsl.x]]),
});

/**
 * Across the line: PF 2 / 3 434 – 451 (UP L.L. PF), UP ML 430.6, DN ML 409.2, DN LL 390.3, PF 1
 * 372 – 386, station building 363 – 372, forecourt and road above it.
 */
export const Y_TABLE = sorted([
  [0, 540],
  [100, 490],
  [140, 466],
  [160, 455],
  [163.75, 451.5],
  [195, 434],
  [199.25, 431],
  [221.75, 390.3],
  [232.5, 386],
  [255, 372],
  [277.5, 362],
  [335, 345],
  [355, 336],
  [480, 300],
]);

/** Holding areas 1 and 2 (700 m² each), drawn side by side beside the goods platform. */
export const AREA_FITS = Object.freeze({
  HA1: Object.freeze({ plan: [90, 365, 170, 430], rail: [606, 358, 587, 345] }),
  HA2: Object.freeze({ plan: [-270, 365, -80, 470], rail: [630, 358, 609, 345] }),
});

const RAIL = makeRail({
  bands: [
    { id: 'isl', y: [-Infinity, 200], x: X_TABLES.isl },
    { id: 'pf1', y: [222, Infinity], x: X_TABLES.pf1 },
  ],
  y: Y_TABLE,
  areas: AREA_FITS,
});
export const { toRail, railPolyline, railHeading } = RAIL;

/** What the railway's drawing calls each plan region, where it names it differently. */
export const RAIL_NAMES = Object.freeze({
  PF1: 'DN H.L. PF No. 1 (with the proposed extension to 555 m) on the railway drawing',
  PF23: 'UP L.L. PF / proposed PF 2 – 3 on the railway drawing',
  FOB2: 'FOB 2, 6 m wide, CH(+)115.00 m on the railway drawing',
  HA1: 'Holding area 1 (700 m²) on the railway drawing',
  HA2: 'Holding area 2 (700 m²) on the railway drawing',
});

/** Short region names for the tags on the drawing. */
export const REGION_TAG = Object.freeze({
  APM: 'Manmad-side approaches',
  APD: 'Nashik-side approaches',
  PFB: 'Beside PF 1',
  ENT1: 'Forecourt',
  PRK: 'Parking',
  LCR: 'Level crossing',
});

export const RAIL_CAUTION = cautionFor('Kasbe Sukene');

/** The station in three parts along the line, the same in the portal and the exported PDF. */
export const RAIL_PARTS = Object.freeze([
  Object.freeze({ id: 'csmt', label: 'CSMT end', name: 'CSMT end: Nashik-side approaches, road under bridge 212/1', box: Object.freeze([2, 176, 330, 666]) }),
  Object.freeze({ id: 'centre', label: 'Station centre', name: 'Station centre: station building, PF 1, PF 2 / 3, FOBs, holding areas', box: Object.freeze([300, 176, 700, 666]) }),
  Object.freeze({ id: 'bsl', label: 'BSL end', name: 'BSL end: stabling and shunting lines, Manmad-side approaches', box: Object.freeze([680, 176, 1188, 666]) }),
]);

/** The export's plan page: the drawing inside its frame, the railway's legend block shown under it. */
export const RAIL_EXPORT = Object.freeze({
  crop: Object.freeze([1, 174, 1189.4, 668.5]),
  legendHole: Object.freeze([
    [770, 507],
    [976, 507],
    [976, 666],
    [770, 666],
  ]),
  railLegend: Object.freeze([
    ['1. HOLDING AREA 1 (700 SQM, 1500 CAPACITY)', false],
    ['2. HOLDING AREA 2 (700 SQM, 1500 CAPACITY)', false],
    ['3. PLATFORM ENTRY', false],
    ['4. PLATFORM EXIT', false],
    ['5. FOB 1', false],
    ['6. FOB 2', false],
    ['7. TOILET', false],
    ['8. STATION BUILDING', false],
    ['9. EI BUILDING (50.88M X 8.76 M)', false],
    ['10. OVERHEAD & UG TANK', false],
    ['11. HOLDING AREA -1 (State)', false],
    ['12. BUS STAND (State)', false],
    ['13. BUS STAND & HOLDING AREA -1 (State)', false],
  ]),
});

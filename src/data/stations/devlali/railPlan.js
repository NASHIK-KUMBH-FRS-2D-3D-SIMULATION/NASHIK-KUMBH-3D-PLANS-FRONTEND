/**
 * Devlali: the railway's own line diagram as the 2D plan, and how the CCTV plan is placed on it.
 *
 * Base drawing: "Devlali" line diagram issued by the railway officials (received 17-12-2026), kept
 * exactly as received in public/plans/railway/ (docs/RAILWAY_LINE_DIAGRAMS.md). Units are the
 * drawing's own: PDF points on its A3 sheet (1191 × 842), x right, y down.
 *
 * As drawn: CSMT end on the left, BSL end on the right, the station building (C.L. KMS 181-41) at the
 * top. H.L. passenger PF (576.05 m, PF 1), the DN / proposed UP & DN main lines, H.L. PF 2 & 3
 * (583.70 m island), the loops, proposed H.L. PF 4 (555 m); FOB 1 at CH(−)195.00 m and FOB 2 at
 * CH(+)36.00 m (proposed), the existing FOB beside the station building; holding areas 1 and 2
 * (2100 m² each) on the station side, CSMT end. NOT TO SCALE; placement by what each item belongs to
 * (railPlanKit.js). The plan's three FOBs are matched by place: FOB-1 (towards Nashik Road) the
 * drawing's FOB at CH(+)36, FOB-2 the existing FOB beside the station building, FOB-3 the drawing's
 * FOB at CH(−)195.
 */
import { cautionFor, makeRail, sorted } from '../railPlanKit.js';

export const RAIL_PLAN = Object.freeze({
  station: 'devlali',
  title: 'Devlali',
  source: 'Line diagram issued by the railway officials (received 17-12-2026)',
  pdf: '/plans/railway/Devlali_Line_Diagram.pdf',
  svg: '/plans/railway/Devlali_Line_Diagram.svg',
  page: Object.freeze([1191, 842]),
  frame: Object.freeze([0, 210.3, 1190.4, 631.9]),
  border: Object.freeze([0, 210.3, 1190.4, 631.9]),
  view: Object.freeze([2, 212, 1188, 630]),
});

export const RAIL_REFS = Object.freeze({
  stationBldg: { x: 480, planX: -75, what: 'Station building (C.L. of stn. bldg. @ KMS 181-41)' },
  fob36: { x: 519, planX: -150, what: 'CL of FOB at CH(+)36.00 m (plan FOB-1)' },
  fobExist: { x: 439.5, planX: 52, what: 'Existing FOB beside the station building (plan FOB-2)' },
  fob195: { x: 390, planX: 262, what: 'CL of FOB at CH(−)195.00 m (plan FOB-3)' },
  pf1Csmt: { x: 305, planX: 520, what: 'CSMT end of H.L. passenger PF (PF 1)' },
  pf1Bsl: { x: 580, planX: -230, what: 'BSL end of H.L. passenger PF (PF 1)' },
  pf23Csmt: { x: 307, planX: 450, what: 'CSMT end of H.L. PF 2 & 3' },
  pf23Bsl: { x: 588, planX: -200, what: 'BSL end of H.L. PF 2 & 3' },
  pf4Csmt: { x: 311, planX: 520, what: 'CSMT end of proposed H.L. PF 4' },
  pf4Bsl: { x: 558, planX: -230, what: 'BSL end of proposed H.L. PF 4' },
});

const R = RAIL_REFS;
const COMMON = [
  [-1300, 1150],
  [-510, 640],
  [R.fob36.planX, R.fob36.x],
  [R.stationBldg.planX, R.stationBldg.x],
  [R.fobExist.planX, R.fobExist.x],
  [R.fob195.planX, R.fob195.x],
  [800, 250],
  [1500, 20],
];

export const X_TABLES = Object.freeze({
  /** PF 4, the cleaning yard and the east side (plan y ≤ 160). */
  pf4: sorted([...COMMON, [R.pf4Csmt.planX, R.pf4Csmt.x], [R.pf4Bsl.planX, R.pf4Bsl.x]]),
  /** Island PF 2 & 3 (plan y 170 – 206). */
  isl: sorted([...COMMON, [R.pf23Csmt.planX, R.pf23Csmt.x], [R.pf23Bsl.planX, R.pf23Bsl.x]]),
  /** PF 1, the station building and the station side (plan y ≥ 216). */
  pf1: sorted([...COMMON, [R.pf1Csmt.planX, R.pf1Csmt.x], [R.pf1Bsl.planX, R.pf1Bsl.x]]),
});

/**
 * Across the line: proposed pit / stabling lines 505 – 555, PF 4 486 – 500, loops 462 – 475, PF 2 & 3
 * 440 – 456, main lines 415 – 437, PF 1 401 – 412, station building 384 – 403, circulating area
 * 350 – 370, holding areas and the road above.
 */
export const Y_TABLE = sorted([
  [0, 600],
  [40, 575],
  [98.75, 530],
  [127.5, 500],
  [152.5, 486],
  [156.25, 482],
  [173.75, 456],
  [202.5, 440],
  [206.5, 437],
  [221.75, 415],
  [226.25, 412],
  [252.5, 401],
  [271.25, 385],
  [395, 350],
  [420, 340],
  [600, 300],
]);

/** Holding areas 1 and 2 (2100 m² each), drawn side by side on the station side, CSMT end. */
export const AREA_FITS = Object.freeze({
  HA1: Object.freeze({ plan: [150, 435, 390, 585], rail: [420, 346, 306, 323] }),
});

const RAIL = makeRail({
  bands: [
    { id: 'pf4', y: [-Infinity, 160], x: X_TABLES.pf4 },
    { id: 'isl', y: [170, 206], x: X_TABLES.isl },
    { id: 'pf1', y: [216, Infinity], x: X_TABLES.pf1 },
  ],
  y: Y_TABLE,
  areas: AREA_FITS,
  // Approach poles at both ends: along the lines, clear of the drawing's "CSMT END" / "BSL END" labels
  zoneY: {
    APD: sorted([[0, 520], [129, 468], [260, 405], [300, 395]]),
    APM: sorted([[0, 520], [129, 468], [260, 405], [300, 395]]),
  },
});
export const { toRail, railPolyline, railHeading } = RAIL;

export const RAIL_NAMES = Object.freeze({
  PF1: 'H.L. passenger PF (576.05 m) on the railway drawing',
  PF23: 'H.L. PF 2 & 3 (583.70 m) on the railway drawing',
  PF4: 'Proposed H.L. PF 4 (555 m) on the railway drawing',
  FOB1: 'FOB at CH(+)36.00 m on the railway drawing',
  FOB2: 'Existing FOB beside the station building on the railway drawing',
  FOB3: 'FOB at CH(−)195.00 m on the railway drawing',
  HA1: 'Holding areas 1 and 2 (2100 m² each) on the railway drawing',
  CLY: 'Proposed pit / stabling lines on the railway drawing',
});

export const REGION_TAG = Object.freeze({
  HA1: 'Holding areas 1 & 2',
  APM: 'Nashik-side approaches',
  APD: 'LTT-side approaches',
  ROAD: 'Approach road',
  PRK: 'Parking',
  ENT1: 'Circulating area',
  SVC: 'Shed & office',
  EAST: 'East side entry',
  CLY: 'Cleaning yard',
});

export const RAIL_CAUTION = cautionFor('Devlali');

export const RAIL_PARTS = Object.freeze([
  Object.freeze({ id: 'csmt', label: 'CSMT end', name: 'CSMT end: LTT-side approaches, sidings', box: Object.freeze([2, 212, 310, 630]) }),
  Object.freeze({ id: 'centre', label: 'Station centre', name: 'Station centre: holding areas, station building, PF 1 – 4, FOBs', box: Object.freeze([290, 212, 640, 630]) }),
  Object.freeze({ id: 'bsl', label: 'BSL end', name: 'BSL end: loops, military siding, LC 86, Nashik-side approaches', box: Object.freeze([620, 212, 1188, 630]) }),
]);

export const RAIL_EXPORT = Object.freeze({
  crop: Object.freeze([1, 212, 1189.4, 630.5]),
  legendHole: Object.freeze([
    [948, 501],
    [1189.4, 501],
    [1189.4, 621],
    [948, 621],
  ]),
  railLegend: Object.freeze([
    ['1. HOLDING AREA 1-2100 SQM (CAPACITY-5000)', false],
    ['2. HOLDING AREA 2-2100 SQM (CAPACITY-5000)', false],
    ['3. PLATFORM ENTRY', false],
    ['4. PLATFORM EXIT', false],
    ['5. FOB 1', false],
    ['6. FOB 2', false],
    ['7. TOILET', false],
    ['8. STATION BUILDING', false],
    ['9. EI BUILDING(G+1)-50.88 X 8.76M', false],
    ['10. OC BUILDING(G.F.)-33.69 X 8.76M', false],
    ['11. OVERHEAD-2.5 LAKH LTR. & UG TANK-2.0 LAKH LTR.', false],
    ['12. STP-100KLD', false],
  ]),
});

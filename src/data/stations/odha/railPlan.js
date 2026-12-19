/**
 * Odha: the railway's own line diagram as the 2D plan, and how the CCTV plan is placed on it.
 *
 * Base drawing: Odha "Site plan" line diagram issued by the railway officials (received
 * 17-12-2026), kept exactly as received in public/plans/railway/ (docs/RAILWAY_LINE_DIAGRAMS.md).
 * Units are the drawing's own: PDF points on its A3 sheet (1191 × 842), x right, y down.
 *
 * As drawn: CSMT end on the left, BSL end on the right, the station building (C.L. KM 198.649) at the
 * top. DN H.L. PF (551.80 × 7.35 m, proposed PF 1 551.8 × 10 m) on the station side, the DN / UP
 * lines, UP H.L. PF (541.80 × 7.35 m, proposed PF 2 / 3 555 m) beyond; FOB 1 (6 m) at CH(+)136.00 m,
 * FOB 2 (6 m) at CH(+)487.00 m, the existing FOB at CH(+)52.10 m (to be dismantled), holding areas 1
 * and 2 (1100 m² each) left of the station building. NOT TO SCALE; placement by what each item
 * belongs to (railPlanKit.js). The FOBs are matched by place: the plan's FOB-2 (by the station) is
 * the drawing's FOB 1, the plan's FOB-1 (towards Manmad) the drawing's FOB 2.
 */
import { cautionFor, makeRail, sorted } from '../railPlanKit.js';

export const RAIL_PLAN = Object.freeze({
  station: 'odha',
  title: 'Odha Site Plan',
  source: 'Line diagram issued by the railway officials (received 17-12-2026)',
  pdf: '/plans/railway/Odha_Line_Diagram.pdf',
  svg: '/plans/railway/Odha_Line_Diagram.svg',
  page: Object.freeze([1191, 842]),
  frame: Object.freeze([12.6, 121.2, 1177.8, 721.0]),
  border: Object.freeze([0, 108.6, 1190.4, 733.6]),
  view: Object.freeze([14, 123, 1176, 719]),
});

export const RAIL_REFS = Object.freeze({
  stationBldg: { x: 606, planX: 11, what: 'Station building (C.L. stn. bldg. KM 198.649)' },
  fob1Rail: { x: 689, planX: -25, what: 'CL of FOB 1, 6 m wide, at CH(+)136.00 m (plan FOB-2)' },
  fob2Rail: { x: 887, planX: -560, what: 'CL of FOB 2, 6 m wide, at CH(+)487.00 m (plan FOB-1)' },
  pf1Csmt: { x: 517, planX: 30, what: 'CSMT end of DN H.L. PF' },
  pf1Bsl: { x: 893, planX: -620, what: 'BSL end of proposed H.L. PF No. 1' },
  pf23Csmt: { x: 548, planX: 30, what: 'CSMT end of UP H.L. PF' },
  pf23Bsl: { x: 959, planX: -620, what: 'BSL end of proposed PF 2 / 3' },
});

const R = RAIL_REFS;
const COMMON = [
  [-5000, 1165],
  [-1000, 1000],
  [R.fob2Rail.planX, R.fob2Rail.x],
  [R.fob1Rail.planX, R.fob1Rail.x],
  [R.stationBldg.planX, R.stationBldg.x],
  [230, 400],
  [1100, 60],
];

export const X_TABLES = Object.freeze({
  /** PF 2 / 3 and the far side (plan y ≤ 190). */
  isl: sorted([...COMMON, [R.pf23Csmt.planX, R.pf23Csmt.x], [R.pf23Bsl.planX, R.pf23Bsl.x], [55, 530]]),
  /** PF 1, the station building and the station side (plan y ≥ 228). */
  pf1: sorted([...COMMON, [R.pf1Csmt.planX, R.pf1Csmt.x], [R.pf1Bsl.planX, R.pf1Bsl.x], [55, 500]]),
});

/**
 * Across the line: UP H.L. PF 453 – 472, UP LL 448, UP ML 411.4, DN ML 374, DN LL 337.6, DN H.L. PF
 * 315 – 330, entry / exit and the covered road, station building 268 – 288.
 */
export const Y_TABLE = sorted([
  [0, 560],
  [70, 525],
  [152.5, 476],
  [156.25, 472],
  [183.75, 453],
  [187.5, 448],
  [210, 392],
  [230, 337.6],
  [233.75, 330],
  [257.5, 315],
  [260, 288],
  [278.75, 268],
  [300, 258],
  [400, 248],
  [500, 240],
]);

/** Holding areas 1 and 2 (1100 m² each), drawn side by side left of the station building. */
export const AREA_FITS = Object.freeze({
  HA1: Object.freeze({ plan: [-170, 340, 30, 460], rail: [516, 296, 412, 272] }),
});

const RAIL = makeRail({
  bands: [
    { id: 'isl', y: [-Infinity, 190], x: X_TABLES.isl },
    { id: 'pf1', y: [228, Infinity], x: X_TABLES.pf1 },
  ],
  y: Y_TABLE,
  areas: AREA_FITS,
  // Manmad-side approach poles: on the DN / UP lines, clear of the drawing's "BSL END" label
  zoneY: { APM: sorted([[0, 525], [138, 486], [244, 344], [300, 330]]) },
});
export const { toRail, railPolyline, railHeading } = RAIL;

export const RAIL_NAMES = Object.freeze({
  PF1: 'DN H.L. PF (proposed H.L. PF No. 1) on the railway drawing',
  PF23: 'UP H.L. PF (proposed PF 2 / 3) on the railway drawing',
  FOB1: 'FOB 2, 6 m wide, CH(+)487.00 m on the railway drawing',
  FOB2: 'FOB 1, 6 m wide, CH(+)136.00 m on the railway drawing',
  HA1: 'Holding areas 1 and 2 (1100 m² each) on the railway drawing',
});

export const REGION_TAG = Object.freeze({
  HA1: 'Holding areas 1 & 2',
  APM: 'Manmad-side approaches',
  APD: 'Nashik-side approaches',
  ENT1: 'Forecourt',
  EAST: 'PF-3 side entry',
  PRK: 'Parking',
});

export const RAIL_CAUTION = cautionFor('Odha');

export const RAIL_PARTS = Object.freeze([
  Object.freeze({ id: 'csmt', label: 'CSMT end', name: 'CSMT end: Nashik-side approaches, bridges 198/1 – 198/2', box: Object.freeze([14, 123, 420, 719]) }),
  Object.freeze({ id: 'centre', label: 'Station centre', name: 'Station centre: holding areas, station building, PF 1, PF 2 / 3, FOBs', box: Object.freeze([400, 123, 980, 719]) }),
  Object.freeze({ id: 'bsl', label: 'BSL end', name: 'BSL end: platform ends, Manmad-side approaches', box: Object.freeze([960, 123, 1176, 719]) }),
]);

export const RAIL_EXPORT = Object.freeze({
  crop: Object.freeze([14, 123, 1176.4, 719.6]),
  legendHole: Object.freeze([
    [108, 542],
    [432, 542],
    [432, 696],
    [108, 696],
  ]),
  railLegend: Object.freeze([
    ['1. HOLDING AREA 1 55 X 20m= 1100sqm(Capacity=2500)', false],
    ['2. HOLDING AREA 2 55 X 20m= 1100sqm(Capacity=2500)', false],
    ['3. PLATFORM ENTRY', false],
    ['4. PLATFORM EXIT', false],
    ['5. FOB 1', false],
    ['6. FOB 2', false],
    ['7. TOILET', false],
    ['8. STATION BUILDING', false],
    ['9. Proposed EI Building', false],
    ['10. OVERHEAD & UG TANK', false],
  ]),
});

import { LCS, PLAT } from './frame.js';

/**
 * Site geometry: platforms, 20 buildings, paved/parking/holding/yard areas, roads, gates, walkways, yard tracks.
 * Ported verbatim from Nashik_Road_CCTV_Plan_Survey_01-12-2026.html.
 */

export const PLATS = Object.freeze([
  { z: 'PF4', x0: PLAT.PF4[0], y0: 70, x1: PLAT.PF4[1], y1: 104, lab: 'PLATFORM 4 · 610 m' },
  { z: 'PF23', x0: PLAT.PF23[0], y0: 140, x1: PLAT.PF23[1], y1: 200, lab: 'PLATFORM 2 / 3 · 650 m' },
  { z: 'PF1', x0: PLAT.PF1[0], y0: 236, x1: PLAT.PF1[1], y1: 270, lab: 'PLATFORM 1' },
  { z: 'PCL', x0: -440, y0: 240, x1: -331, y1: 266, lab: '', ext: 1 },
]);

export const BLDS = Object.freeze(
  [
    { z: 'PCL', x0: -330, x1: -292, y0: 282, y1: 326, n: 'Parcel office', h: 5 },
    { z: 'STN', x0: -285, x1: -210, n: 'Godavari waiting hall · 5 rooms', h: 5.5, indoor: 1, rooms: 5 },
    { z: 'STN', x0: -208, x1: -193, n: 'Lobby', h: 5, indoor: 1 },
    ...[0, 1, 2, 3].map((h) => ({
      z: 'STN',
      x0: -191 + h * 16,
      x1: -175 + h * 16,
      n: 'Waiting hall ' + (h + 1),
      h: 5,
      indoor: 1,
    })),
    { z: 'STN', x0: -125, x1: -97, n: 'Booking / reservation', h: 6.5, indoor: 1 },
    { z: 'STN', x0: -95, x1: -81, n: 'Medical hall', h: 5 },
    { z: 'ENT2', x0: -79, x1: -63, n: '2nd entry hall', h: 6, indoor: 1 },
    { z: 'STN', x0: -59, x1: 32, n: 'Main station building', h: 9 },
    { z: 'NBLD', x0: 40, x1: 110, n: 'New station building', h: 11 },
    { z: 'PF1', x0: 222, x1: 248, y0: 284, y1: 322, n: 'SSE/Tele office', h: 4.5 },
    { z: 'PF1', x0: 254, x1: 280, y0: 284, y1: 322, n: 'SSE/Signal office', h: 4.5 },
    { z: 'PF1', x0: 286, x1: 312, y0: 284, y1: 322, n: 'Relay / IPS room', h: 4.5 },
    { z: 'GDS', x0: 885, x1: 915, y0: 284, y1: 322, n: 'Goods office', h: 4.5 },
    { z: 'PF4B', x0: -235, x1: -195, y0: 14, y1: 38, n: 'PF-4 reservation counter', h: 4.5 },
    { z: 'PF4B', x0: -92, x1: -62, y0: 14, y1: 40, n: 'Kumbh office', h: 4.5 },
    { z: 'PF4B', x0: -54, x1: -30, y0: 14, y1: 40, n: 'Warehouse', h: 5 },
    { z: 'PF4B', x0: -20, x1: 12, y0: 14, y1: 40, n: 'Health centre', h: 4.5 },
  ].map((b) => Object.assign({ y0: 282, y1: 330 }, b))
);

export const AREAS = Object.freeze([
  ['ENT1', -52, 348, 40, 440, 'pave', 'FIRST ENTRY · FORECOURT'],
  ['ENT2', -125, 348, -60, 440, 'pave', 'SECOND ENTRY'],
  ['EXPK', 96, 348, 158, 440, 'park', 'BACK-SIDE PARKING'],
  ['HOP', 164, 348, 208, 440, 'park', 'HA PARKING'],
  ['PCL', -440, 346, -338, 440, 'park', 'PARCEL OFFICE PARKING'],
  ['HA1', 255, 348, 347, 444, 'sand', ''],
  ['HA2', 352, 348, 444, 444, 'sand', ''],
  ['YD1', 330, 238, 880, 328, 'yard', 'YARD 1'],
  ['YD2', 470, 352, 660, 440, 'yard', 'YARD 2'],
  ['YD3', 680, 352, 870, 440, 'yard', 'YARD 3'],
  ['YD4', 700, 68, 960, 104, 'yard', 'YARD 4 (PF-4 side)'],
  ['PF4B', -170, 6, -126, 24, 'park', 'FOB PARKING'],
]);

export const ROADS = Object.freeze([
  [-640, 444, 1300, 458, 'STATION ROAD'],
  [-543, 54, 1203, 66, 'PF-4 BACK ROAD'],
  ...LCS.map((l) => [l.x - 6, -24, l.x + 6, 478, '']),
]);

export const GATES = Object.freeze([
  ['HA1', 280, 444, 'ENTRY', 'in'],
  ['HA2', 380, 444, 'ENTRY', 'in'],
  ['HA1', 325, 348, 'EXIT → PF-1', 'out'],
  ['HA2', 420, 348, 'EXIT → PF-1', 'out'],
]);

export const WALKS = Object.freeze([
  {
    z: ['HA1', 'HA2', 'PF1'],
    k: 'out',
    pts: [
      [420, 348],
      [420, 341],
      [211, 341],
      [211, 253],
      [204, 253],
    ],
    lab: 'EXIT WALKWAY → PF-1 (past Relay / IPS room & SSE offices)',
  },
  { z: ['HA1'], k: 'out', pts: [[325, 348], [325, 341]] },
  { z: ['HA1'], k: 'in', pts: [[280, 474], [280, 446]], lab: 'ENTRY from Station Road' },
  { z: ['HA2'], k: 'in', pts: [[380, 474], [380, 446]], lab: 'ENTRY from Station Road' },
  { z: ['ENT1'], k: 'two', pts: [[-20, 452], [-20, 332]] },
  { z: ['ENT2'], k: 'two', pts: [[-100, 452], [-100, 332]] },
  { z: ['EXPK'], k: 'two', pts: [[127, 346], [127, 286]] },
]);

/**
 * Yard and siding tracks, checked against OpenStreetMap (rail ways around Nashik Road station,
 * 2026-12-03) and Esri World Imagery. Positions along the line (x) follow OSM; the spacing across
 * the line (y) is schematic, as in the rest of the plan.
 *  - Yard 1 (station side, x ≈ 300–880): 3 tracks — the long siding that runs on to the end
 *    shunt (y 248), the yard line beside it (262) and the line by the goods shed (290).
 *  - Yards 2 / 3: the 2 goods-shed lines (long sheds with wagons), one run x 470–870, branching
 *    off the goods-shed line at x ≈ 400.
 *  - Yard 4 (PF-4 side): 1 stabling line, x ≈ 720–960, joined to the PF-4 line at its Devlali end.
 */
export const YTRK = Object.freeze({
  YD1: [248, 262, 290],
  YD2: [380, 412],
  YD3: [380, 412],
  YD4: [86],
});

/**
 * Smooth turnout between two parallel tracks: a reverse (S) curve leaving `from` along its track
 * and arriving on `to` along that track — tangent at both ends, no kinks. Worked in metres (the
 * plan's y is scaled by 0.4), sampled about every 2.5 m, returned in plan points.
 * @param {[number, number]} from plan point on the parent track
 * @param {[number, number]} to plan point on the branch track
 */
export function turnoutCurve(from, to) {
  const KYM = 0.4;
  const [x0, y0] = from;
  const [x1, y1] = to;
  const h = (x1 - x0) / 2;
  const L = Math.hypot(x1 - x0, (y1 - y0) * KYM);
  const n = Math.max(6, Math.ceil(L / 2.5));
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = (1 - t) ** 3;
    const b = 3 * (1 - t) ** 2 * t;
    const c = 3 * (1 - t) * t * t;
    const d = t ** 3;
    out.push([a * x0 + b * (x0 + h) + c * (x1 - h) + d * x1, a * y0 + b * y0 + c * y1 + d * y1]);
  }
  return out;
}

/** Turnouts from the running lines into the yards (each leaves and joins tangentially). */
export const YARD_LINKS = Object.freeze([
  { z: 'YD1', pts: turnoutCurve([290, 224], [340, 248]) },
  { z: 'YD1', pts: turnoutCurve([360, 248], [400, 262]) },
  { z: 'YD1', pts: turnoutCurve([420, 262], [460, 290]) },
  { z: 'YD2', pts: turnoutCurve([480, 290], [560, 380]) },
  { z: 'YD2', pts: turnoutCurve([580, 380], [630, 412]) },
  { z: 'YD4', pts: turnoutCurve([940, 86], [1000, 116]) },
  // Yard 1 has access at both ends: its yard line also joins the long siding at the Devlali end
  { z: 'GDS', pts: turnoutCurve([1020, 262], [1070, 248]) },
]);

/** Where each yard track starts (the end of its turnout) and ends, x. */
export const YD1_START = Object.freeze({ 248: 340, 262: 400, 290: 460 });
/** Yard 1 track ends: 248 runs on to the end shunt, 262 turns out to it, 290 ends at a buffer stop. */
export const YD1_END = Object.freeze({ 248: 880, 262: 1020, 290: 860 });

/**
 * Goods sheds in the yards (visual; positions placed clear of the surveyed camera poles): a
 * raised goods platform with a roofed shed over it and its line(s), built like the platform
 * shelters. Plan coordinates; `yc` is the column line.
 */
export const GOODS_PLATFORMS = Object.freeze([
  { z: 'YD1', x0: 480, x1: 760, y0: 296, y1: 316 },
  { z: 'YD2', x0: 520, x1: 850, y0: 388, y1: 404 },
]);
export const GOODS_SHEDS = Object.freeze([
  { z: 'YD1', x0: 500, x1: 690, y0: 282, y1: 320, yc: 306 },
  { z: 'YD2', x0: 530, x1: 640, y0: 372, y1: 420, yc: 396 },
  { z: 'YD3', x0: 700, x1: 850, y0: 372, y1: 420, yc: 396 },
]);
export const GOODS_START = Object.freeze({ 380: 560, 412: 630 });

/**
 * Parcel siding: a dead-end dock line along the back (station-side) face of the parcel platform
 * (the PF-1 extension), its buffer stop right beside the parcel office — parcels go from the
 * office door to the vans on the siding or to trains at PF-1 without crossing any track. It joins
 * the PF-1 line beyond the platform end (turnout facing Manmad), as OSM shows the parcel line
 * running on the platform side and joining the PF-1 line past the platform.
 */
export const PARCEL_SIDING = Object.freeze([[-336, 272], ...turnoutCurve([-440, 272], [-560, 224])]);
/** Buffer stop at the parcel office end of the parcel siding (plan x). */
export const PARCEL_BUFFER_X = -336;

export const HAX = Object.freeze({
  HA1: [255, 347],
  HA2: [352, 444],
});

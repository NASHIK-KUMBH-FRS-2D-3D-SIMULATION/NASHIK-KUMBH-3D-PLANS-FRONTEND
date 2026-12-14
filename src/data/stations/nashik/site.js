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
 * Yard and siding tracks taken from OpenStreetMap (rail ways round Nashik Road, 2026-12-03),
 * cross-checked with Esri World Imagery. Every turnout and track end below is the OSM position
 * along the line (x, m from the station building); the spacing across the line (y) is schematic,
 * as in the rest of the plan.
 *  - Yard 1 (station side): the long siding leaves the PF-1 line at x 211–251 and runs on to the
 *    end shunt; the yard line leaves it at 251–300, runs to 1027 and rejoins it at 1090 (access
 *    at both ends); the goods-shed line leaves the yard line at 310–400 and ends at 864.
 *  - Goods lines (Yards 2 / 3): line B leaves the goods-shed line at x 405 (straight from 559,
 *    ends 812), line A at x 440 (straight from 576, ends 827).
 *  - Yard 4 (PF-4 side): one stabling line, dead end at x 720, joining the PF-4 loop at 931–973.
 *  - A crossover between the two main lines just past Platform 2 / 3 (x 518 → 605).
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

/** Bhusawal-side stabling lines (plan y), with where each starts after the ladder. */
export const STABLING_LINES = Object.freeze(
  [
    [104.75, -490],
    [93.5, -440],
    [82.25, -390],
    [71, -340],
  ].map(([y, x0]) => Object.freeze({ z: 'STB', y, x0, x1: -150, stop1: true }))
);

/** Straight yard tracks: zone, y, x from → to, and which ends have a buffer stop. */
export const YARD_TRACKS = Object.freeze([
  { z: 'YD1', y: 248, x0: 251, x1: 880 },
  { z: 'GDS', y: 248, x0: 880, x1: 1268, stop1: true }, // on to the end shunt (survey)
  { z: 'YD1', y: 262, x0: 300, x1: 880 },
  { z: 'GDS', y: 262, x0: 880, x1: 1027 },
  { z: 'YD1', y: 290, x0: 400, x1: 864, stop1: true },
  { z: 'YD2', y: 412, x0: 559, x1: 670 },
  { z: 'YD3', y: 412, x0: 670, x1: 812, stop1: true },
  { z: 'YD2', y: 380, x0: 576, x1: 670 },
  { z: 'YD3', y: 380, x0: 670, x1: 827, stop1: true },
  { z: 'YD4', y: 86, x0: 720, x1: 931, stop0: true },
  // Bhusawal-side stabling lines (survey team comment 04-12-2026): 4 lines on the PF-4 side at the
  // Manmad end, between the PF-4 line and the PF-4 back road, 4.5 m apart, fed by a ladder off the
  // PF-4 line just past the Manmad-side LC; buffer stops 18 m short of the PF-4 platform.
  // POSITION TO BE CONFIRMED AT SITE (not in OSM; placed in the free strip seen on the imagery).
  ...STABLING_LINES,
]);

/** Turnouts (smooth, tangent at both ends) joining the yard tracks and the running lines. */
export const YARD_LINKS = Object.freeze([
  { z: 'YD1', pts: turnoutCurve([211, 224], [251, 248]) },
  { z: 'YD1', pts: turnoutCurve([255, 248], [300, 262]) },
  { z: 'YD1', pts: turnoutCurve([310, 262], [400, 290]) },
  { z: 'YD2', pts: turnoutCurve([405, 290], [559, 412]) },
  { z: 'YD2', pts: turnoutCurve([440, 290], [576, 380]) },
  { z: 'YD4', pts: turnoutCurve([931, 86], [973, 116]) },
  { z: 'GDS', pts: turnoutCurve([1027, 262], [1090, 248]) },
  { z: 'YD1', pts: turnoutCurve([518, 128], [605, 212]) }, // crossover between the main lines
  // Stabling-line ladder: off the PF-4 line, then each line off the one before
  { z: 'STB', pts: turnoutCurve([-538, 116], [-490, 104.75]) },
  { z: 'STB', pts: turnoutCurve([-482, 104.75], [-440, 93.5]) },
  { z: 'STB', pts: turnoutCurve([-432, 93.5], [-390, 82.25]) },
  { z: 'STB', pts: turnoutCurve([-382, 82.25], [-340, 71]) },
]);

/**
 * Goods sheds in the yards (visual; positions placed clear of the surveyed camera poles): a
 * raised goods platform with a roofed shed over it and its line(s), built like the platform
 * shelters. Plan coordinates; `yc` is the column line.
 */
export const GOODS_PLATFORMS = Object.freeze([
  // Starts at x 500 with its shed: the Yard 2 goods line curves across x 480–495 (it ran under
  // the platform's old end at 480)
  { z: 'YD1', x0: 500, x1: 760, y0: 296, y1: 316 },
  { z: 'YD2', x0: 585, x1: 805, y0: 388, y1: 404 },
]);
export const GOODS_SHEDS = Object.freeze([
  { z: 'YD1', x0: 500, x1: 690, y0: 282, y1: 320, yc: 306 },
  { z: 'YD2', x0: 590, x1: 645, y0: 372, y1: 420, yc: 396 },
  { z: 'YD3', x0: 700, x1: 805, y0: 372, y1: 420, yc: 396 },
]);
export const GOODS_START = Object.freeze({ 380: 560, 412: 630 });

/**
 * Parcel siding: a dead-end dock line along the back (station-side) face of the parcel platform
 * (the PF-1 extension), its buffer stop right beside the parcel office — parcels go from the
 * office door to the vans on the siding or to trains at PF-1 without crossing any track. It joins
 * the PF-1 line beyond the platform end (turnout facing Manmad), as OSM shows the parcel line
 * running on the platform side and joining the PF-1 line past the platform.
 */
export const PARCEL_SIDING = Object.freeze([[-336, 272], ...turnoutCurve([-440, 272], [-532, 224])]); // clear of the LC road at x −549
/** Buffer stop at the parcel office end of the parcel siding (plan x). */
export const PARCEL_BUFFER_X = -336;

/**
 * Covered passage beside the parcel office (its Manmad-end side): from the platform frontage,
 * under the same roof line as the platform canopy, through to the parcel parking at the back, so
 * parcels and people go between Platform 1 and the vehicles under cover (visual placement).
 */
export const PARCEL_PASSAGE = Object.freeze({ x0: -337.6, x1: -331, y0: 282, y1: 349 });

export const HAX = Object.freeze({
  HA1: [255, 347],
  HA2: [352, 444],
});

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
  ['PCL', -440, 346, -338, 440, 'pave', 'PARCEL OUTSIDE AREA'],
  ['HA1', 255, 348, 347, 444, 'sand', ''],
  ['HA2', 352, 348, 444, 444, 'sand', ''],
  ['YD1', 330, 238, 880, 328, 'ballast', 'YARD 1'],
  ['YD2', 470, 352, 660, 440, 'ballast', 'YARD 2'],
  ['YD3', 680, 352, 870, 440, 'ballast', 'YARD 3'],
  ['YD4', 700, 68, 960, 104, 'ballast', 'YARD 4 (PF-4 side)'],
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

export const YTRK = Object.freeze({
  YD1: [248, 262, 276, 290, 304, 318],
  YD2: [364, 380, 396, 412, 428],
  YD3: [364, 380, 396, 412, 428],
  YD4: [76, 86, 96],
});

export const HAX = Object.freeze({
  HA1: [255, 347],
  HA2: [352, 444],
});

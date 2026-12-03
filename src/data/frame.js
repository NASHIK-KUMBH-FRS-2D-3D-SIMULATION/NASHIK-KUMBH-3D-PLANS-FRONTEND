/**
 * Coordinate frame, platform lanes, chainage bounds, level crossings, and world bounds.
 * Ported verbatim from Nashik_Road_CCTV_Plan_Survey_01-12-2026.html.
 */

export const Y = Object.freeze({
  pf4: [70, 104],
  isl: [140, 200],
  pf1: [236, 270],
  bld: [282, 330],
});

export const LANE = Object.freeze({
  ofc4: 72,
  cam4: 78,
  ofc23: 170,
  cam3: 146,
  cam2: 194,
  cam1: 261,
  ofc1: 267,
});

export const BAND = Object.freeze({
  PF4: [84, 100],
  PF3: [154, 167],
  PF2: [173, 186],
  ISL: [154, 186],
  PF1: [240, 254],
});

/**
 * Midpoint Y of a platform band.
 * @param {keyof typeof BAND} b
 * @returns {number}
 */
export const cy = (b) => (BAND[b][0] + BAND[b][1]) / 2;

/** Main running lines (plan y), as drawn in the master plan. */
export const MAIN_LINES_Y = Object.freeze([116, 128, 212, 224]);

/** Across-track scale: 1 plan unit ≈ 0.4 m. */
export const KY = 0.4;

export const PLAT = Object.freeze({
  PF1: [-331, 204],
  PF23: [-258, 380],
  PF4: [-132, 479],
});

export const LC = Object.freeze({
  x: 1209,
  km: "1.19 km",
  name: "LC 1.19 km (Devlali side)",
  z: ["GDS", "LCR"],
});

export const LCM = Object.freeze({
  x: -549,
  km: "0.52 km",
  name: "LC 0.52 km (Manmad / Odha side)",
  z: ["PCL"],
});

export const LCS = Object.freeze([LCM, LC]);

export const WORLD = Object.freeze([-650, -54, 1310, 484]);

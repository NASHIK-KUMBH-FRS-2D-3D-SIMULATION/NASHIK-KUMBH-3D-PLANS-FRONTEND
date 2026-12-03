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

/** Display names of the platform bands (signs on the FOBs, platform-number boards). */
export const BAND_NAMES = Object.freeze({
  PF4: { en: 'Platform 4', hi: 'प्लेटफार्म 4' },
  PF3: { en: 'Platform 3', hi: 'प्लेटफार्म 3' },
  PF2: { en: 'Platform 2', hi: 'प्लेटफार्म 2' },
  ISL: { en: 'Platforms 2 / 3', hi: 'प्लेटफार्म 2 / 3' },
  PF1: { en: 'Platform 1', hi: 'प्लेटफार्म 1' },
  END: { en: 'Exit', hi: 'निकास' },
});

/** Plan y span of the running lines (level-crossing decks, track-side ground). */
export const TRACK_BAND = Object.freeze([104, 236]);

/** Chainage limits of the modelled main lines. */
export const X_LIMITS = Object.freeze([-640, 1300]);

/** Lines carrying 25 kV overhead equipment, with the side the masts stand on. */
export const OHE_LINES = Object.freeze([
  { y: 116, mastY: 110, x0: -630, x1: 1290 },
  { y: 128, mastY: 134, x0: -630, x1: 1290 },
  { y: 212, mastY: 206, x0: -630, x1: 1290 },
  { y: 224, mastY: 230, x0: -630, x1: 1290 },
]);

/**
 * Train runs (SIMULATED): line (plan y), direction, coaches, platform stop chainage, timing
 * offset (s); `pf` is the platform the run serves when the crowd scenario drives the trains.
 */
export const TRAIN_RUNS = Object.freeze([
  { y: 224, dir: 1, coaches: 16, stopX: -60, kind: 'mail', phase: 0, pf: 'PF1' },
  { y: 212, dir: -1, coaches: 14, stopX: 40, kind: 'express', phase: 55, pf: 'PF2' },
  { y: 128, dir: 1, coaches: 12, stopX: 70, kind: 'emu', phase: 105, pf: 'PF3' },
  { y: 116, dir: -1, coaches: 40, stopX: null, kind: 'freight', phase: 30 },
  // Scenario only: passenger train at Platform 4 (the freight is held while a scenario runs)
  { y: 116, dir: -1, coaches: 16, stopX: 170, kind: 'mail', phase: 0, pf: 'PF4', scenarioOnly: true },
]);

/** Direction labels at the two ends of the modelled line (Manmad end first). */
export const ENDS = Object.freeze(['← MANMAD (north)', 'DEVLALI / MUMBAI (LTT) (south) →']);

/** Names of the main lines, in MAIN_LINES_Y order. */
export const LINE_NAMES = Object.freeze(['PF-4 line', 'PF-3 line', 'PF-2 line', 'PF-1 line']);

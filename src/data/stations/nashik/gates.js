/**
 * Station entries and exits, taken from what the plan already shows (no new openings added):
 * the two entries and the PF-1 exit on Station Road, the holding-area entry, and the stairs /
 * skywalk / slope at the ends of the foot over bridges (see FOBS `ends`).
 * Positions are plan coordinates (x m, y plan units) at the gate; `zone` is the plan region.
 *
 * `inShare` / `outShare`: share of people using each gate in the crowd simulation, and `widthM`:
 * assumed clear walking width (gives the gate's capacity). These are simulation assumptions, not
 * survey values — ENGINEERING REFERENCE REQUIRED – NOT VERIFIED.
 */

/** @typedef {{ id: string, widthM: number, name: string, side: 'Station Road side' | 'PF-4 side', zone: string, x: number, y: number, use: 'in' | 'out' | 'both', inShare: number, outShare: number }} Gate */

/** @type {readonly Gate[]} */
export const GATES = Object.freeze([
  { id: 'G1', widthM: 12, name: 'First entry (main forecourt)', side: 'Station Road side', zone: 'ENT1', x: -13, y: 332, use: 'both', inShare: 0.32, outShare: 0.26 },
  { id: 'G2', widthM: 6, name: 'Second entry', side: 'Station Road side', zone: 'ENT2', x: -71, y: 332, use: 'both', inShare: 0.14, outShare: 0.12 },
  { id: 'G3', widthM: 6, name: 'PF-1 exit (back-side parking)', side: 'Station Road side', zone: 'EXPK', x: 127, y: 346, use: 'out', inShare: 0, outShare: 0.16 },
  { id: 'G4', widthM: 10, name: 'Holding area entry (Station Road)', side: 'Station Road side', zone: 'HA1', x: 280, y: 474, use: 'in', inShare: 0.14, outShare: 0 },
  { id: 'G5', widthM: 3, name: 'FOB-1 stairs, station frontage', side: 'Station Road side', zone: 'FOB1', x: -240, y: 281, use: 'both', inShare: 0.06, outShare: 0.06 },
  { id: 'G6', widthM: 3, name: 'FOB-5 stairs, SSE office side', side: 'Station Road side', zone: 'FOB5', x: 185, y: 302, use: 'both', inShare: 0.05, outShare: 0.06 },
  { id: 'G7', widthM: 4, name: 'FOB-2 skywalk, PF-4 outside', side: 'PF-4 side', zone: 'FOB2', x: -186, y: 6, use: 'both', inShare: 0.09, outShare: 0.1 },
  { id: 'G8', widthM: 4, name: 'FOB-3 slope, PF-4 back road', side: 'PF-4 side', zone: 'FOB3', x: -164, y: 32, use: 'both', inShare: 0.08, outShare: 0.12 },
  { id: 'G9', widthM: 3, name: 'FOB-5 stairs, PF-4 side', side: 'PF-4 side', zone: 'FOB5', x: 185, y: 18, use: 'both', inShare: 0.06, outShare: 0.06 },
  { id: 'G10', widthM: 3, name: 'FOB-1 ground, PF-4 north end', side: 'PF-4 side', zone: 'FOB1', x: -240, y: 72, use: 'both', inShare: 0.06, outShare: 0.06 },
]);

export const ENTRIES = Object.freeze(GATES.filter((g) => g.use !== 'out'));
export const EXITS = Object.freeze(GATES.filter((g) => g.use !== 'in'));

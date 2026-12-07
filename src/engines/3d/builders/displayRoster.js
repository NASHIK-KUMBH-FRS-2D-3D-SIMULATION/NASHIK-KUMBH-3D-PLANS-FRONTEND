/**
 * What the passenger information displays show (IPIS: coach guidance, platform and train
 * indication boards). SIMULATED content for a realistic look: train numbers and names of trains
 * that call at Nashik Road; times and platforms are illustrative, not a timetable.
 */

/** @typedef {{ no: string, name: string, time: string, ad: 'A' | 'D', via: string }} DisplayTrain */

/** @type {Record<string, DisplayTrain>} by platform number */
const BY_PLATFORM = {
  1: { no: '12110', name: 'PANCHAVATI EXP', time: '07:12', ad: 'D', via: 'CSMT' },
  2: { no: '12137', name: 'PUNJAB MAIL', time: '10:05', ad: 'A', via: 'FZR' },
  3: { no: '11057', name: 'AMRITSAR EXP', time: '11:40', ad: 'A', via: 'ASR' },
  4: { no: '12141', name: 'PATLIPUTRA EXP', time: '12:25', ad: 'A', via: 'PPTA' },
};
const SPARE = [
  { no: '12617', name: 'MANGALA EXP', time: '13:10', ad: 'A', via: 'NZM' },
  { no: '12809', name: 'HOWRAH MAIL', time: '14:35', ad: 'A', via: 'HWH' },
];

/**
 * The train due on platform `pf`.
 * @param {string} pf platform number ("1", "2", …)
 * @returns {DisplayTrain}
 */
export function trainOn(pf) {
  return BY_PLATFORM[pf] ?? SPARE[(Number(pf) || 0) % SPARE.length];
}

/** Every train on the displays, platform order (for the concourse train indication board). */
export function allTrains(pfs) {
  return pfs.map((pf) => ({ pf, ...trainOn(pf) }));
}

/**
 * Coach order of a 16-coach mail / express rake as shown on the coach guidance boards (from the
 * engine end): SLRD = guard / luggage van with the Divyangjan and ladies compartments,
 * GEN = general, S = sleeper, B = AC 3-tier, A = AC 2-tier, PC = pantry car, EOG = power car.
 */
export const RAKE = ['SLRD', 'GEN', 'GEN', 'S1', 'S2', 'S3', 'S4', 'B1', 'B2', 'B3', 'PC', 'B4', 'A1', 'S5', 'GEN', 'EOG'];

/** Coach pitch along the platform (LHB coach over buffers ≈ 24 m). */
export const COACH_PITCH = 24;

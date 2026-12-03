/** Region tree groups (tour order kept inside each group), shared by the side menu and the simulation. */
export const REGION_GROUPS = Object.freeze([
  { id: 'stn', name: 'Station building & entries', zones: ['STN', 'NBLD', 'ENT1', 'ENT2', 'EXPK', 'PCL'] },
  { id: 'pf', name: 'Platforms', zones: ['PF1', 'PF23', 'PF4', 'PF4B'] },
  { id: 'fob', name: 'Foot over bridges', zones: ['FOB1', 'FOB2', 'FOB3', 'FOB4', 'FOB5'] },
  { id: 'ha', name: 'Holding areas', zones: ['HOP', 'HA1', 'HA2'] },
  { id: 'yd', name: 'Yards & approaches', zones: ['YD1', 'YD2', 'YD3', 'YD4', 'GDS', 'LCR'] },
]);

/**
 * Crowd-simulation area each passenger region belongs to (yards and approaches carry no
 * passengers, so they are not offered for a crowd simulation).
 */
export const SIM_AREA_OF_ZONE = Object.freeze({
  STN: 'HALL',
  NBLD: 'HALL',
  ENT1: 'HALL',
  ENT2: 'HALL',
  EXPK: 'HALL',
  PCL: 'HALL',
  PF1: 'PF1',
  PF23: 'PF23',
  PF4: 'PF4',
  PF4B: 'PF4',
  FOB1: 'FOB',
  FOB2: 'FOB',
  FOB3: 'FOB',
  FOB4: 'FOB',
  FOB5: 'FOB',
  HOP: 'HALL',
  HA1: 'HALL',
  HA2: 'HALL',
});

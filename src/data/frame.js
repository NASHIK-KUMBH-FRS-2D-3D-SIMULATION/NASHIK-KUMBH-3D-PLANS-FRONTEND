// Data switch: the active station's frame data (Nashik Road's own module, or a generated pack).
import * as NK from './stations/nashik/frame.js';
import { PACKS } from './stations/packs.js';
import { STATION_ID } from './station.js';

const P = STATION_ID === 'nashik' || !PACKS[STATION_ID] ? NK : { ...NK, ...PACKS[STATION_ID].frame };

export const Y = P.Y;
export const LANE = P.LANE;
export const BAND = P.BAND;
export const cy = P.cy;
export const MAIN_LINES_Y = P.MAIN_LINES_Y;
export const KY = P.KY;
export const PLAT = P.PLAT;
export const LC = P.LC;
export const LCM = P.LCM;
export const LCS = P.LCS;
export const WORLD = P.WORLD;
export const BAND_NAMES = P.BAND_NAMES;
export const TRACK_BAND = P.TRACK_BAND;
export const X_LIMITS = P.X_LIMITS;
export const OHE_LINES = P.OHE_LINES;
export const TRAIN_RUNS = P.TRAIN_RUNS;
export const ENDS = P.ENDS;
export const LINE_NAMES = P.LINE_NAMES;

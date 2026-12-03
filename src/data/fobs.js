// Data switch: the active station's fobs data (Nashik Road's own module, or a generated pack).
import * as NK from './stations/nashik/fobs.js';
import { PACKS } from './stations/packs.js';
import { STATION_ID } from './station.js';

const P = STATION_ID === 'nashik' || !PACKS[STATION_ID] ? NK : { ...NK, ...PACKS[STATION_ID].fobs };

export const decks = P.decks;
export const clear = P.clear;
export const FOBS = P.FOBS;
export const FB = P.FB;
export const RLEN = P.RLEN;
export const rampGeo = P.rampGeo;

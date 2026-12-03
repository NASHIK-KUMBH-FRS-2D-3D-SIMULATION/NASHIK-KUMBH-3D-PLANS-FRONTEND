// Data switch: the active station's ofc data (Nashik Road's own module, or a generated pack).
import * as NK from './stations/nashik/ofc.js';
import { PACKS } from './stations/packs.js';
import { STATION_ID } from './station.js';

const P = STATION_ID === 'nashik' || !PACKS[STATION_ID] ? NK : { ...NK, ...PACKS[STATION_ID].ofc };

export const CR = P.CR;
export const segLen = P.segLen;
export const OFC = P.OFC;
export const ZROUTE = P.ZROUTE;

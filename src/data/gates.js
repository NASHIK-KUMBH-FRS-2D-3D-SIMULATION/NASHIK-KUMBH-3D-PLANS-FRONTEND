// Data switch: the active station's gates data (Nashik Road's own module, or a generated pack).
import * as NK from './stations/nashik/gates.js';
import { PACKS } from './stations/packs.js';
import { STATION_ID } from './station.js';

const P = STATION_ID === 'nashik' || !PACKS[STATION_ID] ? NK : { ...NK, ...PACKS[STATION_ID].gates };

export const GATES = P.GATES;
export const ENTRIES = P.ENTRIES;
export const EXITS = P.EXITS;

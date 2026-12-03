// Data switch: the active station's zones data (Nashik Road's own module, or a generated pack).
import * as NK from './stations/nashik/zones.js';
import { PACKS } from './stations/packs.js';
import { STATION_ID } from './station.js';

const P = STATION_ID === 'nashik' || !PACKS[STATION_ID] ? NK : { ...NK, ...PACKS[STATION_ID].zones };

export const ZONES = P.ZONES;
export const ZM = P.ZM;
export const regionAt = P.regionAt;
export const PIN = P.PIN;

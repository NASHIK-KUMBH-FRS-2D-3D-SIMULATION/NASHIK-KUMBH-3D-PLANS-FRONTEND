// Data switch: the active station's regionGroups data (Nashik Road's own module, or a generated pack).
import * as NK from './stations/nashik/regionGroups.js';
import { PACKS } from './stations/packs.js';
import { STATION_ID } from './station.js';

const P = STATION_ID === 'nashik' || !PACKS[STATION_ID] ? NK : { ...NK, ...PACKS[STATION_ID].regionGroups };

export const REGION_GROUPS = P.REGION_GROUPS;
export const SIM_AREA_OF_ZONE = P.SIM_AREA_OF_ZONE;

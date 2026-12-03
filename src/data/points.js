// Data switch: the active station's points data (Nashik Road's own module, or a generated pack).
import * as NK from './stations/nashik/points.js';
import { PACKS } from './stations/packs.js';
import { STATION_ID } from './station.js';

const P = STATION_ID === 'nashik' || !PACKS[STATION_ID] ? NK : { ...NK, ...PACKS[STATION_ID].points };

export const buildPoints = P.buildPoints;

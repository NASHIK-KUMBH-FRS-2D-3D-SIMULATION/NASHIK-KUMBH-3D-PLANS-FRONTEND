// Data switch: the active station's survey data (Nashik Road's own module, or a generated pack).
import * as NK from './stations/nashik/survey.js';
import { PACKS } from './stations/packs.js';
import { STATION_ID } from './station.js';

const P = STATION_ID === 'nashik' || !PACKS[STATION_ID] ? NK : { ...NK, ...PACKS[STATION_ID].survey };

export const SV = P.SV;
export const SVM = P.SVM;
export const BUDGET = P.BUDGET;
/** The department's camera sheet the lines follow (Nasik Road), or null. */
export const DEPT_SHEET = STATION_ID === 'nashik' ? NK.DEPT_SHEET : null;

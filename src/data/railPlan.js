// Data switch: the railway's own line diagram as the 2D plan, where the station has one in use
// (Nasik Road from 17-12-2026; the other stations keep the plan drawn from the survey for now).
import * as NK from './stations/nashik/railPlan.js';
import { STATION_ID } from './station.js';

/** The active station's railway-plan module, or null when its 2D plan is still the survey plan. */
export const RAIL = STATION_ID === 'nashik' ? NK : null;

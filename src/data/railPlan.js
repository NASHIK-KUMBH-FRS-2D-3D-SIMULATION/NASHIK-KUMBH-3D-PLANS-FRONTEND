// Data switch: the railway's own line diagram as the 2D plan, where the station has one in use
// (Nasik Road from 17-12-2026; Devlali, Odha and Kasbe Sukene from 19-12-2026). Kherwadi keeps the
// plan drawn from the survey until the railway sends its line diagram.
import * as DV from './stations/devlali/railPlan.js';
import * as KB from './stations/kasbe/railPlan.js';
import * as NK from './stations/nashik/railPlan.js';
import * as OD from './stations/odha/railPlan.js';
import { STATION_ID } from './station.js';

/** Railway-plan modules by station. */
export const RAIL_PLANS = Object.freeze({ nashik: NK, devlali: DV, odha: OD, kasbe: KB });

/** The active station's railway-plan module, or null when its 2D plan is still the survey plan. */
export const RAIL = RAIL_PLANS[STATION_ID] ?? null;

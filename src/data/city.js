// Data switch: the town round the station in the 3D view, where one is laid out (Nasik Road:
// a built-up town on both sides of the railway; the other stations stand in open country).
import { layoutTown } from './stations/nashik/city.js';
import { STATION_ID } from './station.js';

/** The active station's town layout, or null where the station stands in open country. */
export const TOWN = STATION_ID === 'nashik' ? Object.freeze(layoutTown()) : null;

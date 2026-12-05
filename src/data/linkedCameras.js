import { STATION_ID } from './station.js';

/**
 * Camera systems of other owners that the command centre at Nashik Road shows alongside this
 * project's cameras (tender Ch. IV items 10 and 11). Locations only: their video and alerts come
 * from their own VMS.
 *
 * No locations have been received yet, so the lists are empty and nothing is shown in the app
 * (the side-menu list was taken out until the owners confirm, so it does not confuse users). Add each camera as { id, name, x, y } — x in metres along the line and y in plan units,
 * the same frame as data/points.js — once the owner supplies them.
 */

/** @typedef {{ id: string, name: string, x: number, y: number }} LinkedCamera */

/**
 * @type {ReadonlyArray<{ id: string, name: string, owner: string, scope: string, stations: string[] | null, cameras: LinkedCamera[] }>}
 */
const SYSTEMS = Object.freeze([
  {
    id: 'ghat',
    name: 'Simhastha Kumbh Ghat area',
    owner: 'Government of Maharashtra',
    scope: 'Ghat area and the main points on the way from the Ghat to the stations; shared with the command centre at Nashik Road and back',
    stations: null,
    cameras: [],
  },
  {
    id: 'existing',
    name: 'Existing station CCTV',
    owner: 'Central Railway (existing video surveillance)',
    scope: 'Cameras already installed at Devlali, Odha, Kherwadi and Kasbe Sukene',
    stations: ['devlali', 'odha', 'kherwadi', 'kasbe'],
    cameras: [],
  },
]);

/** Linked systems that apply to the station on screen (the Ghat feed applies to all). */
export const LINKED_SYSTEMS = Object.freeze(SYSTEMS.filter((s) => !s.stations || s.stations.includes(STATION_ID)));

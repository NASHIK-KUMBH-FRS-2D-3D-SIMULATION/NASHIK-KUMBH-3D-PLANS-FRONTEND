// Data switch: the active station's site data (Nashik Road's own module, or a generated pack).
import * as NK from './stations/nashik/site.js';
import { PACKS } from './stations/packs.js';
import { STATION_ID } from './station.js';

const P = STATION_ID === 'nashik' || !PACKS[STATION_ID] ? NK : { ...NK, ...PACKS[STATION_ID].site };

export const PLATS = P.PLATS;
export const BLDS = P.BLDS;
export const AREAS = P.AREAS;
export const ROADS = P.ROADS;
export const GATES = P.GATES;
export const WALKS = P.WALKS;
/** Foot crossings at track level: the walk from platform to platform (generated stations only). */
export const CROSS_WALKS = P.CROSS_WALKS ?? [];
export const YTRK = P.YTRK;
export const turnoutCurve = P.turnoutCurve;
export const STABLING_LINES = P.STABLING_LINES;
export const YARD_TRACKS = P.YARD_TRACKS;
export const YARD_LINKS = P.YARD_LINKS;
export const GOODS_PLATFORMS = P.GOODS_PLATFORMS;
export const GOODS_SHEDS = P.GOODS_SHEDS;
export const GOODS_START = P.GOODS_START;
export const PARCEL_SIDING = P.PARCEL_SIDING;
export const PARCEL_BUFFER_X = P.PARCEL_BUFFER_X;
export const PARCEL_PASSAGE = P.PARCEL_PASSAGE;
export const HAX = P.HAX;

// Data switch: the active station's structures data (Nashik Road's own module, or a generated pack).
import * as NK from './stations/nashik/structures.js';
import { PACKS } from './stations/packs.js';
import { STATION_ID } from './station.js';

const P = STATION_ID === 'nashik' || !PACKS[STATION_ID] ? NK : { ...NK, ...PACKS[STATION_ID].structures };

export const PLATFORM_LEVEL_M = P.PLATFORM_LEVEL_M;
export const FOB_DECK_LEVEL_M = P.FOB_DECK_LEVEL_M;
export const FOB_DECK_SLAB_M = P.FOB_DECK_SLAB_M;
export const FOB_DECK_HALF_WIDTH_M = P.FOB_DECK_HALF_WIDTH_M;
export const CONTACT_WIRE_HEIGHT_M = P.CONTACT_WIRE_HEIGHT_M;
export const SHELTER_ROOF_LEVEL_M = P.SHELTER_ROOF_LEVEL_M;
export const SHELTER_ROOF_DEPTH_M = P.SHELTER_ROOF_DEPTH_M;
export const LEVEL_BASIS = P.LEVEL_BASIS;
export const shelterSegments = P.shelterSegments;
export const MAIN_HALL = P.MAIN_HALL;
export const WASHROOM_PF1 = P.WASHROOM_PF1;
export const RPF_PF1 = P.RPF_PF1;
export const POST_PF1 = P.POST_PF1;
export const PF1_BLOCKS = P.PF1_BLOCKS;
export const FRONTAGE_CANOPY = P.FRONTAGE_CANOPY;
export const ENTRANCE = P.ENTRANCE;
/** Wings brought forward from the frontage beside the main forecourt (Nashik Road only). */
export const FRONT_WINGS = STATION_ID === 'nashik' ? NK.FRONT_WINGS : [];
/** Notches cut into platform faces where a foot crossing meets them (generated stations only). */
export const CROSSINGS = P.CROSSINGS ?? [];

import { PLAT } from './frame.js';
import { FOBS, RLEN } from './fobs.js';

/**
 * Shared vertical datums and roof structures used by BOTH the 3D builders and the CCTV
 * coverage engine, so the obstructions the engine tests are the ones the 3D model draws.
 *
 * These levels are MODEL ASSUMPTIONS carried over from the survey HTML model — they are not
 * surveyed levels. Every coverage report states this.
 */

/**
 * Platform surface above rail level (m): set to the high-level maximum of 840 mm (IRSOD BG 2022
 * Ch II item 4: 760–840 mm; IRWM Jan 2026 para 413(3)(c)). Was 0.85 m (above the maximum).
 * Confirm against the approved platform drawing / site levels.
 */
export const PLATFORM_LEVEL_M = 0.84;
/** FOB deck walking surface above ground (m). Model assumption — verify against FOB GA drawing. */
export const FOB_DECK_LEVEL_M = 7.2;
/** FOB deck slab structural depth (m) used as an obstruction. Model assumption. */
export const FOB_DECK_SLAB_M = 0.6;
/** FOB deck half-width (m) about the FOB centreline (matches the 3D model). */
export const FOB_DECK_HALF_WIDTH_M = 4.5;
/**
 * Contact wire height above rail level (m): IRSOD BG 2022 Ch V-A item 2(ii), minimum in the open,
 * and item 5, standard height under light structures such as FOBs. VERIFIED.
 */
export const CONTACT_WIRE_HEIGHT_M = 5.5;
/** Platform shelter roof underside level (m). Model assumption. */
export const SHELTER_ROOF_LEVEL_M = PLATFORM_LEVEL_M + 4.7;
/** Platform shelter roof sheet + purlin depth (m). Model assumption. */
export const SHELTER_ROOF_DEPTH_M = 0.35;

/** Datum basis text shown wherever these levels drive a calculation. */
export const LEVEL_BASIS =
  'Above rail level: platform 0.84 m (IRSOD high-level max), FOB deck 7.2 m and shelter roof 5.54 m (model assumptions); confirm from approved drawings / site levels';

const bandOf = (b) => (b === 'PF4' ? 'PF4' : b === 'PF1' ? 'PF1' : 'ISL');

/**
 * Platform shelter roof segments, gapped where FOB connectors rise through the roof.
 * Each entry: `{ band, x0, x1, y0, y1, yc }` in plan coordinates (x m, y plan units).
 * @returns {Array<{ band: 'PF4'|'ISL'|'PF1', x0: number, x1: number, y0: number, y1: number, yc: number }>}
 */
export function shelterSegments() {
  const blocks = { PF4: [], ISL: [], PF1: [] };

  for (const f of FOBS) {
    for (const arr of Object.values(blocks)) arr.push([f.x - 7, f.x + 7]);
    for (const c of f.connectors) {
      if (c.band === 'END' || c.kind === 'slope') continue;
      const len =
        c.kind === 'framp'
          ? RLEN + 4
          : c.kind === 'esc'
            ? 28
            : c.kind === 'stair'
              ? c.length || 24
              : 8;
      const x0 = c.side > 0 ? f.x + 4 : f.x - 4;
      blocks[bandOf(c.band)].push([
        Math.min(x0, x0 + c.side * len) - 3,
        Math.max(x0, x0 + c.side * len) + 3,
      ]);
    }
  }

  const shelters = [
    ['PF4', PLAT.PF4[0], PLAT.PF4[1], 72, 102, 78],
    ['ISL', PLAT.PF23[0], PLAT.PF23[1], 142, 198, 170],
    ['PF1', PLAT.PF1[0], PLAT.PF1[1], 238, 268, 261],
  ];

  const out = [];
  for (const [band, x0, x1, y0, y1, yc] of shelters) {
    let segs = [[x0 + 40, x1 - 40]];
    for (const [a, c] of blocks[band]) {
      segs = segs.flatMap(([s, e]) =>
        c <= s || a >= e ? [[s, e]] : [[s, a], [c, e]].filter(([u, v]) => v - u > 12)
      );
    }
    for (const [s, e] of segs) out.push({ band, x0: s, x1: e, y0: y0 + 1.5, y1: y1 - 1.5, yc });
  }
  return out;
}

/**
 * Main station building concourse (plan x, m): hollow hall with the main entrance doorway on the
 * forecourt side and a doorway to Platform 1 on the platform side. Model assumption (visual).
 */
export const MAIN_HALL = Object.freeze({ x0: -27, x1: 1, door0: -22, door1: -4, doorH: 5.2 });

/**
 * Washroom block on Platform 1 (plan coords; x m, y plan units), on the back side of the platform
 * beyond the last PF-1 shelter, nearest the RPF post and the India Post office: clear of the
 * walking line, the bench / column line, the FOB-3 stairs and the PF-1 OFC trench (y 267).
 * Position is a visual placement (not surveyed).
 */
export const WASHROOM_PF1 = Object.freeze({ x0: 131, x1: 147, y0: 256, y1: 266, h: 3.4 });
/** RPF post on Platform 1, after the washrooms towards the Devlali end (visual placement). */
export const RPF_PF1 = Object.freeze({ x0: 152.5, x1: 167.5, y0: 256, y1: 266, h: 3.6 });
/**
 * India Post Transit Mail Office on Platform 1, at the platform's Devlali end; the SSE / signal /
 * relay offices follow outside the platform, towards the yards (visual placement).
 */
export const POST_PF1 = Object.freeze({ x0: 190.5, x1: 203.5, y0: 256, y1: 266, h: 3.4 });
/** Amenity blocks standing on the PF-1 deck (kept clear of lamp posts and other furniture). */
export const PF1_BLOCKS = Object.freeze([WASHROOM_PF1, RPF_PF1, POST_PF1]);

/** Station frontage canopy (plan coords) and its level band (m). Model assumption. */
export const FRONTAGE_CANOPY = Object.freeze({ x0: -330, x1: 110, y0: 271, y1: 282, z0: 4.4, z1: 4.6 });

/** Main entrance form of the other stations (Nashik Road's entrance is built from MAIN_HALL as photographed). */
export const ENTRANCE = null;

/**
 * Wings brought forward from the station building's frontage at both sides of the main entrance
 * forecourt, so the frontage reads as an L at each side (as in Street View from the forecourt):
 * the booking office block on the left and the new station building's entrance block, under its
 * front gable, on the right (plan x m, y plan units; height m). Depth from the photographs:
 * ENGINEERING REFERENCE REQUIRED – NOT VERIFIED.
 */
export const FRONT_WINGS = Object.freeze([
  Object.freeze({ id: 'booking', x0: -124, x1: -98, y0: 330, y1: 345, h: 6.5 }),
  Object.freeze({ id: 'nbld', x0: 41, x1: 57, y0: 330, y1: 345, h: 10.8 }),
]);


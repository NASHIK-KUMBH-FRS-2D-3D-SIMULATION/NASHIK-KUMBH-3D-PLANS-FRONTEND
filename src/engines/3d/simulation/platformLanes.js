import { KY, LANE, Y } from '../../../data/frame.js';
import { PLATS } from '../../../data/site.js';
import { STATION_ID } from '../../../data/station.js';
import { WALK_SPACE } from './walkSpace.js';

/**
 * Where people walk and wait on each platform band (plan y), shared by the walking crowd and the
 * dense crowd. Nashik Road keeps its tuned lanes; the other stations take them from their
 * platforms: one lane each side of the column line that faces a track, clear of the column /
 * bench line (1.2 m) and the yellow edge (2.2 m).
 */
const NK = STATION_ID === 'nashik';

/** Track-side faces of each platform band. */
export const FACES = Object.freeze({
  ...(Y.pf4 ? { PF4: [Y.pf4[1]] } : {}),
  ...(Y.isl ? { ISL: [Y.isl[0], Y.isl[1]] } : {}),
  ...(Y.pf1 ? { PF1: [Y.pf1[0]] } : {}),
});

const lane = (a, b) => (b - a > 1 / KY ? [[a, b]] : []);
const col = 1.2 / KY;
const edge = 2.2 / KY;

/**
 * Walking lanes [y0, y1] per band. The generated stations take theirs from the walk space (behind
 * the yellow line, short of the benches and stalls), one per track face, ordered by y.
 */
const fromWalkSpace = () => {
  const out = {};
  for (const [band, list] of Object.entries(WALK_SPACE.lanes())) {
    const seen = new Map();
    for (const q of list) seen.set(q.y, [q.y - q.w / 2 / KY, q.y + q.w / 2 / KY]);
    out[band] = [...seen.values()].sort((a, b) => a[0] - b[0]);
  }
  return out;
};
export const LANES = Object.freeze(
  NK
    ? { PF4: [[84, 98]], ISL: [[146, 162], [178, 194]], PF1: [[242, 254]] }
    : WALK_SPACE
      ? fromWalkSpace()
      : {
          ...(Y.pf4 ? { PF4: lane(LANE.cam4 + col, Y.pf4[1] - edge) } : {}),
          ...(Y.isl ? { ISL: [...lane(Y.isl[0] + edge, LANE.ofc23 - col), ...lane(LANE.ofc23 + col, Y.isl[1] - edge)] } : {}),
          ...(Y.pf1 ? { PF1: lane(Y.pf1[0] + edge, LANE.cam1 - col) } : {}),
        }
);

/** Passengers who can stand waiting on each platform area at full load (≈ 1 per 22 m²). */
export const WAITING = Object.freeze(
  NK
    ? { PF1: 320, PF23: 520, PF4: 320 }
    : Object.fromEntries(PLATS.map((p) => [p.z, Math.round(((p.x1 - p.x0) * (p.y1 - p.y0) * KY) / 22)]))
);

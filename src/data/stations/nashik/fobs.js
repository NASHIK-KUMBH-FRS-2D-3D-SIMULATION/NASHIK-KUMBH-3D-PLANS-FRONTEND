import { BAND } from './frame.js';

/**
 * Passenger FOBs with connectors (lift, stair, escalator, folded ramp, slope, end stairs).
 * Ported from Nashik_Road_CCTV_Plan_Survey_01-12-2026.html. Survey team comment (04-12-2026):
 * passenger FOBs are 3 only — the old FOB-1 (stairs by the Godavari hall) and FOB-2 (ramps + skywalk)
 * are out of the plan with their cameras (survey lines S04–S08), and the three kept bridges are
 * renumbered from the Manmad end: FOB-1 (was FOB-3), FOB-2 (was FOB-4) and FOB-3 (was FOB-5).
 */

export const decks = Object.freeze([-116, 73, 185]);

/**
 * Keep platform columns clear of FOB deck centerlines by >= 12 m.
 * @param {number} x
 * @returns {number}
 */
export const clear = (x) => {
  for (const d of decks) {
    if (Math.abs(x - d) < 12) return x < d ? d - 12 : d + 12;
  }
  return x;
};

/**
 * Convert raw connector tuple `[kind, band, side, y0, y1, length]` to Connector object.
 * @param {[string, string?, number?, (number|null)?, (number|null)?, number?]} c
 * @returns {import('./types.js').Connector}
 */
function toConnector([kind, band, side, y0, y1, length]) {
  const obj = { kind };
  if (band !== undefined) obj.band = band;
  if (side !== undefined) obj.side = side;
  if (y0 !== undefined) obj.y0 = y0;
  if (y1 !== undefined) obj.y1 = y1;
  if (length !== undefined) obj.length = length;
  return Object.freeze(obj);
}

/** @type {readonly import('./types.js').Fob[]} */
export const FOBS = Object.freeze([
  Object.freeze({
    id: 'FOB1',
    x: -116,
    top: 24,
    bot: 282,
    ends: ['PF-4 end · slope down to the PF-4 back road', 'Booking / reservation hall'],
    connectors: Object.freeze([
      ['lift', 'PF4', -1],
      ['lift', 'ISL', -1],
      ['lift', 'PF1', -1],
      ['esc', 'PF4', 1, 84, 90],
      ['esc', 'ISL', 1, 159, 166],
      ['esc', 'PF1', 1, 240, 246],
      ['stair', 'PF4', 1, 92, 100],
      ['stair', 'ISL', 1, 175, 183],
      ['stair', 'PF1', 1, 247, 255],
      ['slope'],
    ].map(toConnector)),
    kind: 'Lifts + escalators + staircases, slope at the PF-4 end',
    ofc: 'OF-04',
  }),
  Object.freeze({
    id: 'FOB2',
    x: 73,
    top: 72,
    bot: 300,
    ends: ['PF-4', 'New station building'],
    connectors: Object.freeze([
      ['stair', 'PF4', -1],
      ['stair', 'ISL', -1],
      ['stair', 'PF1', -1],
    ].map(toConnector)),
    kind: 'Stair bridge into the new station building',
    ofc: 'OF-10',
  }),
  Object.freeze({
    id: 'FOB3',
    x: 185,
    top: 18,
    bot: 302,
    ends: ['PF-4 side, stairs down', 'Station side near the SSE office, stairs down'],
    connectors: Object.freeze([
      ['framp', 'PF4', -1],
      ['framp', 'PF3', -1],
      ['framp', 'PF1', -1],
      ['stair', 'END', 1, 18, 26],
      ['stair', 'END', 1, 294, 302],
    ].map(toConnector)),
    kind: 'Ramp bridge, open at both ends',
    ofc: 'OF-07',
  }),
]);

/** @type {Record<string, import('./types.js').Fob>} */
export const FB = Object.freeze(Object.fromEntries(FOBS.map((f) => [f.id, f])));

/** Folded ramp single-run horizontal span (2 x 45 m = 90 m). */
export const RLEN = 45;

/**
 * Compute geometry of a folded ramp attached to FOB `f`, platform band `b`, side `s` (+1 Devlali, -1 Manmad).
 * @param {import('./types.js').Fob} f
 * @param {keyof typeof BAND} b
 * @param {-1 | 1} s
 */
export function rampGeo(f, b, s) {
  const [a0, a1] = BAND[b];
  const m = (a0 + a1) / 2;
  const xs = s > 0 ? f.x + 4 : f.x - 4;
  const xe = xs + s * RLEN;
  return {
    xs,
    xe,
    l1: [a0 + 0.6, m - 0.4],
    l2: [m + 0.4, a1 - 0.6],
    c1: (a0 + m) / 2,
    c2: (m + a1) / 2,
  };
}

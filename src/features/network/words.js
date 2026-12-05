/**
 * Everyday words for the crowd figures, shared by the dashboard, the Stations tab and the station
 * window, so the same thing is always called the same.
 */

export const fmt = (n) => Math.round(n ?? 0).toLocaleString('en-IN');

/** How full, in a word. */
export const LEVEL_WORD = Object.freeze({ normal: 'Comfortable', busy: 'Busy', crowded: 'Crowded', critical: 'Too crowded' });

/** How full a place is, in words that fit after its name ("Foot crossing — too crowded"). */
export const PLACE_WORD = Object.freeze({ normal: 'has room', busy: 'busy', crowded: 'crowded', critical: 'too crowded' });

/** How busy a walkway is (bridges, gates). */
export const BUSY_WORD = Object.freeze({ normal: 'moving freely', busy: 'busy', crowded: 'very busy', critical: 'jammed' });

const plural = (n, one, many = `${one}s`) => `${fmt(n)} ${n === 1 ? one : many}`;

/**
 * What needs action at a station, in plain words (none when all is well): [kind, text] pairs,
 * kind being 'crit' | 'warn' | 'ai'.
 * @param {any} s a station summary (domain/stationSummary.js)
 */
export function needs(s) {
  const out = [];
  if (s.evac) out.push(['crit', s.evac.cleared ? `${s.evac.name} cleared` : `Evacuating ${s.evac.name}`]);
  if (s.edge) out.push(['crit', `${fmt(s.edge)} too close to the platform edge`]);
  if (s.critical) out.push(['crit', plural(s.critical, 'urgent alert')]);
  if (s.incidents) out.push(['warn', plural(s.incidents, 'breakdown')]);
  if (s.ai) out.push(['ai', plural(s.ai, 'camera alert')]);
  return out;
}

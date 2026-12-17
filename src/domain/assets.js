import { BAND, BAND_NAMES } from '../data/frame.js';
import { FOBS } from '../data/fobs.js';
import { GATES } from '../data/gates.js';
import { PLAN } from './plan.js';

/**
 * Things that can break down or be blocked (tender Ch. IV item 5: "automated detection of
 * breakdowns and blockages … proactive routing guidance"): every foot over bridge, each of its
 * lifts, escalators and stairs, and every entry / exit. Each has a plan position (for the marker
 * on the model and the nearest camera) and the share of the bridges' walking capacity it carries.
 *
 * Capacity shares (ENGINEERING REFERENCE REQUIRED – NOT VERIFIED): the bridges share the walking
 * capacity equally; within a bridge a staircase carries 4 parts, an escalator, a slope or a ramp 3
 * and a lift 1.
 */

const WEIGHT = { stair: 4, esc: 3, slope: 3, framp: 3, lift: 1 };
const KIND_NAME = { stair: 'Stairs', esc: 'Escalator', slope: 'Slope', framp: 'Ramp', lift: 'Lift', deck: 'Foot over bridge', gate: 'Entry / exit' };
/** FOB-1, FOB-2 … as people say it. */
const fobName = (id) => id.replace(/^FOB(\d+)$/, 'FOB-$1');
const placeName = (band) => BAND_NAMES[band]?.en ?? (band === 'ISL' ? 'island platform' : band);

/** Camera nearest a plan position (the one that would spot the fault). */
function nearestCamera(x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of PLAN.points) {
    if (!p.cameras?.length) continue;
    const d = (p.x - x) ** 2 + ((p.y - y) * 0.4) ** 2;
    if (d < bestD) {
      bestD = d;
      best = p.cameras[0].id;
    }
  }
  return best;
}

/**
 * @typedef {{ id: string, kind: 'deck' | 'stair' | 'esc' | 'lift' | 'slope' | 'gate', name: string, group: string, fob: string | null, band: string | null, gate: string | null, zone: string, x: number, y: number, capShare: number, camera: string | null }} Asset
 */

/**
 * Asset id of each of a bridge's connectors (null for one that is not an asset), in connector
 * order: e.g. 'FOB1:esc:PF4', 'FOB3:stair:end1'. The 3D crowd uses the same ids to keep people off
 * a stair, escalator or lift that has broken down or is blocked.
 * @param {import('../data/types.js').Fob} f
 * @returns {(string | null)[]}
 */
export function connectorAssetIds(f) {
  const seen = {};
  return (f.connectors ?? []).map((c) => {
    if (!WEIGHT[c.kind]) return null;
    const key = `${c.kind}:${c.band && BAND[c.band] ? c.band : `end${Math.abs((c.y0 ?? f.top) - f.top) <= Math.abs((c.y0 ?? f.top) - f.bot) ? 1 : 2}`}`;
    seen[key] = (seen[key] ?? 0) + 1;
    return `${f.id}:${key}${seen[key] > 1 ? `:${seen[key]}` : ''}`;
  });
}

/** @returns {Asset[]} */
function buildAssets() {
  const out = [];
  const perFob = FOBS.length ? 1 / FOBS.length : 0;
  for (const f of FOBS) {
    const mid = (f.top + f.bot) / 2;
    out.push({ id: f.id, kind: 'deck', name: `${fobName(f.id)} (whole bridge)`, group: 'Foot over bridges', fob: f.id, band: null, gate: null, zone: f.id, x: f.x, y: mid, capShare: perFob });
    const conns = f.connectors ?? [];
    const total = conns.reduce((s, c) => s + (WEIGHT[c.kind] ?? 0), 0) || 1;
    const ids = connectorAssetIds(f);
    for (const [ci, c] of conns.entries()) {
      if (!WEIGHT[c.kind]) continue;
      const band = c.band ?? null;
      const onPlatform = band && BAND[band];
      const y = c.y0 != null && c.y1 != null ? (c.y0 + c.y1) / 2 : onPlatform ? (BAND[band][0] + BAND[band][1]) / 2 : f.top + 4;
      // At a platform: its name; at a bridge end: that end's name
      const endName = Math.abs(y - f.top) <= Math.abs(y - f.bot) ? f.ends?.[0] : f.ends?.[1];
      // e.g. 'PF-4 side, stairs down' → 'PF-4 side'
      const where = onPlatform ? placeName(band) : (endName?.split(/[,·]/)[0].trim() ?? 'bridge end');
      out.push({
        id: ids[ci],
        kind: c.kind,
        name: `${fobName(f.id)} ${KIND_NAME[c.kind].toLowerCase()}, ${where}`,
        group: `${fobName(f.id)} stairs, lifts and escalators`,
        fob: f.id,
        // Platform it serves (null at a bridge end)
        band: onPlatform ? band : null,
        gate: null,
        zone: f.id,
        x: f.x + (c.side ?? 1) * 6,
        y,
        capShare: perFob * ((WEIGHT[c.kind] ?? 0) / total),
      });
    }
  }
  for (const g of GATES) {
    out.push({ id: g.id, kind: 'gate', name: g.name, group: 'Entries and exits', fob: null, band: null, gate: g.id, zone: g.zone, x: g.x, y: g.y, capShare: 0 });
  }
  return out.map((a) => Object.freeze({ ...a, camera: nearestCamera(a.x, a.y) }));
}

/** @type {readonly Asset[]} */
export const ASSETS = Object.freeze(buildAssets());
export const ASSET = Object.freeze(Object.fromEntries(ASSETS.map((a) => [a.id, a])));
export { fobName, KIND_NAME };

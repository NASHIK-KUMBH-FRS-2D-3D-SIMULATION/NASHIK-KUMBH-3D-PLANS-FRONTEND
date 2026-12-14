import { BAND, cy, KY, LANE, MAIN_LINES_Y } from '../../../data/frame.js';
import { FOBS } from '../../../data/fobs.js';
import { SAFETY_LINE_M, TRACK_FACES } from '../../../data/platformEdges.js';
import { AREAS, BLDS, PLATS, ROADS, YARD_TRACKS } from '../../../data/site.js';
import { CROSSINGS, ENTRANCE, PF1_BLOCKS, PLATFORM_LEVEL_M, FRONT_WINGS, POST_PF1, shelterSegments, WASHROOM_PF1 } from '../../../data/structures.js';
import { STATION_ID } from '../../../data/station.js';
import { PLAN } from '../../../domain/plan.js';
import { coachBoardSpots } from '../builders/CoachGuidanceBuilder.js';
import { columnBoardXs, endCanopies, NAME_BOARD } from '../builders/StationIdentityBuilder.js';
import { FURNITURE_OFFSET_M, lampPosts, nearCameraPoint, shelterFurniture } from '../builders/StationDetailBuilder.js';

/**
 * Where people can walk and stand at the generated stations (Devlali, Odha, Kherwadi, Kasbe
 * Sukene), worked out from the same data and placement rules the 3D model is drawn from, so the
 * crowd keeps clear of what stands there:
 *  - on the platforms: benches and stalls beside the shelter columns, the columns and their name
 *    board plinths, lamp posts, camera poles, FOB stairs and piers, the verandah columns, the
 *    foot-crossing notches, the fenced platform ends, and the yellow line (nobody waits between it
 *    and the edge: SAFETY_LINE_M from every track face, plus a body's width);
 *  - on the ground: the buildings, the entrance structures (porch, steps, gate pillars, canopy and
 *    board posts), camera poles, parking bays, roads and the track formation.
 * Plan coordinates throughout: x metres along the line, y plan units (KY m each).
 */

/** Platform level above the 3D ground (m): rail datum + platform height, as helpers3d's PH. */
const PH = 0.36 + PLATFORM_LEVEL_M;
/** The 1 in 6 end ramps of a platform (m), as PlatformBuilder draws them. */
const END_RAMP = PH * 6;
/** A person's half-width (m) for clearances. */
export const BODY_R = 0.3;
/** Nearest a waiting passenger stands to a track face (m): the yellow line and a body's half-width. */
export const WAIT_EDGE_M = SAFETY_LINE_M + BODY_R;
/** Walking lanes start this far from a track face (m): a body's width behind the yellow line. */
const LANE_EDGE_M = 2.1;

/** @typedef {{ x0: number, x1: number, y0: number, y1: number, kind: string }} Box */

/** Box round a point: half-sizes in metres along x and across (y). */
const around = (x, y, hx, hy, kind) => ({ x0: x - hx, x1: x + hx, y0: y - hy / KY, y1: y + hy / KY, kind });

const bandOfSlot = (z) => (z === 'PF23' ? 'ISL' : z);
/** Column / cable line of each band (benches either side of it), as the furniture is placed. */
const COLUMN_LINE = { PF4: LANE.cam4, ISL: LANE.ofc23, PF1: LANE.cam1 };

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Track faces (plan y) of a platform, as PlatformBuilder draws them. */
export const trackFaces = (p) => (TRACK_FACES[p.z] ?? []).map((k) => p[k]);

/** Things standing on the platforms (at platform level). @returns {Box[]} */
function platformObstacles() {
  const out = [];
  const segs = shelterSegments();
  // Benches (two back to back) and stalls beside the columns: the same draws as the 3D model
  const r = rng(404);
  for (const seg of segs) {
    const { benches, stalls, water } = shelterFurniture(seg, r, nearCameraPoint);
    for (const [x, z] of benches) out.push(around(x, z / KY, 0.95, 0.75, 'bench'));
    for (const [x, z] of stalls) out.push(around(x, z / KY, 1.3, 0.95, 'stall'));
    for (const [x, z] of water) out.push(around(x, z / KY, 1.3, 0.6, 'water booth'));
    // Shelter columns every 15 m (pedestals), name-board plinths at some of them
    for (let x = seg.x0 + 4; x <= seg.x1 - 3; x += 15) out.push(around(x, seg.yc, 0.45, 0.45, 'column'));
    for (const x of columnBoardXs(seg)) out.push(around(x, seg.yc, 0.85, 0.85, 'plinth'));
  }
  for (const [x, y] of lampPosts(nearCameraPoint)) out.push(around(x, y, 0.3, 0.3, 'lamp'));
  // Poles of the coach-position boards on the open stretches (under a roof they hang from it)
  for (const { spots } of coachBoardSpots(segs, nearCameraPoint)) for (const q of spots) if (!q.seg) out.push(around(q.x, q.poleY, 0.3, 0.3, 'board pole'));
  // Camera poles: a camera stands on a pole on the platform where nothing above carries it (no
  // shelter roof or verandah over it), as CameraBuilder mounts it (a stair-foot camera too)
  const V0 = ENTRANCE?.verandah;
  const roofed = (x, y) => segs.some((g) => x >= g.x0 && x <= g.x1 && y >= g.y0 && y <= g.y1) || (V0 && x >= V0.x0 && x <= V0.x1 && y >= V0.y0 && y <= V0.y1);
  for (const p of PLAN.points) {
    // On a FOB deck, indoors or on a lift wall the camera is not on a pole on the platform floor
    const onDeck = FOBS.some((f) => p.x >= f.x - 4.5 && p.x <= f.x + 4.5 && p.y >= f.top - 0.5 && p.y <= f.bot + 0.5);
    if (onDeck || /indoor|ceiling|lift wall/i.test(p.mount ?? '') || !PLATS.some((q) => p.x >= q.x0 && p.x <= q.x1 && p.y >= q.y0 && p.y <= q.y1)) continue;
    if (p.pole || !roofed(p.x, p.y)) out.push(around(p.x, p.y, 0.4, 0.4, 'camera'));
  }
  // FOB stairs, folded ramps, escalators and lift towers coming down onto the platforms, and the
  // deck piers standing on them — the footprints FobBuilder draws
  const trackYs = [...MAIN_LINES_Y, ...YARD_TRACKS.map((t) => t.y)];
  for (const f of FOBS) {
    const x0 = f.x - 4;
    const x1 = f.x + 4;
    for (const c of f.connectors) {
      if (c.band === 'END' || c.kind === 'slope' || !BAND[c.band]) continue;
      const box = (a, b, ya, yb) => out.push({ x0: Math.min(a, b) - 0.6, x1: Math.max(a, b) + 0.6, y0: ya - 0.6 / KY, y1: yb + 0.6 / KY, kind: c.kind === 'lift' ? 'lift' : c.kind === 'esc' ? 'escalator' : 'stair' });
      if (c.kind === 'stair' || c.kind === 'framp') {
        const xs = c.side > 0 ? x1 : x0;
        const xe = xs + c.side * (c.kind === 'framp' ? 24 : c.length || (c.side > 0 ? 20 : 24));
        const [a0, a1] = c.kind === 'stair' && c.y0 != null ? [c.y0, c.y1] : [cy(c.band) - 4, cy(c.band) + 4];
        box(xs, xe, a0, a1);
      } else if (c.kind === 'esc') box(x1, x1 + 29.2, c.y0, c.y1);
      else if (c.kind === 'lift') {
        const lx = c.side > 0 ? x1 : x0 - 8;
        box(lx - 0.2, lx + 8.2, cy(c.band) - 4.75, cy(c.band) + 4.75);
      }
    }
    const colYs =
      STATION_ID === 'nashik'
        ? [f.top + 2, f.bot - 2, 102, 170, 238, 30, 60, 290].filter((y) => y >= f.top && y <= f.bot && !(y > 106 && y < 138) && !(y > 202 && y < 234))
        : [f.top + 2, f.bot - 2, ...PLATS.map((p) => (p.y0 + p.y1) / 2)].filter((y) => y >= f.top && y <= f.bot && trackYs.every((t) => Math.abs(t - y) > 10));
    for (const y of colYs) {
      if (!PLATS.some((p) => y >= p.y0 && y <= p.y1)) continue;
      for (const x of [x0 + 0.6, x1 - 0.6]) out.push(around(x, y, 0.8, 0.8, 'pier'));
    }
  }
  // Junction boxes on a pole of their own on the platform (most hang on a shelter column or a
  // camera pole, already obstacles above)
  for (const j of PLAN.jbs) if (j.mount?.kind === 'own pole' && PLATS.some((q) => j.x >= q.x0 && j.x <= q.x1 && j.y >= q.y0 && j.y <= q.y1)) out.push(around(j.x, j.y, 0.35, 0.35, 'jb pole'));
  // Buildings standing on Platform 1 (Nashik Road: washrooms, RPF, post office)
  for (const b of PF1_BLOCKS ?? []) out.push({ x0: b.x0, x1: b.x1, y0: b.y0, y1: b.y1, kind: 'pf building' });
  // Nobody stands waiting in the washroom doorways: keep 1.5 m in front of the washroom block's
  // platform face (its doors) clear of the waiting crowd
  if (WASHROOM_PF1) out.push({ x0: WASHROOM_PF1.x0, x1: WASHROOM_PF1.x1, y0: WASHROOM_PF1.y0 - 1.5 / KY, y1: WASHROOM_PF1.y0, kind: 'doorway apron' });
  // The post office's red letter box sticks out ~0.25 m from its platform face (StationIdentityBuilder)
  if (POST_PF1) out.push({ x0: POST_PF1.x0 + 3.3, x1: POST_PF1.x0 + 3.9, y0: POST_PF1.y0 - 0.25 / KY, y1: POST_PF1.y0, kind: 'letter box' });
  // Cast-iron verandah columns along a heritage building's platform verandah (EntranceBuilder)
  const V = ENTRANCE?.verandah;
  if (V) {
    const yc = V.y0 + 0.45 / KY;
    const n = Math.max(2, Math.round((V.x1 - V.x0) / 4.5));
    for (let i = 0; i <= n; i++) out.push(around(V.x0 + 0.4 + ((V.x1 - V.x0 - 0.8) * i) / n, yc, 0.35, 0.35, 'verandah column'));
  }
  // RCC station-name boards at the platform ends (StationIdentityBuilder): their two posts
  // (the board stands across the platform, so its posts are apart across it)
  for (const [x, y] of endCanopies()) for (const dy of [-NAME_BOARD.postGap / 2, NAME_BOARD.postGap / 2]) out.push(around(x, y + dy / KY, NAME_BOARD.postW / 2 + 0.1, NAME_BOARD.postW / 2 + 0.1, 'board post'));
  // Foot-crossing notches (the landing and the ramp down to it)
  for (const n of CROSSINGS) out.push({ x0: Math.min(n.ramp[0], n.land[0]) - 0.3, x1: Math.max(n.ramp[1], n.land[1]) + 0.3, y0: n.y0 - 0.2 / KY, y1: n.y1 + 0.2 / KY, kind: 'crossing' });
  return out;
}

/** Things standing on the ground (forecourts, approaches). @returns {Box[]} */
function groundObstacles() {
  const out = [];
  for (const b of BLDS) out.push({ x0: b.x0, x1: b.x1, y0: b.y0, y1: b.y1, kind: 'building' });
  for (const b of FRONT_WINGS) out.push({ x0: b.x0, x1: b.x1, y0: b.y0, y1: b.y1, kind: 'building' });
  for (const a of AREAS) if (a[5] === 'park') out.push({ x0: a[1], x1: a[3], y0: a[2], y1: a[4], kind: 'parking' });
  for (const r of ROADS) out.push({ x0: r[0], x1: r[2], y0: r[1], y1: r[3], kind: 'road' });
  for (const p of PLAN.points) if (!PLATS.some((q) => p.x >= q.x0 && p.x <= q.x1 && p.y >= q.y0 && p.y <= q.y1)) out.push(around(p.x, p.y, 0.5, 0.5, 'camera'));
  // Track formation: no passengers on the line
  for (const y of MAIN_LINES_Y) out.push({ x0: -1e4, x1: 1e4, y0: y - 2.6 / KY, y1: y + 2.6 / KY, kind: 'track' });
  for (const t of YARD_TRACKS) out.push({ x0: t.x0, x1: t.x1, y0: t.y - 2.6 / KY, y1: t.y + 2.6 / KY, kind: 'track' });
  for (const p of PLATS) out.push({ x0: p.x0, x1: p.x1, y0: p.y0, y1: p.y1, kind: 'platform' });
  const E = ENTRANCE;
  const b = BLDS.find((q) => q.n === 'Main station building') ?? BLDS.find((q) => q.z === 'STN');
  if (E && b) {
    if (E.style === 'heritage') {
      // Arched stone porch on its plinth and the three steps in front (EntranceBuilder heritage)
      out.push({ x0: E.x - 5.3, x1: E.x + 5.3, y0: b.y1, y1: b.y1 + E.porch + 1.1 / KY, kind: 'porch' });
    } else if (E.style === 'porch') {
      // Four porch columns (EntranceBuilder porch: 9 m wide, 4.5 m deep)
      for (const x of [E.x - 4.2, E.x + 4.2]) for (const z of [b.y1 * KY + 0.4, b.y1 * KY + 4.2]) out.push(around(x, z / KY, 0.4, 0.4, 'porch column'));
    } else if (E.style === 'gateway') {
      // Gate pillars and the steps up to the platform (EntranceBuilder gateway)
      const [g0, g1] = E.gate;
      const yp = E.face + 1.0 / KY;
      for (const x of [g0 - 0.45, g1 + 0.45]) out.push(around(x, yp, 0.6, 0.6, 'gate pillar'));
      out.push({ x0: g0 - 0.2, x1: g1 + 0.2, y0: E.face, y1: E.face + 2.2 / KY, kind: 'steps' });
    } else if (E.style === 'halt') {
      // Canopy posts at the booking window and the name board's two posts in the forecourt
      const s = E.end === 'x0' ? -1 : 1;
      const xw = E.end === 'x0' ? b.x0 : b.x1;
      const xo = xw + s * 3.6 - s * 0.2;
      for (const z of [b.y0 * KY + 0.65, b.y1 * KY - 0.65]) out.push(around(xo, z / KY, 0.35, 0.35, 'canopy post'));
      const fx = xw + s * 13;
      const fy = b.y1 + 14;
      for (const dx of [-1.9, 1.9]) out.push(around(fx + dx, fy, 0.35, 0.35, 'board post'));
    }
  }
  return out;
}

/** Obstacles bucketed by x (8 m buckets, 1 m spare), long ones kept apart, for quick look-ups. */
function index(list) {
  const B = 8;
  const wide = [];
  const buckets = new Map();
  for (const o of list) {
    if (o.x1 - o.x0 > 120) {
      wide.push(o);
      continue;
    }
    for (let k = Math.floor((o.x0 - 1) / B); k <= Math.floor((o.x1 + 1) / B); k++) {
      if (!buckets.has(k)) buckets.set(k, []);
      buckets.get(k).push(o);
    }
  }
  return (x) => [buckets.get(Math.floor(x / B)) ?? [], wide];
}

function build() {
  const P_OBS = platformObstacles();
  const G_OBS = groundObstacles();
  const pAt = index(P_OBS);
  const gAt = index(G_OBS);
  const inBox = (x, y, o, rm) => x > o.x0 - rm && x < o.x1 + rm && y > o.y0 - rm / KY && y < o.y1 + rm / KY;
  const hits = (at, x, y, r) => at(x).some((list) => list.some((o) => inBox(x, y, o, r)));

  /** The platform under (x, y), if any. */
  const platformAt = (x, y) => PLATS.find((p) => x >= p.x0 && x <= p.x1 && y >= p.y0 && y <= p.y1) ?? null;
  /** Distance (m) from (x, y) to the nearest track face of platform p (Infinity if none). */
  const edgeDist = (y, p) => Math.min(Infinity, ...trackFaces(p).map((f) => Math.abs(y - f) * KY));
  /** Distance (m) to the platform's back (non-track) faces. */
  const backDist = (y, p) => Math.min(Infinity, ...[p.y0, p.y1].filter((f) => !trackFaces(p).includes(f)).map((f) => Math.abs(y - f) * KY));

  /**
   * (x, y) is free for a person of half-width r on a platform: on it, off the fenced ends and the
   * back edge, and clear of everything standing there. Track faces are not checked (see standOn).
   */
  const clearOnPlatform = (x, y, r = BODY_R) => {
    const p = platformAt(x, y);
    if (!p || x < p.x0 + 0.6 + r || x > p.x1 - 0.6 - r || backDist(y, p) < 0.5 + r) return false;
    return !hits(pAt, x, y, r);
  };
  /** A place to wait on a platform: clear, and behind the yellow line. */
  const standOn = (x, y, r = BODY_R) => {
    const p = platformAt(x, y);
    return !!p && edgeDist(y, p) >= SAFETY_LINE_M + r && clearOnPlatform(x, y, r);
  };
  /** A place to stand on the ground: off the buildings, structures, roads, parking and the line. */
  const standOnGround = (x, y, r = BODY_R) => !hits(gAt, x, y, r);
  /** Every point along a straight walk on one level is clear. */
  const walkClear = (ax, ay, bx, by, level, r = BODY_R) => {
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, (by - ay) * KY) / 0.4));
    const ok = level === 'p' ? standOn : standOnGround;
    for (let i = 0; i <= n; i++) if (!ok(ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n, r)) return false;
    return true;
  };

  /**
   * Walking lanes along each platform: one each side of an island, one along the track side of the
   * others; a body's width behind the yellow line, towards the bench line, up to 1.2 m wide (inside
   * the coach-board poles); the whole platform length, broken where something stands in it
   * (FOB stairs and piers, a crossing notch). @returns {Record<string, Array<{ x0: number, x1: number, y: number, w: number }>>}
   */
  const lanes = () => {
    const out = {};
    for (const p of PLATS) {
      const band = bandOfSlot(p.z);
      if (COLUMN_LINE[band] == null) continue;
      const list = (out[band] ??= []);
      const yc = COLUMN_LINE[band];
      for (const face of trackFaces(p)) {
        const dir = face === p.y0 ? 1 : -1;
        const toColumns = Math.abs(yc - face) * KY;
        // Up to the stalls' / benches' inner edge (column line − 1.6 m − 0.95 m) with 0.4 m to spare
        const avail = toColumns - (FURNITURE_OFFSET_M + 0.95) - 0.4 - LANE_EDGE_M;
        // At most 1.2 m wide, so it stays inside the coach-board poles (3.9 m in from the edge)
        const w = Math.max(0.6, Math.min(1.2, avail));
        const y = face + (dir * (LANE_EDGE_M + w / 2)) / KY;
        const half = w / 2 + 0.25;
        let runs = [[p.x0 + 4, p.x1 - 4]];
        for (const o of P_OBS) {
          if (o.y1 < y - half / KY || o.y0 > y + half / KY) continue;
          runs = runs.flatMap(([u, v]) => (o.x1 + 0.3 <= u || o.x0 - 0.3 >= v ? [[u, v]] : [[u, o.x0 - 0.3], [o.x1 + 0.3, v]].filter(([a, b]) => b - a > 0.01)));
        }
        for (const [u, v] of runs) if (v - u >= 10) list.push({ x0: u, x1: v, y, w, face, z: p.z });
      }
    }
    return out;
  };

  /** Small things a walk can step round: poles, columns, pillars, posts. */
  const SMALL = new Set(['camera', 'jb pole', 'letter box', 'lamp', 'board pole', 'column', 'plinth', 'pier', 'verandah column', 'canopy column', 'gate pillar', 'porch column', 'canopy post', 'board post']);
  const smallP = index(P_OBS.filter((o) => SMALL.has(o.kind)));
  const smallG = index(G_OBS.filter((o) => SMALL.has(o.kind)));
  /** A straight walk passes no pole, column or pillar on its level ('p' platform, 'g' ground). */
  const passClear = (ax, ay, bx, by, level, r = BODY_R) => {
    const at = level === 'p' ? smallP : smallG;
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, (by - ay) * KY) / 0.25));
    for (let i = 0; i <= n; i++) if (hits(at, ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n, r)) return false;
    return true;
  };

  /** A straight walk keeps r (m) off everything standing on its level (buildings and blocks too). */
  const passClearAll = (ax, ay, bx, by, level, r = BODY_R) => {
    const at = level === 'p' ? pAt : gAt;
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, (by - ay) * KY) / 0.25));
    for (let i = 0; i <= n; i++) if (hits(at, ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n, r)) return false;
    return true;
  };

  /** What stands in a lane band (for checks). */
  const blockers = (x0, x1, y, w) => P_OBS.filter((o) => !(o.y1 < y - (w / 2 + 0.25) / KY || o.y0 > y + (w / 2 + 0.25) / KY) && o.x1 > x0 && o.x0 < x1);

  return { P_OBS, G_OBS, blockers, passClear, passClearAll, platformAt, edgeDist, clearOnPlatform, standOn, standOnGround, walkClear, lanes };
}

/**
 * The stretch of a FOB deck (plan y, from 4 units in from its ends) people walk and stand on: not
 * into a building the deck runs into (Nashik Road's FOB-2 into the new station building) and, at
 * the generated stations, not past its outermost stairs (where a deck runs on with no way down).
 * @returns {[number, number]}
 */
export function deckSpan(f) {
  let ya = f.top + 4;
  let yb = f.bot - 4;
  for (const b of BLDS) {
    if (f.x + 3 < b.x0 || f.x - 3 > b.x1) continue;
    if (b.y0 > (ya + yb) / 2 && b.y0 < yb + 4) yb = Math.min(yb, b.y0 - 1.5);
    if (b.y1 < (ya + yb) / 2 && b.y1 > ya - 4) ya = Math.max(ya, b.y1 + 1.5);
  }
  if (STATION_ID !== 'nashik') {
    // Stair landings across the deck: the band middles of the stairs and the end stairs
    const ys = f.connectors.map((c) => (c.y0 != null ? (c.y0 + c.y1) / 2 : BAND[c.band] ? cy(c.band) : null)).filter((y) => y != null);
    if (ys.length) {
      ya = Math.max(ya, Math.min(...ys) - 5);
      yb = Math.min(yb, Math.max(...ys) + 5);
    }
  }
  return [ya, yb];
}

/** Clear landing kept in front of the foot of a FOB stair or escalator (m along the platform). */
export const FOOT_CLEAR_M = 3;

/**
 * The landing at the foot of every FOB stair, stair-shown ramp and escalator on a platform, which
 * people keep clear so others can step off: the flight's width plus 0.3 m each side, from its foot
 * FOOT_CLEAR_M along the platform (the same footprints as platformObstacles; every station).
 * @returns {Box[]}
 */
export function stairFeet() {
  const out = [];
  for (const f of FOBS) {
    const x0 = f.x - 4;
    const x1 = f.x + 4;
    for (const c of f.connectors) {
      if (c.band === 'END' || c.kind === 'slope' || c.kind === 'lift' || !BAND[c.band]) continue;
      let foot;
      let dir;
      let ya;
      let yb;
      if (c.kind === 'stair' || c.kind === 'framp') {
        const xs = c.side > 0 ? x1 : x0;
        dir = c.side > 0 ? 1 : -1;
        foot = xs + dir * (c.kind === 'framp' ? 24 : c.length || (c.side > 0 ? 20 : 24));
        [ya, yb] = c.kind === 'stair' && c.y0 != null ? [c.y0, c.y1] : [cy(c.band) - 4, cy(c.band) + 4];
      } else if (c.kind === 'esc') {
        // Escalators run down towards +x and end in a 1.2 m comb-plate landing (FobBuilder)
        dir = 1;
        foot = x1 + 29.2;
        [ya, yb] = [c.y0, c.y1];
      } else continue;
      const far = foot + dir * FOOT_CLEAR_M;
      out.push({ x0: Math.min(foot, far), x1: Math.max(foot, far), y0: ya - 0.3 / KY, y1: yb + 0.3 / KY, kind: 'stair foot' });
    }
  }
  return out;
}

/** What stands where at the station shown (every station): obstacle checks for placing people. */
export const OBSTACLE_SPACE = build();
/**
 * The walk space that drives the generated stations' crowd (lanes, ways in, waiting places); null
 * at Nashik Road, whose routes are hand-tuned (it still uses OBSTACLE_SPACE to keep people out of
 * the furniture).
 */
export const WALK_SPACE = STATION_ID === 'nashik' ? null : OBSTACLE_SPACE;
export { END_RAMP };

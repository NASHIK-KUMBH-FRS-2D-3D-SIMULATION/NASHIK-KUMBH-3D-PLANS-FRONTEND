import * as THREE from 'three';
import { KY, MAIN_LINES_Y } from '../../../data/frame.js';
import { GATES } from '../../../data/gates.js';
import { AREAS, CROSS_WALKS, HAX, PLATS, ROADS, WALKS, YARD_TRACKS } from '../../../data/site.js';
import { CROSSINGS, ENTRANCE } from '../../../data/structures.js';
import { FOBS } from '../../../data/fobs.js';
import { PH, RL, ZS } from '../builders/helpers3d.js';
import { END_RAMP, OBSTACLE_SPACE, trackFaces as trackFacesOf, WALK_SPACE } from './walkSpace.js';

const AREA_COLORS = {
  P4: 0xea580c,
  ISL: 0x16a34a,
  PF: 0x2563eb,
  HA: 0xd97706,
  WALK: 0x0d9488,
  FRONT: 0xdb2777,
};

/**
 * Shared passenger routes: FOB decks and stairs, the holding-area exit walkway to PF-1, holding
 * area circuits and forecourt crossings. Platform lanes are added by CrowdSimulation.
 * @param {Array<{ pts: [number, number, number][], col: number, n: number, back: number }>} fobJourneys
 */
export function buildStationJourneys(fobJourneys) {
  const journeys = [...fobJourneys];
  // Feet of the FOB stairs that come down to the ground (the far-side exits)
  fobFeet = fobJourneys.flatMap((j) => [j.pts[0], j.pts[j.pts.length - 1]]).filter((q) => q[2] < 0.3);
  if (!Object.keys(HAX).length) genericJourneys(journeys);
  else {
    const n = journeys.length;
    nashikJourneys(journeys);
    nudgeNashik(journeys.slice(n));
  }
  return measure(journeys);
}
/** @type {Array<[number, number, number]>} */
let fobFeet = [];

/** Heights of the level tags used by the station data (m above the 3D ground). */
const LEVEL = { g: 0.1, f: 0.45, p: PH, d: RL + 0.02 };

/**
 * Stations other than Nashik Road — passengers move as they do there, one way or the other:
 *  - arriving: along the road that serves a station-side gate (out of the town, down the approach
 *    road), through the gate, across the forecourt to the main entrance, through it (porch and
 *    concourse, entry gate, or booking window and foot crossing) and onto the first platform's
 *    walking lane, where they carry on along the platforms; leaving: the same way back out to the
 *    road, where they go out of the scene (and someone else arrives);
 *  - a gate on the level-crossing road next to a platform end comes in up the platform-end ramp;
 *    a gate far from the entrance joins the main gate's way along the road;
 *  - far-side gates: from the road on that side to the FOB's end stairs, or to the foot crossing;
 *  - between platforms without a FOB: over the foot crossing (down the ramp in the platform face,
 *    across the tracks on the rail-level deck, up the ramp on the other side) — `cross` marks the
 *    part over the tracks, where people wait while a train is at or coming into the crossing.
 * Platform lanes and the FOB stairs are added by CrowdSimulation / FobBuilder.
 */
function genericJourneys(journeys) {
  const WS = WALK_SPACE;
  const lanes = WS ? WS.lanes() : {};
  const trackMid = MAIN_LINES_Y.reduce((a, y) => a + y, 0) / Math.max(1, MAIN_LINES_Y.length);
  const allTracks = [...MAIN_LINES_Y.map((y) => ({ y, x0: -1e4, x1: 1e4 })), ...YARD_TRACKS.map((t) => ({ y: t.y, x0: t.x0, x1: t.x1 }))];
  /** A point of a walk: plan x, y, height (level tag or metres) and how wide people spread there (m). */
  const P = (x, y, l, w = 2) => [x, y, LEVEL[l] ?? l, w];
  /** Points of a foot-crossing walk: single file on the ramps and the deck, wider either side. */
  const inNotch = (x, y) => CROSSINGS.some((n) => x >= Math.min(n.ramp[0], n.land[0]) - 0.1 && x <= Math.max(n.ramp[1], n.land[1]) + 0.1 && y >= n.y0 - 0.1 && y <= n.y1 + 0.1);
  const crossPts = (pts) => pts.map(([x, y, l]) => P(x, y, l, l === 'd' || (l === 'p' && inNotch(x, y)) ? 0.5 : l === 'p' ? 1 : 1.2));
  /** Nearest lane point on a platform band at x (or the lane piece's nearest end). */
  const laneAt = (band, x, nearY) => {
    const list = (lanes[band] ?? []).slice().sort((a, b) => Math.abs(a.y - nearY) - Math.abs(b.y - nearY));
    const q = list.find((l) => x >= l.x0 && x <= l.x1) ?? list[0];
    if (!q) return null;
    return [Math.min(q.x1 - 1, Math.max(q.x0 + 1, x)), q.y, PH, 1];
  };
  const bandOf = (z) => (z === 'PF23' ? 'ISL' : z);
  const pf1 = PLATS.find((p) => p.z === 'PF1');
  const mH = (r) => (r[2] - r[0]) >= 40 && (r[2] - r[0]) > (r[3] - r[1]) * KY * 1.5;
  const mV = (r) => (r[3] - r[1]) * KY >= 15 && (r[3] - r[1]) * KY > (r[2] - r[0]);
  /** The road a gate is reached from: the nearest long road beyond it, away from the tracks. */
  const roadFor = (g) => {
    const out = Math.sign(g.y - trackMid) || 1;
    const rc = (r) => (r[1] + r[3]) / 2;
    const cands = ROADS.filter((r) => mH(r) && (rc(r) - g.y) * out > 0 && r[0] < g.x + 60 && r[2] > g.x - 60).sort((a, b) => Math.abs(rc(a) - g.y) - Math.abs(rc(b) - g.y));
    const H = cands[0];
    if (!H) return null;
    // A short road or lane leading from it towards the gate
    const V = ROADS.find((r) => mV(r) && Math.abs((r[0] + r[2]) / 2 - g.x) < 30 && Math.min(r[1], r[3]) <= Math.max(g.y, rc(H)) && Math.max(r[1], r[3]) >= Math.min(g.y, rc(H)));
    return { H, V, out, y: rc(H) };
  };
  const dedupe = (pts) => pts.filter((q, i) => i === 0 || Math.hypot(q[0] - pts[i - 1][0], (q[1] - pts[i - 1][1]) * KY) > 0.5 || Math.abs(q[2] - pts[i - 1][2]) > 0.05);
  /** Arc ranges over the tracks (point index ranges on the deck), for waiting while a train passes. */
  const crossOf = (pts) => {
    const out = [];
    /** Down on the crossing: on the deck, or on a notch's ramp / landing beside the track. */
    const low = (q) => q[2] < PH - 0.1 ? q[2] > 0.25 : inNotch(q[0], q[1]);
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1];
      const [, by] = pts[i];
      const ys = allTracks.filter((t) => ax >= t.x0 && ax <= t.x1 && (t.y - ay) * (t.y - by) < 0).map((t) => t.y);
      if (!ys.length) continue;
      // Where to wait while a train is there, coming from either way: the last point before the
      // way goes down onto the crossing (up on the platform behind the yellow line, or on the ground)
      let a = i - 1;
      while (a > 0 && low(pts[a])) a--;
      let b = i;
      while (b < pts.length - 1 && low(pts[b])) b++;
      out.push({ i0: i - 1, i1: i, wait0: a, wait1: b, x: ax, ys });
    }
    return out;
  };
  /**
   * Step round a pole, column or pillar standing on a walk's line (a verandah column in front of a
   * doorway, a camera pole in a gateway): shift that stretch sideways by the least that clears it.
   */
  const nudge = (pts) => {
    if (!WS) return pts;
    const out = pts.map((q) => [...q]);
    const lvl = (h) => (Math.abs(h - PH) < 0.15 ? 'p' : h < 0.6 ? 'g' : null);
    for (let i = 1; i < out.length; i++) {
      const a = out[i - 1];
      const b = out[i];
      const L = lvl(a[2]);
      if (!L || L !== lvl(b[2])) continue;
      const r = 0.3 + Math.min(a[3] ?? 2, b[3] ?? 2) / 2;
      if (WS.passClear(a[0], a[1], b[0], b[1], L, r)) continue;
      // Shift across the walk's direction
      const alongY = Math.abs(b[1] - a[1]) * KY >= Math.abs(b[0] - a[0]);
      for (const d of [0.8, -0.8, 1.6, -1.6, 2.4, -2.4]) {
        const [ax, ay, bx, by] = alongY ? [a[0] + d, a[1], b[0] + d, b[1]] : [a[0], a[1] + d / KY, b[0], b[1] + d / KY];
        if (!WS.passClear(ax, ay, bx, by, L, r)) continue;
        // Keep the walks into and out of the shifted stretch clear as well
        const prev = out[i - 2];
        const next = out[i + 1];
        if (prev && lvl(prev[2]) === L && !WS.passClear(prev[0], prev[1], ax, ay, L, 0.3)) continue;
        if (next && lvl(next[2]) === L && !WS.passClear(bx, by, next[0], next[1], L, 0.3)) continue;
        [a[0], a[1], b[0], b[1]] = [ax, ay, bx, by];
        break;
      }
    }
    return out;
  };
  const push = (pts, opts) => {
    const q = nudge(dedupe(pts));
    journeys.push({ pts: q, area: 'HALL', back: 1, cross: crossOf(q), ...opts });
  };

  // The station's own way in from just outside it, to the first platform's lane
  const E = ENTRANCE;
  /** The main way in (no road part): from the forecourt in front of the entrance onto a lane. */
  let mainIn = null;
  let mainGate = null;
  if (E?.path.length) {
    // Through the porch arch a little narrower; the concourse and forecourt wide
    // (single file up an entry gate's steps, past the gate pillars and the camera in the opening)
    const way = E.path.map(([x, y, l]) => P(x, y, l, l === 'f' ? 1.4 : E.style === 'gateway' ? 1.1 : l === 'p' ? 1.6 : 2));
    if (E.style === 'gateway' && WS) {
      // Through the gate on the clearest line across its opening: from the forecourt in front of it
      // up the steps to the platform edge, clear of the pillars and of the camera mounted there
      const [g0, g1] = E.gate;
      const ys = way.filter((q, k) => k > 0 && q[1] >= E.face - 0.5 && q[1] <= E.face + 14).map((q) => q[1]);
      const lo = Math.min(...ys);
      const hi = Math.max(...ys);
      const clearAt = (x) => WS.passClear(x, hi, x, lo, 'g', 0.95);
      const cands = [];
      for (let x = g0 + 0.9; x <= g1 - 0.9; x += 0.1) cands.push(x);
      const best = cands.filter(clearAt).sort((a, b) => Math.abs(a - E.x) - Math.abs(b - E.x))[0];
      if (best != null) for (const q of way) if (q[1] >= lo - 0.01 && q[1] <= hi + 0.01) q[0] = best;
    }
    const end = E.path[E.path.length - 1];
    if (E.style === 'halt') {
      // Booking window, then over the foot crossing that starts at the forecourt
      const cw = CROSS_WALKS.find((c) => Math.hypot(c.pts[0][0] - end[0], (c.pts[0][1] - end[1]) * KY) < 4);
      if (cw) {
        way.push(...crossPts(cw.pts));
        const last = cw.pts[cw.pts.length - 1];
        const n = cw.notches[cw.notches.length - 1];
        const ln = n && laneAt(n.band, last[0], last[1]);
        if (ln) way.push(ln);
      }
    } else if (pf1) {
      const ln = laneAt('PF1', end[0], end[1]);
      if (ln) way.push(ln);
    }
    // The first point of the path is out on the road; the way in proper starts in front of the entrance
    mainIn = way.slice(1);
    mainGate = GATES.filter((g) => g.side === 'Station side').sort((a, b) => Math.abs(a.x - E.x) - Math.abs(b.x - E.x))[0] ?? null;
  }
  const mainRoad = mainGate && roadFor(mainGate);

  for (const g of GATES) {
    const share = Math.max(0.4, 3 * (g.inShare ?? 0.3));
    const rd = roadFor(g);
    const stationSide = g.y > trackMid;
    if (stationSide && mainIn) {
      // A platform end close by on this side (level-crossing road): up the end ramp
      const pEnd = PLATS.filter((p) => trackFacesOf(p).length && (p.y1 + p.y0) / 2 < g.y).map((p) => ({ p, x: Math.abs(g.x - p.x1) < Math.abs(g.x - p.x0) ? p.x1 : p.x0 })).filter((q) => Math.abs(q.x - g.x) < 30)[0];
      if (pEnd && Math.abs(g.x - E.x) > 80) {
        const p = pEnd.p;
        const face = trackFacesOf(p).sort((a, b) => Math.abs(b - g.y) - Math.abs(a - g.y))[0];
        const dir = face === p.y0 ? 1 : -1;
        const s = pEnd.x === p.x1 ? 1 : -1;
        const strip = face + (dir * 0.6) / KY;
        const xr = pEnd.x - s * END_RAMP;
        const ln = laneAt(bandOf(p.z), xr - s * 4, strip);
        const vroad = ROADS.find((r) => mV(r) && g.x >= r[0] - 1 && g.x <= r[2] + 1);
        const o = vroad ? [g.x, Math.min(g.y + 100, Math.max(vroad[1], vroad[3]) - 2)] : [g.x, g.y + 40];
        // Off the road, along the cess beside the line to the foot of the platform-end ramp, up it
        const pts = [P(o[0], o[1], 'g'), P(g.x, g.y, 'g', 1.6), P(pEnd.x + s * 4, strip + (Math.sign(g.y - strip) * 4) / KY, 'g', 1), P(pEnd.x + s * 0.4, strip, 0.05, 0.5), P(xr, strip, 'p', 0.5)];
        if (ln) pts.push(ln);
        push(pts, { n: share, inOut: true, gate: g.id });
        continue;
      }
      const head = [];
      const park = AREAS.find((a) => a[5] === 'park' && g.x >= a[1] && g.x <= a[3] && g.y >= a[2] - 1 && g.y <= a[4] + 1);
      if (rd) {
        if (Math.abs(g.x - E.x) > 80 && mainRoad && mainRoad.H === rd.H) {
          // Far along the road from the entrance: come along it to the main gate
          const vroad = ROADS.find((r) => mV(r) && g.x >= r[0] - 1 && g.x <= r[2] + 1);
          if (vroad) head.push(P(g.x, rd.y + rd.out * 30, 'g'));
          head.push(P(Math.min(rd.H[2] - 3, Math.max(rd.H[0] + 3, g.x)), rd.y, 'g'), P(Math.min(rd.H[2] - 3, Math.max(rd.H[0] + 3, mainGate.x)), rd.y, 'g'));
          if (mainRoad.V) head.push(P((mainRoad.V[0] + mainRoad.V[2]) / 2, mainRoad.out > 0 ? mainRoad.V[1] + 1 : mainRoad.V[3] - 1, 'g'));
          head.push(P(mainGate.x, mainGate.y, 'g'));
        } else {
          if (rd.V) {
            const vx = (rd.V[0] + rd.V[2]) / 2;
            head.push(P(vx, rd.y, 'g'), P(vx, rd.out > 0 ? rd.V[1] + 1 : rd.V[3] - 1, 'g'));
          } else {
            // A gate in a car park: walk in along the car park's edge on the entrance side
            const gx = park ? (E.x > (park[1] + park[3]) / 2 ? park[3] + 1.5 : park[1] - 1.5) : g.x;
            head.push(P(Math.min(rd.H[2] - 3, Math.max(rd.H[0] + 3, gx)), rd.y, 'g'), P(gx, g.y, 'g'));
          }
          if (!park && Math.hypot(g.x - mainIn[0][0], (g.y - mainIn[0][1]) * KY) > 3) head.push(P(g.x, g.y, 'g'));
        }
      } else head.push(P(g.x, g.y + 12, 'g'), P(g.x, g.y, 'g'));
      // In front of the entrance (porch / gate / lane), then the way in
      push([...head, ...mainIn], { n: share, inOut: true, gate: g.id });
      continue;
    }
    // Far side: from the road on that side to the FOB's end stairs (its foot) or the foot crossing
    const foot = fobFeet.filter((f) => Math.abs(f[1] - g.y) * KY < 25).sort((a, b) => Math.abs(a[0] - g.x) - Math.abs(b[0] - g.x))[0];
    const cw = CROSS_WALKS.find((c) => Math.abs(c.pts[0][0] - g.x) < 12 && Math.abs(c.pts[0][1] - g.y) * KY < 6 && c.pts[0][2] === 'g');
    if (cw) {
      const pts = [];
      if (rd) pts.push(P(cw.pts[0][0], rd.y, 'g'));
      pts.push(...crossPts(cw.pts));
      const last = cw.pts[cw.pts.length - 1];
      const n = cw.notches[cw.notches.length - 1];
      const ln = n && laneAt(n.band, last[0], last[1]);
      if (ln) pts.push(ln);
      push(pts, { n: share, inOut: true, gate: g.id });
    } else if (foot) {
      // From the road to the foot of the stairs, coming up to it from the front (the side the
      // stair runs down towards); FobBuilder's walk carries on up them
      const f = FOBS.find((q) => Math.abs(q.x - foot[0]) < 40);
      const s = f ? Math.sign(foot[0] - f.x) || 1 : 1;
      const fx = foot[0] + s * 4;
      const pts = rd ? [P(fx, rd.y, 'g'), P(fx, foot[1] + (rd.out * 3) / KY, 'g', 1.4), P(fx, foot[1], 'g', 1), P(foot[0], foot[1], 0, 0.8)] : [P(g.x, g.y, 'g'), P(fx, foot[1], 'g', 1), P(foot[0], foot[1], 0, 0.8)];
      push(pts, { n: share, inOut: true, gate: g.id });
    }
  }
  // Between platforms over a foot crossing (both ends on platforms): both ways, onto the lanes
  for (const c of CROSS_WALKS) {
    if (c.notches.length < 2) continue;
    const pts = crossPts(c.pts);
    const [a, b] = [c.pts[0], c.pts[c.pts.length - 1]];
    const la = laneAt(c.notches[0].band, a[0], a[1]);
    const lb = laneAt(c.notches[1].band, b[0], b[1]);
    push([...(la ? [la] : []), ...pts, ...(lb ? [lb] : [])], { n: 2, area: c.notches[0].z });
  }
}
/** Nashik Road: holding areas, exit walkway to PF-1, forecourt crossings and circuits. */
function nashikJourneys(journeys) {
  const exitPts = WALKS[0].pts;
  /**
   * The exit walkway's end onto Platform 1: down it at walkway level, up the slope onto the
   * platform's Mumbai end (SiteBuilder: x 213 → 204 over y 249–257), then along Platform 1 between
   * FOB-3's ramp and the PF-1 buildings (1 m clear of each, single file) to the shelter lane.
   */
  const WALK_LANE_Y = exitPts[2][1] - 1.1 / KY;
  const slopeH = (x) => 0.16 + ((213 - Math.min(213, Math.max(204, x))) / 9) * (PH - 0.16);
  const ontoPf1 = [
    // Along the walkway 1.1 m off its centre line, clear of the CCTV poles at the exits' corners
    ...exitPts.slice(2, 3).map(([x]) => /** @type {[number, number, number, number]} */ ([x, WALK_LANE_Y, 0.16, 1])),
    // Down the walkway's east side to the slope's low end, then west up the slope
    [212.6, 260, 0.16, 1.2],
    [212.6, 253.5, slopeH(212.6), 1.2],
    [204, 253.5, PH, 1],
    // Along Platform 1 midway between the post-office block and the CCTV pole (1 m from each),
    // then between FOB-3's stair (0.6 m) and the RPF block (0.8 m): the only way past the stair.
    // Clear of the stair's foot, people step out to the middle of the platform (3 m off the
    // washrooms) and walk past the washroom block there, not along its doorways, slipping between
    // the name-board pole and the CCTV pole (0.3 m each side), onto the shelter lane
    [189, 253.5, PH, 1],
    [184, 254, PH, 0.8],
    [151, 254, PH, 0.8],
    [146, 248.05, PH, 1],
    [141.5, 248.05, PH, 0.2],
    [138, 248.05, PH, 0.2],
    [133, 249, PH, 1],
    [129, 250.5, PH, 1.2],
  ];
  for (const [z, ex, xx] of [
    ['HA1', 280, 325],
    ['HA2', 380, 420],
  ]) {
    const [x0, x1] = HAX[z];
    journeys.push({
      pts: [
        [ex, 474, 0.1],
        [ex, 446, 0.12],
        [ex, 430, 0.1],
        [(x0 + x1) / 2, 396, 0.1],
        [xx, 360, 0.1],
        // Down the exit beside the CCTV pole at its corner (1.4 m off it), then west
        [xx + 1.4, 348, 0.12, 1],
        [xx + 1.4, WALK_LANE_Y, 0.16, 1],
        ...ontoPf1,
      ],
      col: AREA_COLORS.WALK,
      n: 2,
      back: 0,
    });
    // Pilgrims held here move up slowly in a snaking queue to the exit, then along the exit
    // walkway onto Platform 1 (one way, as the holding areas are run)
    journeys.push({
      pts: [
        [x1 - 8, 440, 0.1],
        [x0 + 8, 440, 0.1],
        [x0 + 8, 420, 0.1],
        [x1 - 8, 420, 0.1],
        [x1 - 8, 400, 0.1],
        [x0 + 8, 400, 0.1],
        [x0 + 8, 382, 0.1],
        [xx, 370, 0.1],
        [xx, 360, 0.1],
        // Down the exit beside the CCTV pole at its corner (1.4 m off it), then west
        [xx + 1.4, 348, 0.12, 1],
        [xx + 1.4, WALK_LANE_Y, 0.16, 1],
        ...ontoPf1,
      ],
      col: AREA_COLORS.HA,
      n: 10,
      back: 0,
      pace: 0.5,
    });
  }

  // Forecourt: in from Station Road through the main entrance doorway into the concourse (and
  // out again) — straight across, or from the second-entry side of the road along the building
  // front to the doorway (the other halls are glazed, with no way in from the forecourt) — and
  // between the back-side parking and the PF-1 exit
  for (const [pts, n] of [
    [
      [
        [-13, 452, 0.1],
        [-13, 318, 0.1],
      ],
      8,
    ],
    [
      [
        [-71, 452, 0.1],
        [-71, 342, 0.1],
        [-30, 340, 0.1],
        [-15, 333, 0.1],
        [-15, 318, 0.1],
      ],
      4,
    ],
    [
      [
        [127, 346, 0.1],
        [127, 286, 0.1],
      ],
      2,
    ],
  ]) {
    journeys.push({ pts: /** @type {[number, number, number][]} */ (pts), col: AREA_COLORS.FRONT, n, back: 1 });
  }
}

/**
 * Nashik Road's hand-laid walks: where a walking line passes a pole or column (a camera pole in a
 * forecourt or on a walkway), shift that stretch sideways just clear of it.
 */
function nudgeNashik(journeys) {
  const OS = OBSTACLE_SPACE;
  for (const j of journeys) {
    if (j.col === 0x7c3aed) continue; // FOB stairs and decks
    const pts = j.pts;
    const lvl = (h) => (Math.abs(h - PH) < 0.15 ? 'p' : h < 0.6 ? 'g' : null);
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const L = lvl(a[2]);
      if (!L || L !== lvl(b[2]) || OS.passClear(a[0], a[1], b[0], b[1], L, 0.75)) continue;
      const alongY = Math.abs(b[1] - a[1]) * KY >= Math.abs(b[0] - a[0]);
      for (const d of [0.8, -0.8, 1.6, -1.6]) {
        const [ax, ay, bx, by] = alongY ? [a[0] + d, a[1], b[0] + d, b[1]] : [a[0], a[1] + d / KY, b[0], b[1] + d / KY];
        if (!OS.passClear(ax, ay, bx, by, L, 0.75) || (L === 'p' && !OS.passClearAll(ax, ay, bx, by, L, 0.4))) continue;
        const prev = pts[i - 2];
        const next = pts[i + 1];
        if (prev && lvl(prev[2]) === L && !OS.passClear(prev[0], prev[1], ax, ay, L, 0.3)) continue;
        if (next && lvl(next[2]) === L && !OS.passClear(bx, by, next[0], next[1], L, 0.3)) continue;
        pts[i - 1] = [ax, ay, ...a.slice(2)];
        pts[i] = [bx, by, ...b.slice(2)];
        break;
      }
    }
  }
}

/** Measure each journey once (cumulative arc length) for sampling. */
function measure(journeys) {
  return journeys.map((j) => {
    const fullPts = j.back ? [...j.pts, ...j.pts.slice(1, -1).reverse()] : j.pts;
    const vectors = fullPts.map(([x, y, h]) => new THREE.Vector3(x, h, y * ZS));
    const cumLen = [0];
    for (let i = 1; i < vectors.length; i++) {
      cumLen.push(cumLen[i - 1] + vectors[i].distanceTo(vectors[i - 1]));
    }
    return {
      ...j,
      vectors,
      cumLen,
      totalLen: cumLen[cumLen.length - 1],
      waypoints3d: fullPts.map(([x, y, h]) => /** @type {[number, number, number]} */ ([x, h, y * ZS])),
    };
  });
}

/**
 * Sample a point and tangent direction along a precomputed journey curve at arc-length `s`.
 */
export function sampleJourney(journey, s) {
  const len = Math.max(1e-4, journey.totalLen);
  const clamped = ((s % len) + len) % len;
  let i = 1;
  while (i < journey.cumLen.length - 1 && journey.cumLen[i] < clamped) i++;
  const a = journey.vectors[i - 1];
  const b = journey.vectors[i];
  const u = (clamped - journey.cumLen[i - 1]) / Math.max(1e-6, journey.cumLen[i] - journey.cumLen[i - 1]);
  return {
    pos: a.clone().lerp(b, u),
    dir: b.clone().sub(a),
  };
}

import { BAND, cy, MAIN_LINES_Y } from '../../../data/frame.js';
import { FOBS } from '../../../data/fobs.js';
import { BLDS } from '../../../data/site.js';
import { connectorAssetIds } from '../../../domain/assets.js';
import { baseAt, DT, PH } from '../builders/helpers3d.js';
import { OBSTACLE_SPACE } from './walkSpace.js';

/**
 * How passengers use the foot over bridges (SIMULATED), as at a real Indian Railways station:
 *
 *  - every trip is a whole journey over a bridge: up from one place (a platform, a far-side or
 *    station-side exit stair, the booking hall or station building at deck level), across the deck
 *    and down to a DIFFERENT place. Nobody goes up and comes straight back down to the platform they
 *    started on, and nobody walks into a bridge and back out the same way;
 *  - arriving passengers go from the station / exits to the platforms, those who got off a train go
 *    from the platforms to the exits, and some change platform; a few use the bridge as a public
 *    crossing between the two sides of the line;
 *  - escalators run one way only (up, from the platform to the bridge, as Indian Railways runs FOB
 *    escalators unless the data says otherwise) and people stand on them and are carried at tread
 *    speed; going down, people take the stairs (or a down escalator where there is one);
 *  - a few people (elderly, heavy luggage, wheelchairs) take the lift: they wait at its door, step
 *    in, and step out at the other level;
 *  - everyone keeps to the LEFT on the deck and on the stairs ("Keep Left", as signed on Indian
 *    Railways FOBs), so people going each way pass each other instead of walking through each
 *    other. Escalator riders stand in the middle of the treads.
 *
 * Shared by the everyday crowd (CrowdSimulation, via FobBuilder's journeys) and the simulation's
 * dense crowd (DenseCrowd), so both move the same way. Pure geometry: no meshes.
 *
 * Points are [plan x, plan y, height (m), width people spread over there (m), keep left (1) or not (0)].
 * Mix of ways up / down and of journeys: ENGINEERING REFERENCE REQUIRED – NOT VERIFIED (planning
 * assumptions for the 3D picture; the crowd model's figures are in domain/crowdScenario.js).
 */

/** Escalator tread speed (m/s along the incline), as FobBuilder animates the treads. */
export const ESCALATOR_SPEED = 0.5;
/** How long people wait at a lift door before the car comes (s): shortest, longest. */
export const LIFT_WAIT_S = [8, 30];
/** Walking widths (m): deck, stair flight, at a lift door, on an escalator (standing, middle). */
const W_DECK = 6;
const W_STAIR = 2.6;
const W_LIFT = 0.7;
const W_ESC = 0.5;
/** Distance a trip starts / ends beyond the foot of a stair or escalator (m), out on the platform. */
export const APPROACH_M = 2.5;

/** Ways up from a platform: escalator, stairs, lift (shares; normalised over what is there). */
const UP_SHARE = { esc: 0.6, stair: 0.35, lift: 0.05 };
/** Ways down to a platform: stairs, lift, a down escalator where one exists. */
const DOWN_SHARE = { esc: 0.6, stair: 0.95, lift: 0.05 };
/** Journeys over a bridge (relative): in to a platform, out from one, change platform, cross the line. */
const DEMAND = { in: 1.6, out: 1.6, change: 1, cross: 0.3 };

/**
 * A clear place to step off / on, near (x, y) at height h: tried at the given spot first, then a
 * little further out along `dir` (±1 along x) and to either side, so a CCTV pole, board post or
 * column standing just in front of a stair foot or lift door is walked round, not through.
 * `from` is where the stair / door is (the walk from there to the spot must be clear too).
 */
function clearSpot(x, y, h, dir, from, outs = [0, 0.8, -0.6, 1.6, 2.6, 3.6]) {
  const O = OBSTACLE_SPACE;
  const ground = h < 0.3;
  const level = ground ? 'g' : 'p';
  const free = (px, py) => (ground ? O.standOnGround(px, py, 0.35) : O.standOn(px, py, 0.35));
  for (const d of outs) {
    for (const side of [0, 0.8, -0.8, 1.6, -1.6]) {
      const px = x + dir * d;
      const py = y + side / 0.4;
      if (!free(px, py)) continue;
      if (from && !O.passClearAll(from[0], from[1], px, py, level, 0.25)) continue;
      return [px, py];
    }
  }
  return [x, y];
}

/** Island platform bands are one platform to walk on. */
const placeOfBand = (b) => (b === 'PF2' || b === 'PF3' || b === 'ISL' ? 'ISL' : b);
const trackMid = MAIN_LINES_Y.reduce((a, y) => a + y, 0) / Math.max(1, MAIN_LINES_Y.length);

/**
 * Nosing line of a FOB staircase from the deck down (FobBuilder.buildStair's flights of at most 12
 * risers of ≈ 160 mm on ≤ 300 mm treads, with level landings): [plan x, height] points.
 * @param {number} xs deck edge @param {number} Lx run (signed, m) @param {number} fh foot height (m)
 */
export function stairLine(xs, Lx, fh) {
  const dir = Math.sign(Lx);
  const L = Math.abs(Lx);
  const H = DT - fh;
  const nR = Math.max(1, Math.round(H / 0.16));
  const rise = H / nR;
  const tread = Math.min(0.3, L / nR);
  const flights = Math.ceil(nR / 12);
  const landing = flights > 1 ? (L - nR * tread) / (flights - 1) : 0;
  const line = [[xs, DT]];
  let x = xs;
  let h = DT;
  let left = nR;
  for (let f = 0; f < flights; f++) {
    const r = Math.ceil(left / (flights - f));
    left -= r;
    x += dir * tread * r;
    h -= rise * r;
    line.push([x, h]);
    if (f < flights - 1) {
      x += dir * landing;
      line.push([x, h]);
    }
  }
  return line;
}

/**
 * Every way on and off one bridge: its stairs, escalators, lifts, exit stairs and doors into a
 * building at deck level. `up` runs from the place (platform / ground / building) to the deck edge;
 * `ride` / `hidden` / `wait` index into it.
 * @param {import('../../../data/types.js').Fob} f
 */
export function fobAccesses(f) {
  const x0 = f.x - 4;
  const x1 = f.x + 4;
  const P = (x, y, h, w, kl) => [x, y, h, w, kl];
  const assets = connectorAssetIds(f);
  const out = [];
  let outN = 0;
  /** A staircase from the deck edge `xs`, `Lx` m long, across plan band a0…a1, down to `fh`. */
  const stair = (c, i, xs, Lx, a0, a1, fh, place, outside) => {
    const yc = (a0 + a1) / 2;
    const s = Math.sign(Lx);
    const line = stairLine(xs, Lx, fh);
    const [fx] = line[line.length - 1];
    // Off the bottom step onto the platform (or ground), clear of anything standing in front of it
    const [ax, ay] = clearSpot(fx + s * APPROACH_M, yc, fh, s, [fx + s * 0.95, yc]);
    const up = [P(ax, ay, fh, W_STAIR, 1), ...(Math.abs(ay - yc) > 0.05 ? [P(fx + s * 0.95, yc, fh, W_STAIR, 1)] : []), ...line.slice().reverse().map(([x, h]) => P(x, yc, h, W_STAIR, 1))];
    out.push({ id: `${f.id}:${i}`, fob: f.id, kind: 'stair', place, outside, yc, up, canUp: true, canDown: true, out: [s, 0], asset: assets[i] ?? null, foot: [fx, yc, fh] });
  };
  f.connectors.forEach((c, i) => {
    if (c.kind === 'stair' || c.kind === 'framp') {
      const [a0, a1] = c.kind === 'stair' && c.y0 != null ? [c.y0, c.y1] : [cy(c.band) - 4, cy(c.band) + 4];
      const Lx = c.kind === 'framp' ? c.side * 24 : c.side * (c.length || (c.side > 0 ? 20 : 24));
      const xs = c.side > 0 ? x1 : x0;
      const end = c.band === 'END' || !BAND[c.band];
      const fh = end ? 0 : baseAt(xs + Lx, (a0 + a1) / 2);
      stair(c, i, xs, Lx, a0, a1, fh, end ? `OUT:${f.id}:${++outN}` : placeOfBand(c.band), end);
    } else if (c.kind === 'slope') {
      // Shown as a standard staircase down to the PF-4 back road (FobBuilder)
      stair(c, i, x0, -24, 28, 36, 0, `OUT:${f.id}:slope`, true);
    } else if (c.kind === 'esc') {
      const yc = (c.y0 + c.y1) / 2;
      const [ax, ay] = clearSpot(x1 + 29.2 + APPROACH_M, yc, PH, 1, [x1 + 30.1, yc]);
      const up = [
        P(ax, ay, PH, W_STAIR, 1),
        P(x1 + 29.2, yc, PH, W_ESC, 0),
        P(x1 + 28, yc, PH, W_ESC, 0),
        P(x1, yc, DT, W_ESC, 0),
        P(x1 - 1.2, yc, DT, W_STAIR, 1),
      ];
      const goesUp = c.dir !== 'down';
      out.push({ id: `${f.id}:${i}`, fob: f.id, kind: 'esc', place: placeOfBand(c.band), outside: false, yc, up, canUp: goesUp, canDown: !goesUp, ride: [2, 3], asset: assets[i] ?? null, foot: [x1 + 28, yc, PH], dir: goesUp ? 'up' : 'down' });
    } else if (c.kind === 'lift') {
      const center = cy(c.band);
      const s = c.side > 0 ? 1 : -1;
      const lx = s > 0 ? x1 : x0 - 8;
      const bl = baseAt(lx + 4, center);
      // A through car: in at the face away from the bridge at platform level, out onto the deck
      const face = s > 0 ? lx + 8 : lx;
      const deckDoor = s > 0 ? x1 : x0;
      // Wait in front of the door, clear of anything standing there
      const [wx, wy] = clearSpot(face + s * 1.4, center, bl, s, [face + s * 0.7, center], [0, 0.6, 1.2]);
      const up = [
        P(wx, wy, bl, W_LIFT, 0),
        P(face + s * 0.3, center, bl, W_LIFT, 0),
        P(lx + 4, center, bl, W_LIFT, 0),
        P(lx + 4, center, DT, W_LIFT, 0),
        P(deckDoor, center, DT, W_LIFT, 0),
        P(deckDoor - s * 1.2, center, DT, W_LIFT, 0),
      ];
      out.push({ id: `${f.id}:${i}`, fob: f.id, kind: 'lift', place: placeOfBand(c.band), outside: false, yc: center, up, canUp: true, canDown: true, hidden: [1, 4], wait: [0, 5], asset: assets[i] ?? null, foot: up[0].slice(0, 3) });
    }
  });
  // Doors into a building at deck level (Nasik Road: the booking hall, the new station building)
  const mid = (f.top + f.bot) / 2;
  for (const b of BLDS) {
    if (f.x + 3 < b.x0 || f.x - 3 > b.x1) continue;
    let door = null;
    let inward = 0;
    if (b.y0 > mid && b.y0 < f.bot + 4) [door, inward] = [b.y0, -1];
    else if (b.y1 < mid && b.y1 > f.top - 4) [door, inward] = [b.y1, 1];
    if (door == null) continue;
    const up = [P(f.x, door + inward * 0.4, DT, 2.4, 1), P(f.x, door + inward * 3 / 0.4, DT, W_DECK, 1)];
    out.push({ id: `${f.id}:door:${b.n ?? 'building'}`, fob: f.id, kind: 'door', place: `OUT:${f.id}:${b.n ?? 'building'}`, outside: true, building: b.n ?? 'building', yc: door + (inward * 3) / 0.4, up, canUp: true, canDown: true, asset: null, foot: up[0].slice(0, 3) });
  }
  return out;
}

/**
 * All journeys over one bridge, with a relative weight (how many make it) and how many people are
 * on it in the everyday crowd.
 * @param {import('../../../data/types.js').Fob} f
 */
export function fobTripsOf(f) {
  const acc = fobAccesses(f);
  const isOut = (p) => p.startsWith('OUT:');
  /** Share of the people going up from / down to a place who use this way. */
  const share = (a, upward) => {
    const same = acc.filter((b) => b.place === a.place && (upward ? b.canUp : b.canDown));
    if (a.outside) return 1 / same.length;
    const S = upward ? UP_SHARE : DOWN_SHARE;
    const key = (b) => (b.kind === 'esc' ? 'esc' : b.kind === 'lift' ? 'lift' : 'stair');
    const total = same.reduce((t, b) => t + S[key(b)], 0);
    return total ? S[key(a)] / total : 0;
  };
  const sideOf = (a) => Math.sign(a.yc - trackMid);
  const trips = [];
  for (const A of acc) {
    if (!A.canUp) continue;
    for (const B of acc) {
      if (B === A || !B.canDown || B.place === A.place) continue;
      const oA = isOut(A.place);
      const oB = isOut(B.place);
      // Crossing the line on foot: only between exits on opposite sides of the tracks
      if (oA && oB && sideOf(A) === sideOf(B)) continue;
      const demand = oA && oB ? DEMAND.cross : oA ? DEMAND.in : oB ? DEMAND.out : DEMAND.change;
      const w = demand * share(A, true) * share(B, false);
      if (w <= 0) continue;
      trips.push(makeTrip(f, A, B, w));
    }
  }
  // Everyday crowd on this bridge, shared out by weight × length (as many as the old stair-to-stair walks)
  const deckM = (f.bot - f.top) * 0.4;
  const budget = Math.round(0.17 * (deckM + 22 * acc.length));
  const mass = trips.reduce((t, q) => t + q.w * q.len, 0) || 1;
  let carry = 0.5;
  for (const t of trips) {
    const want = (budget * t.w * t.len) / mass + carry;
    t.people = Math.floor(want);
    carry = want - t.people;
  }
  return { accesses: acc, trips };
}

/** One journey: up A, across the deck (keeping left), down B. */
function makeTrip(f, A, B, w) {
  const deckPt = (y) => [f.x, y, DT, W_DECK, 1];
  const down = B.up.slice().reverse();
  const k = A.up.length;
  const raw = [...A.up, deckPt(A.yc), deckPt(B.yc), ...down];
  // Index map after dropping repeated points (a door's own deck point and the centre line)
  const keep = [];
  const idx = [];
  raw.forEach((q, i) => {
    const prev = keep[keep.length - 1];
    if (prev && Math.hypot(q[0] - prev[0], (q[1] - prev[1]) * 0.4) < 0.05 && Math.abs(q[2] - prev[2]) < 0.05) {
      idx[i] = keep.length - 1;
      return;
    }
    idx[i] = keep.length;
    keep.push(q);
  });
  const nB = B.up.length;
  /** Index in the trip of point i of B's way (counted from B's foot). */
  const bAt = (i) => idx[k + 2 + (nB - 1 - i)];
  const ride = [];
  const hidden = [];
  const waits = [];
  if (A.ride) ride.push([idx[A.ride[0]], idx[A.ride[1]]]);
  if (B.ride) ride.push([bAt(B.ride[1]), bAt(B.ride[0])]);
  if (A.hidden) hidden.push([idx[A.hidden[0]], idx[A.hidden[1]]]);
  if (B.hidden) hidden.push([bAt(B.hidden[1]), bAt(B.hidden[0])]);
  // Wait at the lift door: at the platform going up, on the deck going down
  if (A.wait) waits.push({ i: idx[A.wait[0]], min: LIFT_WAIT_S[0], max: LIFT_WAIT_S[1] });
  if (B.wait) waits.push({ i: bAt(B.wait[1]), min: LIFT_WAIT_S[0], max: LIFT_WAIT_S[1] });
  let len = 0;
  for (let i = 1; i < keep.length; i++) {
    const [ax, ay, ah] = keep[i - 1];
    const [bx, by, bh] = keep[i];
    len += Math.hypot(bx - ax, (by - ay) * 0.4, bh - ah);
  }
  return {
    id: `${A.id}>${B.id}`,
    fob: f.id,
    from: A,
    to: B,
    w,
    len,
    pts: keep,
    ride,
    hidden,
    waits,
    assets: [A.asset, B.asset].filter(Boolean),
    startsOutside: A.outside,
    endsOutside: B.outside,
  };
}

/** Every bridge's ways on and off and journeys over it, at the station shown. */
export const FOB_TRIPS = Object.freeze(FOBS.map((f) => ({ fob: f.id, ...fobTripsOf(f) })));

/**
 * A walker's place on a bridge journey `t` seconds after starting it, walking at `v` m/s, keeping
 * left on the deck and stairs (`u` 0…1: how far into their half of the way), standing on
 * escalators (carried at tread speed), waiting `waitS` s at a lift door and out of sight in the car.
 * Writes { x, h, z (world m), yaw, mode: 'walk' | 'stand' | 'hidden', s (m along the journey) }.
 * Used by the simulation's dense crowd; the everyday crowd moves on the same journeys step by step.
 * @param {ReturnType<typeof makeTrip>} trip
 */
export function tripPose(trip, v, t, u, waitS, out) {
  const G = (trip.geo ??= tripGeometry(trip));
  const speed = Math.max(0.2, v);
  // Time along the journey: each stretch walked, ridden or (in a lift) passed out of sight
  let left = t;
  let i = 0;
  let k = 0;
  let s = 0;
  let mode = 'walk';
  for (i = 0; i < G.len.length; i++) {
    const wait = G.waitAt[i] ? waitS : 0;
    if (left < wait) {
      mode = 'stand';
      k = 0;
      break;
    }
    left -= wait;
    const rate = G.kind[i] === 'ride' ? ESCALATOR_SPEED : speed;
    const dur = G.len[i] / rate;
    if (left < dur) {
      k = (left * rate) / Math.max(1e-6, G.len[i]);
      mode = G.kind[i] === 'ride' ? 'stand' : G.kind[i] === 'hidden' ? 'hidden' : 'walk';
      break;
    }
    left -= dur;
  }
  if (i >= G.len.length) {
    i = G.len.length - 1;
    k = 1;
  }
  s = G.cum[i] + k * G.len[i];
  const [ax, ah, az] = G.pts[i];
  const [bx, bh, bz] = G.pts[i + 1];
  let x = ax + (bx - ax) * k;
  const h = ah + (bh - ah) * k;
  let z = az + (bz - az) * k;
  // Sideways: the left half of a keep-left way, the middle of an escalator or lift
  const w = G.w[i] + (G.w[i + 1] - G.w[i]) * k;
  const off = G.kl[i] ? (0.1 + u * 0.38) * w : (u - 0.5) * w;
  // Left of the way here; round a corner the two sides blend over the last / first metre
  let [nx, nz] = G.left[i];
  const dA = k * G.len[i];
  const dB = (1 - k) * G.len[i];
  if (dB < 1 && i + 1 < G.left.length) {
    const f = 0.5 * (1 - dB);
    nx = nx * (1 - f) + G.left[i + 1][0] * f;
    nz = nz * (1 - f) + G.left[i + 1][1] * f;
  } else if (dA < 1 && i > 0) {
    const f = 0.5 * (1 - dA);
    nx = nx * (1 - f) + G.left[i - 1][0] * f;
    nz = nz * (1 - f) + G.left[i - 1][1] * f;
  }
  const nl = Math.hypot(nx, nz) || 1;
  x += (nx / nl) * off;
  z += (nz / nl) * off;
  return Object.assign(out, { x, h, z, yaw: G.yaw[i], mode, s });
}

/** Time a walker takes over a whole journey (s). */
export function tripDuration(trip, v, waitS) {
  const G = (trip.geo ??= tripGeometry(trip));
  let T = 0;
  for (let i = 0; i < G.len.length; i++) T += (G.waitAt[i] ? waitS : 0) + G.len[i] / (G.kind[i] === 'ride' ? ESCALATOR_SPEED : Math.max(0.2, v));
  return T;
}

/** World points (x, height, z), stretch lengths, kinds, widths, left normals and headings of a journey. */
function tripGeometry(trip) {
  const pts = trip.pts.map(([x, y, h]) => [x, h, y * 0.4]);
  const len = [];
  const cum = [];
  const kind = [];
  const left = [];
  const yaw = [];
  const inRange = (list, i) => list.some(([a, b]) => i >= a && i < b);
  let c = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ah, az] = pts[i];
    const [bx, bh, bz] = pts[i + 1];
    const L = Math.hypot(bx - ax, bh - ah, bz - az);
    len.push(L);
    cum.push(c);
    c += L;
    kind.push(inRange(trip.hidden, i) ? 'hidden' : inRange(trip.ride, i) ? 'ride' : 'walk');
    const fl = Math.hypot(bx - ax, bz - az);
    const [dx, dz] = fl > 1e-6 ? [(bx - ax) / fl, (bz - az) / fl] : i > 0 ? [-left[i - 1][1], left[i - 1][0]] : [0, 1];
    left.push([dz, -dx]);
    yaw.push(Math.atan2(dx, dz));
  }
  const waitAt = len.map((_, i) => trip.waits.some((w) => w.i === i));
  return { pts, len, cum, kind, left, yaw, waitAt, w: trip.pts.map((q) => q[3]), kl: trip.pts.map((q, i) => (q[4] && trip.pts[i + 1]?.[4] ? 1 : 0)) };
}

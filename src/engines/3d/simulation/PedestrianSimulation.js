import * as THREE from 'three';
import { GATES } from '../../../data/gates.js';
import { HAX, PLATS, WALKS } from '../../../data/site.js';
import { ENTRANCE } from '../../../data/structures.js';
import { PH, ZS } from '../builders/helpers3d.js';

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
  if (!Object.keys(HAX).length) genericJourneys(journeys);
  else nashikJourneys(journeys);
  return measure(journeys);
}

/**
 * Stations other than Nashik Road: from each station-side gate across the forecourt to the main
 * entrance, through the concourse and out onto Platform 1; along each far-side gate's approach;
 * over each foot crossing between the platforms (down to the tracks and up again).
 */
function genericJourneys(journeys) {
  const pf1 = PLATS.find((p) => p.z === 'PF1');
  if (ENTRANCE?.path.length) {
    // Each station-side gate joins the station's own way in, then along Platform 1
    const lvl = { g: 0.1, f: 0.45, p: PH };
    const way = ENTRANCE.path.slice(1).map(([x, y, l]) => [x, y, lvl[l]]);
    const end = ENTRANCE.path[ENTRANCE.path.length - 1];
    for (const g of GATES.filter((q) => q.side === 'Station side')) {
      const pts = [[g.x, g.y + 6, 0.1], [g.x, g.y, 0.1], ...way];
      if (pf1 && end[2] === 'p') pts.push([end[0] + (g.x < end[0] ? -20 : 20), (pf1.y0 + pf1.y1) / 2, PH]);
      journeys.push({ pts, col: AREA_COLORS.FRONT, n: 3, back: 1 });
    }
  }
  for (const g of GATES.filter((q) => q.side !== 'Station side')) {
    journeys.push({ pts: [[g.x - 12, g.y, 0.1], [g.x + 12, g.y, 0.1]], col: AREA_COLORS.WALK, n: 1, back: 1 });
  }
  for (const w of WALKS) {
    const onPlat = (x, y) => PLATS.some((p) => x >= p.x0 && x <= p.x1 && y >= p.y0 - 1 && y <= p.y1 + 1);
    const pts = w.pts.map(([x, y]) => [x, y, onPlat(x, y) ? PH : 0.1]);
    journeys.push({ pts, col: AREA_COLORS.WALK, n: 2, back: 1 });
  }
}

/** Nashik Road: holding areas, exit walkway to PF-1, forecourt crossings and circuits. */
function nashikJourneys(journeys) {
  const exitPts = WALKS[0].pts;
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
        [xx, 348, 0.12],
        [xx, 341, 0.16],
        ...exitPts.slice(2).map(([x, y]) => /** @type {[number, number, number]} */ ([x, y, 0.16])),
        [204, 250, PH],
        [160, 250, PH],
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
        [xx, 348, 0.12],
        [xx, 341, 0.16],
        ...exitPts.slice(2).map(([x, y]) => /** @type {[number, number, number]} */ ([x, y, 0.16])),
        [204, 250, PH],
        [160, 250, PH],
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

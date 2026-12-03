import * as THREE from 'three';
import { HAX, WALKS } from '../../../data/site.js';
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
    journeys.push({
      pts: [
        [x0 + 8, 360, 0.1],
        [x1 - 8, 370, 0.1],
        [x1 - 10, 430, 0.1],
        [x0 + 10, 425, 0.1],
        [x0 + 8, 360, 0.1],
      ],
      col: AREA_COLORS.HA,
      n: 3,
      back: 0,
    });
  }

  for (const [x, a, b] of [
    [-20, 452, 332],
    [-100, 452, 332],
    [127, 346, 286],
  ]) {
    journeys.push({
      pts: [
        [x, a, 0.1],
        [x, b, 0.1],
      ],
      col: AREA_COLORS.FRONT,
      n: 1,
      back: 1,
    });
  }

  for (const [x0, y0, x1, y1] of [
    [-52, 348, 40, 440],
    [-125, 348, -60, 440],
    [96, 348, 158, 440],
    [164, 348, 208, 440],
  ]) {
    journeys.push({
      pts: [
        [x0 + 6, y0 + 8, 0.1],
        [x1 - 6, y0 + 20, 0.1],
        [x1 - 8, y1 - 8, 0.1],
        [x0 + 8, y1 - 12, 0.1],
        [x0 + 6, y0 + 8, 0.1],
      ],
      col: AREA_COLORS.FRONT,
      n: 1,
      back: 0,
    });
  }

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

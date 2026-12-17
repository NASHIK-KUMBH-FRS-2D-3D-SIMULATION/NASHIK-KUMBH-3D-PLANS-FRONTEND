import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PF1_BLOCKS, shelterSegments } from '../../../data/structures.js';
import { KY, MAIN_LINES_Y } from '../../../data/frame.js';
import { BLDS, PLATS } from '../../../data/site.js';
import { ENTRANCE } from '../../../data/structures.js';
import { DT, PH, ZS } from '../builders/helpers3d.js';
import { buildStationJourneys, sampleJourney } from './PedestrianSimulation.js';
import { walkSpeedFor } from './HumanModelPool.js';
import { FACES, LANES, WAITING } from './platformLanes.js';
import { OBSTACLE_SPACE, trackFaces, WALK_SPACE } from './walkSpace.js';
import { ESCALATOR_SPEED } from './fobTrips.js';
import { HAIR, KURTA, SAREE, SHIRT, SHOE, SKIN, TROUSER } from './peoplePalette.js';

/**
 * Walking passengers (SIMULATED, not camera data). People move through a connected network of
 * one-way routes, as passengers do: along the platform lanes under the shelters (keeping to their
 * side, turning round in an arc onto the other side at the platform ends); over the foot over
 * bridges on whole journeys (fobTrips): from a platform, an exit stair or a building at deck level,
 * up, across the deck keeping left and down to a different place — standing on the escalators,
 * which run one way only, and a few waiting for and taking the lifts; in through the main entrance
 * doorway and out again; pilgrims queue slowly through the holding areas and go along the exit
 * walkway onto Platform 1. Walking along a platform past a bridge, a passenger may turn off to it
 * (to its escalator, stairs or lift); at the end of a route they carry on along whatever route
 * starts there, blending smoothly onto it — nobody paces back and forth on the spot. People who
 * leave the station (by a road, a building door on a bridge, or an exit stair) are replaced by
 * someone arriving the same kinds of way.
 *
 * Everyone is drawn with one InstancedMesh per body part (torso, head, thighs, shins, arms…), so
 * the whole crowd costs about a dozen draw calls. Each frame every person's joints are posed
 * from a walk cycle locked to their speed (stride ≈ 1.45 m), so feet do not slide.
 *
 * Crowd scenario (setLoad): each area's load shows as how many people are there — walkers thin
 * out or fill in, and passengers waiting for their train stand on the platforms (they appear as
 * the platform fills); crowded platforms slow everyone down.
 */

/** Scenario area of each shelter band. */
const BAND_AREA = { PF4: 'PF4', ISL: 'PF23', PF1: 'PF1' };
const STRIDE = 1.45;

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Pre-measured polyline route (same shape as buildStationJourneys output). */
function route(pts, back) {
  const full = back ? [...pts, ...pts.slice(1, -1).reverse()] : pts;
  const vectors = full.map(([x, y, h]) => new THREE.Vector3(x, h, y * ZS));
  const cumLen = [0];
  for (let i = 1; i < vectors.length; i++) cumLen.push(cumLen[i - 1] + vectors[i].distanceTo(vectors[i - 1]));
  return { vectors, cumLen, totalLen: cumLen[cumLen.length - 1] };
}

const lathe = (pts, seg = 8) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);

/** Capsule hanging down from the joint at the origin. */
const limbGeo = (r, len) => new THREE.CapsuleGeometry(r, len, 2, 6).translate(0, -len / 2 - r * 0.4, 0);

/** Give a geometry a flat vertex colour (for parts merged with a differently shaded piece). */
function shade(geo, v) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const n = g.attributes.position.count;
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(v), 3));
  return g;
}

/** Body-part geometries in body space (feet on the ground at y = 0, facing +z). */
function partGeometries() {
  return {
    torso: lathe([[0, -0.27], [0.135, -0.26], [0.148, -0.16], [0.142, 0], [0.162, 0.14], [0.172, 0.23], [0.125, 0.3], [0, 0.32]], 7)
      .scale(1, 1, 0.7)
      .translate(0, 1.29, 0),
    pelvis: new THREE.SphereGeometry(0.14, 8, 6).scale(1, 0.68, 0.78).translate(0, 0.95, 0),
    head: mergeGeometries([
      new THREE.CylinderGeometry(0.045, 0.052, 0.1, 6, 1, true).translate(0, 1.63, 0),
      new THREE.SphereGeometry(0.1, 8, 6).scale(0.88, 1.08, 0.98).translate(0, 1.745, 0.005),
      new THREE.ConeGeometry(0.017, 0.04, 5).rotateX(Math.PI / 2).translate(0, 1.735, 0.105),
      new THREE.SphereGeometry(0.02, 4, 3).scale(0.5, 1, 0.8).translate(-0.087, 1.745, 0),
      new THREE.SphereGeometry(0.02, 4, 3).scale(0.5, 1, 0.8).translate(0.087, 1.745, 0),
    ]),
    hairShort: new THREE.SphereGeometry(0.106, 8, 4, 0, Math.PI * 2, 0, Math.PI * 0.52).scale(0.93, 1.05, 1.02).translate(0, 1.765, -0.008),
    hairLong: mergeGeometries([
      new THREE.SphereGeometry(0.106, 8, 4, 0, Math.PI * 2, 0, Math.PI * 0.64).scale(0.93, 1.05, 1.02).translate(0, 1.765, -0.008),
      new THREE.SphereGeometry(0.055, 6, 4).translate(0, 1.72, -0.1),
    ]),
    saree: mergeGeometries([
      lathe([[0.13, 0.02], [0.18, -0.25], [0.24, -0.7], [0.26, -0.88], [0, -0.88]], 8).translate(0, 1.0, 0),
      new THREE.BoxGeometry(0.03, 0.6, 0.24).rotateZ(0.42).translate(0.06, 1.32, 0.09),
    ]),
    kurta: lathe([[0.15, 0.02], [0.19, -0.2], [0.21, -0.42], [0, -0.42]], 8).translate(0, 1.0, 0),
    thigh: limbGeo(0.062, 0.34),
    shin: mergeGeometries([
      shade(limbGeo(0.05, 0.33), 1),
      shade(new THREE.SphereGeometry(0.06, 6, 4).scale(0.8, 0.5, 1.9).translate(0, -0.42, 0.05), 0.16),
    ]),
    upperArm: limbGeo(0.042, 0.24),
    foreArm: mergeGeometries([limbGeo(0.036, 0.22), new THREE.SphereGeometry(0.04, 6, 4).scale(0.8, 1.15, 0.6).translate(0, -0.33, 0)]),
  };
}

/**
 * @param {{ groups: Record<string, THREE.Group>, materials: import('../visualization/MaterialManager.js').MaterialManager,
 *   fobJourneys: Array<{ pts: [number, number, number][], col: number, n: number, back: number }>,
 *   humans?: import('./HumanModelPool.js').HumanModelPool | null }} deps
 */
export function buildCrowd({ groups, materials, fobJourneys, humans = null, lifelike = null }) {
  const r = rng(2026);
  const pick = (arr) => arr[Math.floor(r() * arr.length)];

  // ---- One-way route network and how many people walk each route ----
  /** @type {Array<{ rt: ReturnType<typeof route> & Record<string, any>, n: number }>} */
  const routes = [];
  /** A one-way route; a two-way way is a pair of them (twins). */
  const WS = WALK_SPACE;
  const add = (pts, { n, width, area, pace = 1, uturn = false, terminal = false, cross = [] }) => {
    const rt = Object.assign(route(pts, false), { width, area, pace, uturn, terminal, junctions: [], next: [], twin: null, weight: n });
    // How wide people spread at each point, where a walk gives it (narrow on ramps and crossings)
    rt.wv = pts.some((q) => q[3] != null) ? pts.map((q) => q[3] ?? width) : null;
    // Stretches over the tracks (arc lengths), where people wait while a train is at the crossing
    // `stop`: where to wait; `down`: where the way starts down onto the crossing
    rt.cross = cross.map((c) => {
      const w = c.wait0 ?? c.i0;
      return { s0: rt.cumLen[c.i0], s1: rt.cumLen[c.i1], stop: rt.cumLen[w], down: rt.cumLen[Math.min(w + 1, c.i0)], x: c.x, ys: c.ys };
    });
    routes.push({ rt, n });
    return rt;
  };
  const both = (pts, opts) => {
    const k = pts.length - 1;
    const a = add(pts, opts);
    const b = add([...pts].reverse(), { ...opts, cross: (opts.cross ?? []).map((c) => ({ ...c, i0: k - c.i1, i1: k - c.i0, wait0: k - (c.wait1 ?? c.i1) })) });
    a.twin = b;
    b.twin = a;
    // A way in from the road and the same way back out to it
    if (opts.inOut) {
      a.entry = true;
      b.exit = true;
    }
  };
  /** A bridge journey (fobTrips) as a one-way route, with its escalator rides, lift waits and rides. */
  const addTrip = (j) => {
    const rt = add(j.pts, { n: j.people ?? 0, width: 2.2, area: 'FOB' });
    const S = (i) => rt.cumLen[i];
    Object.assign(rt, {
      trip: j,
      fob: j.fob,
      tripW: j.w,
      assets: j.assets ?? [],
      kl: j.pts.map((q) => (q[4] ? 1 : 0)),
      rides: (j.ride ?? []).map(([a, b]) => [S(a), S(b)]),
      hiddens: (j.hidden ?? []).map(([a, b]) => [S(a), S(b)]),
      waits: (j.waits ?? []).map((w) => ({ s: S(w.i), min: w.min, max: w.max })),
    });
    return rt;
  };
  for (const j of buildStationJourneys(fobJourneys)) {
    if (j.trip) {
      addTrip(j);
      continue;
    }
    const onFob = j.col === 0x7c3aed;
    const len = j.totalLen / (j.back ? 2 : 1);
    // Forecourt ways end at a door or the road: walkers start over there, out of sight
    const opts = {
      n: Math.max(1, Math.round(len / (onFob ? 7 : 9) * (j.n ?? 1) * 0.6)),
      width: j.width ?? (onFob ? 2.2 : 2.6),
      area: j.area ?? (onFob ? 'FOB' : j.col === 0xd97706 ? 'HOLD' : 'HALL'),
      pace: j.pace ?? 1,
      terminal: j.col === 0xdb2777,
      inOut: !!j.inOut,
      cross: j.cross ?? [],
    };
    if (j.back) both(j.pts, opts);
    else add(j.pts, opts);
  }
  if (WS) {
    // Generated stations: a lane each way along each platform face, the whole platform length
    // (behind the yellow line, short of the benches), broken only where something stands in it
    for (const [band, list] of Object.entries(WS.lanes())) {
      for (const q of list) {
        both(
          [
            [q.x0, q.y, PH],
            [q.x1, q.y, PH],
          ],
          { n: Math.max(1, Math.round((q.x1 - q.x0) / 22)), width: q.w, area: BAND_AREA[band], uturn: true }
        );
      }
    }
  } else {
    // Lanes under every shelter segment, one each way
    for (const seg of shelterSegments()) {
      for (const [a, b] of LANES[seg.band] ?? []) {
        const y = (a + b) / 2;
        const len = seg.x1 - seg.x0 - 4;
        both(
          [
            [seg.x0 + 2, y, PH],
            [seg.x1 - 2, y, PH],
          ],
          { n: Math.max(1, Math.round(len / 20)), width: (b - a) * ZS - 0.6, area: BAND_AREA[seg.band], uturn: true }
        );
      }
    }
  }
  /**
   * A straight walk between two points is allowed only if it neither crosses a running line at
   * ground or platform level (people use the FOBs) nor passes through a building.
   */
  const walkable = (a, b) => {
    const ya = a.z / ZS;
    const yb = b.z / ZS;
    if (Math.max(a.y, b.y) < DT - 1 && MAIN_LINES_Y.some((ly) => (ya - ly) * (yb - ly) < 0)) return false;
    // Generated stations: nothing standing in the way on the platform (away from the two ends,
    // which may be the foot of a stair or the top of a ramp)
    if (WS && Math.abs(a.y - PH) < 0.3 && Math.abs(b.y - PH) < 0.3) {
      const L = a.distanceTo(b);
      const n = Math.ceil(L / 0.4);
      for (let i = 0; i <= n; i++) {
        const d = (L * i) / n;
        if (d < 1.2 || L - d < 1.2) continue;
        if (!WS.clearOnPlatform(a.x + ((b.x - a.x) * i) / n, ya + ((yb - ya) * i) / n, 0.2)) return false;
      }
    }
    const n = Math.ceil(a.distanceTo(b) / 0.5);
    for (let i = 0; i <= n; i++) {
      const x = a.x + ((b.x - a.x) * i) / n;
      const y = ya + ((yb - ya) * i) / n;
      if (BLDS.some((q) => x > q.x0 + 0.3 && x < q.x1 - 0.3 && y > q.y0 + 0.3 && y < q.y1 - 0.3)) return false;
    }
    return true;
  };
  /** Total weight of the bridge journeys starting at each way up (to share people out among them). */
  const tripWeightFrom = new Map();
  for (const { rt } of routes) if (rt.trip) tripWeightFrom.set(rt.trip.from.id, (tripWeightFrom.get(rt.trip.from.id) ?? 0) + rt.tripW);
  // Link the network: where each route can carry on at its end, and side turnings along it
  {
    const flat = new THREE.Vector2();
    /** Nearest point of a route to P (xz distance, height difference, arc length there). */
    const nearestOn = (rt, P) => {
      let best = { d: Infinity, dy: 0, s: 0 };
      for (let i = 1; i < rt.vectors.length; i++) {
        const a = rt.vectors[i - 1];
        const b = rt.vectors[i];
        const abx = b.x - a.x;
        const abz = b.z - a.z;
        const L2 = abx * abx + abz * abz || 1e-6;
        const t = THREE.MathUtils.clamp(((P.x - a.x) * abx + (P.z - a.z) * abz) / L2, 0, 1);
        const d = flat.set(a.x + abx * t - P.x, a.z + abz * t - P.z).length();
        if (d < best.d) best = { d, dy: Math.abs(a.y + (b.y - a.y) * t - P.y), s: rt.cumLen[i - 1] + (rt.cumLen[i] - rt.cumLen[i - 1]) * t };
      }
      return best;
    };
    const all = routes.map((q) => q.rt);
    /** Walking direction (xz, unit) of route S at arc length s. */
    const dirAt = (S, s) => {
      const d = sampleJourney(S, Math.min(Math.max(0, s), S.totalLen - 0.01)).dir.setY(0);
      return d.lengthSq() > 1e-9 ? d.normalize() : d;
    };
    for (const R of all) {
      const end = R.vectors[R.vectors.length - 1];
      const out = dirAt(R, R.totalLen - 0.05);
      for (const S of all) {
        if (S === R) continue;
        // Turning straight back the way one came only at a platform end (a lane's U-turn)
        if (S === R.twin && !R.uturn) continue;
        // A bridge journey ends where the person is going (no second trip straight back over)
        if (S.trip && R.trip) continue;
        const h = nearestOn(S, end);
        if (S.trip) {
          // Onto a bridge journey only at its start (e.g. off the road at the foot of an exit stair)
          if (!R.terminal && !R.exit && h.d < 3.5 && h.s < 1 && h.dy < 0.6) R.next.push({ to: S, at: h.s, w: S.tripW / tripWeightFrom.get(S.trip.from.id), back: false });
          continue;
        }
        // Out at the road, people leave (CrowdSimulation respawns them on a way in). Carrying on
        // onto a route away from its start only on the same level with a clear way to it (not
        // onto a ramp half-way up, or through a platform's end wall)
        const level = h.d < 0.8 ? h.dy < 0.6 : h.dy < 0.25 && walkable(end, sampleJourney(S, h.s).pos);
        if (!R.terminal && !R.exit && h.d < 3.5 && level && h.s < S.totalLen - 4) {
          const back = S !== R.twin && dirAt(S, h.s).dot(out) < -0.7;
          R.next.push({ to: S, at: h.s, w: S === R.twin ? 0.35 : 1, back });
        }
        // Nobody turns off into a way in from the road (those start outside the station), nor
        // onto a way heading back where they came from
        if (S === R.twin || S.entry || S.trip) continue;
        const j = nearestOn(R, S.vectors[0]);
        if (j.d < 2.2 && j.dy < 0.6 && j.s > 3 && j.s < R.totalLen - 4 && dirAt(S, 0.5).dot(dirAt(R, j.s)) > -0.7) R.junctions.push({ s: j.s, to: S, p: 0.3 });
      }
      // Where people can carry on forward, they do (going straight back the way they came — up the
      // stairs they have just come down — only where there is nothing else)
      if (R.next.some((o) => !o.back)) R.next = R.next.filter((o) => !o.back);
    }
    // A way that ends short of any other (e.g. the exit walkway at the open end of Platform 1,
    // a stair foot beside the lanes) gets a short walk on to the nearest route on its level
    for (const R of all) {
      if (R.next.length || R.terminal || R.exit) continue;
      const end = R.vectors[R.vectors.length - 1];
      let best = null;
      for (const S of all) {
        if (S === R || S === R.twin || S.entry || S.trip) continue;
        const h = nearestOn(S, end);
        if (h.dy < 0.6 && h.d < 45 && h.s < S.totalLen - 4 && (!best || h.d < best.d)) best = { ...h, S };
      }
      if (!best) continue;
      const to = sampleJourney(best.S, best.s).pos;
      if (!walkable(end, to)) continue;
      const d = end.distanceTo(to);
      if (d < 0.5) {
        R.next.push({ to: best.S, at: best.s, w: 1 });
        continue;
      }
      const C = { vectors: [end.clone(), to], cumLen: [0, d], totalLen: d, width: R.width, area: best.S.area, pace: 1, uturn: false, terminal: false, junctions: [], next: [{ to: best.S, at: best.s, w: 1 }], twin: null };
      R.next.push({ to: C, at: 0, w: 1 });
    }

    // ---- The bridges: how people get onto them and where they go off them ----
    const trips = all.filter((R) => R.trip);
    /** Bridge journeys by the way up they start from. */
    const byStart = new Map();
    for (const T of trips) {
      const id = T.trip.from.id;
      if (!byStart.has(id)) byStart.set(id, []);
      byStart.get(id).push(T);
    }
    const V = (q) => new THREE.Vector3(q[0], q[2], q[1] * ZS);
    const options = (list) => list.map((T) => ({ to: T, at: 0, w: T.tripW }));

    // From the platform lanes to each way up (stairs, escalator, lift): a short walk across the
    // platform to just in front of its foot or door, then the journey. Walking along a platform past
    // a bridge, about a third turn off to it (one choice per bridge and platform); where a lane ends
    // at a bridge (the stairs stand in its way), most go up, the rest turn back along the platform.
    // The way up is picked in proportion to how many use each (escalator, then stairs, a few the lift).
    const lanes = all.filter((R) => R.uturn);
    /** A walk on one level clear of buildings, tracks and (on a platform) everything standing there. */
    const legOK = (a, b) => walkable(a, b) && (Math.abs(a.y - PH) > 0.3 || OBSTACLE_SPACE.passClearAll(a.x, a.z / ZS, b.x, b.z / ZS, 'p', 0.3));
    /** A clear walk from a to b: straight, round one corner, or round something in the way along a side line. */
    const pathTo = (a, b) => {
      if (legOK(a, b)) return [a, b];
      for (const m of [new THREE.Vector3(b.x, a.y, a.z), new THREE.Vector3(a.x, a.y, b.z)]) if (legOK(a, m) && legOK(m, b)) return [a, m, b];
      // Across to a clear line along the platform, along it, then across to b
      const plat = PLATS.find((q) => a.x >= q.x0 && a.x <= q.x1 && a.z / ZS >= q.y0 && a.z / ZS <= q.y1);
      if (!plat) return null;
      const ys = [];
      for (let y = plat.y0 + 2; y <= plat.y1 - 2; y += 1) ys.push(y);
      ys.sort((u, v) => Math.abs(u - b.z / ZS) - Math.abs(v - b.z / ZS));
      for (const y of ys) {
        const m1 = new THREE.Vector3(a.x, a.y, y * ZS);
        const m2 = new THREE.Vector3(b.x, a.y, y * ZS);
        if (legOK(a, m1) && legOK(m1, m2) && legOK(m2, b)) return [a, m1, m2, b];
      }
      return null;
    };
    const walkOf = (vs, opts) => add(vs.map((v) => [v.x, v.z / ZS, v.y]), opts);
    const groups = new Map();
    for (const list of byStart.values()) {
      const A = list[0].trip.from;
      if (A.outside) continue;
      const key = `${A.fob}|${A.place}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push({ A, list, w: list.reduce((t, T) => t + T.tripW, 0) });
    }
    for (const [key, ways] of groups) {
      const wAll = ways.reduce((t, q) => t + q.w, 0) || 1;
      for (const { A, list, w } of ways) {
        const ap = V(A.up[0]);
        for (const L of lanes) {
          // Passing it along the lane
          const h = nearestOn(L, ap);
          if (h.dy < 0.6 && h.d <= 12) {
            // From the nearest point of the lane, or a few steps before or after it (round a pole)
            for (const ds of [0, -2.5, 2.5, -5, 5]) {
              const sj = h.s + ds;
              if (sj < 3 || sj > L.totalLen - 4) continue;
              const path = pathTo(sampleJourney(L, sj).pos, ap);
              if (!path) continue;
              const C = walkOf(path, { n: 0, width: 1.2, area: L.area });
              Object.assign(C, { feeds: list, next: options(list) });
              L.junctions.push({ s: sj, to: C, p: 0.35, group: key, w });
              break;
            }
          }
          // The lane ends at the bridge (or the platform end beyond it)
          const E = L.vectors[L.vectors.length - 1];
          if (Math.abs(E.y - ap.y) < 0.6 && E.distanceTo(ap) <= 60) {
            const path = pathTo(E.clone(), ap);
            if (path) {
              const C = walkOf(path, { n: 0, width: 1.2, area: L.area });
              Object.assign(C, { feeds: list, next: options(list) });
              L.next.push({ to: C, at: 0, w: (0.65 * w) / wAll });
            }
          }
        }
      }
    }
    // Off the bridge onto the platform: where no route carries on from the foot, a short walk to
    // the nearest platform lane
    for (const T of trips) {
      if (T.trip.endsOutside || T.next.length) continue;
      const end = T.vectors[T.vectors.length - 1];
      let best = null;
      for (const L of lanes) {
        const h = nearestOn(L, end);
        if (h.dy > 0.6 || h.d > 60) continue;
        // Onto the lane at its nearest point, or a few steps along (round a pole)
        for (const ds of [0, 2.5, -2.5, 5, -5]) {
          const sj = h.s + ds;
          if (sj < 0 || sj > L.totalLen - 4) continue;
          const path = pathTo(end.clone(), sampleJourney(L, sj).pos);
          if (path && (!best || h.d < best.h.d)) best = { h: { ...h, s: sj }, L, path };
          if (path) break;
        }
      }
      if (!best) continue;
      const C = walkOf(best.path, { n: 0, width: 1.2, area: best.L.area });
      C.next = [{ to: best.L, at: best.h.s, w: 1 }];
      T.next.push({ to: C, at: 0, w: 1 });
    }

    /** A short walk out along the ground beyond an exit stair's foot (`dir` its run), clear of everything. */
    const leadOut = (A) => {
      if (!A.out) return null;
      const [x, y, h] = A.up[0];
      for (const L of [14, 9, 5]) {
        const bx = x + A.out[0] * L;
        const by = y + (A.out[1] * L) / ZS;
        if (h > 0.3 || !OBSTACLE_SPACE.passClear(x, y, bx, by, 'g', 0.35)) continue;
        if (!walkable(V(A.up[0]), new THREE.Vector3(bx, h, by * ZS))) continue;
        return [bx, by, h];
      }
      return null;
    };
    // Off a bridge to the outside with nowhere to walk on (a building door at deck level, an exit
    // stair with no road modelled beyond it): out of the scene (a short walk off first, where clear)
    for (const T of trips) {
      if (!T.trip.endsOutside || T.next.length) continue;
      const B = T.trip.to;
      const q = leadOut(B);
      if (!q) {
        T.exit = true;
        continue;
      }
      const C = add([B.up[0].slice(0, 3), q], { n: 0, width: 1.6, area: 'HALL' });
      C.exit = true;
      T.next.push({ to: C, at: 0, w: 1 });
    }
    // Onto a bridge from the outside where no route brings anyone (a building door at deck level,
    // an exit stair with no road modelled beyond it): people arrive there (a short walk in first)
    const fed = new Set();
    for (const R of all) for (const o of R.next) if (o.to.trip) fed.add(o.to);
    for (const list of byStart.values()) {
      const A = list[0].trip.from;
      if (!A.outside || list.some((T) => fed.has(T))) continue;
      const weight = Math.max(1, list.reduce((t, T) => t + T.weight, 0));
      const q = leadOut(A);
      if (!q) {
        for (const T of list) Object.assign(T, { entry: true, weight: Math.max(0.5, T.weight), entryNext: options(list) });
        continue;
      }
      const C = add([q, A.up[0].slice(0, 3)], { n: 0, width: 1.6, area: 'HALL' });
      Object.assign(C, { entry: true, weight, feeds: list, next: options(list) });
    }
  }

  // ---- People ----
  const people = [];
  const dress = () => {
    const kind = r() < 0.55 ? 'man' : r() < 0.5 ? 'saree' : 'kurta';
    const top = kind === 'man' ? pick(SHIRT) : kind === 'saree' ? pick(SAREE) : pick(KURTA);
    const lower = kind === 'man' ? pick(TROUSER) : kind === 'saree' ? top : pick(SAREE);
    return { kind, top, lower };
  };
  for (const { rt, n } of routes) {
    const { area } = rt;
    for (let k = 0; k < n; k++) {
      const { kind, top, lower } = dress();
      const speed = (kind === 'man' ? 1.2 : 1.1) + r() * 0.3;
      people.push({
        rt,
        area,
        rank: r(),
        on: true,
        kind,
        top,
        lower,
        skin: pick(SKIN),
        speed,
        arc: (rt.totalLen * (k + r() * 0.7)) / n,
        offU: r() - 0.5,
        offset: 0,
        blend: 0,
        blendFrom: new THREE.Vector3(),
        scale: kind === 'man' ? 0.95 + r() * 0.1 : 0.92 + r() * 0.07,
        phase: r() * Math.PI * 2,
        yaw: null,
        pos: new THREE.Vector3(),
      });
    }
  }
  // Passengers waiting for their train: standing under the shelters, facing the track, clear of
  // the column line, the FOB stairs and the PF-1 buildings. Shown only by the crowd scenario.
  const segs = shelterSegments();
  /** A waiting passenger: standing at (x, y), facing the track face `face`. */
  const waiter = (x, y, face, area) => {
    const { kind, top, lower } = dress();
    people.push({
      rt: null,
      still: true,
      area,
      rank: r(),
      on: false,
      kind,
      top,
      lower,
      skin: pick(SKIN),
      speed: 0,
      arc: 0,
      offset: 0,
      scale: kind === 'man' ? 0.95 + r() * 0.1 : 0.92 + r() * 0.07,
      phase: r() * Math.PI * 2,
      yaw: (face < y ? Math.PI : 0) + (r() - 0.5) * 1.2,
      pos: new THREE.Vector3(x, PH, y * ZS),
    });
  };
  if (WS) {
    // Generated stations: under the shelters (and the verandah), behind the yellow line, clear of
    // the benches, stalls, columns, stairs and poles, and off the middle of the walking lanes
    const lanes = WS.lanes();
    const V = ENTRANCE?.verandah;
    for (const [band, area] of Object.entries(BAND_AREA)) {
      const plat = PLATS.find((p) => (p.z === 'PF23' ? 'ISL' : p.z) === band);
      if (!plat) continue;
      const cover = segs.filter((g) => g.band === band).map((g) => [g.x0, g.x1]);
      if (V && band === 'PF1') cover.push([V.x0, V.x1]);
      if (!cover.length) cover.push([plat.x0 + 20, plat.x1 - 20]);
      const len = cover.reduce((a, [u, v]) => a + v - u, 0);
      const faces = trackFaces(plat);
      const onLane = (x, y) => (lanes[band] ?? []).some((l) => x >= l.x0 && x <= l.x1 && Math.abs(y - l.y) * KY < 0.55);
      for (let k = 0, tries = 0; k < WAITING[area] && tries < WAITING[area] * 60; tries++) {
        let u = r() * len;
        const [a, b] = cover.find(([m, n]) => (u -= n - m) < 0) ?? cover[0];
        const x = a + r() * (b - a);
        const y = plat.y0 + r() * (plat.y1 - plat.y0);
        if (!WS.standOn(x, y) || onLane(x, y)) continue;
        k++;
        waiter(x, y, faces.length ? faces.reduce((m, f) => (Math.abs(f - y) < Math.abs(m - y) ? f : m)) : plat.y0, area);
      }
    }
  }
  for (const [band, area] of Object.entries(BAND_AREA)) {
    if (WS) break;
    const mine = segs.filter((g) => g.band === band);
    if (!mine.length) continue;
    const len = mine.reduce((a, g) => a + g.x1 - g.x0, 0);
    for (let k = 0; k < WAITING[area]; ) {
      let u = r() * len;
      const g = mine.find((q) => (u -= q.x1 - q.x0) < 0) ?? mine[0];
      const x = g.x0 + 1 + r() * (g.x1 - g.x0 - 2);
      const y = g.y0 + 1 + r() * (g.y1 - g.y0 - 2);
      if (Math.abs(y - g.yc) < 2.2) continue;
      if (band === 'PF1' && PF1_BLOCKS.some((b) => x > b.x0 - 2 && x < b.x1 + 2 && y > b.y0 - 2)) continue;
      // Behind the yellow line, and not in a bench, stall, plinth, stair or pole
      if (!OBSTACLE_SPACE.standOn(x, y, 0.3)) continue;
      k++;
      const face = FACES[band].reduce((a, b) => (Math.abs(b - y) < Math.abs(a - y) ? b : a));
      const { kind, top, lower } = dress();
      people.push({
        rt: null,
        still: true,
        area,
        rank: r(),
        on: false,
        kind,
        top,
        lower,
        skin: pick(SKIN),
        speed: 0,
        arc: 0,
        offset: 0,
        scale: kind === 'man' ? 0.95 + r() * 0.1 : 0.92 + r() * 0.07,
        phase: r() * Math.PI * 2,
        yaw: (face < y ? Math.PI : 0) + (r() - 0.5) * 1.2,
        pos: new THREE.Vector3(x, PH, y * ZS),
      });
    }
  }
  /** Scenario load per area (null = ambient crowd), and how fast people can walk there. */
  let load = null;
  const pace = { HALL: 1, FOB: 1, PF1: 1, PF23: 1, PF4: 1, HOLD: 1 };
  let walkK = 1;

  // ---- One InstancedMesh per part ----
  const G = partGeometries();
  const meshes = [];
  const col = new THREE.Color();
  const mesh = (geo, list, colorOf, opts = {}) => {
    const m = new THREE.InstancedMesh(geo, materials.standard(0xffffff, { roughness: opts.rough ?? 0.85, vertexColors: !!opts.vc }), list.length * (opts.pairs ? 2 : 1));
    m.frustumCulled = false; // people move; the bounding volume is not kept up to date
    m.castShadow = !!opts.shadow;
    list.forEach((p, i) => {
      col.setHex(colorOf(p));
      m.setColorAt(opts.pairs ? i * 2 : i, col);
      if (opts.pairs) m.setColorAt(i * 2 + 1, col);
    });
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    groups.people.add(m);
    meshes.push(m);
    return m;
  };
  const men = people.filter((p) => p.kind === 'man');
  const women = people.filter((p) => p.kind !== 'man');
  const sarees = people.filter((p) => p.kind === 'saree');
  const kurtas = people.filter((p) => p.kind === 'kurta');
  const M = {
    torso: mesh(G.torso, people, (p) => p.top, { shadow: true }),
    pelvis: mesh(G.pelvis, people, (p) => p.lower),
    head: mesh(G.head, people, (p) => p.skin, { rough: 0.6 }),
    hairShort: mesh(G.hairShort, men, () => HAIR, { rough: 0.7 }),
    hairLong: mesh(G.hairLong, women, () => HAIR, { rough: 0.7 }),
    saree: mesh(G.saree, sarees, (p) => p.top),
    kurta: mesh(G.kurta, kurtas, (p) => p.top),
    thigh: mesh(G.thigh, people, (p) => p.lower, { pairs: true }),
    shin: mesh(G.shin, people, (p) => (p.kind === 'saree' ? SHOE : p.lower), { pairs: true, vc: true }),
    upperArm: mesh(G.upperArm, people, (p) => p.top, { pairs: true }),
    foreArm: mesh(G.foreArm, people, (p) => p.skin, { pairs: true, rough: 0.6 }),
  };
  // Overview stand-in: one light figure per person, coloured by clothing, moved but not posed
  const farGeo = mergeGeometries([
    new THREE.CylinderGeometry(0.16, 0.19, 1.45, 5).translate(0, 0.72, 0),
    new THREE.SphereGeometry(0.11, 5, 3).translate(0, 1.55, 0),
  ]);
  const far = new THREE.InstancedMesh(farGeo, materials.standard(0xffffff, { roughness: 0.85 }), people.length);
  far.frustumCulled = false;
  far.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  people.forEach((p, i) => far.setColorAt(i, col.setHex(p.top)));
  far.visible = false;
  groups.people.add(far);
  let near = true;

  people.forEach((p) => {
    p.man = p.kind === 'man' ? men.indexOf(p) : -1;
    p.woman = p.kind !== 'man' ? women.indexOf(p) : -1;
    p.saree = p.kind === 'saree' ? sarees.indexOf(p) : -1;
    p.kurta = p.kind === 'kurta' ? kurtas.indexOf(p) : -1;
  });

  // ---- Per-frame posing ----
  const root = new THREE.Matrix4();
  const body = new THREE.Matrix4();
  const joint = new THREE.Matrix4();
  const lower = new THREE.Matrix4();
  const tmp = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const sc = new THREE.Vector3();
  const tr = new THREE.Vector3();
  let frame = 0;

  /** joint = parent · T(x, y, z) · Rz(rz) · Rx(rx) */
  const limb = (out, parent, x, y, z, rx, rz = 0) => {
    out.copy(parent).multiply(tmp.makeTranslation(x, y, z));
    if (rz) out.multiply(tmp.makeRotationZ(rz));
    return out.multiply(tmp.makeRotationX(rx));
  };

  let elapsedTime = 0;
  let lifeShown = false;
  const nearCandidates = [];
  // A stable seed per passenger: picks the same lifelike outfit every frame
  people.forEach((p, i) => (p.seed = Math.imul(i + 1, 2654435761) >>> 0));
  for (const p of people) if (p.rt) p.offset = p.offU * p.rt.width;
  // Nobody starts out half-way over a foot crossing (a train may be standing there): they begin
  // at the start of their way instead
  for (const p of people) if (p.rt?.cross?.some((c) => p.arc > c.stop - 1 && p.arc < c.s1 + 2)) p.arc = 0;

  /**
   * Ways in from outside, weighted by how many walk each: from the roads (generated stations), and
   * onto the bridges from a building door at deck level or an exit stair with no road beyond it.
   */
  const entries = routes.map((q) => q.rt).filter((q) => q.entry);
  /** Trains at or coming into the station: plan y of the track and the x span they take up. */
  let trainSpans = [];
  /** A train stands across x on one of these tracks, or is coming in towards it. */
  const blocked = (x, ys) => trainSpans.some((t) => x >= t.x0 - 4 && x <= t.x1 + 4 && ys.some((y) => Math.abs(y - t.y) * KY < 1.5));

  /**
   * Sideways offset from the walking line now (+ is to the walker's left): the person's share of
   * the walk's width here. Where a walk keeps left (the bridge decks and stairs), everyone walks in
   * the left half of it, so people going each way pass instead of walking through each other.
   */
  const offsetOf = (p) => {
    const R = p.rt;
    if (!R?.wv) return p.offset;
    const s = Math.min(Math.max(0, p.arc), R.totalLen);
    let i = 1;
    while (i < R.cumLen.length - 1 && R.cumLen[i] < s) i++;
    const u = (s - R.cumLen[i - 1]) / Math.max(1e-6, R.cumLen[i] - R.cumLen[i - 1]);
    const w = R.wv[i - 1] + (R.wv[i] - R.wv[i - 1]) * u;
    if (R.kl?.[i - 1] && R.kl[i]) return (0.1 + (p.offU + 0.5) * 0.38) * w;
    return p.offU * w;
  };

  /**
   * Move the walking-line point `pos` (at the person's arc) sideways by `off` metres. Along a
   * straight stretch that is square to the walk; round a corner the offset lines meet at their
   * mitre, and everyone takes the corner on a short straight cut across it (the inside never
   * walks back, the outside never swings wide). At a turnaround (a walk going back the way it
   * came) the side follows the way the person faces, so they swing round rather than jump across.
   */
  const offsetAt = (p, pos, off) => {
    const byFacing = () => {
      pos.x += Math.cos(p.yaw) * off;
      pos.z -= Math.sin(p.yaw) * off;
    };
    const R = p.rt;
    if (!off || !R?.vectors) return byFacing();
    const V = R.vectors;
    const C = R.cumLen;
    const L = Math.max(1e-4, R.totalLen);
    const s = ((p.arc % L) + L) % L;
    let i = 1;
    while (i < C.length - 1 && C[i] < s) i++;
    const tan = (k) => {
      const dx = V[k].x - V[k - 1].x;
      const dz = V[k].z - V[k - 1].z;
      const l = Math.hypot(dx, dz);
      return l < 1e-6 ? null : [dx / l, dz / l];
    };
    const t = tan(i);
    if (!t) return byFacing();
    // Corners at either end of this stretch
    for (const j of [i - 1, i]) {
      if (j < 1 || j > V.length - 2) continue;
      const t1 = tan(j);
      const t2 = tan(j + 1);
      if (!t1 || !t2) continue;
      const th = Math.atan2(Math.abs(t1[0] * t2[1] - t1[1] * t2[0]), t1[0] * t2[0] + t1[1] * t2[1]);
      const dv = s - C[j];
      if (th >= 2.6) {
        if (Math.abs(dv) < 3 + Math.abs(off)) return byFacing();
        continue;
      }
      if (th < 0.05) continue;
      // Round the corner over a little more than the mitre needs, so the inside keeps moving
      const e = Math.min(Math.abs(off) * Math.tan(th / 2) + Math.min(Math.abs(off), 0.6), 0.45 * (C[j] - C[j - 1]), 0.45 * (C[j + 1] - C[j]));
      if (Math.abs(dv) >= e) continue;
      const ax = V[j].x - e * t1[0] + off * t1[1];
      const az = V[j].z - e * t1[1] - off * t1[0];
      const bx = V[j].x + e * t2[0] + off * t2[1];
      const bz = V[j].z + e * t2[1] - off * t2[0];
      const u = (dv + e) / (2 * e);
      pos.x = ax + (bx - ax) * u;
      pos.z = az + (bz - az) * u;
      return;
    }
    pos.x += t[1] * off;
    pos.z -= t[0] * off;
  };

  /** Carry on along route S from arc length `at`, blending over from where the person is. */
  const switchTo = (p, S, at) => {
    // Turning back the way they came (a lane end, giving up at a crossing): turn round where they
    // are, on the same side of the way, rather than sliding across it
    if (p.rt) {
      const d0 = sampleJourney(p.rt, Math.min(p.arc, p.rt.totalLen - 0.01)).dir.setY(0).normalize();
      const d1 = sampleJourney(S, Math.min(Math.max(0, at), S.totalLen - 0.01)).dir.setY(0).normalize();
      if (d0.dot(d1) < -0.7) p.offU = -p.offU;
    }
    p.rt = S;
    p.arc = Math.min(Math.max(0, at), S.totalLen - 0.01);
    p.offset = p.offU * S.width;
    p.rolled = null;
    p.pend = null;
    p.waitAt = null;
    p.waitLeft = 0;
    p.area = S.area;
    p.blendFrom.copy(p.pos);
    p.blend = 1;
    // Ease over slower than a walk (the eased slide peaks at 1.5x its mean: 0.9 m/s)
    p.blendDur = Math.max(1.1, p.pos.distanceTo(sampleJourney(S, p.arc).pos) / 0.6);
  };
  /**
   * Walk `ds` metres on: maybe take a side turning passed on the way; at the end of the route
   * carry on along a route starting there (or, where none does, start the route again).
   */
  const move = (p, ds, dt = ds / Math.max(0.1, p.speed)) => {
    const R = p.rt;
    const a0 = p.arc;
    let a1 = a0 + ds * R.pace;
    // Wait short of a foot crossing while a train stands at it or is coming in
    const held = p.hold;
    p.hold = false;
    p.riding = false;
    // Waiting at a lift door for the car
    if (p.waitLeft > 0) {
      p.waitLeft -= dt;
      p.hold = true;
      return;
    }
    for (const w of R.waits ?? []) {
      // (just past it on stepping onto the route counts: they wait where they are)
      if (p.waitAt !== w.s && a0 < w.s + 0.6 && a1 >= w.s) {
        p.arc = Math.max(w.s, a0);
        p.waitAt = w.s;
        p.waitLeft = w.min + r() * (w.max - w.min);
        p.hold = true;
        return;
      }
    }
    // Standing on an escalator: carried at tread speed, whatever their walking pace
    for (const [s0, s1] of R.rides ?? []) {
      if (a0 >= s0 - 1e-6 && a0 < s1) {
        p.riding = true;
        a1 = Math.min(s1 + 0.01, a0 + ESCALATOR_SPEED * dt);
        break;
      }
      // Stepping on: stop at the comb plate, the ride starts next frame
      if (a0 < s0 && a1 > s0) a1 = s0;
    }
    for (const c of R.cross ?? []) {
      // Not yet gone down onto the crossing: wait at the waiting point (or where they are, if past it)
      if (a0 < c.down - 0.05 && a1 > c.stop && blocked(c.x, c.ys)) {
        p.arc = Math.min(Math.max(a0, c.stop), c.down - 0.05);
        p.hold = true;
        p.holdT = (held ? p.holdT : 0) + ds / Math.max(0.1, p.speed);
        // After a minute or so, some give up and go back the way they came
        if (p.holdT > 60 + (p.offU + 0.5) * 30 && R.twin) {
          p.hold = false;
          p.holdT = 0;
          return switchTo(p, R.twin, R.twin.totalLen - p.arc);
        }
        return;
      }
    }
    for (const j of R.junctions) {
      if (j.s <= a0 || j.s > a1) continue;
      if (!j.group) {
        if (r() < j.p) return switchTo(p, j.to, a1 - j.s);
        continue;
      }
      // Turning off to a bridge: decided once per bridge and platform walking past, then to the
      // chosen way up when they reach it
      if (p.pend === j) return switchTo(p, j.to, a1 - j.s);
      if ((p.rolled ??= new Set()).has(j.group)) continue;
      p.rolled.add(j.group);
      if (r() >= j.p) continue;
      const open = R.junctions.filter((k) => k.group === j.group && !k.to.blocked && k.s >= j.s);
      let w = r() * open.reduce((a, k) => a + k.w, 0);
      const k = open.find((q) => (w -= q.w) <= 0);
      if (!k) continue;
      if (k.s <= a1) return switchTo(p, k.to, a1 - k.s);
      p.pend = k;
    }
    if (a1 < R.totalLen) {
      p.arc = a1;
      return;
    }
    const nexts = R.next.filter((o) => !o.to.blocked);
    if (nexts.length) {
      let w = r() * nexts.reduce((a, o) => a + o.w, 0);
      const o = nexts.find((q) => (w -= q.w) <= 0) ?? nexts[0];
      return switchTo(p, o.to, o.at + (a1 - R.totalLen));
    }
    // Everything on from here closed (a bridge shut): turn back the way they came
    if (R.next.length && R.twin && !R.twin.blocked) return switchTo(p, R.twin, 0);
    // Gone out of the station (along the road, through a building door or down an exit stair):
    // someone else arrives along one of the ways in
    const openEntries = entries.filter((q) => !q.blocked);
    if (R.exit && openEntries.length) {
      let w = r() * openEntries.reduce((a, q) => a + q.weight, 0);
      const E = openEntries.find((q) => (w -= q.weight) <= 0) ?? openEntries[0];
      p.rt = E;
      p.arc = 0;
      p.offset = p.offU * E.width;
      p.area = E.area;
      p.yaw = null;
      p.blend = 0;
      p.rolled = p.pend = p.waitAt = null;
      return;
    }
    // Nowhere to go on (into the concourse, out to the road): set off again from the start
    p.arc = (a1 - R.totalLen) % R.totalLen;
    p.yaw = null;
    p.blend = 0;
    p.rolled = p.pend = p.waitAt = null;
  };
  /** Out of sight now: inside a lift car between its doors. */
  const hiddenNow = (p) => !!p.rt?.hiddens?.some(([a, b]) => p.arc > a + 0.05 && p.arc < b - 0.05);
  /** Ease from the old spot onto the new route over about a second. */
  const blendIn = (p, pos, dt) => {
    if (p.blend <= 0) return pos;
    p.blend = Math.max(0, p.blend - dt / (p.blendDur ?? 1.1));
    const k = 1 - p.blend;
    return pos.lerpVectors(p.blendFrom, pos, k * k * (3 - 2 * k));
  };

  /**
   * @param {number} dt
   * @param {THREE.Vector3} camPos
   * @param {boolean} [all] pose everyone this frame (first frame)
   */
  const update = (dt, camPos, all = false) => {
    if (!groups.people.visible) return;
    const step = Math.min(dt, 0.1);
    elapsedTime += step * walkK;
    frame++;
    // Once the lifelike figures are baked, everyone is drawn with them (the simple figures retire)
    const life = !all && !!lifelike?.ready;
    if (life && !lifeShown) {
      lifeShown = true;
      // Each passenger's own look (the same at every distance) and the natural walking speed of
      // that kind of passenger — older people slowly, a suitcase or a saree steadily, young briskly
      for (const p of people) {
        p.look = lifelike.lookOf(p.kind, p.seed, p.still ? 'stand' : 'walk');
        if (p.look && !p.still) p.speed = walkSpeedFor(p.look.dress, p.seed);
      }
      for (const m of meshes) m.visible = false;
      far.visible = false;
    }
    // From high above (overview) draw the light stand-ins instead of posed bodies
    const nearNow = all || life || camPos.y < 140;
    if (nearNow !== near) {
      near = nearNow;
      // Once the lifelike figures draw everyone, the simple figures stay hidden whatever the height
      if (!lifeShown) {
        for (const m of meshes) m.visible = near;
        far.visible = !near;
      }
    }
    if (!near) {
      for (let i = 0; i < people.length; i++) {
        const p = people[i];
        if (!p.on) {
          far.setMatrixAt(i, zero);
          continue;
        }
        if (p.still) {
          q.setFromAxisAngle(up, p.yaw);
          far.setMatrixAt(i, root.compose(p.pos, q, sc.setScalar(p.scale)));
          p.drawn = false; // re-pose the full body when the camera comes back down
          continue;
        }
        move(p, p.speed * pace[p.area] * walkK * step, walkK * step);
        p.hidden = hiddenNow(p);
        if (p.hidden) {
          far.setMatrixAt(i, zero);
          continue;
        }
        if ((frame + i) % 2) continue;
        const { pos, dir } = sampleJourney(p.rt, p.arc);
        p.blend = 0;
        p.yaw = Math.atan2(dir.x, dir.z);
        offsetAt(p, pos, offsetOf(p));
        p.pos.copy(pos);
        q.setFromAxisAngle(up, p.yaw);
        root.compose(pos, q, sc.setScalar(p.scale));
        far.setMatrixAt(i, root);
      }
      far.instanceMatrix.needsUpdate = true;
      return;
    }

    const useHumans = !all && !!humans?.ready;
    nearCandidates.length = 0;
    const nearR2 = 52 * 52;

    for (let i = 0; i < people.length; i++) {
      const p = people[i];
      if (!p.on) {
        if (p.drawn || all) hide(i, p);
        continue;
      }
      if (p.still) {
        const d2s = p.pos.distanceToSquared(camPos);
        if (useHumans && d2s < nearR2) {
          nearCandidates.push([d2s, i]);
        } else if (life) {
          lifelike.add(p.kind, p.seed, p.pos.x, p.pos.y, p.pos.z, p.yaw, p.scale, 'stand', 0, d2s);
        } else if (!p.drawn || all) {
          q.setFromAxisAngle(up, p.yaw);
          root.compose(tr.copy(p.pos), q, sc.setScalar(p.scale));
          poseBody(i, p, root, 0, true);
        }
        continue;
      }
      move(p, p.speed * pace[p.area] * walkK * step, walkK * step);
      // In a lift car: out of sight until they step out at the other level
      p.hidden = hiddenNow(p);
      if (p.hidden) {
        if (p.drawn || all) hide(i, p);
        continue;
      }
      // Waiting (a lift door, a foot crossing) or standing on an escalator: no stepping
      const standing = p.hold || p.riding;
      const v = standing ? 0 : p.speed * pace[p.area] * walkK * (p.rt.pace ?? 1);
      const mode = standing ? 'stand' : 'walk';
      const d2 = p.pos.distanceToSquared(camPos);
      // People far from the camera are posed every 4th frame (they are a few pixels tall)
      const isFar = d2 > 250 * 250;
      if (isFar && !all && (frame + i) % 4) {
        if (life) lifelike.add(p.kind, p.seed, p.pos.x, p.pos.y, p.pos.z, p.yaw ?? 0, p.scale, mode, p.phase, d2);
        continue;
      }
      const k = isFar && !all ? 4 : 1;

      const { pos, dir } = sampleJourney(p.rt, p.arc);
      const target = Math.atan2(dir.x, dir.z);
      if (p.yaw == null) p.yaw = target;
      // Turn smoothly at corners and turnarounds, at a person's natural rate (≈ 180° a second)
      // whatever the frame rate, never snapping round
      let d = target - p.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      const turn = Math.min(Math.abs(d) * (1 - Math.exp(-step * k * 6)), 3.2 * step * k);
      p.yaw += Math.sign(d) * turn;
      offsetAt(p, pos, offsetOf(p));
      p.pos.copy(blendIn(p, pos, step * k));

      // Gait: one full cycle per stride, so steps match the ground speed
      p.phase += ((step * k * v) / STRIDE) * Math.PI * 2;
      if (useHumans && p.pos.distanceToSquared(camPos) < nearR2) {
        nearCandidates.push([p.pos.distanceToSquared(camPos), i]);
        continue;
      }
      if (life) {
        lifelike.add(p.kind, p.seed, pos.x, pos.y, pos.z, p.yaw, p.scale, mode, p.phase, d2);
        continue;
      }
      q.setFromAxisAngle(up, p.yaw);
      root.compose(tr.copy(pos), q, sc.setScalar(p.scale));
      poseBody(i, p, root, p.phase, standing);
    }

    if (useHumans && nearCandidates.length) {
      nearCandidates.sort((a, b) => a[0] - b[0]);
      for (const [, i] of nearCandidates) {
        const p = people[i];
        const claimed = humans.claim({
          look: p.look,
          id: `crowd-${i}`,
          kind: p.kind,
          hash: i,
          pos: p.pos,
          yaw: p.yaw ?? 0,
          scale: p.scale,
          phase: p.phase,
          mode: p.still || p.hold || p.riding ? 'stand' : 'walk',
          time: elapsedTime,
        });
        if (claimed) {
          if (p.drawn) hide(i, p);
        } else if (life) {
          lifelike.add(p.kind, p.seed, p.pos.x, p.pos.y, p.pos.z, p.yaw ?? 0, p.scale, p.still || p.hold || p.riding ? 'stand' : 'walk', p.phase, p.pos.distanceToSquared(camPos));
        } else if (!p.still || !p.drawn) {
          q.setFromAxisAngle(up, p.yaw);
          root.compose(tr.copy(p.pos), q, sc.setScalar(p.scale));
          poseBody(i, p, root, p.still ? 0 : p.phase, !!p.still || !!p.hold || !!p.riding);
        }
      }
    }

    for (const m of meshes) m.instanceMatrix.needsUpdate = true;
  };

  /** Pose one person's parts from their root matrix (walk phase, or standing still). */
  function poseBody(i, p, rootM, ph, still) {
    p.drawn = true;
    const sw = still ? 0 : Math.sin(ph);
    const bob = still ? 0 : Math.abs(Math.cos(ph)) * 0.028;
    body.copy(rootM).multiply(tmp.makeTranslation(sw * 0.015, bob, 0)).multiply(tmp.makeRotationY(sw * 0.05));
    M.torso.setMatrixAt(i, body);
    M.pelvis.setMatrixAt(i, body);
    M.head.setMatrixAt(i, body);
    if (p.man >= 0) M.hairShort.setMatrixAt(p.man, body);
    else M.hairLong.setMatrixAt(p.woman, body);
    if (p.saree >= 0) M.saree.setMatrixAt(p.saree, body);
    if (p.kurta >= 0) M.kurta.setMatrixAt(p.kurta, body);

    for (let s = 0; s < 2; s++) {
      const side = s ? 1 : -1;
      const legSw = s ? -sw : sw;
      // Hip swing, knee bends while the leg swings through
      limb(joint, body, side * 0.085, 0.94, 0, legSw * 0.42);
      M.thigh.setMatrixAt(i * 2 + s, joint);
      const knee = still ? 0.04 : 0.08 + Math.max(0, -Math.cos(ph + (s ? Math.PI : 0))) * 0.65;
      limb(lower, joint, 0, -0.41, 0, knee);
      M.shin.setMatrixAt(i * 2 + s, lower);
      // Arms swing opposite to the legs, elbows slightly bent
      limb(joint, body, side * 0.2, 1.52, 0, -legSw * 0.34, -side * (still ? 0.1 : 0.06));
      M.upperArm.setMatrixAt(i * 2 + s, joint);
      limb(lower, joint, 0, -0.31, 0, -0.22 - Math.max(0, legSw) * 0.25);
      M.foreArm.setMatrixAt(i * 2 + s, lower);
    }
  }

  /** Remove a person from view (zero-size matrices on every part). */
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  function hide(i, p) {
    p.drawn = false;
    for (const key of ['torso', 'pelvis', 'head']) M[key].setMatrixAt(i, zero);
    if (p.man >= 0) M.hairShort.setMatrixAt(p.man, zero);
    else M.hairLong.setMatrixAt(p.woman, zero);
    if (p.saree >= 0) M.saree.setMatrixAt(p.saree, zero);
    if (p.kurta >= 0) M.kurta.setMatrixAt(p.kurta, zero);
    for (const key of ['thigh', 'shin', 'upperArm', 'foreArm']) {
      M[key].setMatrixAt(i * 2, zero);
      M[key].setMatrixAt(i * 2 + 1, zero);
    }
    far.setMatrixAt(i, zero);
  }

  /**
   * Crowd scenario: how full each area is (0 empty … 1 at capacity, more when over). null returns
   * to the everyday crowd. Walkers: about a quarter at an empty station up to all of them at 60 %;
   * waiting passengers stand on a platform in proportion to its load; crowded areas walk slower.
   * @param {Record<string, number> | null} next
   */
  const setLoad = (next) => {
    load = next;
    applyLoad();
  };
  /** Who is about: by the scenario load, and nobody on a closed bridge, stair, escalator or lift. */
  const applyLoad = () => {
    for (const key of Object.keys(pace)) {
      const l = load?.[key] ?? 0;
      pace[key] = load ? Math.max(0.2, Math.min(1, 1.5 - l)) : 1;
    }
    for (const p of people) {
      const l = load?.[p.area] ?? 0;
      // A quarter of the walkers are always about, the holding areas included (pilgrims queuing
      // through them); more as each area fills
      const base = 0.25;
      p.on = (!load ? !p.still : p.still ? p.rank < Math.min(1, l) : p.rank < Math.min(1, base + l * 1.25)) && !p.rt?.blocked;
    }
  };

  /**
   * Closed for the crowd scenario: whole bridges (maintenance, a blocked deck) and single stairs,
   * escalators or lifts (asset ids, domain/assets.js). Nobody walks there; people going that way
   * take another way up or another bridge, or turn back. null opens everything again.
   * @param {{ fobs?: string[], assets?: string[] } | null} closed
   */
  let closedKey = '';
  const setClosed = (closed) => {
    const fobs = new Set(closed?.fobs ?? []);
    const assets = new Set(closed?.assets ?? []);
    const key = [...fobs].sort().join() + '|' + [...assets].sort().join();
    if (key === closedKey) return;
    closedKey = key;
    for (const R of network) R.blocked = !!R.trip && (fobs.has(R.fob) || R.assets.some((a) => assets.has(a)));
    // A walk to a bridge, or in from outside onto one, is closed when every journey it leads to is
    for (const R of network) if (R.feeds) R.blocked = R.feeds.every((T) => T.blocked);
    applyLoad();
  };

  /** Walking speed for everyone (1 normal; slower or faster set in the simulation dialog). */
  const setSpeed = (k) => {
    walkK = k;
  };

  /**
   * Trains at or coming into the station now (TrainBuilder.spans): people wait at a foot crossing
   * while one is there.
   * @param {Array<{ y: number, x0: number, x1: number }>} spans
   */
  const setTrains = (spans) => {
    trainSpans = spans ?? [];
  };

  /**
   * People on the ground now (for the crowd heat map): calls `fn(x, z, area)` in world metres.
   * @param {(x: number, z: number, area: string) => void} fn
   */
  const eachPerson = (fn) => {
    for (const p of people) if (p.on && !p.hidden) fn(p.pos.x, p.pos.z, p.area);
  };

  /**
   * Everyone shown now with their height (for checks): `fn(x, y, z, area, still, route index, person, waiting at a crossing)`.
   * @param {(x: number, y: number, z: number, area: string, still: boolean, route: number, person: number, hold: boolean) => void} fn
   */
  const eachPersonFull = (fn) => {
    people.forEach((p, i) => {
      if (p.on && !p.hidden) fn(p.pos.x, p.pos.y, p.pos.z, p.area, !!p.still, p.rt ? network.indexOf(p.rt) : -1, i, !!p.hold);
    });
  };

  update(0, new THREE.Vector3(), true);
  /** The walking network (read-only; for checks). */
  const network = routes.map((q) => q.rt);
  return { update, setLoad, setClosed, setSpeed, setTrains, eachPerson, eachPersonFull, count: people.length, network };
}

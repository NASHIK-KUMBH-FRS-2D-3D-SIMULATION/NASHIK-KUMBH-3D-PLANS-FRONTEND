import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { AREAS } from '../../../data/site.js';
import { PF1_BLOCKS, shelterSegments } from '../../../data/structures.js';
import { PH, ZS } from '../builders/helpers3d.js';
import { buildStationJourneys, sampleJourney } from './PedestrianSimulation.js';
import { FACES, LANES, WAITING } from './platformLanes.js';
import { HAIR, KURTA, SAREE, SHIRT, SHOE, SKIN, TROUSER } from './peoplePalette.js';

/**
 * Walking passengers (SIMULATED, not camera data). Every person walks a station route: two-way
 * platform lanes under the shelters, FOB decks and stairs, forecourts, the exit walkway and the
 * pilgrim holding areas.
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

  // ---- Routes and how many people walk each ----
  /** @type {Array<{ rt: ReturnType<typeof route>, n: number, width: number, area: string }>} */
  const routes = [];
  for (const j of buildStationJourneys(fobJourneys)) {
    const onFob = j.col === 0x7c3aed;
    routes.push({ rt: j, n: Math.max(2, Math.round(j.totalLen / (onFob ? 6 : 8))), width: onFob ? 2.2 : 2.6, area: onFob ? 'FOB' : 'HALL' });
  }
  // Two-way lanes under every shelter segment, turning back at the stairs and platform ends
  for (const seg of shelterSegments()) {
    for (const [a, b] of LANES[seg.band] ?? []) {
      const rt = route(
        [
          [seg.x0 + 2, (a + b) / 2, PH],
          [seg.x1 - 2, (a + b) / 2, PH],
        ],
        true
      );
      routes.push({ rt, n: Math.max(2, Math.round(rt.totalLen / 10)), width: (b - a) * ZS - 0.6, area: BAND_AREA[seg.band] });
    }
  }
  // Pilgrims circulating in the holding areas; people crossing the forecourts
  for (const [id, x0, y0, x1, y1] of AREAS) {
    const loops = id.startsWith('HA') ? 8 : id.startsWith('ENT') ? 4 : 0;
    for (let k = 0; k < loops; k++) {
      const pts = Array.from({ length: 5 }, () => [x0 + 6 + r() * (x1 - x0 - 12), y0 + 10 + r() * (y1 - y0 - 20), 0.1]);
      const rt = route([...pts, pts[0]], false);
      routes.push({ rt, n: Math.max(2, Math.round(rt.totalLen / 10)), width: 3, area: id.startsWith('HA') ? 'HOLD' : 'HALL' });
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
  for (const { rt, n, width, area } of routes) {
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
        offset: (r() - 0.5) * width,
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
  for (const [band, area] of Object.entries(BAND_AREA)) {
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
        p.arc += p.speed * pace[p.area] * walkK * step;
        if ((frame + i) % 2) continue;
        const { pos, dir } = sampleJourney(p.rt, p.arc);
        p.yaw = Math.atan2(dir.x, dir.z);
        pos.x += Math.cos(p.yaw) * p.offset;
        pos.z -= Math.sin(p.yaw) * p.offset;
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
      const v = p.speed * pace[p.area] * walkK;
      p.arc += v * step;
      const d2 = p.pos.distanceToSquared(camPos);
      // People far from the camera are posed every 4th frame (they are a few pixels tall)
      const isFar = d2 > 250 * 250;
      if (isFar && !all && (frame + i) % 4) {
        if (life) lifelike.add(p.kind, p.seed, p.pos.x, p.pos.y, p.pos.z, p.yaw ?? 0, p.scale, 'walk', p.phase, d2);
        continue;
      }
      const k = isFar && !all ? 4 : 1;

      const { pos, dir } = sampleJourney(p.rt, p.arc);
      const target = Math.atan2(dir.x, dir.z);
      if (p.yaw == null) p.yaw = target;
      // Turn smoothly at corners and turnarounds instead of snapping
      let d = target - p.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      p.yaw += d * Math.min(1, step * k * 5);
      pos.x += Math.cos(p.yaw) * p.offset;
      pos.z -= Math.sin(p.yaw) * p.offset;
      p.pos.copy(pos);

      // Gait: one full cycle per stride, so steps match the ground speed
      p.phase += ((step * k * v) / STRIDE) * Math.PI * 2;
      if (useHumans && p.pos.distanceToSquared(camPos) < nearR2) {
        nearCandidates.push([p.pos.distanceToSquared(camPos), i]);
        continue;
      }
      if (life) {
        lifelike.add(p.kind, p.seed, pos.x, pos.y, pos.z, p.yaw, p.scale, 'walk', p.phase, d2);
        continue;
      }
      q.setFromAxisAngle(up, p.yaw);
      root.compose(tr.copy(pos), q, sc.setScalar(p.scale));
      poseBody(i, p, root, p.phase, false);
    }

    if (useHumans && nearCandidates.length) {
      nearCandidates.sort((a, b) => a[0] - b[0]);
      for (const [, i] of nearCandidates) {
        const p = people[i];
        const claimed = humans.claim({
          id: `crowd-${i}`,
          kind: p.kind,
          hash: i,
          pos: p.pos,
          yaw: p.yaw ?? 0,
          scale: p.scale,
          phase: p.phase,
          mode: p.still ? 'stand' : 'walk',
          time: elapsedTime,
        });
        if (claimed) {
          if (p.drawn) hide(i, p);
        } else if (life) {
          lifelike.add(p.kind, p.seed, p.pos.x, p.pos.y, p.pos.z, p.yaw ?? 0, p.scale, p.still ? 'stand' : 'walk', p.phase, p.pos.distanceToSquared(camPos));
        } else if (!p.still || !p.drawn) {
          q.setFromAxisAngle(up, p.yaw);
          root.compose(tr.copy(p.pos), q, sc.setScalar(p.scale));
          poseBody(i, p, root, p.still ? 0 : p.phase, !!p.still);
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
    for (const key of Object.keys(pace)) {
      const l = load?.[key] ?? 0;
      pace[key] = load ? Math.max(0.2, Math.min(1, 1.5 - l)) : 1;
    }
    for (const p of people) {
      const l = load?.[p.area] ?? 0;
      // Holding areas not in use stay empty; elsewhere a quarter of the walkers are always about
      const base = p.area === 'HOLD' ? 0 : 0.25;
      p.on = !load ? !p.still : p.still ? p.rank < Math.min(1, l) : p.rank < Math.min(1, base + l * 1.25);
    }
  };

  /** Walking speed for everyone (1 normal; slower or faster set in the simulation dialog). */
  const setSpeed = (k) => {
    walkK = k;
  };

  /**
   * People on the ground now (for the crowd heat map): calls `fn(x, z, area)` in world metres.
   * @param {(x: number, z: number, area: string) => void} fn
   */
  const eachPerson = (fn) => {
    for (const p of people) if (p.on) fn(p.pos.x, p.pos.z, p.area);
  };

  update(0, new THREE.Vector3(), true);
  return { update, setLoad, setSpeed, eachPerson, count: people.length };
}

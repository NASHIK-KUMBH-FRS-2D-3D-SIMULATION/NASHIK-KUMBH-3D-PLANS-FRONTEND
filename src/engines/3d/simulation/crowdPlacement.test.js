import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * Where people walk and stand at the generated stations (Devlali, Odha, Kherwadi, Kasbe Sukene):
 * the crowd keeps to the platforms behind the yellow line, clear of the benches, stalls, columns,
 * stairs and poles; crosses the tracks only on a foot-crossing deck (and not while a train is
 * there); and every person stands on a floor of the 3D model, not inside something or in the air.
 * Nashik Road keeps its hand-tuned crowd.
 */

const GENERATED = ['devlali', 'odha', 'kherwadi', 'kasbe'];

afterEach(() => {
  delete globalThis.NK_STATION;
  vi.resetModules();
});

/** Load a station's modules fresh (every data module reads the station once, on import). */
async function station(id) {
  vi.resetModules();
  globalThis.NK_STATION = id;
  const THREE = await import('three');
  const { SceneManager } = await import('../core/SceneManager.js');
  const { MaterialManager } = await import('../visualization/MaterialManager.js');
  const { LabelBuilder } = await import('../builders/LabelBuilder.js');
  const { buildFobs } = await import('../builders/FobBuilder.js');
  const { buildCrowd } = await import('./CrowdSimulation.js');
  const { buildDenseCrowd } = await import('./DenseCrowd.js');
  const ws = await import('./walkSpace.js');
  const site = await import('../../../data/site.js');
  const frame = await import('../../../data/frame.js');
  const structures = await import('../../../data/structures.js');
  const { SAFETY_LINE_M } = await import('../../../data/platformEdges.js');
  const H = await import('../builders/helpers3d.js');
  const sceneMgr = new SceneManager();
  const deps = { groups: sceneMgr.groups, materials: new MaterialManager(), labels: new LabelBuilder(sceneMgr.scene) };
  const fobs = buildFobs(deps);
  return { THREE, sceneMgr, deps, fobs, buildCrowd, buildDenseCrowd, ws, site, frame, structures, SAFETY_LINE_M, H };
}

/** Run the walking crowd (everyday, then a full Kumbh load) and collect everyone every second. */
function runCrowd(S, seconds = 90, trains = null) {
  const crowd = S.buildCrowd({ ...S.deps, fobJourneys: S.fobs.journeys, humans: null, lifelike: null });
  const cam = new S.THREE.Vector3(0, 60, 0);
  const out = [];
  let t0 = 0;
  const step = (load, n) => {
    crowd.setLoad(load);
    for (let k = 0; k < n * 10; k++) {
      const t = t0 + k / 10;
      if (trains) crowd.setTrains(trains(t));
      crowd.update(0.1, cam);
      if (k % 10 === 0) crowd.eachPersonFull((x, y, z, area, still, rt, i) => out.push({ x, y, z, area, still, i, t }));
    }
    t0 += n;
  };
  step(null, seconds);
  step({ HALL: 1, FOB: 1, PF1: 1, PF23: 1, PF4: 1, HOLD: 1 }, seconds / 2);
  return { crowd, out };
}

describe('Nashik Road', () => {
  it('keeps its hand-tuned crowd (no generated walk space, no foot-crossing notches)', async () => {
    const S = await station('nashik');
    expect(S.ws.WALK_SPACE).toBe(null);
    expect(S.structures.CROSSINGS).toEqual([]);
    expect(S.site.CROSS_WALKS).toEqual([]);
  });
});

for (const id of GENERATED) {
  describe(`crowd placement at ${id}`, () => {
    it('walks along lanes behind the yellow line, clear of benches, stalls, poles and stairs', async () => {
      const S = await station(id);
      const W = S.ws.WALK_SPACE;
      const lanes = Object.values(W.lanes()).flat();
      expect(lanes.length).toBeGreaterThan(0);
      for (const q of lanes) {
        // The lane's nearer edge is a body's width behind the yellow line
        expect(Math.abs(q.y - q.face) * S.frame.KY - q.w / 2).toBeGreaterThanOrEqual(S.SAFETY_LINE_M + 0.29);
        expect(W.blockers(q.x0, q.x1, q.y, q.w).map((o) => o.kind)).toEqual([]);
      }
    });

    it('stands waiting passengers behind the yellow line, clear of everything on the platform', async () => {
      const S = await station(id);
      const W = S.ws.WALK_SPACE;
      const { out } = runCrowd(S, 20);
      const waiting = out.filter((p) => p.still);
      expect(waiting.length).toBeGreaterThan(50);
      for (const p of waiting) expect(W.standOn(p.x, p.z / S.frame.KY, 0.29), `${p.area} ${p.x.toFixed(1)} ${(p.z / S.frame.KY).toFixed(1)}`).toBe(true);
    });

    it('keeps walkers clear of what stands on the platforms, and off the tracks except on a crossing deck', async () => {
      const S = await station(id);
      const W = S.ws.WALK_SPACE;
      const KY = S.frame.KY;
      const { out } = runCrowd(S, 90);
      const walkers = out.filter((p) => !p.still);
      expect(walkers.length).toBeGreaterThan(1000);
      // Stairs and crossing notches are walked on by design; everything else must be clear
      const solid = W.P_OBS.filter((o) => o.kind !== 'stair' && o.kind !== 'crossing');
      const inside = (x, y, r) => solid.some((o) => x > o.x0 - r && x < o.x1 + r && y > o.y0 - r / KY && y < o.y1 + r / KY);
      const onPlat = walkers.filter((p) => Math.abs(p.y - S.H.PH) < 0.05 && W.platformAt(p.x, p.z / KY));
      const hit = onPlat.filter((p) => inside(p.x, p.z / KY, 0.12));
      expect(hit.length / onPlat.length).toBeLessThan(0.003);
      // At ground / deck level, nobody within 1.5 m of a track centre unless on a crossing deck
      const tracks = [...S.frame.MAIN_LINES_Y.map((y) => ({ y, x0: -1e4, x1: 1e4 })), ...S.site.YARD_TRACKS];
      const decks = S.site.CROSS_WALKS.map((c) => ({ x0: c.x - 2.5, x1: c.x + 2.5, y0: c.deck[0] - 2, y1: c.deck[1] + 2 }));
      const onTrack = walkers.filter(
        (p) =>
          p.y < S.H.PH - 0.3 &&
          tracks.some((t) => p.x >= t.x0 && p.x <= t.x1 && Math.abs(p.z / KY - t.y) * KY < 1.5) &&
          !decks.some((d) => p.x >= d.x0 && p.x <= d.x1 && p.z / KY >= d.y0 && p.z / KY <= d.y1)
      );
      expect(onTrack.length).toBe(0);
    });

    it('places every member of the dense crowd somewhere they can stand', async () => {
      const S = await station(id);
      const W = S.ws.WALK_SPACE;
      const KY = S.frame.KY;
      const dense = S.buildDenseCrowd({ ...S.deps, lifelike: null });
      const cells = dense.cellsForAudit();
      for (const [area, list] of Object.entries(cells)) {
        for (const c of list) {
          const y = c.z / KY;
          if (area === 'STAFF') continue;
          if (area.startsWith('EDGE_')) {
            // Only the people the model reports past the yellow line, between it and the edge
            expect(W.clearOnPlatform(c.x, y, 0.2)).toBe(true);
            const p = W.platformAt(c.x, y);
            expect(W.edgeDist(y, p)).toBeLessThan(S.SAFETY_LINE_M);
          } else if (Math.abs(c.h - S.H.PH) < 0.05) expect(W.standOn(c.x, y, 0.29), `${area} ${c.x.toFixed(1)} ${y.toFixed(1)}`).toBe(true);
          else if (c.h < 0.5) expect(W.standOnGround(c.x, y, 0.29), `${area} ${c.x.toFixed(1)} ${y.toFixed(1)}`).toBe(true);
        }
      }
      // Nobody past the yellow line unless the model says so
      dense.setCover({ HALL: 1, FOB: 1, PF1: 1, PF23: 1, PF4: 1, HOLD: 1 });
      // (people on the platforms themselves, not those on a FOB deck above them)
      const PLAT_AREAS = new Set(['PF1', 'PF23', 'PF4']);
      let edge = 0;
      const count = (x, z, area) => {
        const p = PLAT_AREAS.has(area) && W.platformAt(x, z / KY);
        if (p && W.edgeDist(z / KY, p) < S.SAFETY_LINE_M) edge++;
      };
      dense.eachPerson(count);
      expect(edge).toBe(0);
      dense.setEdge({ PF1: { n: 40 }, PF23: { n: 40 }, PF4: { n: 40 } });
      dense.eachPerson(count);
      expect(edge).toBeGreaterThanOrEqual(40);
    });

    it('stands everyone on a floor of the 3D model, not inside anything or in the air', async () => {
      const S = await station(id);
      const { THREE, deps } = S;
      const bvh = await import('three-mesh-bvh');
      const B = (m) => import(`../builders/${m}.js`);
      (await B('SiteBuilder')).buildSite(deps);
      (await B('TrackBuilder')).buildTracks(deps);
      (await B('ParkingBuilder')).buildParking(deps);
      const sheds = await B('ShedBuilder');
      sheds.buildGoodsSheds(deps);
      (await B('PlatformBuilder')).buildPlatforms(deps);
      (await B('BuildingBuilder')).buildBuildings(deps);
      (await B('CameraBuilder')).buildCameras(deps);
      (await B('StationDetailBuilder')).buildStationDetail(deps);
      (await B('StationIdentityBuilder')).buildStationIdentity(deps);
      // Everything solid (not people, overlays or see-through coverage) in one BVH
      S.sceneMgr.scene.updateMatrixWorld(true);
      const skip = new Set(['people', 'walk', 'flow', 'mark', 'fov', 'ofc', 'cat6', 'joints']);
      const parts = [];
      const m4 = new THREE.Matrix4();
      const im = new THREE.Matrix4();
      const v = new THREE.Vector3();
      for (const [name, g] of Object.entries(deps.groups)) {
        if (skip.has(name)) continue;
        g.traverse((o) => {
          if (!o.isMesh) return;
          for (let q = o; q; q = q.parent) if (q.visible === false) return;
          const mt = Array.isArray(o.material) ? o.material[0] : o.material;
          if (mt?.visible === false || (mt?.transparent && (mt.opacity ?? 1) < 0.95)) return;
          const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
          const pos = geo.attributes.position;
          const n = o.isInstancedMesh ? o.count : 1;
          for (let i = 0; i < n; i++) {
            if (o.isInstancedMesh) {
              o.getMatrixAt(i, im);
              if (Math.abs(im.determinant()) < 1e-9) continue;
              m4.multiplyMatrices(o.matrixWorld, im);
            } else m4.copy(o.matrixWorld);
            const arr = new Float32Array(pos.count * 3);
            for (let k = 0; k < pos.count; k++) v.fromBufferAttribute(pos, k).applyMatrix4(m4).toArray(arr, k * 3);
            parts.push(arr);
          }
        });
      }
      const all = new Float32Array(parts.reduce((a, q) => a + q.length, 0));
      parts.reduce((off, q) => (all.set(q, off), off + q.length), 0);
      const world = new THREE.BufferGeometry();
      world.setAttribute('position', new THREE.BufferAttribute(all, 3));
      world.boundsTree = new bvh.MeshBVH(world, { indirect: true });
      const mesh = new THREE.Mesh(world, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
      mesh.raycast = bvh.acceleratedRaycast;
      const ray = new THREE.Raycaster();
      ray.firstHitOnly = true;
      const down = new THREE.Vector3(0, -1, 0);
      const o3 = new THREE.Vector3();
      /** Highest surface under a person's footprint, from head height down. */
      const floorUnder = (x, h, z) => {
        let top = -Infinity;
        for (const [dx, dz] of [[0, 0], [0.18, 0], [-0.18, 0], [0, 0.18], [0, -0.18]]) {
          ray.set(o3.set(x + dx, h + 1.65, z + dz), down);
          ray.far = 4;
          const hit = ray.intersectObject(mesh, false)[0];
          top = Math.max(top, hit ? hit.point.y : -Infinity);
        }
        return top;
      };
      const { out } = runCrowd(S, 60);
      const dense = S.buildDenseCrowd({ ...deps, lifelike: null });
      const cells = Object.entries(dense.cellsForAudit()).flatMap(([k, l]) => (k === 'STAFF' ? [] : l.filter((c) => c.walk[0] < 0.01).map((c) => ({ x: c.x, y: c.h, z: c.z }))));
      const people = [...out, ...cells];
      const bad = people.filter((p) => {
        const f = floorUnder(p.x, p.y, p.z);
        return !(f > p.y - 0.3 && f < p.y + 0.3);
      });
      // A handful at the foot of the FOB stairs (the stair walking line meets the platform) at most
      expect(bad.length / people.length).toBeLessThan(0.001);
      // Devlali (four platforms, three FOBs, a holding area) builds the largest scene of the four
    }, 30_000);
  });
}

// Since the site surveys (09-12-2026) no station has a foot crossing (Kherwadi and Kasbe Sukene have
// FOBs). The two foot-crossing checks stay, skipped, for a station that gets one again.
describe.skip('foot crossings (Kasbe Sukene)', () => {
  it('people wait at the crossing while a train stands there, and cross once it has gone', async () => {
    const S = await station('kasbe');
    const KY = S.frame.KY;
    const cw = S.site.CROSS_WALKS[0];
    const onDeck = (p) => Math.abs(p.x - cw.x) < 2.5 && p.z / KY > cw.deck[0] + 1 && p.z / KY < cw.deck[1] - 1 && p.y < 0.6;
    // Trains across the crossing on both lines for the first 60 s, then none
    const lines = S.frame.MAIN_LINES_Y;
    const { out } = runCrowd(S, 120, (t) => (t < 60 ? lines.map((y) => ({ y, x0: -200, x1: 220 })) : []));
    // Once those on the deck when the trains came have got off (≈ 10 s), nobody steps onto it
    expect(out.filter((p) => p.t > 15 && p.t < 60 && onDeck(p)).length).toBe(0);
    // Somebody was waiting at the crossing meanwhile, and people cross again afterwards
    expect(out.filter((p) => p.t > 70 && onDeck(p)).length).toBeGreaterThan(0);
  });
});

describe.skip('foot crossings with the everyday trains', () => {
  for (const id of ['kasbe']) {
    it(`nobody is on a crossing beside a train at ${id}`, async () => {
      const S = await station(id);
      const { buildTrains } = await import('../builders/TrainBuilder.js');
      const trains = buildTrains(S.deps);
      const crowd = S.buildCrowd({ ...S.deps, fobJourneys: S.fobs.journeys, humans: null, lifelike: null });
      const KY = S.frame.KY;
      const cam = new S.THREE.Vector3(0, 60, 0);
      let onCrossing = 0;
      let beside = 0;
      for (let k = 0; k < 4000; k++) {
        trains.update(k / 10);
        const sp = trains.spans();
        crowd.setTrains(sp);
        crowd.update(0.1, cam);
        if (k % 5) continue;
        for (const c of S.site.CROSS_WALKS) {
          crowd.eachPersonFull((x, y, z) => {
            if (Math.abs(x - c.x) > 2.6 || y > 0.6) return;
            onCrossing++;
            // Within 2.2 m of the centre of a track a train's body stands across
            if (sp.some((s) => s.body && x > s.body[0] - 1 && x < s.body[1] + 1 && Math.abs(z / KY - s.y) * KY < 2.2)) beside++;
          });
        }
      }
      expect(onCrossing).toBeGreaterThan(0);
      expect(beside).toBe(0);
    }, 60000);
  }
});

/**
 * During a simulation the dense crowd fills every passenger platform from end to end at every
 * station: wherever the 3D model leaves room to stand (behind the yellow line, clear of the
 * stairs, escalators, lifts, piers, benches and buildings) people stand there, right up beside
 * the FOB stairs and under the decks, as on a real platform; only the landing at the foot of each
 * stair or escalator stays clear, so people coming down can step off.
 */
for (const id of ['nashik', ...GENERATED]) {
  describe(`simulation crowd fills the platforms at ${id}`, () => {
    it('leaves no 10 m stretch of a platform empty where there is room to stand, and keeps every stair foot clear', async () => {
      const S = await station(id);
      const O = S.ws.OBSTACLE_SPACE;
      const KY = S.frame.KY;
      const feet = S.ws.stairFeet();
      const onFoot = (x, y, r) => feet.some((o) => x > o.x0 - r && x < o.x1 + r && y > o.y0 - r / KY && y < o.y1 + r / KY);
      const dense = S.buildDenseCrowd({ ...S.deps, lifelike: null });
      const cells = dense.cellsForAudit();
      expect(feet.length).toBeGreaterThan(0);
      for (const p of S.site.PLATS) {
        if (!['PF1', 'PF23', 'PF4'].includes(p.z)) continue;
        const list = cells[p.z].filter((c) => c.z / KY >= p.y0 && c.z / KY <= p.y1 && c.x >= p.x0 && c.x <= p.x1);
        // Nobody waits or paces on the landing at a stair or escalator foot
        for (const c of list) expect(onFoot(c.x, c.z / KY, 0.2), `${p.z} ${c.x.toFixed(1)} ${(c.z / KY).toFixed(1)}`).toBe(false);
        for (let x = p.x0 + 6; x < p.x1 - 16; x += 10) {
          let room = 0;
          for (let px = x + 0.45; px < x + 10; px += 0.9) {
            for (let py = p.y0 + 3; py <= p.y1 - 3; py += 0.9 / KY) if (O.standOn(px, py, 0.5) && !onFoot(px, py, 0.5)) room++;
          }
          const here = list.filter((c) => c.x >= x && c.x < x + 10).length;
          if (room >= 20) expect(here, `${p.z} x ${x}…${x + 10}: ${room} places to stand, ${here} people`).toBeGreaterThanOrEqual(room * 0.25);
        }
      }
      // Walkers' whole lanes miss the stair feet too
      for (const c of [...cells.PF1, ...cells.PF23, ...cells.PF4]) {
        if (c.walk[0] < 0.01 || c.walk[2] > 1.5) continue;
        const L = c.walk[1];
        const y = c.z / KY;
        expect(feet.some((o) => o.x1 > c.x - L / 2 - 0.8 && o.x0 < c.x + L / 2 + 0.8 && y + 0.7 / KY > o.y0 && y - 0.7 / KY < o.y1)).toBe(false);
      }
    }, 60_000);
  });
}

describe('simulation crowd in the Nashik Road halls', () => {
  it('fills the glass-walled halls and the main concourse, off the walls, partitions, columns and benches', async () => {
    const S = await station('nashik');
    const KY = S.frame.KY;
    const { MAIN_HALL } = S.structures;
    const dense = S.buildDenseCrowd({ ...S.deps, lifelike: null });
    const hall = dense.cellsForAudit().HALL;
    const main = S.site.BLDS.find((b) => b.n === 'Main station building');
    const rooms = [...S.site.BLDS.filter((b) => b.indoor), { ...main, x0: MAIN_HALL.x0, x1: MAIN_HALL.x1, rooms: 1, n: 'concourse' }];
    for (const b of rooms) {
      const inside = hall.filter((c) => c.x > b.x0 && c.x < b.x1 && c.z / KY > b.y0 && c.z / KY < b.y1);
      const m2 = (b.x1 - b.x0) * (b.y1 - b.y0) * KY;
      // People in every hall, at a believable packing (not more than ~1.3 per m² at full)
      expect(inside.length, b.n).toBeGreaterThan(m2 * 0.3);
      expect(inside.length, b.n).toBeLessThan(m2 * 1.3);
      const w = (b.x1 - b.x0) / (b.rooms ?? 1);
      for (const c of inside) {
        const y = c.z / KY;
        expect(Math.abs(c.h - 0.05)).toBeLessThan(0.02);
        // 0.8 m off the walls (plus a body's half-width), and off every room partition
        expect(Math.min(c.x - b.x0, b.x1 - c.x, (y - b.y0) * KY, (b.y1 - y) * KY)).toBeGreaterThan(0.9);
        for (let i = 1; i < (b.rooms ?? 1); i++) expect(Math.abs(c.x - (b.x0 + w * i))).toBeGreaterThan(0.6);
      }
    }
    // The concourse keeps its aisle from the entrance doorway to the platform doorway clear
    const mid = (MAIN_HALL.door0 + MAIN_HALL.door1) / 2;
    expect(hall.filter((c) => Math.abs(c.x - mid) < 3 && c.z / KY > main.y0 && c.z / KY < main.y1).length).toBe(0);
  }, 60_000);
});

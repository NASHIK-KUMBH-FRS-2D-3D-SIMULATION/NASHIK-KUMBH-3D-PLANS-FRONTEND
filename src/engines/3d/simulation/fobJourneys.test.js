import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * How people use the foot over bridges, at all five stations, as at a real Indian Railways station:
 * whole journeys (up from one place, across, down to a DIFFERENT place — never up and straight back
 * down to the same platform); escalators one way only, people standing on them at tread speed;
 * a few by lift, waiting at the door and out of sight in the car; everyone keeping LEFT on the
 * decks; nobody turning round on a bridge; a closed bridge empty.
 */

const STATIONS = ['nashik', 'devlali', 'odha', 'kherwadi', 'kasbe'];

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
  const trips = await import('./fobTrips.js');
  const { FOBS } = await import('../../../data/fobs.js');
  const H = await import('../builders/helpers3d.js');
  const sceneMgr = new SceneManager();
  const deps = { groups: sceneMgr.groups, materials: new MaterialManager(), labels: new LabelBuilder(sceneMgr.scene) };
  const fobs = buildFobs(deps);
  return { THREE, deps, fobs, buildCrowd, buildDenseCrowd, trips, FOBS, H };
}

const FULL = { HALL: 1, FOB: 1, PF1: 1, PF23: 1, PF4: 1, HOLD: 1 };

/** Run the everyday crowd at a full load and record everyone every 0.1 s. */
function run(S, seconds, closed = null) {
  const crowd = S.buildCrowd({ ...S.deps, fobJourneys: S.fobs.journeys, humans: null, lifelike: null });
  const cam = new S.THREE.Vector3(0, 60, 0);
  crowd.setLoad(FULL);
  crowd.setClosed(closed);
  const frames = [];
  for (let k = 0; k < seconds * 10; k++) {
    crowd.update(0.1, cam);
    const f = new Map();
    crowd.eachPersonFull((x, y, z, area, still, rt, i, hold) => f.set(i, { x, y, z, hold }));
    frames.push(f);
  }
  return { crowd, frames };
}

/** The bridge whose deck (away from its ends) a point at deck level is on. */
const deckOf = (S, x, y, z) => (Math.abs(y - S.H.DT) < 0.05 ? S.FOBS.find((f) => Math.abs(x - f.x) < 4 && z / 0.4 > f.top + 6 && z / 0.4 < f.bot - 6) : null);

for (const id of STATIONS) {
  describe(`foot over bridges at ${id}`, () => {
    it('every journey goes from one place to a different one, escalators only the way their treads run', async () => {
      const S = await station(id);
      const { FOB_TRIPS } = S.trips;
      expect(FOB_TRIPS.length).toBe(S.FOBS.length);
      for (const F of FOB_TRIPS) {
        expect(F.trips.length).toBeGreaterThan(0);
        // Every way on and off the bridge is used both ways it can be
        for (const a of F.accesses) {
          if (a.canUp) expect(F.trips.some((t) => t.from === a), `${a.id} up`).toBe(true);
          if (a.canDown) expect(F.trips.some((t) => t.to === a), `${a.id} down`).toBe(true);
        }
        for (const t of F.trips) {
          // Never up and back down to the same platform (or out and back in the same exit)
          expect(t.from.place).not.toBe(t.to.place);
          expect(t.from.canUp && t.to.canDown).toBe(true);
          if (t.from.kind === 'esc') expect(t.from.dir).toBe('up');
          if (t.to.kind === 'esc') expect(t.to.dir).toBe('down');
          // It starts and ends off the deck (on a platform / the ground) or at a building door
          const [a, b] = [t.pts[0], t.pts[t.pts.length - 1]];
          if (t.from.kind !== 'door') expect(a[2]).toBeLessThan(S.H.DT - 1);
          if (t.to.kind !== 'door') expect(b[2]).toBeLessThan(S.H.DT - 1);
        }
      }
    });

    it('starts and ends each staircase where the 3D stairs are', async () => {
      const S = await station(id);
      const feet = S.fobs.links.filter((l) => l.kind === 'Stairs').map((l) => l.foot);
      for (const F of S.trips.FOB_TRIPS) {
        for (const a of F.accesses.filter((q) => q.kind === 'stair')) {
          const [x, y, h] = a.foot;
          expect(feet.some((q) => Math.abs(q[0] - x) < 0.01 && Math.abs(q[1] - y) < 0.01 && Math.abs(q[2] - h) < 0.01), a.id).toBe(true);
        }
      }
    });

    it('walks people onto every way up from the platforms, and off every bridge somewhere', async () => {
      const S = await station(id);
      const crowd = S.buildCrowd({ ...S.deps, fobJourneys: S.fobs.journeys, humans: null, lifelike: null });
      const net = crowd.network;
      for (const F of S.trips.FOB_TRIPS) {
        for (const a of F.accesses) {
          if (a.canUp) {
            // Fed from a platform lane or a road, or (a door, an exit stair with no road) people arrive there
            const fed = net.some((R) => R.next?.some((o) => o.to.trip?.from === a) || (R.feeds ?? []).some((T) => T.trip.from === a) || (R.entry && R.trip?.from === a));
            expect(fed, `${a.id} ${a.kind} at ${a.place}`).toBe(true);
          }
          if (a.canDown) {
            for (const T of net.filter((R) => R.trip?.to === a)) expect(T.next.length > 0 || T.exit, `${T.trip.id}`).toBe(true);
          }
        }
      }
    });

    it('keeps everyone on the decks to the left, nobody turning round, escalator riders standing and carried up', async () => {
      const S = await station(id);
      const { frames } = run(S, 150);
      let ok = 0;
      let bad = 0;
      let flips = 0;
      const lastDir = new Map();
      const escs = S.trips.FOB_TRIPS.flatMap((F) => F.accesses.filter((a) => a.kind === 'esc'));
      const riders = [];
      for (let k = 1; k < frames.length; k++) {
        for (const [i, p] of frames[k]) {
          const q = frames[k - 1].get(i);
          if (!q) continue;
          const f = deckOf(S, p.x, p.y, p.z);
          const dz = p.z - q.z;
          // A walker covers ≈0.13 m in a 0.1 s step: a bigger move between two frames is a hand-over
          // (someone leaving by a building door at deck level and someone else arriving there), so
          // the slot's last direction belongs to the one who left
          if (Math.hypot(p.x - q.x, p.z - q.z) > 0.5) lastDir.delete(i);
          if (f && Math.abs(dz) > 0.05 && Math.abs(dz) > 4 * Math.abs(p.x - q.x)) {
            // Facing +z the left hand is +x
            if (dz > 0 ? p.x > f.x : p.x < f.x) ok++;
            else bad++;
            const d = Math.sign(dz);
            const was = lastDir.get(i);
            // (someone leaving by a building door at deck level and someone else arriving there is not a turn)
            const jump = Math.hypot(p.x - q.x, p.z - q.z) > 0.5;
            if (was && was.f === f && was.d !== d && k - was.k < 5 && !jump) flips++;
            lastDir.set(i, { f, d, k });
          }
          // On an escalator incline
          const e = escs.find((a) => p.x > a.up[3][0] + 1 && p.x < a.up[2][0] - 1 && Math.abs(p.z / 0.4 - a.yc) < 3);
          if (e && p.y > S.H.PH + 0.3 && p.y < S.H.DT - 0.3 && Math.abs(q.y - p.y) > 1e-4) riders.push({ v: Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) / 0.1, up: p.y > q.y });
        }
      }
      expect(ok + bad).toBeGreaterThan(1000);
      expect(bad / (ok + bad)).toBeLessThan(0.002);
      expect(flips).toBe(0);
      if (escs.length) {
        expect(riders.length).toBeGreaterThan(50);
        for (const r of riders) {
          expect(r.up).toBe(true);
          expect(r.v).toBeGreaterThan(0.45);
          expect(r.v).toBeLessThan(0.55);
        }
      }
    }, 120_000);

    it('lets lift users wait at the door and keeps them out of sight inside the car', async () => {
      const S = await station(id);
      const lifts = S.trips.FOB_TRIPS.flatMap((F) => F.accesses.filter((a) => a.kind === 'lift'));
      if (!lifts.length) return;
      const { frames } = run(S, 400);
      let waiting = 0;
      let inside = 0;
      for (const f of frames) {
        for (const p of f.values()) {
          for (const a of lifts) {
            const [wx, wy] = a.up[0];
            if (p.hold && Math.hypot(p.x - wx, (p.z / 0.4 - wy) * 0.4) < 0.8) waiting++;
            // Inside the lift car's footprint (between its doors), at any height
            const [cx] = a.up[2];
            if (Math.abs(p.x - cx) < 3 && Math.abs(p.z / 0.4 - a.yc) < 3) inside++;
          }
        }
      }
      expect(waiting).toBeGreaterThan(0);
      expect(inside).toBe(0);
    }, 120_000);

    it('keeps a closed bridge empty and sends people over the others', async () => {
      const S = await station(id);
      if (S.FOBS.length < 2) return;
      const shut = S.FOBS[0];
      const { frames } = run(S, 120, { fobs: [shut.id], assets: [] });
      const on = (f) => {
        let n = 0;
        for (const p of frames[frames.length - 1].values()) {
          // On the deck or a stair / escalator of the bridge (above the platforms)
          if (Math.abs(p.x - f.x) < 36 && p.z / 0.4 > f.top - 2 && p.z / 0.4 < f.bot + 2 && p.y > S.H.PH + 0.3) n++;
        }
        return n;
      };
      expect(on(shut)).toBe(0);
      expect(S.FOBS.slice(1).reduce((t, f) => t + on(f), 0)).toBeGreaterThan(0);
      // The dense crowd of the simulation leaves it empty too
      const dense = S.buildDenseCrowd({ ...S.deps, lifelike: null });
      dense.setCover(FULL);
      dense.setClosed({ fobs: [shut.id], assets: [] });
      let onShut = 0;
      dense.eachPerson((x, z, area) => {
        if (area === 'FOB' && Math.abs(x - shut.x) < 4.5 && z / 0.4 > shut.top && z / 0.4 < shut.bot) onShut++;
      });
      expect(onShut).toBe(0);
    }, 120_000);

    it('moves the simulation crowd over the bridges on the same journeys, keeping left', async () => {
      const S = await station(id);
      const { tripPose, tripDuration, FOB_TRIPS } = S.trips;
      const out = { x: 0, h: 0, z: 0, yaw: 0, mode: 'walk', s: 0 };
      for (const F of FOB_TRIPS) {
        const f = S.FOBS.find((q) => q.id === F.fob);
        for (const t of F.trips) {
          const T = tripDuration(t, 1.2, 20);
          // Where a walker starts and ends their journey (and starts the next) is off the deck
          for (const tt of [0.01, T - 0.01]) {
            tripPose(t, 1.2, tt, 0.5, 20, out);
            if (!(tt < 1 ? t.from : t.to).outside) expect(out.h).toBeLessThan(S.H.DT - 1);
          }
          // Along the deck, on the left of the centre line
          for (let tt = 0; tt < T; tt += 0.5) {
            tripPose(t, 1.2, tt, 0.5, 20, out);
            if (out.mode !== 'walk' || Math.abs(out.h - S.H.DT) > 0.05 || out.z / 0.4 < f.top + 6 || out.z / 0.4 > f.bot - 6) continue;
            const dir = Math.cos(out.yaw);
            if (Math.abs(dir) < 0.95) continue;
            expect(dir > 0 ? out.x > f.x : out.x < f.x, `${t.id} at ${tt.toFixed(1)} s`).toBe(true);
          }
        }
      }
    });
  });
}

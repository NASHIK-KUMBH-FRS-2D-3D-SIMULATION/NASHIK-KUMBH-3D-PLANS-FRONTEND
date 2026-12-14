import { afterEach, describe, expect, it, vi } from 'vitest';
import { SAFETY_LINE_M, TRACK_FACES } from '../data/platformEdges.js';

/**
 * Checks a CCTV field team or a railway inspector would make on the plan, at every station:
 *  - a platform JB hangs on a structure already standing there (a shelter column or a camera
 *    pole), not on an extra pole in the passenger area that the BOM does not count; only where
 *    nothing suitable stands within reach does it keep its own pole;
 *  - no two JBs in one place;
 *  - every Cat-6E run stays within 90 m;
 *  - a JB fixed in the passenger area keeps 2 m clear under it (IRWM Jan 2026 para 410(2)(a));
 *  - every platform end has its RCC station-name board, past the end ramp and 2 m clear of
 *    every camera and JB.
 */
const STATIONS = ['nashik', 'devlali', 'odha', 'kherwadi', 'kasbe'];
const KY = 0.4;
const trackFacesOf = (p) => (TRACK_FACES[p.z] ?? []).map((k) => p[k]);

afterEach(() => {
  delete globalThis.NK_STATION;
  vi.resetModules();
});

async function load(id) {
  vi.resetModules();
  globalThis.NK_STATION = id;
  const { PLAN } = await import('./plan.js');
  const { MOUNT_REACH_M } = await import('./junctionBoxes.js');
  const site = await import('../data/site.js');
  const st = await import('../data/structures.js');
  const { FOBS } = await import('../data/fobs.js');
  const { endCanopies } = await import('../engines/3d/builders/StationIdentityBuilder.js');
  return { PLAN, MOUNT_REACH_M, site, st, FOBS, endCanopies };
}

for (const id of STATIONS) {
  describe(`field checks at ${id}`, () => {
    it('hangs platform JBs on shelter columns or camera poles, one JB per mount, none overlapping', async () => {
      const { PLAN, MOUNT_REACH_M, site, st, FOBS } = await load(id);
      const segs = st.shelterSegments();
      const onDeck = (x, y) => FOBS.some((f) => Math.abs(x - f.x) <= 4.5 && y >= f.top - 0.5 && y <= f.bot + 0.5);
      const platOf = (x, y) => site.PLATS.find((q) => x >= q.x0 && x <= q.x1 && y >= q.y0 && y <= q.y1);
      const columns = segs.flatMap((g) => {
        const out = [];
        for (let x = g.x0 + 4; x <= g.x1 - 3; x += 15) out.push({ x, y: g.yc });
        return out;
      });
      const platformJbs = PLAN.jbs.filter((j) => platOf(j.x, j.y) && !onDeck(j.x, j.y));
      expect(platformJbs.length).toBeGreaterThan(0);
      let ownPoles = 0;
      for (const j of platformJbs) {
        expect(j.mount, j.id).toBeTruthy();
        if (j.mount.kind === 'shelter column') expect(columns.some((c) => Math.abs(c.x - j.x) < 0.01 && Math.abs(c.y - j.y) < 0.01), j.id).toBe(true);
        else if (j.mount.kind === 'camera pole') {
          const p = PLAN.pointById[j.mount.pointId];
          expect(p && Math.abs(p.x - j.x) < 0.01 && Math.abs(p.y - j.y) < 0.01, j.id).toBe(true);
        } else {
          expect(j.mount.kind).toBe('own pole');
          ownPoles++;
          // Only when every column and camera pole on its platform within reach is another JB's
          // mount, or would push a camera run past the 90 m Cat-6E limit
          const used = new Set(PLAN.jbs.filter((o) => o !== j).map((o) => `${o.x.toFixed(2)}:${o.y.toFixed(2)}`));
          const poles = PLAN.points.filter((p) => p.pole);
          const free = [...columns, ...poles].filter(
            (c) =>
              platOf(c.x, c.y) === platOf(j.x, j.y) &&
              !onDeck(c.x, c.y) &&
              Math.hypot(c.x - j.x, (c.y - j.y) * KY) <= MOUNT_REACH_M - 5 &&
              !used.has(`${c.x.toFixed(2)}:${c.y.toFixed(2)}`) &&
              j.pointIds.every((pid) => {
                const q = PLAN.pointById[pid];
                return Math.abs(q.x - c.x) + Math.abs(q.y - c.y) * KY + 8 <= 90;
              })
          );
          expect(free.map((c) => `${c.x},${c.y}`), `${j.id} could hang on one of these`).toEqual([]);
        }
      }
      // Far more on structures than on poles of their own
      expect(ownPoles).toBeLessThanOrEqual(Math.ceil(platformJbs.length * 0.2));
      // One JB per mount, and no two boxes within 1.2 m anywhere (platforms, decks, ground)
      for (let a = 0; a < PLAN.jbs.length; a++)
        for (let b = a + 1; b < PLAN.jbs.length; b++) {
          const A = PLAN.jbs[a];
          const B = PLAN.jbs[b];
          expect(Math.hypot(A.x - B.x, (A.y - B.y) * KY), `${A.id} / ${B.id}`).toBeGreaterThanOrEqual(1.2);
        }
    });

    it('keeps every Cat-6E run within 90 m', async () => {
      const { PLAN } = await load(id);
      expect(PLAN.totals.maxCat6RunM).toBeLessThanOrEqual(90);
    });

    it('runs no track under or into a platform (passenger or goods): every line 1.45 m clear of its body', async () => {
      const { site } = await load(id);
      const fr = await import('../data/frame.js');
      const lines = [
        ...fr.MAIN_LINES_Y.map((y) => [[fr.X_LIMITS[0], y], [fr.X_LIMITS[1], y]]),
        ...site.YARD_TRACKS.map((t) => [[t.x0, t.y], [t.x1, t.y]]),
        ...site.YARD_LINKS.map((l) => l.pts),
        ...(site.PARCEL_SIDING.length ? [site.PARCEL_SIDING] : []),
      ];
      const bodies = [...site.PLATS, ...site.GOODS_PLATFORMS];
      const hits = [];
      for (const pts of lines) {
        for (let k = 1; k < pts.length; k++) {
          const [ax, ay] = pts[k - 1];
          const [bx, by] = pts[k];
          const n = Math.ceil(Math.hypot(bx - ax, (by - ay) * KY));
          for (let i = 0; i <= n; i++) {
            const x = ax + ((bx - ax) * i) / n;
            const y = ay + ((by - ay) * i) / n;
            for (const p of bodies) {
              const dx = Math.max(p.x0 - x, 0, x - p.x1);
              const dy = Math.max(p.y0 - y, 0, y - p.y1) * KY;
              if (Math.hypot(dx, dy) < 1.45) hits.push(`${p.z} at ${x.toFixed(1)}, ${y.toFixed(1)}`);
            }
          }
        }
      }
      expect(hits.slice(0, 5)).toEqual([]);
    });

    it('puts an RCC station-name board at the platform ends, 2 m clear of every camera and JB', async () => {
      const { PLAN, endCanopies, site } = await load(id);
      const { NAME_BOARD } = await import('../engines/3d/builders/StationIdentityBuilder.js');
      const half = NAME_BOARD.postW / 2 + 0.1; // along the track: the board stands across the platform
      const boards = endCanopies();
      const plats = site.PLATS.filter((p) => !p.ext && p.z !== 'PCL');
      // At least one board on every passenger platform, almost always one at each end
      for (const p of plats) expect(boards.some(([x, y]) => x >= p.x0 && x <= p.x1 && y >= p.y0 && y <= p.y1), p.z).toBe(true);
      expect(boards.length).toBeGreaterThanOrEqual(plats.length * 2 - 1);
      for (const [x, y, w] of boards) {
        const p = site.PLATS.find((q) => x >= q.x0 && x <= q.x1 && y >= q.y0 && y <= q.y1);
        // Past the 1 in 6 end ramp, on the platform
        expect(x - half).toBeGreaterThanOrEqual(p.x0 + 7.5);
        expect(x + half).toBeLessThanOrEqual(p.x1 - 7.5);
        // Across the platform, the posts behind the yellow line and on the platform
        expect(w).toBeCloseTo(NAME_BOARD.postGap + NAME_BOARD.postW);
        for (const f of trackFacesOf(p)) expect(Math.abs(y - f) * KY - w / 2, `${p.z} board at ${x} from the edge`).toBeGreaterThanOrEqual(SAFETY_LINE_M + 0.5 - 1e-6);
        expect((y - p.y0) * KY - w / 2).toBeGreaterThanOrEqual(0.3);
        expect((p.y1 - y) * KY - w / 2).toBeGreaterThanOrEqual(0.3);
        for (const t of [...PLAN.points, ...PLAN.jbs]) {
          const clear = Math.abs(t.x - x) >= half + 2 - 1e-6 || Math.abs(t.y - y) * KY >= w / 2 + 2 - 1e-6;
          expect(clear, `${t.id} by the name board at ${x}, ${y}`).toBe(true);
        }
      }
    });
  });
}

describe('JB boxes in the 3D model', () => {
  it('a JB fixed to a column or camera pole hangs with 2 m clear under it and has no pole of its own', async () => {
    vi.resetModules();
    globalThis.NK_STATION = 'nashik';
    const THREE = await import('three');
    const { SceneManager } = await import('../engines/3d/core/SceneManager.js');
    const { MaterialManager } = await import('../engines/3d/visualization/MaterialManager.js');
    const { LabelBuilder } = await import('../engines/3d/builders/LabelBuilder.js');
    const { buildCameras } = await import('../engines/3d/builders/CameraBuilder.js');
    const { buildNetwork } = await import('../engines/3d/builders/NetworkBuilder.js');
    const { PLAN } = await import('./plan.js');
    const { baseAt, toXZ } = await import('../engines/3d/builders/helpers3d.js');
    const sm = new SceneManager();
    const deps = { groups: sm.groups, materials: new MaterialManager(), labels: new LabelBuilder(sm.scene) };
    const cams = buildCameras(deps);
    buildNetwork({ ...deps, ptPos: cams.ptPos });
    sm.scene.updateMatrixWorld(true);
    // JB bodies are the 0.9 × 1.0 × 0.55 m boxes in the JB group
    const bodies = [];
    sm.groups.jb.traverse((o) => {
      if (!o.isMesh) return;
      const p = o.geometry.parameters;
      if (o.geometry.type === 'BoxGeometry' && Math.abs(p.width - 0.9) < 1e-6 && Math.abs(p.height - 1.0) < 1e-6) bodies.push(o);
    });
    expect(bodies.length).toBe(PLAN.jbs.length);
    const mounted = PLAN.jbs.filter((j) => j.mount && j.mount.kind !== 'own pole');
    expect(mounted.length).toBeGreaterThan(10);
    for (const j of mounted) {
      const [X, Z] = toXZ(j.x, j.y);
      const b = baseAt(j.x, j.y);
      const body = bodies.find((m) => Math.abs(m.position.x - X) < 0.01 && Math.abs(m.position.z - Z) < 0.6);
      expect(body, j.id).toBeTruthy();
      // Box bottom ≥ 2.0 m above the platform
      expect(body.position.y - 0.5 - b, j.id).toBeGreaterThanOrEqual(2.0);
    }
    // No JB pole (cylinder) stands where a mounted JB is
    const poles = [];
    sm.groups.jb.traverse((o) => {
      if (o.isMesh && o.geometry.type === 'CylinderGeometry') poles.push(o.position);
    });
    for (const j of mounted) {
      const [X, Z] = toXZ(j.x, j.y);
      expect(poles.some((q) => Math.abs(q.x - X) < 0.01 && Math.abs(q.z - Z) < 0.01), j.id).toBe(false);
    }
    void THREE;
  }, 60_000);
});

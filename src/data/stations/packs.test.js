import { afterEach, describe, expect, it, vi } from 'vitest';
import { PACKS } from './packs.js';

/** Schedule A quantities left for the four stations after Nashik Road (LOA combined − Nashik plan). */
const LOA_REMAINDER = { B: 273, D: 9, P: 143, F: 43 };

const count = (pack) =>
  pack.points.buildPoints().reduce(
    (c, p) => ({ B: c.B + p.bullets.length, D: c.D + p.domes, P: c.P + p.ptz, F: c.F + p.frs.length }),
    { B: 0, D: 0, P: 0, F: 0 }
  );

describe('station packs (Devlali, Odha, Kherwadi, Kasbe Sukene)', () => {
  it('has one pack per tender station other than Nashik Road', () => {
    expect(Object.keys(PACKS).sort()).toEqual(['devlali', 'kasbe', 'kherwadi', 'odha']);
  });

  it('gives every station its own entrance form, as it stands there', () => {
    const styles = Object.fromEntries(Object.entries(PACKS).map(([id, p]) => [id, p.structures.ENTRANCE.style]));
    expect(styles).toEqual({ devlali: 'heritage', odha: 'gateway', kherwadi: 'halt', kasbe: 'porch' });
  });

  it('keeps the four stations together within the LOA quantities left after Nashik Road', () => {
    const total = Object.values(PACKS).map(count).reduce((a, c) => ({ B: a.B + c.B, D: a.D + c.D, P: a.P + c.P, F: a.F + c.F }));
    for (const k of Object.keys(LOA_REMAINDER)) expect(total[k]).toBeLessThanOrEqual(LOA_REMAINDER[k]);
    // Every station has face-recognition cameras at its entries
    for (const pack of Object.values(PACKS)) expect(count(pack).F).toBeGreaterThan(0);
  });

  for (const [id, pack] of Object.entries(PACKS)) {
    describe(id, () => {
      it('puts every camera point in a region of the station', () => {
        for (const p of pack.points.buildPoints()) {
          expect(pack.zones.ZM[p.zone], `${p.line} ${p.label}`).toBeTruthy();
          expect(pack.zones.regionAt(p.x, p.y), `${p.line} ${p.label}`).toBeTruthy();
        }
      });

      it('sets platform faces 1.675 m from the line they serve (IRSOD coping)', () => {
        const KY = pack.frame.KY;
        const tracks = [...pack.frame.MAIN_LINES_Y, ...pack.site.YARD_TRACKS.map((t) => t.y)];
        for (const p of pack.site.PLATS) {
          for (const face of [p.y0, p.y1]) {
            const d = Math.min(...tracks.map((y) => Math.abs(y - face))) * KY;
            if (d < 5) expect(d, `${p.z} face`).toBeCloseTo(1.675, 2);
          }
        }
      });

      it('refers only to regions, bands and platforms the station has', () => {
        const zones = new Set(pack.zones.ZONES.map((z) => z.id));
        for (const r of pack.ofc.OFC) for (const z of r.zones) expect(zones.has(z), `${r.id} ${z}`).toBe(true);
        for (const g of pack.regionGroups.REGION_GROUPS) for (const z of g.zones) expect(zones.has(z)).toBe(true);
        for (const g of pack.gates.GATES) expect(zones.has(g.zone), g.id).toBe(true);
        for (const f of pack.fobs.FOBS) for (const c of f.connectors) expect(c.band === 'END' || !!pack.frame.BAND[c.band], `${f.id} ${c.band}`).toBe(true);
        for (const r of pack.frame.TRAIN_RUNS.filter((t) => t.pf)) expect(pack.frame.BAND[r.pf], r.pf).toBeTruthy();
      });

      it('builds the main entrance in the station\'s own form', () => {
        const E = pack.structures.ENTRANCE;
        expect(E).toBeTruthy();
        expect(E.path.length).toBeGreaterThan(2);
        expect(E.cams.length).toBeGreaterThan(0);
        // Only the heritage block and the porch building have a concourse through them
        const H = pack.structures.MAIN_HALL;
        if (!['heritage', 'porch'].includes(E.style)) {
          expect(H).toBe(null);
          return;
        }
        const b = pack.site.BLDS.find((q) => q.n === 'Main station building');
        expect(b).toBeTruthy();
        expect(H.x0).toBeGreaterThan(b.x0);
        expect(H.x1).toBeLessThan(b.x1);
        const CR = pack.ofc.CR;
        expect(CR.x + CR.w <= H.x0 || CR.x >= H.x1).toBe(true);
      });
    });
  }
});

describe('plan for each station', () => {
  afterEach(() => {
    window.history.replaceState(null, '', '/');
    window.localStorage.removeItem('nk-station');
    vi.resetModules();
  });

  for (const id of ['devlali', 'odha', 'kherwadi', 'kasbe']) {
    it(`builds the whole plan for ${id}`, async () => {
      window.history.replaceState(null, '', `/${id}/2d`);
      vi.resetModules();
      const { STATION_ID } = await import('../station.js');
      expect(STATION_ID).toBe(id);
      const { buildPlan } = await import('../../domain/plan.js');
      const plan = buildPlan();
      expect(plan.cameras.length).toBeGreaterThan(30);
      expect(plan.jbs.length).toBeGreaterThan(5);
      // Junction boxes take at most four cameras each
      for (const jb of plan.jbs) {
        expect(jb.pointIds.length).toBeGreaterThan(0);
        expect(jb.pointIds.length).toBeLessThanOrEqual(4);
      }
      expect(plan.totals.surveyCheckOk ?? true).toBe(true);
      const { stationAreas, TRAIN_PLATFORMS } = await import('../../domain/crowdScenario.js');
      expect(stationAreas().every((a) => a.m2 > 0)).toBe(true);
      expect(TRAIN_PLATFORMS.length).toBeGreaterThanOrEqual(2);
    });
  }
});

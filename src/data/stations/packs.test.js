import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildPoints as nkPoints } from './nashik/points.js';
import { PACKS } from './packs.js';

/**
 * LOA BSL-N-SNT-20-2026-27 (02-11-2026), Schedule A, all five stations together: Sch-A 1 bullet 550,
 * Sch-A 2 dome 46, Sch-A 3 PTZ 177, Sch-A 31 4K 88, Sch-A 13 GI pole 161.
 */
const LOA = { B: 550, D: 46, P: 177, F: 88, poles: 161 };
/** Each station's share of what the LOA leaves after Nasik Road (in proportion to its survey). */
const SHARE = {
  devlali: { B: 85, D: 5, P: 36, F: 24 },
  odha: { B: 72, D: 4, P: 62, F: 15 },
  kherwadi: { B: 80, D: 2, P: 22, F: 18 },
  kasbe: { B: 90, D: 3, P: 23, F: 7 },
};
/** Site surveys (09-12-2026): bullets, domes and PTZ each lists (kept on record line by line). */
const SURVEYED = { devlali: { B: 105, D: 31, P: 60 }, odha: { B: 88, D: 23, P: 102 }, kherwadi: { B: 98, D: 14, P: 36 }, kasbe: { B: 111, D: 22, P: 37 } };

const countPts = (pts) =>
  pts.reduce((c, p) => ({ B: c.B + p.bullets.length, D: c.D + p.domes, P: c.P + p.ptz, F: c.F + p.frs.length, poles: c.poles + (p.pole ? 1 : 0) }), { B: 0, D: 0, P: 0, F: 0, poles: 0 });
const count = (pack) => countPts(pack.points.buildPoints());
const sum = (list) => list.reduce((a, c) => ({ B: a.B + c.B, D: a.D + c.D, P: a.P + c.P, F: a.F + c.F, poles: a.poles + c.poles }));

describe('station packs (Devlali, Odha, Kherwadi, Kasbe Sukene)', () => {
  it('has one pack per tender station other than Nashik Road', () => {
    expect(Object.keys(PACKS).sort()).toEqual(['devlali', 'kasbe', 'kherwadi', 'odha']);
  });

  it('gives every station the entrance form it has there', () => {
    const styles = Object.fromEntries(Object.entries(PACKS).map(([id, p]) => [id, p.structures.ENTRANCE.style]));
    // Kherwadi: since its site survey (09-12-2026) the entry beside the building opens onto the new Platform 1
    expect(styles).toEqual({ devlali: 'heritage', odha: 'gateway', kherwadi: 'gateway', kasbe: 'porch' });
  });

  it('matches the LOA exactly across the five stations: 550 bullet, 46 dome, 177 PTZ, 88 4K, within 161 poles', () => {
    const all = sum([countPts(nkPoints()), ...Object.values(PACKS).map(count)]);
    expect({ B: all.B, D: all.D, P: all.P, F: all.F }).toEqual({ B: LOA.B, D: LOA.D, P: LOA.P, F: LOA.F });
    expect(all.poles).toBeLessThanOrEqual(LOA.poles);
    // Every station has face-recognition cameras at its entries
    for (const pack of Object.values(PACKS)) expect(count(pack).F).toBeGreaterThan(0);
  });

  for (const [id, want] of Object.entries(SHARE)) {
    it(`gives ${id} its LOA share and keeps its site survey on record, line by line`, () => {
      expect(PACKS[id].meta.survey).toBe('2026-12-09');
      const c = count(PACKS[id]);
      expect({ B: c.B, D: c.D, P: c.P, F: c.F }).toEqual(want);
      const surveyed = { B: 0, D: 0, P: 0 };
      for (const line of PACKS[id].survey.SV) {
        for (const k of ['B', 'D', 'P']) surveyed[k] += line.survey[k] || 0;
        // A line drawn with fewer cameras than the survey lists says why (the LOA), never more
        const cut = ['B', 'D', 'P'].some((k) => (line.plan[k] || 0) !== (line.survey[k] || 0));
        for (const k of ['B', 'D', 'P']) expect(line.plan[k] || 0, `${line.id} ${k}`).toBeLessThanOrEqual(line.survey[k] || 0);
        if (cut) expect(line.reason, `${line.id} ${line.text}`).toMatch(/LOA quantities/);
        else expect(line.reason).toBe('');
      }
      expect(surveyed).toEqual(SURVEYED[id]);
    });
  }

  it('places the Devlali survey items where the survey has them, as far as the LOA goes', () => {
    const pts = PACKS.devlali.points.buildPoints();
    const inZone = (z) => pts.filter((p) => p.zone === z).reduce((a, p) => ({ B: a.B + p.bullets.length, D: a.D + p.domes, P: a.P + p.ptz }), { B: 0, D: 0, P: 0 });
    expect(inZone('HA1')).toEqual({ B: 4, D: 0, P: 2 });
    expect(inZone('FOB1').B + inZone('FOB2').B + inZone('FOB3').B).toBe(16);
    expect(inZone('FOB2').D).toBe(3);
    expect(inZone('CLY').P).toBe(8);
    expect(inZone('APM').P + inZone('APD').P).toBe(16);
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

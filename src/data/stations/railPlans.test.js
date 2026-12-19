import { existsSync, readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * Railways Plan for Devlali, Odha and Kasbe Sukene: each station's CCTV layout placed on the
 * railway's own line diagram (data/stations/<station>/railPlan.js), the same way as Nasik Road's.
 */

/** Where each platform is drawn on the railway's sheet [x0, y0, x1, y1] (read off the drawing). */
const DRAWN = {
  devlali: { PF1: [305, 401, 580, 412], PF23: [307, 440, 588, 456], PF4: [311, 486, 558, 500] },
  odha: { PF1: [517, 315, 893, 330], PF23: [548, 453, 959, 472] },
  kasbe: { PF1: [358, 372, 626, 386], PF23: [347, 434, 643, 452] },
};
const NAME = { devlali: 'Devlali', odha: 'Odha', kasbe: 'Kasbe Sukene' };

afterEach(() => {
  delete globalThis.NK_STATION;
  vi.resetModules();
});

async function load(id) {
  vi.resetModules();
  globalThis.NK_STATION = id;
  const { RAIL, RAIL_PLANS } = await import('../railPlan.js');
  const { RAIL_OVERLAY } = await import('../../domain/railOverlay.js');
  const { PLAN } = await import('../../domain/plan.js');
  return { RAIL, RAIL_PLANS, O: RAIL_OVERLAY, PLAN };
}

describe('Railways Plan: Devlali, Odha, Kasbe Sukene', () => {
  it('is in use at four stations; Kherwadi keeps its survey plan until the railway sends its own', async () => {
    const { RAIL, RAIL_PLANS } = await load('kherwadi');
    expect(Object.keys(RAIL_PLANS).sort()).toEqual(['devlali', 'kasbe', 'nashik', 'odha']);
    expect(RAIL).toBeNull();
  });

  for (const id of ['devlali', 'odha', 'kasbe']) {
    describe(NAME[id], () => {
      it('uses the railway’s drawing as received, with its on-screen copy beside it', async () => {
        const { RAIL } = await load(id);
        const P = RAIL.RAIL_PLAN;
        expect(P.station).toBe(id);
        for (const f of [P.pdf, P.svg]) expect(existsSync(`public${f}`), f).toBe(true);
        const svg = readFileSync(`public${P.svg}`, 'utf8');
        expect(svg.startsWith('<svg')).toBe(true);
        expect(svg).toContain('viewBox="0 0 1191 842"');
        // The view, the parts and the export crop all lie on the sheet
        const inSheet = ([x0, y0, x1, y1]) => x0 >= 0 && y0 >= 0 && x1 <= 1191 && y1 <= 842 && x0 < x1 && y0 < y1;
        expect(inSheet(P.view)).toBe(true);
        expect(inSheet(RAIL.RAIL_EXPORT.crop)).toBe(true);
        expect(RAIL.RAIL_PARTS.map((p) => p.id)).toEqual(['csmt', 'centre', 'bsl']);
        for (const p of RAIL.RAIL_PARTS) expect(inSheet(p.box), p.id).toBe(true);
        expect(RAIL.RAIL_EXPORT.railLegend.length).toBeGreaterThanOrEqual(10);
        expect(RAIL.RAIL_CAUTION.lines[0]).toContain(`${NAME[id]} station`);
      });

      it('keeps the order along the line: CSMT end on the left, BSL end on the right', async () => {
        const { RAIL } = await load(id);
        for (const [band, tab] of Object.entries(RAIL.X_TABLES)) {
          for (let i = 1; i < tab.length; i++) {
            expect(tab[i][0], `${band} plan x`).toBeGreaterThan(tab[i - 1][0]);
            expect(tab[i][1], `${band} drawing x`).toBeLessThan(tab[i - 1][1]);
          }
        }
        const y = RAIL.Y_TABLE;
        for (let i = 1; i < y.length; i++) expect(y[i][1], 'station side at the top').toBeLessThan(y[i - 1][1]);
      });

      it('places every camera point, JB, cable and joint of the plan on the drawing', async () => {
        const { O, PLAN } = await load(id);
        expect(O.points).toHaveLength(PLAN.points.length);
        expect(O.jbs).toHaveLength(PLAN.jbs.length);
        expect(O.ofc).toHaveLength(PLAN.ofcRoutes.length);
        const [v0, v1, v2, v3] = O.rail.view;
        const on = ([x, y]) => x >= v0 && x <= v2 && y >= v1 && y <= v3;
        for (const p of O.points) expect(on(p.at), p.id).toBe(true);
        for (const j of O.jbs) expect(on(j.at), j.id).toBe(true);
        for (const r of O.ofc) for (const q of r.paths.flat()) expect(on(q), r.id).toBe(true);
        for (const c of O.cat6) expect(c.path.length).toBeGreaterThanOrEqual(2);
        // Same quantities as the plan (the drawing only places them)
        expect(O.totals.cameras).toBe(PLAN.totals.all.n);
        expect(O.totals.poles).toBe(PLAN.totals.poles);
      });

      it('puts each platform’s cameras on that platform as drawn', async () => {
        const { O } = await load(id);
        for (const [zone, [x0, y0, x1, y1]] of Object.entries(DRAWN[id])) {
          const pts = O.points.filter((p) => p.zone === zone);
          expect(pts.length, zone).toBeGreaterThan(0);
          for (const p of pts) {
            expect(p.at[0], `${p.id} x`).toBeGreaterThanOrEqual(x0 - 2);
            expect(p.at[0], `${p.id} x`).toBeLessThanOrEqual(x1 + 2);
            expect(p.at[1], `${p.id} y`).toBeGreaterThanOrEqual(y0 - 3);
            expect(p.at[1], `${p.id} y`).toBeLessThanOrEqual(y1 + 3);
          }
        }
      });

      it('puts the holding areas’ cameras inside the holding areas as drawn', async () => {
        const { RAIL, O } = await load(id);
        for (const [zone, fit] of Object.entries(RAIL.AREA_FITS)) {
          const [a, b, c, d] = fit.rail;
          const box = [Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d)];
          const pts = O.points.filter((p) => p.zone === zone);
          expect(pts.length, zone).toBeGreaterThan(0);
          for (const p of pts) expect(p.at[0] >= box[0] && p.at[0] <= box[2] && p.at[1] >= box[1] && p.at[1] <= box[3], p.id).toBe(true);
        }
      });

      it('tags every region and names the FOBs as the railway does', async () => {
        const { O, RAIL } = await load(id);
        for (const r of O.regions) expect(r.tag, r.id).toBeTruthy();
        for (const [z, name] of Object.entries(RAIL.RAIL_NAMES)) {
          const r = O.regions.find((x) => x.id === z);
          if (r) expect(r.railName).toBe(name);
        }
      });
    });
  }
});

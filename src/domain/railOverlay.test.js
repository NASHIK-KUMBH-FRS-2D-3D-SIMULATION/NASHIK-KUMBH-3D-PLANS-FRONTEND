import { describe, expect, it } from 'vitest';
import { RAIL_PLAN, RAIL_REFS, toRail, X_TABLES } from '../data/stations/nashik/railPlan.js';
import { buildBomItems } from './bom.js';
import { OFC_JOINTS } from './ofcJoints.js';
import { PLAN } from './plan.js';
import { RAIL_OVERLAY as O } from './railOverlay.js';

const inside = ([x, y], [x0, y0, x1, y1]) => x >= x0 && x <= x1 && y >= y0 && y <= y1;

describe('Nasik Road CCTV plan on the railway line diagram', () => {
  it('is in use at Nasik Road (the default station)', () => {
    expect(O).not.toBeNull();
    expect(O.rail.pdf).toBe('/plans/railway/Nasik_Road_Line_Diagram.pdf');
  });

  it('places the station CL and the FOB centre lines on the railway drawing’s own lines', () => {
    for (const band of Object.values(X_TABLES)) {
      for (const ref of [RAIL_REFS.stationCL, RAIL_REFS.fob12, RAIL_REFS.fobExist, RAIL_REFS.fob6]) {
        const row = band.find(([px]) => px === ref.planX);
        expect(row?.[1]).toBe(ref.x);
      }
    }
    expect(toRail(0, 250)[0]).toBeCloseTo(673.1, 5);
    // FOB-1 (plan) is the railway's FOB 2, 6 m wide, CH(+)113.60; FOB-3 is FOB 1, 12 m wide, CH(-)201
    expect(toRail(-116, 170)[0]).toBeCloseTo(794.6, 5);
    expect(toRail(185, 90)[0]).toBeCloseTo(622, 5);
  });

  it('keeps the drawing the right way round: CSMT end left, station building up, PF 4 down', () => {
    expect(toRail(300, 250)[0]).toBeLessThan(toRail(-300, 250)[0]);
    expect(toRail(0, 300)[1]).toBeLessThan(toRail(0, 170)[1]);
    expect(toRail(0, 170)[1]).toBeLessThan(toRail(0, 90)[1]);
    // Each platform's items fall within its band as drawn
    for (const p of O.points.filter((q) => q.zone === 'PF23')) expect(p.at[1]).toBeGreaterThan(440);
    for (const p of O.points.filter((q) => q.zone === 'PF23')) expect(p.at[1]).toBeLessThan(476);
  });

  it('has every camera, pole, JB, joint and cable of the plan, inside the railway’s frame and clear of its legend', () => {
    expect(O.points).toHaveLength(PLAN.points.length);
    expect(O.points.reduce((a, p) => a + p.cams.length, 0)).toBe(PLAN.cameras.length);
    expect(O.points.filter((p) => p.pole)).toHaveLength(PLAN.totals.poles);
    expect(O.jbs).toHaveLength(PLAN.jbs.length);
    expect(O.joints).toHaveLength(OFC_JOINTS.length);
    expect(O.ofc).toHaveLength(PLAN.ofcRoutes.length);
    const frame = RAIL_PLAN.frame;
    const legend = [965, 550, 1176, 673]; // "LEGENDS OF PROPOSED STRUCTURES" block
    const items = [...O.points.map((p) => p.at), ...O.jbs.map((j) => j.at), ...O.joints.map((j) => j.at)];
    for (const q of items) {
      expect(inside(q, frame)).toBe(true);
      expect(inside(q, legend)).toBe(false);
    }
    for (const r of O.ofc) for (const path of r.paths) for (const q of path) expect(inside(q, frame)).toBe(true);
  });

  it('routes every Cat-6E run like the OFC: from its JB to its camera point, inside the frame', () => {
    expect(O.cat6.length).toBeGreaterThan(150);
    for (const c of O.cat6) {
      expect(c.path[0]).toEqual(c.from);
      expect(c.path[c.path.length - 1]).toEqual(c.to);
      expect(c.path.length).toBeGreaterThanOrEqual(2);
      for (const q of c.path) expect(inside(q, RAIL_PLAN.frame)).toBe(true);
    }
  });

  it('puts the holding-area cameras at the holding areas as the railway draws them', () => {
    for (const p of O.points.filter((q) => q.zone === 'HA1')) expect(inside(p.at, [560, 255, 625, 335])).toBe(true);
    for (const p of O.points.filter((q) => q.zone === 'HA2')) expect(inside(p.at, [525, 348, 590, 400])).toBe(true);
  });

  it('shows what is drawn (as Details → Region-wise Quantities) and the network items as per the LOA (as Details → Materials)', () => {
    const bom = buildBomItems(PLAN);
    const q = (schA) => bom.find((b) => b.schA === schA).drawn;
    expect(O.totals).toMatchObject({
      B: q('1'),
      D: q('2'),
      P: q('3'),
      F: q('31'),
      cameras: PLAN.cameras.length,
      points: PLAN.points.length,
      poles: q('13'),
      jbs: q('18'),
      cat6M: q('25'),
      ofcM: q('27'),
    });
    expect(O.totals.ofcSurveyM + O.totals.ofcEstimatedM).toBe(O.totals.ofcM);
    // As per the LOA: the Materials tab's drawn, reserve and quantity, row for row
    const row = (schA) => bom.find((b) => b.schA === schA);
    for (const [k, schA] of [['jbs', '18'], ['switches', '19'], ['lius', '21'], ['cat6M', '25'], ['ofcM', '27'], ['ductM', '29']]) {
      const r = row(schA);
      expect(O.totals.loa[k], k).toEqual({ drawn: r.drawn, reserve: r.reserve, qty: r.qty });
      expect(r.qty).toBe(r.drawn + r.reserve);
    }
    expect(O.totals.loa.jbs).toEqual({ drawn: 98, reserve: 183, qty: 281 });
    expect(O.totals.loa.cat6M).toEqual({ drawn: 9860, reserve: 13120, qty: 22980 });
    expect(O.totals.loa.ofcM).toEqual({ drawn: 8190, reserve: 4920, qty: 13110 });
    expect(O.regions.reduce((a, r) => a + r.counts.n, 0)).toBe(O.totals.cameras);
  });
});

import { describe, expect, it } from 'vitest';
import { addSurgeTrain, createScenario, defaultCapacity, levelOf, PRESETS, run, snapshot, stationAreas, updateParams } from './crowdScenario.js';

describe('crowd scenario (simulated)', () => {
  it('measures walkable areas from the plan and derives a capacity', () => {
    const areas = stationAreas();
    expect(areas.map((a) => a.id)).toEqual(['HALL', 'FOB', 'PF1', 'PF23', 'PF4']);
    for (const a of areas) expect(a.m2).toBeGreaterThan(500);
    expect(defaultCapacity(areas)).toBeGreaterThan(10000);
  });

  it('keeps people conserved: inside = already inside + entered − exited', () => {
    const s = run(createScenario(PRESETS.moderate), 3600);
    const v = snapshot(s);
    expect(Math.abs(v.inside - (s.initial + v.entered - v.exited))).toBeLessThanOrEqual(2);
    expect(v.trainsArrived).toBeGreaterThanOrEqual(9);
    expect(v.trainsDeparted).toBeGreaterThanOrEqual(v.trainsArrived - 1);
  });

  it('heavy crowd fills the station far more than light', () => {
    const light = snapshot(run(createScenario(PRESETS.light), 3600));
    const heavy = snapshot(run(createScenario(PRESETS.heavy), 3600));
    expect(heavy.inside).toBeGreaterThan(light.inside * 4);
    expect(light.level).toBe('normal');
  });

  it('holding entry stops people coming in at the gates', () => {
    const s = run(createScenario(PRESETS.moderate), 600);
    s.holdEntry = true;
    const before = s.entered;
    const arrived = s.trainsArrived;
    run(s, 120);
    // only train passengers add to "entered" while the gates are held
    const fromTrains = (s.trainsArrived - arrived) * s.params.alightPerTrain;
    expect(s.entered - before).toBeCloseTo(fromTrains, 0);
  });

  it('a crowded extra train is forecast and raises the platform level', () => {
    const s = run(createScenario({ ...PRESETS.heavy, capacity: 20000 }), 600);
    addSurgeTrain(s, 'PF1');
    const v = snapshot(s);
    expect(v.next.extra || s.trains.some((t) => t.extra)).toBe(true);
    run(s, 300);
    const after = snapshot(s);
    expect(after.areas.find((a) => a.id === 'PF1').pct).toBeGreaterThan(0);
    expect(after.advice.length).toBeGreaterThan(0);
  });

  it('changing trains per hour reschedules future trains', () => {
    const s = createScenario(PRESETS.light);
    run(s, 60);
    updateParams(s, { trainsPerHour: 20 });
    const future = s.trains.filter((t) => t.tArr > s.t && t.tArr < s.t + 3600);
    expect(future.length).toBeGreaterThanOrEqual(19);
  });

  it('grades levels by percentage of capacity', () => {
    expect([levelOf(10), levelOf(70), levelOf(90), levelOf(120)]).toEqual(['normal', 'busy', 'crowded', 'critical']);
  });
});

describe('entries, exits, focus and alerts', () => {
  it('splits gate counts by entry / exit and keeps totals consistent', async () => {
    const { GATES } = await import('../data/gates.js');
    const inSum = GATES.reduce((a, g) => a + g.inShare, 0);
    const outSum = GATES.reduce((a, g) => a + g.outShare, 0);
    expect(inSum).toBeCloseTo(1, 5);
    expect(outSum).toBeCloseTo(1, 5);
    const v = snapshot(run(createScenario(PRESETS.moderate), 1800));
    const gatesIn = v.entries.reduce((a, e) => a + e.count, 0);
    expect(Math.abs(gatesIn + v.offTrains - v.entered)).toBeLessThanOrEqual(GATES.length);
    const gatesOut = v.exits.reduce((a, e) => a + e.count, 0);
    expect(Math.abs(gatesOut + v.onTrains - v.exited)).toBeLessThanOrEqual(GATES.length);
  });

  it('a focused heavy crowd loads the chosen platform, not the others', () => {
    const v = snapshot(run(createScenario({ ...PRESETS.heavy, focus: ['PF1'] }), 1800));
    const pct = Object.fromEntries(v.areas.map((a) => [a.id, a.pct]));
    expect(pct.PF1).toBeGreaterThan(pct.PF4 * 2);
    expect(pct.PF1).toBeGreaterThan(pct.PF23 * 2);
  });

  it('raises crush / stampede alerts in a heavy crowd and none in a light one', () => {
    const heavy = snapshot(run(createScenario(PRESETS.heavy), 1800));
    expect(heavy.alerts.some((a) => a.level === 'critical')).toBe(true);
    expect(heavy.alerts[0].clock).toMatch(/^\d\d:\d\d$/);
    const light = snapshot(run(createScenario(PRESETS.light), 1800));
    expect(light.alerts.filter((a) => a.level === 'critical' || a.level === 'crowded')).toHaveLength(0);
  });
});

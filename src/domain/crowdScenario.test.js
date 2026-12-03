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
    const off = s.offTrains;
    run(s, 120);
    // only train passengers add to "entered" while the gates are held
    expect(s.entered - before).toBeCloseTo(s.offTrains - off, 0);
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

describe('trains', () => {
  it('a Kumbh-peak hour is mostly Kumbh Mela specials, a normal day has none', () => {
    const heavy = run(createScenario(PRESETS.heavy), 60).trains;
    const light = run(createScenario(PRESETS.light), 60).trains;
    expect(heavy.filter((t) => t.kind === 'KMS').length / heavy.length).toBeGreaterThan(0.4);
    expect(light.some((t) => t.kind === 'KMS')).toBe(false);
    for (const t of heavy) {
      expect(t.onboard).toBeGreaterThanOrEqual(t.alight);
      expect(t.code).toMatch(/^[A-Z]+-\d\d$/);
    }
  });
});

describe('real-life use cases', () => {
  it('a late train leaves its platform waiting, then arrives', () => {
    const s = createScenario({ ...PRESETS.moderate, events: { delay: 'PF4' } });
    run(s, 2400);
    const v = snapshot(s);
    const pf4 = v.areas.find((a) => a.id === 'PF4');
    expect(s.trains.filter((t) => t.platform === 'PF4' && t.done)).toHaveLength(0);
    expect(pf4.pct).toBeGreaterThan(v.areas.find((a) => a.id === 'PF1').pct);
    run(s, 600);
    expect(s.trains.some((t) => t.delayed && t.done)).toBe(true);
  });

  it('two trains together and crowd control raise and handle alerts', () => {
    const s = run(createScenario({ ...PRESETS.heavy, events: { bunch: true, autoHold: true } }), 1500);
    const v = snapshot(s);
    expect(v.alerts.some((a) => a.type === 'Two trains together')).toBe(true);
    expect(v.alerts.some((a) => a.type === 'Entry held')).toBe(true);
  });

  it('every stampede forecast ends with a yes / no outcome once its train has come', () => {
    const s = run(createScenario(PRESETS.heavy), 3000);
    const v = snapshot(s);
    const forecasts = v.alerts.filter((a) => a.type === 'Stampede risk');
    expect(forecasts.length).toBeGreaterThan(0);
    // forecasts are made at most 5 minutes before the train
    for (const a of forecasts.filter((q) => q.t < s.t - 600)) expect(['yes', 'no']).toContain(a.crossed);
    for (const a of v.alerts) expect(a.location).toBeTruthy();
  });

  it('never produces NaN in counts or trains', () => {
    const v = snapshot(run(createScenario({ ...PRESETS.moderate, events: { delay: 'PF1', bunch: true, fobClosed: true } }), 3600));
    const nums = [v.entered, v.exited, v.inside, ...v.trainList.flatMap((t) => [t.onboard, t.off, t.on]), ...v.areas.map((a) => a.pct)];
    for (const n of nums) expect(Number.isFinite(n)).toBe(true);
  });
});

describe('trains arriving and departing', () => {
  it('honours separate arriving and departing counts per hour', () => {
    const s = createScenario({ ...PRESETS.heavy, trainsArrive: 12, trainsDepart: 4 });
    run(s, 3600);
    const hour = s.trains.filter((t) => t.tArr > 3600 && t.tArr <= 7200);
    expect(hour.filter((t) => t.brings)).toHaveLength(12);
    expect(hour.filter((t) => t.takes)).toHaveLength(4);
    for (const t of hour.filter((q) => !q.brings)) expect(t.alight).toBe(0);
  });
});

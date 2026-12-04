import { describe, expect, it } from 'vitest';
import { addSurgeTrain, createScenario, defaultCapacity, HOLDING, levelOf, PRESETS, run, setHolding, snapshot, stationAreas, updateParams, WATCH } from './crowdScenario.js';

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

describe('time spent, flow and sudden rises (tender Ch. IV items 3 and 4)', () => {
  it('gives the time spent in each area and waiting times on the platforms', () => {
    const v = snapshot(run(createScenario(PRESETS.moderate), 3600));
    for (const a of v.areas) {
      expect(a.avgMin).not.toBeNull();
      expect(Number.isFinite(a.avgMin)).toBe(true);
    }
    const pf = v.areas.filter((a) => a.id.startsWith('PF'));
    for (const a of pf) expect(a.longestMin).toBeGreaterThanOrEqual(a.avgMin);
    // halls and bridges are walked through in minutes
    expect(v.areas.find((a) => a.id === 'FOB').avgMin).toBeLessThan(WATCH.slowMin.FOB);
  });

  it('a late train raises a long-wait alert on its platform', () => {
    const v = snapshot(run(createScenario({ ...PRESETS.moderate, events: { delay: 'PF4' } }), 2700));
    expect(v.alerts.some((a) => a.type === 'Long wait' && a.location === 'Platform 4')).toBe(true);
  });

  it('measures people per minute at the gates and both ways on the bridges', () => {
    const v = snapshot(run(createScenario(PRESETS.moderate), 1800));
    // everyone coming in passes a gate: the gate rates add up to the entry rate
    expect(v.flow.inPerMin).toBeGreaterThan(PRESETS.moderate.entryPerMin * 0.9);
    expect(v.flow.inPerMin).toBeLessThan(PRESETS.moderate.entryPerMin * 1.1);
    expect(v.flow.bridges.toPlatforms).toBeGreaterThan(0);
    expect(v.flow.bridges.capPerMin).toBeGreaterThan(v.flow.bridges.toPlatforms);
    expect(v.flow.gates.filter((g) => g.use === 'out').every((g) => g.inPerMin === 0)).toBe(true);
  });

  it('flags two-way crowding on the bridges at the Kumbh peak, not on a normal day', () => {
    const heavy = snapshot(run(createScenario(PRESETS.heavy), 3600));
    expect(heavy.alerts.some((a) => a.type === 'Two-way crowding')).toBe(true);
    const light = snapshot(run(createScenario(PRESETS.light), 3600));
    expect(light.alerts.some((a) => a.type === 'Two-way crowding')).toBe(false);
    expect(light.flow.bridges.twoWay).toBe(false);
  });

  it('flags a sudden rise when a packed extra train arrives, and nothing on a light day', () => {
    const s = run(createScenario(PRESETS.moderate), 900);
    addSurgeTrain(s, 'PF1');
    run(s, 600);
    expect(snapshot(s).alerts.some((a) => a.type === 'Sudden rise')).toBe(true);
    const light = snapshot(run(createScenario(PRESETS.light), 7200));
    expect(light.alerts.filter((a) => a.type === 'Sudden rise' || a.type === 'Long wait')).toHaveLength(0);
  });

  it('records the busiest moment of the station and each area', () => {
    const v = snapshot(run(createScenario(PRESETS.heavy), 1800));
    expect(v.peak.pct).toBeGreaterThanOrEqual(v.pct);
    for (const a of v.areas) expect(a.peak.pct).toBeGreaterThanOrEqual(a.pct);
  });
});

describe('holding areas (tender Ch. IV item 1: holding-area mobilisation)', () => {
  it('holds people arriving outside the station, then lets them through in batches', () => {
    expect(HOLDING).not.toBeNull();
    const s = run(createScenario(PRESETS.heavy), 300);
    expect(snapshot(s).holding.mode).toBe('off');
    setHolding(s, 'hold');
    const enteredBefore = s.entered;
    const offBefore = s.offTrains;
    run(s, 300);
    let v = snapshot(s);
    expect(v.holding.mode).toBe('hold');
    expect(v.holding.people).toBeGreaterThan(PRESETS.heavy.entryPerMin * 4);
    // while held, only train passengers come into the station
    expect(s.entered - enteredBefore).toBeCloseTo(s.offTrains - offBefore, 0);
    expect(v.alerts.some((a) => a.type === 'Holding areas in use')).toBe(true);

    setHolding(s, 'release');
    v = snapshot(s);
    expect(v.holding.mode).toBe('release');
    expect(v.holding.clearMin).toBeGreaterThan(0);
    run(s, 1800);
    v = snapshot(s);
    expect(v.holding.mode).toBe('off');
    expect(v.holding.people).toBe(0);
    expect(v.alerts.some((a) => a.type === 'Holding areas empty')).toBe(true);
    // people stay conserved: those held were not inside, those let through were counted in
    expect(Math.abs(v.inside - (s.initial + v.entered - v.exited))).toBeLessThanOrEqual(2);
  });

  it('warns when the holding areas are full', () => {
    const s = createScenario(PRESETS.heavy);
    setHolding(s, 'hold');
    run(s, 1800);
    const v = snapshot(s);
    expect(v.holding.pct).toBeGreaterThanOrEqual(98);
    expect(v.alerts.some((a) => a.type === 'Holding areas full')).toBe(true);
  });

  it('suggests using the holding areas when the station is crowded', () => {
    const v = snapshot(run(createScenario(PRESETS.heavy), 1800));
    expect(v.advice.some((a) => /holding areas/i.test(a))).toBe(true);
  });
});

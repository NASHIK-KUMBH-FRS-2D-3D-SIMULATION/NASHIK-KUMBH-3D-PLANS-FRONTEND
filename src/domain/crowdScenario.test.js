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

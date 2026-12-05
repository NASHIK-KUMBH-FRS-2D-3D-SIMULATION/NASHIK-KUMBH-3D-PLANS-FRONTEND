import { describe, expect, it } from 'vitest';
import { createScenario, PRESETS, reportIncident, run, snapshot, startEvacuation } from './crowdScenario.js';
import { summarize } from './stationSummary.js';

describe('station summary (all stations at a glance, tender Ch. IV item 2)', () => {
  it('sums up a station in a few figures', () => {
    const s = run(createScenario(PRESETS.heavy), 1800);
    const v = snapshot(s);
    const sum = summarize(v);
    expect(sum).toMatchObject({ clock: v.clock, inside: v.inside, pct: v.pct, level: v.level, inPerMin: v.flow.inPerMin, outPerMin: v.flow.outPerMin });
    expect(sum.stationLevel).toMatch(/normal|busy|crowded|critical/);
    expect(sum.platforms.length).toBe(3);
    expect(sum.latest.length).toBeLessThanOrEqual(3);
    expect(sum.critical).toBeGreaterThan(0);
    expect(summarize(null)).toBeNull();
  });

  it('carries faults, evacuations and the first piece of advice', () => {
    const s = run(createScenario(PRESETS.moderate), 600);
    reportIncident(s, 'FOB2', 'blockage');
    startEvacuation(s, 'PF4');
    const sum = summarize(snapshot(s));
    expect(sum.incidents).toBe(1);
    expect(sum.evac).toMatchObject({ name: 'Platform 4', cleared: false });
    expect(sum.advice).toMatch(/^Evacuating Platform 4/);
  });
});

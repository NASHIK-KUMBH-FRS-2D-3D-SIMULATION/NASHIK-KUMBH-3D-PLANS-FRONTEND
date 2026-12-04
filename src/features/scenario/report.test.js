import { describe, expect, it } from 'vitest';
import { createScenario, PRESETS, run, snapshot } from '../../domain/crowdScenario.js';
import { reportHtml } from './report.js';

describe('crowd report', () => {
  it('prints the situation, every area, the alerts and the advice', () => {
    const v = snapshot(run(createScenario(PRESETS.heavy), 1800));
    const html = reportHtml(v, new Date(2026, 11, 4, 10, 0));
    expect(html).toMatch(/^<!doctype html>/);
    expect(html).toContain('Crowd report');
    expect(html).toContain('Heavy');
    for (const a of v.areas) expect(html).toContain(a.name.replace(/&/g, '&amp;'));
    expect(html).toContain('Holding areas (outside the station)');
    expect(html).toContain(v.alerts[0].type);
    expect(html).toContain(v.advice[0].replace(/&/g, '&amp;'));
    expect(html).toContain('SIMULATED');
  });

  it('escapes text', () => {
    const v = snapshot(run(createScenario(PRESETS.light), 600));
    v.advice = ['<script>x</script>'];
    expect(reportHtml(v)).not.toContain('<script>x</script>');
  });
});

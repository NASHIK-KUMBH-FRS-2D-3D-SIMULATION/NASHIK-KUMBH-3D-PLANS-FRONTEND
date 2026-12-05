import { describe, expect, it, vi } from 'vitest';
import { createScenario, PRESETS, run, snapshot } from '../../domain/crowdScenario.js';
import { printReport, reportHtml } from './report.js';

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

describe('printing the report', () => {
  it('opens the print window straight away from a hidden frame, then tidies up', async () => {
    vi.useFakeTimers();
    const v = snapshot(run(createScenario(PRESETS.moderate), 600));
    const print = vi.fn();
    const add = HTMLElement.prototype.appendChild;
    // Stub the frame's print (jsdom has none) as the frame is added
    const spy = vi.spyOn(document.body, 'appendChild').mockImplementation(function (el) {
      const r = add.call(this, el);
      if (el.tagName === 'IFRAME') el.contentWindow.print = print;
      return r;
    });
    printReport(v);
    const frame = document.querySelector('iframe[title="Crowd report"]');
    expect(frame).not.toBeNull();
    expect(frame.style.visibility).toBe('hidden');
    expect(frame.contentWindow.document.title).toMatch(/Crowd report/);
    // the logo may still be loading: let it finish
    const img = frame.contentWindow.document.querySelector('img');
    img?.onload?.();
    vi.advanceTimersByTime(100);
    expect(print).toHaveBeenCalledTimes(1);
    frame.contentWindow.dispatchEvent(new Event('afterprint'));
    vi.advanceTimersByTime(600);
    expect(document.querySelector('iframe[title="Crowd report"]')).toBeNull();
    spy.mockRestore();
    vi.useRealTimers();
  });
});

import { describe, expect, it } from 'vitest';
import { runEngineeringChecks } from './engineeringChecks.js';

describe('engineering clearance checks (IRSOD BG 2022 / IRWM Jan 2026)', () => {
  const checks = runEngineeringChecks();

  it('cites a source and gives model and required values for every check', () => {
    for (const c of checks) {
      expect(c.source).toMatch(/IRSOD|IRWM/);
      expect(c.model).not.toBe('');
      expect(c.requirement).not.toBe('');
    }
  });

  it('passes every clause except the reported master-plan conflict', () => {
    const conflicts = checks.filter((c) => c.status === 'CONFLICT').map((c) => c.id);
    // Known and reported (docs/ENGINEERING_UPGRADE_PLAN.md §4): the plan's across-track scale puts
    // the coping 4.8 m from the track centre. Platform level was set to 0.84 m on 03 Dec 2026.
    expect(conflicts).toEqual(['PLATFORM_COPING']);
  });

  it('keeps the FOB clear of the 25 kV contact wire and above the light-structure limit', () => {
    const byId = Object.fromEntries(checks.map((c) => [c.id, c]));
    expect(byId.FOB_HEADROOM.status).toBe('PASS');
    expect(byId.CONTACT_UNDER_FOB.status).toBe('PASS');
    expect(byId.CONTACT_WIRE.status).toBe('PASS');
  });
});

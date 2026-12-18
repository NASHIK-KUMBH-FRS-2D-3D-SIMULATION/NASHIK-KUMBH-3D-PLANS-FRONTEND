import { describe, expect, it } from 'vitest';
import { DEPT_SHEET } from '../data/survey.js';
import { PLAN } from './plan.js';

describe('budget and survey domain', () => {
  it('draws the department sheet exactly: 197 bullet + 30 PTZ + 18 dome + 24 4K = 269 (17-12-2026)', () => {
    const dept = (src) => PLAN.totals.bySource[src];
    expect(dept('S')).toEqual({ B: 197, D: 18, P: 30, F: 0, hd: 245, n: 245 });
    expect(dept('F')).toEqual({ B: 0, D: 0, P: 0, F: 24, hd: 0, n: 24 });
    expect(dept('S').n + dept('F').n).toBe(DEPT_SHEET.summary.n);
  });

  it('adds 44 SNR additional cameras, 313 in all — never above the agreed maximum', () => {
    expect(PLAN.totals.bySource.A).toEqual({ B: 26, D: 14, P: 4, F: 0, hd: 44, n: 44 });
    expect(PLAN.totals.all).toEqual({ B: 223, D: 32, P: 34, F: 24, hd: 289, n: 313 });
    expect(PLAN.totals.all.n).toBeLessThanOrEqual(DEPT_SHEET.max);
    expect(PLAN.totals.inBudget).toBe(true);
    expect(PLAN.totals.surveyTotals).toEqual({ B: 223, D: 32, P: 34, n: 289 });
  });

  it('matches every line of the department sheet, word for word and camera for camera', () => {
    const want = {
      S01: ['PF No.1 – Bullet Cam facing Coaches 14 No.', { B: 14 }],
      S02: ['PF No.1 – Bullet Cam covering Passage 12 No.', { B: 12 }],
      S03: ['PF No.2 – Bullet Cam facing Coaches 14 No.', { B: 14 }],
      S04: ['PF No.2 & 3 – Bullet Cam covering Passage 12 No.', { B: 12 }],
      S05: ['PF No.3 – Bullet Cam facing Coaches 14 No.', { B: 14 }],
      S06: ['PF No.4 – Bullet Cam facing Coaches 14 No.', { B: 14 }],
      S07: ['PF No.1 – Bullet Cam covering Passage 12 No.', { B: 12 }],
      S08: ['FOBs – Bullet Cam – 4 Nos on each FOB 3 × 4 = 12 Nos', { B: 12 }],
      S09: ['FOBs – Bullet Cam – facing Ramp / Stairs 3 × 3 = 9 Nos', { B: 9 }],
      F01: ['FOBs – 4K Cam – Facing Ramp / Stairs 4 × 1 = 4 Nos', { F: 4 }],
      S11: ['Lifts Ground Floor All PF Bullet Cam = 6 Nos', { B: 6 }],
      S12: ['Escalators Bullet Cam – 05 Nos', { B: 5 }],
      S13: ['Holding Areas Bullet Cam 4 × 2 = 8 Nos', { B: 8 }],
      S14: ['Holding Area – Dome Cam 4 × 2 = 8 Nos', { D: 8 }],
      S15: ['All Circulating Areas – PTZ Cam – 07 Nos.', { P: 7 }],
      S16: ['All Circulating Area Bullet Cam – 10 Nos.', { B: 10 }],
      S17: ['PF No.1 UTS, Parcel, CSCI Office Passage Bullet Cam – 04 Nos', { B: 4 }],
      S18: ['PF No.1 & 4 Both ends PTZ – 04 Nos', { P: 4 }],
      S19: ['ORH – Bullet Cam – 03 Nos', { B: 3 }],
      S20: ['PF No.1 CSMT End IOW / PWI / Off / GS area Bullet Cam – 08 Nos', { B: 8 }],
      S21: ['HU / Kumbh Office / G+3 Bldg area Bullet Cam – 06 Nos', { B: 6 }],
      S22: ['UP & DN Entire Yard Area PTZ – 04 Nos', { P: 4 }],
      S23: ['UP & DN Entire Yard Area Bullet Cam – 8 Nos', { B: 8 }],
      S24: ['Stabling Lines (4 Lines) PTZ – 10 Nos', { P: 10 }],
      S25: ['Stabling Lines (4 Lines) – Bullet Cam – 16 Nos.', { B: 16 }],
      F02: ['Entrance Locations 4K Cam – 10 Nos', { F: 10 }],
      S27: ['As per site situation / Miscellaneous Bullet Cam – 10 Nos.', { B: 10 }],
      S28: ['As per site situation / Miscellaneous PTZ Cam – 5 Nos', { P: 5 }],
      S29: ['As per site situation / Miscellaneous Dome Cam – 10 Nos', { D: 10 }],
      F03: ['As per site situation / Miscellaneous 4K Cam – 10 Nos', { F: 10 }],
    };
    const dept = PLAN.surveyLines.filter((l) => l.src !== 'A').sort((a, b) => a.sl - b.sl);
    expect(dept.map((l) => l.id)).toEqual(Object.keys(want));
    for (const l of dept) {
      expect(l.text).toBe(want[l.id][0]);
      const got = PLAN.lineChecks.find((c) => c.id === l.id).got;
      const drawn = Object.fromEntries(Object.entries(got).filter(([, n]) => n));
      expect(drawn, l.id).toEqual(want[l.id][1]);
    }
  });

  it('verifies all 41 lines (30 department + 11 SNR additional) have drawn counts equal to plan counts', () => {
    expect(PLAN.surveyLines).toHaveLength(41);
    expect(PLAN.lineChecks).toHaveLength(41);
    expect(PLAN.totals.surveyCheckOk).toBe(true);
    for (const check of PLAN.lineChecks) {
      expect(check.ok).toBe(true);
    }
  });
});

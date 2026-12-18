import { describe, expect, it } from 'vitest';
import {
  buildBomItems,
  buildCameraCsv,
  buildCameraScheduleRows,
  JB_PARTS,
  sumRegionRows,
  SURVEY_NOTE,
} from './bom.js';
import { PLAN } from './plan.js';

describe('bom domain', () => {
  it('matches all Bill of Materials quantities and region-wise totals', () => {
    const bom = buildBomItems(PLAN);
    const bySchA = Object.fromEntries(bom.map((r) => [r.schA, r.qty]));
    const regTotals = sumRegionRows(PLAN.regionRows);

    expect(bySchA['1']).toBe(223);
    expect(bySchA['2']).toBe(32);
    expect(bySchA['3']).toBe(34);
    expect(bySchA['31']).toBe(24);
    expect(bySchA['32']).toBe(24);
    expect(bySchA['33']).toBe(3);
    expect(bySchA['13']).toBe(63);
    expect(bySchA['18']).toBe(98);
    expect(bySchA['19']).toBe(98);
    expect(bySchA['21']).toBe(98);
    expect(bySchA['23']).toBe(98);
    expect(bySchA['22']).toBe(1176);
    expect(bySchA['24']).toBe(1176);
    expect(bySchA['25']).toBe(9860); // department layout (17-12-2026): was 14,000
    expect(bySchA['26']).toBe(9860);
    expect(bySchA['27']).toBe(8190);
    expect(bySchA['29']).toBe(8190);

    expect(regTotals.B).toBe(bySchA['1']);
    expect(regTotals.D).toBe(bySchA['2']);
    expect(regTotals.P).toBe(bySchA['3']);
    expect(regTotals.F).toBe(bySchA['31']);
    expect(regTotals.n).toBe(313);
    expect(regTotals.poles).toBe(bySchA['13']);
    expect(regTotals.jb).toBe(bySchA['18']);
    expect(regTotals.ofc).toBe(bySchA['27']);
    expect(regTotals.cat6).toBe(bySchA['25']);
  });

  it('provides JB parts, the caution note, and 314-row CSV schedule', () => {
    expect(JB_PARTS).toHaveLength(4);
    expect(SURVEY_NOTE.title).toBe('Caution:');
    expect(SURVEY_NOTE.text).toMatch(/may change once execution starts/i);
    expect(SURVEY_NOTE.text).not.toMatch(/\d{2}-\d{2}-\d{4}/);

    const rows = buildCameraScheduleRows(PLAN);
    expect(rows).toHaveLength(314); // 1 header + 313 cameras
    const csv = buildCameraCsv(PLAN);
    expect(csv.split('\n')).toHaveLength(314);
  });
});

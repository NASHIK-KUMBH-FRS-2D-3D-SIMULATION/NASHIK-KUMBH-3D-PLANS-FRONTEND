import { afterEach, describe, expect, it, vi } from 'vitest';

/** One station's materials, from its own plan (each station's data is chosen when its modules load). */
async function bomOf(id) {
  vi.resetModules();
  globalThis.NK_STATION = id;
  const { PLAN } = await import('./plan.js');
  const { buildBomItems } = await import('./bom.js');
  return buildBomItems(PLAN);
}

afterEach(() => {
  delete globalThis.NK_STATION;
  vi.resetModules();
});

describe('all-stations material breakdown', () => {
  it('puts every station in a column, line order, and adds up the grand total', async () => {
    const ids = ['kasbe', 'kherwadi', 'odha', 'nashik', 'devlali'];
    const by = {};
    for (const id of ids) by[id] = await bomOf(id);
    vi.resetModules();
    delete globalThis.NK_STATION;
    const { mergeStationBoms, buildAllStationsCsv, LINE_ORDER } = await import('./allStations.js');
    expect(LINE_ORDER.map((s) => s.id)).toEqual(ids);
    const table = mergeStationBoms(by);
    expect(table.ids).toEqual(ids);
    expect(table.rows).toHaveLength(by.nashik.length);
    for (const [i, r] of table.rows.entries()) {
      for (const id of ids) expect(r.qty[id], `${id} ${r.item}`).toBe(by[id][i].qty);
      expect(r.total).toBe(ids.reduce((s, id) => s + by[id][i].qty, 0));
    }

    // Against the LOA (all five stations): the cameras exactly, everything else within it
    const { LOA_QTY, LOA_EXACT, loaDifference } = await import('./loaSchedule.js');
    for (const r of table.rows) {
      const loa = LOA_QTY[r.schA];
      expect(loa, `Sch-A ${r.schA} ${r.item}`).toBeDefined();
      if (LOA_EXACT.has(r.schA)) expect(r.total, `Sch-A ${r.schA} ${r.item}`).toBe(loa);
      else expect(r.total, `Sch-A ${r.schA} ${r.item}`).toBeLessThanOrEqual(loa);
      // Difference column: LOA − plan, 0 for the cameras
      const d = loaDifference(r.schA, r.total);
      expect(d).toBe(loa - r.total);
      if (LOA_EXACT.has(r.schA)) expect(d).toBe(0);
    }

    const csv = buildAllStationsCsv(table).trim().split('\n');
    expect(csv[0]).toBe('Sl.,Material,LOA Sch-A item,Unit,Kasbe Sukene,Kherwadi,Odha,Nasik Road,Devlali,Grand total,LOA quantity (all five stations),Difference (LOA - plan)');
    expect(csv).toHaveLength(1 + table.rows.length);

    const { buildSummarySheetHtml } = await import('../features/details/summarySheet.js');
    const html = buildSummarySheetHtml(table, { date: new Date('2026-12-09') });
    expect(html).toContain('@page { size: A4 landscape');
    expect(html).toContain('Sheet 1 of 1');
    // Every grand total on the sheet, and every row
    for (const r of table.rows) expect(html).toContain(r.total.toLocaleString('en-IN'));
    // one header row, one row per material, the camera total; the caution note, and no survey dates
    expect((html.match(/<tr>/g) ?? []).length + (html.match(/<tr class="sum">/g) ?? []).length).toBe(1 + table.rows.length + 1);
    expect(html).toContain('may change once execution starts');
    expect(html).not.toMatch(/survey of \d|09-12-2026 \(|rev\. 04/);
  }, 60000);

  it('refuses to merge lists that do not line up', async () => {
    const { mergeStationBoms } = await import('./allStations.js');
    const a = [{ sl: 1, item: 'Bullet', schA: '1', unit: 'Nos', qty: 2 }];
    const b = [{ sl: 1, item: 'Dome', schA: '2', unit: 'Nos', qty: 3 }];
    expect(() => mergeStationBoms({ kasbe: a, odha: b })).toThrow(/differ/);
  });

  it('gets the other stations from the loader it is given, and this station from its own plan', async () => {
    const { loadAllStationBoms } = await import('./allStations.js');
    const asked = [];
    const by = await loadAllStationBoms(async (id) => {
      asked.push(id);
      return [];
    });
    expect(Object.keys(by).sort()).toEqual(['devlali', 'kasbe', 'kherwadi', 'nashik', 'odha']);
    expect(asked).not.toContain('nashik');
    expect(by.nashik.length).toBeGreaterThan(10);
  });
});

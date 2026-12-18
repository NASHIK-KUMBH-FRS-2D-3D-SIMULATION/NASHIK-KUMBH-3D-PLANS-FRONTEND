import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RAIL_OVERLAY } from '../../domain/railOverlay.js';
import { PDFDocument } from '../../vendor/pdf-lib.esm.min.js';
import { exportRailPlanPdf, KINDS, pdfText, selectionOf, selectionTotals } from './exportPlan.js';

function stubDownload() {
  const bytes = readFileSync(resolve(process.cwd(), 'public/plans/railway/Nasik_Road_Line_Diagram.pdf'));
  vi.stubGlobal('fetch', async () => ({ ok: true, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) }));
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
}

describe('Export plan (PDF)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('makes six A3 pages — whole plan, CSMT end, centre, BSL end, summary, breakdown — for everything when nothing is highlighted', async () => {
    stubDownload();
    const out = await exportRailPlanPdf(RAIL_OVERLAY, []);
    const pdf = await PDFDocument.load(out.bytes);
    expect(pdf.getPageCount()).toBe(6);
    for (const p of pdf.getPages()) expect([Math.round(p.getWidth()), Math.round(p.getHeight())]).toEqual([1191, 842]);
    expect(out.sel.all).toBe(true);
    // Nothing highlighted: every legend item goes in — cameras of all four types, GI poles, JBs,
    // Cat-6E, OFC and OFC joints — whatever the on-screen layer switches are
    expect(out.sel.keys).toEqual(KINDS);
    const tiles = selectionTotals(RAIL_OVERLAY, out.sel);
    expect(tiles.map((t) => t.label)).toEqual(['Cameras', 'Camera points', 'GI poles', 'Junction boxes', 'Cat-6E cable', 'OFC', 'OFC joints']);
    // The summary shows the same single quantities as Details → Materials (as per the LOA / BOQ)
    const by = Object.fromEntries(tiles.map((t) => [t.label, t]));
    expect(by['Cameras'].value).toBe('313');
    expect(by['GI poles'].value).toBe('66');
    expect(by['Junction boxes'].value).toBe('281');
    expect(by['Cat-6E cable'].value).toBe('22,980 m');
    expect(by['OFC'].value).toBe('13,110 m');
    for (const t of tiles) expect(String(t.sub ?? '')).not.toMatch(/drawn|reserve/i);
    expect(pdf.getTitle()).toMatch(/all items/);
  }, 60000);

  it('exports only what the legend highlights', async () => {
    stubDownload();
    const out = await exportRailPlanPdf(RAIL_OVERLAY, ['P', 'ofc']);
    expect(out.pages).toBe(6);
    expect(out.sel).toEqual({ all: false, keys: ['P', 'ofc'] });
    const tiles = selectionTotals(RAIL_OVERLAY, out.sel);
    expect(tiles.map((t) => t.label)).toEqual(['PTZ cameras', 'Camera points', 'OFC']);
    expect(tiles[0].value).toBe(String(RAIL_OVERLAY.totals.P));
    expect(tiles[2].value).toBe(`${RAIL_OVERLAY.totals.loa.ofcM.qty.toLocaleString('en-IN')} m`);
  }, 60000);

  it('reads the selection in legend order', () => {
    expect(selectionOf([]).all).toBe(true);
    expect(selectionOf(['jb', 'B']).keys).toEqual(['B', 'jb']);
  });

  it('writes only what the PDF fonts can show', () => {
    expect(pdfText('CH(−)201 → PF-1 ≈ 90 m ⚠ x')).toBe('CH(-)201 -> PF-1 ~ 90 m x');
    expect(pdfText('2100 m² · FOB – 6 m')).toBe('2100 sq m · FOB – 6 m'); // the font has no superscript two (it printed as a blank)
  });
});

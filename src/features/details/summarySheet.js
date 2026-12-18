import { LOA_METADATA, LOA_QTY, loaDifference } from '../../domain/loaSchedule.js';
import { SURVEY_NOTE } from '../../domain/bom.js';
import { STATIONS } from '../../data/station.js';
import { BRAND } from '../../resources/brand.js';

/**
 * The all-stations material breakdown as one A4 landscape sheet: a self-contained HTML page (own
 * styles, nothing from the app) printed from a hidden frame, so the browser's "Save as PDF" gives a
 * clean single-page PDF.
 */

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const fmt = (n) => Number(n).toLocaleString('en-IN');
/** Rows that are cameras (Full HD bullet / dome / PTZ and 4K), for the "Total cameras" line. */
const CAMERA_SL = [1, 2, 3, 4];

/**
 * @param {ReturnType<import('../../domain/allStations.js').mergeStationBoms>} table
 * @param {{ logoUrl?: string, date?: Date }} [opt]
 */
export function buildSummarySheetHtml(table, opt = {}) {
  const st = (id) => STATIONS.find((s) => s.id === id);
  const date = (opt.date ?? new Date()).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '-');
  const cams = table.rows.filter((r) => CAMERA_SL.includes(r.sl));
  const camTotal = (id) => cams.reduce((s, r) => s + (id ? r.qty[id] : r.total), 0);
  const head = table.ids.map((id) => `<th class="n st"><b>${esc(st(id)?.en)}</b><span>${esc(st(id)?.code)}</span></th>`).join('');
  const body = table.rows
    .map(
      (r) =>
        `<tr><td class="sl">${r.sl}</td><td class="mat">${esc(r.item)}</td><td class="c">${esc(r.schA)}</td><td class="c">${esc(r.unit)}</td>${table.ids
          .map((id) => `<td class="n">${fmt(r.qty[id])}</td>`)
          .join('')}<td class="n gt">${fmt(r.total)}</td><td class="n loa">${LOA_QTY[r.schA] != null ? fmt(LOA_QTY[r.schA]) : '–'}</td><td class="n loa">${LOA_QTY[r.schA] != null ? fmt(loaDifference(r.schA, r.total)) : '–'}</td></tr>`
    )
    .join('');
  const sum = `<tr class="sum"><td></td><td class="mat">Total cameras (items 1–4: bullet, dome, PTZ, 4K)</td><td></td><td class="c">Nos</td>${table.ids
    .map((id) => `<td class="n">${fmt(camTotal(id))}</td>`)
    .join('')}<td class="n gt">${fmt(camTotal(null))}</td><td class="n loa">${fmt(cams.reduce((s, r) => s + (LOA_QTY[r.schA] ?? 0), 0))}</td><td class="n loa">${fmt(cams.reduce((s, r) => s + (loaDifference(r.schA, r.total) ?? 0), 0))}</td></tr>`;

  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<title>Station-wise Material Breakdown · ${esc(LOA_METADATA.tenderNo)}</title>
<style>
  @page { size: A4 landscape; margin: 9mm 10mm; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: #fff; }
  body { font-family: 'Plus Jakarta Sans', 'Segoe UI', Roboto, Arial, sans-serif; color: #0f172a; font-size: 8.2pt;
         -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .sheet { width: 277mm; height: 188mm; display: flex; flex-direction: column; overflow: hidden; }
  header { display: flex; align-items: center; gap: 12px; padding-bottom: 6px; border-bottom: 2px solid #2a3a92; }
  header img { height: 30px; width: auto; }
  header .t { flex: 1; }
  header h1 { margin: 0; font-size: 14pt; font-weight: 700; letter-spacing: 0.2px; }
  header p { margin: 1px 0 0; color: #475569; font-size: 8pt; }
  header .r { text-align: right; color: #475569; font-size: 8pt; line-height: 1.35; }
  header .r b { color: #0f172a; font-size: 9pt; }
  table { width: 100%; border-collapse: collapse; margin-top: 7px; table-layout: fixed; }
  th, td { border: 0.6pt solid #cbd5e1; padding: 2.6px 5px; vertical-align: middle; }
  thead th { background: #eef2fb; color: #1e293b; font-weight: 600; text-align: left; }
  th.st b { display: block; font-size: 8.8pt; }
  th.st span { display: block; color: #64748b; font-weight: 500; font-size: 7.4pt; }
  .n { text-align: right; font-variant-numeric: tabular-nums; }
  .c { text-align: center; }
  td.sl { text-align: center; color: #475569; }
  td.mat { line-height: 1.25; }
  th.gt, td.gt { background: #e6edff; font-weight: 700; }
  thead th.gt { background: #2a3a92; color: #fff; text-align: right; }
  tbody tr:nth-child(even) td:not(.gt) { background: #fafbfc; }
  tr.sum td { background: #eef2fb !important; font-weight: 700; border-top: 1.2pt solid #2a3a92; }
  tr.sum td.gt { background: #d6e0ff !important; }
  th.loa, td.loa { color: #334155; }
  footer { margin-top: auto; padding-top: 6px; border-top: 0.6pt solid #cbd5e1; color: #475569; font-size: 7.2pt; line-height: 1.4;
           display: flex; gap: 16px; }
  footer .l { flex: 1; }
  footer .l b { color: #b45309; }
  footer .r { text-align: right; white-space: nowrap; }
</style></head>
<body><div class="sheet">
  <header>
    ${opt.logoUrl ? `<img src="${esc(opt.logoUrl)}" alt="">` : ''}
    <div class="t">
      <h1>Station-wise Material Breakdown — CCTV, all five stations</h1>
      <p>CCTV surveillance · Nashik Simhastha Kumbh 2027 · ${esc(LOA_METADATA.division)} · Tender ${esc(LOA_METADATA.tenderNo)} (LOA ${esc(LOA_METADATA.loaDate)})</p>
    </div>
    <div class="r"><b>${esc(BRAND.company)}</b><br>${esc(BRAND.product)}<br>Generated ${esc(date)}</div>
  </header>
  <table>
    <colgroup><col style="width:7mm"><col style="width:118mm"><col style="width:12mm"><col style="width:10mm">${table.ids
      .map(() => `<col>`)
      .join('')}<col style="width:20mm"><col style="width:18mm"><col style="width:20mm"></colgroup>
    <thead>
      <tr><th class="c">Sl.</th><th>Material</th><th class="c">LOA Sch-A</th><th class="c">Unit</th>${head}<th class="n gt">Grand total</th><th class="n loa">LOA qty</th><th class="n loa">Difference<br>(LOA − plan)</th></tr>
    </thead>
    <tbody>${body}${sum}</tbody>
  </table>
  <footer>
    <div class="l"><b>${esc(SURVEY_NOTE.title)}</b> ${esc(SURVEY_NOTE.text)} Stations in line order, Manmad end → Mumbai end.</div>
    <div class="r">Kumbh Stations CCTV Digital Twin<br>Sheet 1 of 1</div>
  </footer>
</div></body></html>`;
}

/**
 * Print the sheet from a hidden frame (the browser's print dialog: choose "Save as PDF").
 * @param {string} html
 */
export function printSheet(html) {
  const f = document.createElement('iframe');
  f.setAttribute('aria-hidden', 'true');
  f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
  document.body.appendChild(f);
  const doc = f.contentDocument;
  doc.open();
  doc.write(html);
  doc.close();
  const go = () => {
    f.contentWindow.focus();
    f.contentWindow.print();
    setTimeout(() => f.remove(), 1000);
  };
  const img = doc.querySelector('img');
  if (img && !img.complete) {
    img.addEventListener('load', go, { once: true });
    img.addEventListener('error', go, { once: true });
  } else setTimeout(go, 50);
}

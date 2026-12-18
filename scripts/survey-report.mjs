/**
 * Updated survey report for Nashik Road (survey team comment of 04-12-2026), built from the live
 * plan data so the report and the 2D / 3D twin always agree.
 *
 *   node scripts/survey-report.mjs            → reports/…html and reports/…pdf (headless Chrome)
 *   node scripts/survey-report.mjs --html     → HTML only
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { FOBS } from '../src/data/fobs.js';
import { MAIN_LINES_Y, WORLD } from '../src/data/frame.js';
import { BLDS, PLATS, YARD_LINKS, YARD_TRACKS } from '../src/data/site.js';
import { buildBomItems } from '../src/domain/bom.js';
import { dirName } from '../src/domain/cameras.js';
import { buildLoaComparison } from '../src/domain/loaSchedule.js';
import { PLAN } from '../src/domain/plan.js';
import { BUDGET } from '../src/data/survey.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = join(ROOT, 'reports');
const NAME = 'Nashik_Road_CCTV_Survey_Update_04-12-2026';
const DATE = '04-12-2026';

/** Totals of the plan before this comment (survey plan of 01-12-2026, as last issued). */
const BEFORE = { B: 277, D: 37, P: 34, F: 45, hd: 348, n: 393, points: 251, jbs: 119, poles: 95, ofc: 7930, cat6: 13880, fobs: 5, budget: [347, 350] };
/** 4K lines added for this comment (points.js, line F14–F20). */
const NEW_4K_LINES = new Set(['F14', 'F15', 'F16', 'F17', 'F18', 'F19', 'F20']);

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const fmt = (n) => (typeof n === 'number' ? n.toLocaleString('en-IN') : (n ?? '—'));
const delta = (a, b) => {
  const d = b - a;
  if (!d) return '<span class="d0">no change</span>';
  return `<span class="${d > 0 ? 'dp' : 'dm'}">${d > 0 ? '+' : '−'}${fmt(Math.abs(d))}</span>`;
};
const counts = (o) =>
  Object.entries(o || {})
    .filter(([, v]) => v)
    .map(([k, v]) => `${v} ${{ B: 'bullet', D: 'dome', P: 'PTZ' }[k] ?? k}`)
    .join(' + ') || '—';

const T = PLAN.totals;
/** Survey lines taken out for this comment (the old FOB-1 / FOB-2), as opposed to earlier optimised lines. */
const isFobRemoved = (l) => /^Removed: survey team comment/.test(l.reason || '');
const NEW_4K = PLAN.points.filter((p) => NEW_4K_LINES.has(p.line)).reduce((s, p) => s + p.frs.length, 0);
const zoneName = (z) => PLAN.zoneById?.[z]?.name ?? PLAN.zones.find((q) => q.id === z)?.name ?? z;

/* ------------------------------------------------------------------ plan drawing (SVG) ---- */
function planSvg() {
  const [x0, y0, x1, y1] = WORLD;
  const pad = 10;
  const parts = [];
  // Region boxes
  for (const z of PLAN.zones) {
    const [a, b, c, d] = z.box;
    const stb = z.id === 'STB';
    parts.push(
      `<rect x="${a}" y="${b}" width="${c - a}" height="${d - b}" fill="${z.col}" fill-opacity="${stb ? 0.16 : 0.05}" stroke="${z.col}" stroke-opacity="${stb ? 0.9 : 0.35}" stroke-width="${stb ? 1.6 : 0.6}" ${stb ? '' : 'stroke-dasharray="4 3"'}/>`
    );
  }
  // Buildings and platforms
  for (const b of BLDS) parts.push(`<rect x="${b.x0}" y="${b.y0}" width="${b.x1 - b.x0}" height="${b.y1 - b.y0}" fill="#cbd5e1" stroke="#94a3b8" stroke-width="0.4"/>`);
  for (const p of PLATS) {
    parts.push(`<rect x="${p.x0}" y="${p.y0}" width="${p.x1 - p.x0}" height="${p.y1 - p.y0}" fill="#e2e8f0" stroke="#64748b" stroke-width="0.6"/>`);
    parts.push(`<text x="${(p.x0 + p.x1) / 2}" y="${(p.y0 + p.y1) / 2 + 3}" class="pl">${esc(p.lab)}</text>`);
  }
  // Tracks
  for (const y of MAIN_LINES_Y) parts.push(`<line x1="${x0}" y1="${y}" x2="${x1}" y2="${y}" class="trk"/>`);
  for (const t of YARD_TRACKS) parts.push(`<line x1="${t.x0}" y1="${t.y}" x2="${t.x1}" y2="${t.y}" class="${t.z === 'STB' ? 'trk stb' : 'trk'}"/>`);
  for (const l of YARD_LINKS) parts.push(`<polyline points="${l.pts.map((p) => p.join(',')).join(' ')}" class="${l.z === 'STB' ? 'trk stb' : 'trk'}"/>`);
  // FOBs (passenger FOBs: 3)
  for (const f of FOBS) {
    parts.push(`<rect x="${f.x - 4}" y="${f.top}" width="8" height="${f.bot - f.top}" fill="#7c3aed" fill-opacity="0.25" stroke="#7c3aed" stroke-width="0.8"/>`);
    parts.push(`<text x="${f.x}" y="${f.top - 3}" class="fob">${f.id.replace('FOB', 'FOB-')}</text>`);
  }
  // Removed FOB positions (old FOB-1 by the Godavari hall, old FOB-2 ramps + skywalk)
  for (const [x, n, anchor] of [
    [-238, 'old FOB-1 (removed)', 'end'],
    [-184, 'old FOB-2 (removed)', 'start'],
  ]) {
    parts.push(`<line x1="${x}" y1="70" x2="${x}" y2="272" stroke="#dc2626" stroke-width="0.8" stroke-dasharray="3 3"/>`);
    parts.push(`<text x="${x + (anchor === 'end' ? -2 : 2)}" y="279" class="rm" text-anchor="${anchor}">${n}</text>`);
  }
  // Camera points: Full HD small, 4K analytics larger; new 4K ringed
  for (const p of PLAN.points) {
    if (p.src === 'F') {
      const isNew = NEW_4K_LINES.has(p.line);
      parts.push(`<circle cx="${p.x}" cy="${p.y}" r="${isNew ? 3.6 : 3}" fill="#db2777" stroke="${isNew ? '#111827' : '#fff'}" stroke-width="${isNew ? 1.2 : 0.6}"/>`);
    } else {
      const col = p.ptz ? '#ea580c' : p.domes ? '#0891b2' : '#2563eb';
      parts.push(`<circle cx="${p.x}" cy="${p.y}" r="2" fill="${col}" stroke="#fff" stroke-width="0.4"/>`);
    }
  }
  // Region labels
  for (const z of PLAN.zones) {
    if (/^FOB/.test(z.id)) continue;
    const [a, b, c] = z.box;
    parts.push(`<text x="${(a + c) / 2}" y="${b - 2}" class="zl" fill="${z.col}">${esc(z.id === 'STB' ? 'STABLING LINES 1–4 (BHUSAWAL SIDE)' : z.id)}</text>`);
  }
  parts.push(`<text x="${x0 + 6}" y="${y0 + 14}" class="end">← MANMAD (north)</text>`);
  parts.push(`<text x="${x1 - 6}" y="${y0 + 14}" class="end" text-anchor="end">DEVLALI / MUMBAI (south) →</text>`);
  return `<svg viewBox="${x0 - pad} ${y0 - pad} ${x1 - x0 + 2 * pad} ${y1 - y0 + 2 * pad}" xmlns="http://www.w3.org/2000/svg" class="plan">
  <style>.trk{stroke:#475569;stroke-width:1;fill:none}.stb{stroke:#4d7c0f;stroke-width:1.8}.pl{font:600 7px sans-serif;fill:#475569;text-anchor:middle;letter-spacing:.15em}
  .fob{font:700 8px sans-serif;fill:#6d28d9;text-anchor:middle}.rm{font:700 7px sans-serif;fill:#dc2626}.zl{font:700 6.5px sans-serif;text-anchor:middle}.end{font:700 9px sans-serif;fill:#0f172a}</style>
  ${parts.join('\n  ')}
</svg>`;
}

/* ------------------------------------------------------------------ sections ---- */
const comments = [
  [
    '1',
    'Place 4K HD cameras (with features such as FRS, left object, crowded area etc.) at all important / entry, exit locations, stairs, FOBs, holding areas etc.',
    `The 4K UHD camera (LOA Sch-A 31) is now planned as a multi-analytics camera: face recognition (FRS), left / abandoned object and crowd density. ${NEW_4K} new 4K cameras added at the foot of every FOB staircase, escalator, lift and ramp on each platform, inside both holding areas, at the holding-area parking entry, the main concourse doorway onto PF-1 and the PF-4 reservation counter. 4K total: ${BEFORE.F} → ${T.all.F} (5-station LOA quantity 88).`,
  ],
  [
    '2',
    'Please consider Bhusawal side 4 Nos stabling lines also.',
    'Four stabling lines added on the PF-4 side at the Manmad (Bhusawal) end, entered by a ladder from the PF-4 line, with buffer stops near FOB-1. New region "Stabling lines (Bhusawal side)", survey line S58: 5 poles × 2 bullet + 2 PTZ (one at each end) = 12 cameras on 4 JBs, OFC route OF-20 from the FOB-1 riser along the PF-4 back road. Exact line positions to be confirmed at site.',
  ],
  [
    '3',
    'Please note Total FOBs for passengers will be 3 only.',
    'Three passenger FOBs are kept and renumbered from the Manmad end so the plan matches the map: FOB-1 (was FOB-3), FOB-2 (was FOB-4), FOB-3 (was FOB-5). The old FOB-1 (stairs by the Godavari hall) and old FOB-2 (ramps + skywalk) are removed with their cameras (survey lines S04–S08: −24 Full HD = 18 bullet + 6 dome, and their 4K points), their OFC routes (OF-08, OF-09) and entry gates. Passenger flows now use the three FOBs.',
  ],
  ['4', 'So please update and share updated survey report.', 'This report. The 2D plan, 3D twin, camera schedule, BOM and LOA comparison in the application are updated to match.'],
];

function totalsTable() {
  const rows = [
    ['Full HD bullet (Sch-A 1)', BEFORE.B, T.all.B],
    ['Full HD dome (Sch-A 2)', BEFORE.D, T.all.D],
    ['Full HD PTZ (Sch-A 3)', BEFORE.P, T.all.P],
    ['Full HD total', BEFORE.hd, T.all.hd],
    ['4K UHD analytics: FRS, left object, crowd (Sch-A 31)', BEFORE.F, T.all.F],
    ['All cameras', BEFORE.n, T.all.n],
    ['Camera locations (points)', BEFORE.points, PLAN.points.length],
    ['Junction boxes (Sch-A 18)', BEFORE.jbs, T.jbs],
    ['GI poles (Sch-A 13)', BEFORE.poles, T.poles],
    ['OFC, m (Sch-A 27)', BEFORE.ofc, T.ofc.total],
    ['Cat-6E, m (Sch-A 25)', BEFORE.cat6, T.cat6RegionSumM],
    ['Passenger FOBs', BEFORE.fobs, FOBS.length],
  ];
  return `<table><thead><tr><th>Item</th><th class="n">Before (01-12-2026)</th><th class="n">Now (${DATE})</th><th class="n">Change</th></tr></thead><tbody>
  ${rows.map(([k, a, b]) => `<tr><td>${k}</td><td class="n">${fmt(a)}</td><td class="n"><b>${fmt(b)}</b></td><td class="n">${delta(a, b)}</td></tr>`).join('')}
  </tbody></table>
  <p class="note">Full HD budget for Nashik Road: ${BUDGET[0]}–${BUDGET[1]} (was ${BEFORE.budget[0]}–${BEFORE.budget[1]}; −24 for the old FOB-1 / FOB-2, +12 for the stabling lines). Plan: ${T.all.hd} Full HD — <b>${T.inBudget ? 'within budget' : 'OUTSIDE budget'}</b>. Survey line check: <b>${T.surveyCheckOk ? 'all lines match' : 'mismatch'}</b>.</p>`;
}

function fourKTable() {
  const pts = PLAN.points.filter((p) => p.src === 'F');
  let i = 0;
  const rows = pts.flatMap((p) =>
    p.cameras.map((c) => {
      i++;
      const isNew = NEW_4K_LINES.has(p.line);
      return `<tr${isNew ? ' class="new"' : ''}><td class="n">${i}</td><td class="mono">${esc(c.id)}</td><td>${esc(p.label.replace(' (4K analytics)', ''))}</td><td>${esc(zoneName(p.zone))}</td><td>${esc(dirName(c.dir))}</td><td>${esc(p.mount)}</td><td>${isNew ? '<b>New</b>' : 'Existing'}</td></tr>`;
    })
  );
  return `<table class="sm"><thead><tr><th class="n">#</th><th>Camera ID</th><th>Location</th><th>Region</th><th>Looks</th><th>Mounting</th><th>Status</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
}

function stabTable() {
  const pts = PLAN.points.filter((p) => p.zone === 'STB');
  return `<table class="sm"><thead><tr><th>Location</th><th>Cameras</th><th>Camera IDs</th><th>JB</th></tr></thead><tbody>
  ${pts.map((p) => `<tr><td>${esc(p.label)}</td><td>${counts({ B: p.bullets.length, D: p.domes, P: p.ptz })}</td><td class="mono">${p.cameras.map((c) => esc(c.id)).join(', ')}</td><td class="mono">${esc(p.jbId)}</td></tr>`).join('')}
  </tbody></table>`;
}

function removedTable() {
  const rm = PLAN.surveyLines.filter(isFobRemoved);
  return `<table class="sm"><thead><tr><th>Line</th><th>Survey item</th><th>Survey cameras</th><th>Now</th></tr></thead><tbody>
  ${rm.map((l) => `<tr><td class="mono">${l.id}</td><td>${esc(l.text)}</td><td>${counts(l.survey)}</td><td>Removed — 3 passenger FOBs only</td></tr>`).join('')}
  </tbody></table>`;
}

function regionTable() {
  const r = PLAN.regionRows;
  const sum = (k) => r.reduce((s, x) => s + (x[k] || 0), 0);
  return `<table class="sm"><thead><tr><th>Region</th><th class="n">Bullet</th><th class="n">Dome</th><th class="n">PTZ</th><th class="n">4K analytics</th><th class="n">Total</th><th class="n">Poles</th><th class="n">JB</th><th class="n">OFC m</th><th class="n">Cat-6E m</th></tr></thead><tbody>
  ${r.map((x) => `<tr${x.zone.id === 'STB' ? ' class="new"' : ''}><td>${esc(x.zone.name)}</td><td class="n">${x.B}</td><td class="n">${x.D}</td><td class="n">${x.P}</td><td class="n">${x.F}</td><td class="n"><b>${x.n}</b></td><td class="n">${x.poles}</td><td class="n">${x.jb}</td><td class="n">${fmt(x.ofc)}</td><td class="n">${fmt(x.cat6)}</td></tr>`).join('')}
  <tr class="tot"><td>Total</td><td class="n">${sum('B')}</td><td class="n">${sum('D')}</td><td class="n">${sum('P')}</td><td class="n">${sum('F')}</td><td class="n">${sum('n')}</td><td class="n">${sum('poles')}</td><td class="n">${sum('jb')}</td><td class="n">${fmt(sum('ofc'))}</td><td class="n">${fmt(sum('cat6'))}</td></tr>
  </tbody></table>`;
}

function surveyTable() {
  const chk = Object.fromEntries(PLAN.lineChecks.map((c) => [c.id, c]));
  return `<table class="sm"><thead><tr><th>Line</th><th>Region</th><th>Survey item</th><th>Survey</th><th>Plan</th><th>Check</th></tr></thead><tbody>
  ${PLAN.surveyLines
    .map((l) => {
      const c = chk[l.id];
      const removed = isFobRemoved(l);
      const status = removed ? 'Removed (3 FOBs only)' : !c?.ok ? 'Check' : l.reason ? 'OK — optimised*' : 'OK';
      const cls = removed ? ' class="rmv"' : l.id === 'S58' ? ' class="new"' : '';
      const why = l.reason && !removed ? `<div class="why">* ${esc(l.reason)}</div>` : '';
      return `<tr${cls}><td class="mono">${l.id}</td><td>${esc(l.zone)}</td><td>${esc(l.text)}${why}</td><td>${counts(l.survey)}</td><td>${counts(l.plan)}</td><td>${status}</td></tr>`;
    })
    .join('')}
  </tbody></table>`;
}

function bomTable() {
  return `<table class="sm"><thead><tr><th class="n">Sl</th><th>Item</th><th>LOA Sch-A</th><th class="n">Qty</th><th>Unit</th></tr></thead><tbody>
  ${buildBomItems(PLAN).map((b) => `<tr><td class="n">${b.sl}</td><td>${esc(b.item)}</td><td>${esc(b.schA)}</td><td class="n"><b>${fmt(b.qty)}</b></td><td>${esc(b.unit)}</td></tr>`).join('')}
  </tbody></table>`;
}

function loaTable() {
  const { scheduleA } = buildLoaComparison(PLAN);
  return `<table class="sm"><thead><tr><th>Sch-A</th><th>Item</th><th class="n">5-station LOA</th><th class="n">Nashik Road</th><th class="n">Left for 4 stations</th><th>Basis</th></tr></thead><tbody>
  ${scheduleA.map((r) => `<tr><td>${esc(r.schA)}</td><td>${esc(r.item)}</td><td class="n">${fmt(r.combinedQty)}</td><td class="n"><b>${r.nkAllocatedQty == null ? '—' : fmt(r.nkAllocatedQty)}</b></td><td class="n">${r.unallocatedCombinedQty == null ? '—' : fmt(r.unallocatedCombinedQty)}</td><td>${esc(r.basis)}</td></tr>`).join('')}
  </tbody></table>`;
}

/* ------------------------------------------------------------------ page ---- */
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Nashik Road CCTV — Updated Survey Report ${DATE}</title>
<style>
  @page { size: A4 landscape; margin: 12mm 12mm 14mm; }
  * { box-sizing: border-box; }
  body { font: 10px/1.45 "Segoe UI", Roboto, Arial, sans-serif; color: #0f172a; margin: 0; }
  h1 { font-size: 20px; margin: 0 0 2px; }
  h2 { font-size: 13px; margin: 18px 0 6px; padding-bottom: 3px; border-bottom: 2px solid #1e3a8a; color: #1e3a8a; break-after: avoid; }
  .sub { color: #475569; font-size: 11px; }
  .head { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 3px solid #1e3a8a; padding-bottom: 8px; margin-bottom: 10px; }
  .meta { text-align: right; font-size: 9.5px; color: #334155; }
  table { width: 100%; border-collapse: collapse; margin: 4px 0 6px; }
  th, td { border: 1px solid #cbd5e1; padding: 3px 5px; text-align: left; vertical-align: top; }
  th { background: #eef2ff; font-weight: 700; }
  thead { display: table-header-group; }
  tr { break-inside: avoid; }
  .sm { font-size: 8.6px; }
  .sm th, .sm td { padding: 2px 5px; }
  .n { text-align: right; white-space: nowrap; }
  .mono { font-family: ui-monospace, Consolas, monospace; white-space: nowrap; }
  tr.new td { background: #fdf2f8; }
  tr.rmv td { background: #fef2f2; color: #7f1d1d; }
  tr.tot td { font-weight: 700; background: #f1f5f9; }
  .dp { color: #15803d; font-weight: 700; } .dm { color: #b91c1c; font-weight: 700; } .d0 { color: #64748b; }
  .note { color: #334155; font-size: 9.5px; }
  .why { color: #475569; font-style: italic; margin-top: 2px; }
  .plan { width: 100%; height: auto; border: 1px solid #cbd5e1; background: #fff; }
  .legend { display: flex; gap: 14px; flex-wrap: wrap; font-size: 9px; margin-top: 4px; }
  .legend i { display: inline-block; width: 9px; height: 9px; border-radius: 50%; margin-right: 4px; vertical-align: -1px; }
  .cards { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; margin: 8px 0; }
  .card { border: 1px solid #cbd5e1; border-radius: 6px; padding: 6px 8px; }
  .card b { display: block; font-size: 17px; } .card span { color: #475569; font-size: 9px; }
  .brk { break-before: page; }
  .foot { margin-top: 14px; font-size: 8.5px; color: #64748b; border-top: 1px solid #cbd5e1; padding-top: 6px; }
</style></head><body>
<div class="head">
  <div>
    <h1>Nashik Road — CCTV Plan · Updated Survey Report</h1>
    <div class="sub">Revision of the survey plan of 01-12-2026, after the survey team comment of ${DATE}</div>
  </div>
  <div class="meta">Tender BSL-N-SNT-20-2026-27 · Central Railway, Bhusawal Division<br>Nashik Kumbh Mela 2027 · Report date ${DATE}</div>
</div>

<div class="cards">
  <div class="card"><b>${T.all.n}</b><span>cameras in all (${T.all.hd} Full HD + ${T.all.F} 4K)</span></div>
  <div class="card"><b>${T.all.F}</b><span>4K analytics cameras (FRS · left object · crowd)</span></div>
  <div class="card"><b>${FOBS.length}</b><span>passenger FOBs: FOB-1, FOB-2, FOB-3 (renumbered)</span></div>
  <div class="card"><b>4</b><span>stabling lines, Bhusawal side (12 cameras)</span></div>
  <div class="card"><b>${T.inBudget ? 'In budget' : 'Over'}</b><span>Full HD ${T.all.hd} vs ${BUDGET[0]}–${BUDGET[1]}</span></div>
</div>

<h2>1. Survey team comments and action taken</h2>
<table><thead><tr><th class="n">#</th><th style="width:38%">Comment (${DATE})</th><th>Action taken in the plan</th></tr></thead><tbody>
${comments.map(([n, c, a]) => `<tr><td class="n">${n}</td><td>${esc(c)}</td><td>${esc(a)}</td></tr>`).join('')}
</tbody></table>

<h2>2. Quantities before and after</h2>
${totalsTable()}

<h2>3. Station plan (schematic, chainage in metres)</h2>
${planSvg()}
<div class="legend">
  <span><i style="background:#2563eb"></i>Full HD bullet</span><span><i style="background:#0891b2"></i>Full HD dome</span><span><i style="background:#ea580c"></i>PTZ</span>
  <span><i style="background:#db2777"></i>4K analytics (existing)</span><span><i style="background:#db2777;outline:1.5px solid #111827"></i>4K analytics (new, this comment)</span>
  <span><i style="background:#4d7c0f;border-radius:0;height:3px"></i>Stabling lines (new)</span><span><i style="background:#dc2626;border-radius:0;height:2px"></i>Removed FOB positions (old FOB-1, FOB-2)</span>
</div>
<p class="note">Schematic from the plan model (x = chainage from the station building, OSM; y not to scale). The stabling line positions are planned on the PF-4 side, Manmad end, and are to be confirmed at site.</p>

<h2 class="brk">4. 4K UHD analytics cameras (${T.all.F}) — face recognition, left object, crowd density</h2>
<p class="note">Each camera looks at the faces of people walking towards it. Rows marked <b>New</b> are added for this comment (${NEW_4K} cameras). One face-recognition licence (Sch-A 32) and one AI video-analytics licence (Sch-A 8) per camera; FR servers (Sch-A 33) at minimum 8 cameras per server.</p>
${fourKTable()}

<h2 class="brk">5. Stabling lines, Bhusawal side (survey line S58)</h2>
${stabTable()}

<h2>6. Removed with the old FOB-1 and FOB-2</h2>
${removedTable()}

<h2 class="brk">7. Region-wise quantities</h2>
${regionTable()}

<h2 class="brk">8. Survey line check (survey count vs plan count)</h2>
<p class="note">"OK — optimised*" lines were already reduced in the plan of 01-12-2026 with the same coverage (reason under the item); they are unchanged by this comment. Red rows are removed for this comment; the pink row (S58) is new.</p>
${surveyTable()}

<h2 class="brk">9. Bill of materials (Nashik Road)</h2>
${bomTable()}

<h2>10. LOA Schedule-A: 5-station quantities vs Nashik Road</h2>
${loaTable()}

<h2>11. Notes and points to confirm at site</h2>
<ul class="note">
  <li>Stabling lines: 4 lines on the PF-4 side at the Manmad (Bhusawal) end; exact track positions, lengths and pole spots to be confirmed at the joint site visit.</li>
  <li>4K cameras with analytics: face recognition, left / abandoned object and crowd density run on the FR servers (Sch-A 33) with FR licences (Sch-A 32); the Full HD cameras' AI analytics run on the AI Video Analytics servers (Sch-A 6) with AI licences (Sch-A 8); final analytics list per OEM datasheet.</li>
  <li>Renumbered FOBs: FOB-1 = old FOB-3, FOB-2 = old FOB-4, FOB-3 = old FOB-5; camera and JB IDs on them follow the new numbers.</li>
  <li>The old FOB-1 and FOB-2 are not passenger FOBs: no cameras planned on them. If they stay in service for staff use, survey to advise.</li>
  <li>The 4K total for Nashik Road (${T.all.F}) leaves ${88 - T.all.F} of the 5-station LOA quantity (88) for Devlali, Odha, Kherwadi and Kasbe Sukene.</li>
  <li>Quantities in this report come from the same plan model as the 2D plan and 3D twin in the application.</li>
</ul>
<div class="foot">SNR EDatas · Nashik Road CCTV digital twin · generated ${new Date().toISOString().slice(0, 10)} from the plan model</div>
</body></html>`;

mkdirSync(OUT_DIR, { recursive: true });
const htmlPath = join(OUT_DIR, `${NAME}.html`);
writeFileSync(htmlPath, html);
console.log('HTML', htmlPath);

if (!process.argv.includes('--html')) {
  const chrome = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find((p) => existsSync(p));
  if (!chrome) throw new Error('No Chrome / Chromium found for PDF printing; use --html');
  const pdfPath = join(OUT_DIR, `${NAME}.pdf`);
  execFileSync(chrome, ['--headless=new', '--disable-gpu', '--no-pdf-header-footer', `--print-to-pdf=${pdfPath}`, `file://${htmlPath}`], { stdio: 'ignore' });
  console.log('PDF ', pdfPath);
}

import {
  clip,
  clipEvenOdd,
  closePath,
  endPath,
  lineTo,
  moveTo,
  PDFDocument,
  popGraphicsState,
  pushGraphicsState,
  rectangle,
  rgb,
  StandardFonts,
} from '../../vendor/pdf-lib.esm.min.js';
import { RAIL } from '../../data/railPlan.js';
import { STATION } from '../../data/station.js';
import { CCTV_LAYER_OPACITY, COL, LEGEND_ROWS, pointLayout, RAIL_DRAWING_OPACITY, sheetDate } from './sheet.js';

/**
 * "Export plan": six A3 pages, for what is selected in the legend (everything when nothing is):
 *  1. The plan, end to end: the railway's drawing (its own PDF page, embedded unchanged and drawn
 *     light as in the portal, without the sheet frame and heading box), the selected CCTV items on
 *     it, and under it the CCTV legend and the railway's legend of proposed structures.
 *  2 – 4. CSMT end, Station centre, BSL end: the same, larger, one part per page (the parts of the
 *     portal's sidebar), with a key plan and what is in the part.
 *  5. Overview summary: the selected items' totals and the caution note.
 *  6. Breakdown: the selected items region by region.
 * Built in the browser with pdf-lib (bundled in src/vendor, loaded only when exporting).
 */

const A3 = [1191, 842];
/** The station's name as on its boards (e.g. "Nasik Road"), for headings, footers and the file name. */
const NAME = STATION?.en ?? 'Nasik Road';
const NAME_UP = NAME.toUpperCase();
/** Pages in every export: whole plan, three parts, summary, breakdown. */
const PAGES = 6;
const M = 22;

const hex = (h) => {
  const n = parseInt(h.slice(1), 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};
const C = Object.fromEntries(Object.entries(COL).map(([k, v]) => [k, hex(v)]));
const WHITE = rgb(1, 1, 1);

/** Legend keys of the portal, in legend order, and what each is called. */
export const KINDS = Object.freeze(['B', 'D', 'P', 'F', 'pole', 'jb', 'cat6', 'ofc', 'joint']);
const KIND_NAME = { B: 'Bullet', D: 'Dome', P: 'PTZ', F: '4K analytics', pole: 'GI pole', jb: 'Junction box', cat6: 'Cat-6E', ofc: 'OFC', joint: 'OFC joint' };
/** Legend rows shown for each selected kind. */
const LEGEND_OF = { B: ['B'], D: ['D'], P: ['P'], F: ['F'], pole: ['pole'], jb: ['jb'], cat6: ['cat6'], ofc: ['ofc', 'ofcEst'], joint: ['joint'] };

/** Text the standard PDF fonts can write (WinAnsi). */
const KEEP = new Set('‘’“”–—•…·×²°'.split(''));
export function pdfText(s) {
  return String(s)
    .replace(/[−‐]/g, '-')
    .replace(/→/g, '->')
    .replace(/←/g, '<-')
    .replace(/≈/g, '~')
    .replace(/≤/g, '<=')
    .replace(/≥/g, '>=')
    .replace(/⚠\s*/g, '')
    // The PDF font has no superscript two: "2100 m²" -> "2100 sq m"
    .replace(/\s?m²/g, ' sq m')
    .replace(/²/g, '2')
    .split('')
    .map((ch) => (ch.charCodeAt(0) < 256 || KEEP.has(ch) ? ch : '-'))
    .join('');
}

const fmt = (n) => Number(n).toLocaleString('en-IN');

/** The selection: the legend's highlighted keys, or every kind when nothing is highlighted. */
export function selectionOf(focus) {
  const keys = KINDS.filter((k) => focus?.includes(k));
  return { all: keys.length === 0, keys: keys.length ? keys : [...KINDS] };
}

/** A view of the drawing onto a page: drawing box → page rectangle at (ox, oy) bottom-left, scale sc. */
/** `alpha`: strength of everything drawn through the view (the CCTV layer is drawn lighter). */
function view(page, fonts, box, ox, oy, sc, alpha = 1) {
  const [bx0, , , by1] = box;
  const base = { x: ox - bx0 * sc, y: oy + by1 * sc, scale: sc };
  const X = (u) => ox + (u - bx0) * sc;
  const Y = (v) => oy + (by1 - v) * sc;
  return {
    sc,
    X,
    Y,
    path(d, o) {
      page.drawSvgPath(d, { ...base, ...o, opacity: alpha * (o?.opacity ?? 1), borderOpacity: alpha * (o?.borderOpacity ?? 1) });
    },
    text(u, v, str, size, { bold = false, color = C.ink } = {}) {
      page.drawText(pdfText(str), { x: X(u), y: Y(v), size: size * sc, font: bold ? fonts.bold : fonts.reg, color });
    },
  };
}

const circleD = (x, y, r) => `M${x - r} ${y} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0 Z`;
const rectD = (x, y, w, h) => `M${x} ${y} h${w} v${h} h${-w} Z`;
const polyD = (pts) => `M${pts.map((p) => `${p[0]} ${p[1]}`).join(' L')}`;
const rot = (cx, cy, h, pts) => {
  const c = Math.cos((h * Math.PI) / 180);
  const s = Math.sin((h * Math.PI) / 180);
  return pts.map(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]);
};

/** One symbol (as in the legend) at drawing point (x, y), size s. */
function mark(V, key, x, y, s, h = 0) {
  const lw = s * 0.12;
  switch (key) {
    case 'B': {
      const L = s * 1.05;
      const W = s * 0.5;
      const body = rot(x, y, h, [[-L / 2, -W / 2], [L / 2, -W / 2], [L / 2 + W * 0.75, 0], [L / 2, W / 2], [-L / 2, W / 2]]);
      V.path(`${polyD(body)} Z`, { color: C.B, borderColor: WHITE, borderWidth: lw });
      break;
    }
    case 'F': {
      const a = s * 0.78;
      const sq = rot(x, y, h, [[-a / 2, -a / 2], [a / 2, -a / 2], [a / 2, a / 2], [-a / 2, a / 2]]);
      V.path(`${polyD(sq)} Z`, { color: C.F, borderColor: WHITE, borderWidth: lw });
      const [lx, ly] = rot(x, y, h, [[a * 0.42, 0]])[0];
      V.path(circleD(lx, ly, a * 0.24), { color: WHITE, borderColor: C.F, borderWidth: s * 0.08 });
      break;
    }
    case 'D':
      V.path(circleD(x, y, s * 0.46), { color: C.D, borderColor: WHITE, borderWidth: lw });
      V.path(circleD(x, y, s * 0.16), { color: WHITE });
      break;
    case 'P':
      V.path(circleD(x, y, s * 0.56), { color: C.P, borderColor: WHITE, borderWidth: lw });
      V.path(circleD(x, y, s * 0.26), { borderColor: WHITE, borderWidth: s * 0.09 });
      break;
    case 'pole':
      V.path(rectD(x - s * 0.42, y - s * 0.42, s * 0.84, s * 0.84), { color: C.pole, borderColor: WHITE, borderWidth: s * 0.1 });
      break;
    case 'mount':
      V.path(circleD(x, y, s * 0.2), { color: C.ink });
      break;
    case 'jb': {
      const a = s * 0.78;
      V.path(rectD(x - a / 2, y - a / 2, a, a), { color: C.jb, borderColor: C.jbEdge, borderWidth: s * 0.1 });
      break;
    }
    case 'branch':
    case 'through': {
      const a = s * 0.55;
      V.path(`M${x} ${y - a} L${x + a} ${y} L${x} ${y + a} L${x - a} ${y} Z`, {
        color: key === 'through' ? WHITE : C.joint,
        borderColor: key === 'through' ? C.joint : WHITE,
        borderWidth: s * 0.12,
      });
      break;
    }
    default:
  }
}

/** A legend sample in a 10 × 10 box at (x, y). */
function legendMark(V, key, x, y) {
  const c = y + 5;
  if (key === 'cat6') {
    V.path(`M${x} ${c} L${x + 10} ${c}`, { borderColor: WHITE, borderWidth: 2.4 });
    return V.path(`M${x} ${c} L${x + 10} ${c}`, { borderColor: C.cat6, borderWidth: 1.2 });
  }
  if (key === 'ofc' || key === 'ofcEst') {
    V.path(`M${x} ${c} L${x + 10} ${c}`, { borderColor: WHITE, borderWidth: 3 });
    return V.path(`M${x} ${c} L${x + 10} ${c}`, { borderColor: key === 'ofc' ? C.ofc : C.ofcEst, borderWidth: 1.7, borderDashArray: key === 'ofc' ? undefined : [2.6, 1.4] });
  }
  if (key === 'joint') {
    mark(V, 'branch', x + 3, c, 4.6);
    return mark(V, 'through', x + 8, c, 4.2);
  }
  if (key === 'B' || key === 'F') return mark(V, key, x + 4.4, c, 7, 0);
  return mark(V, key, x + 5, c, 7);
}

/** The selected CCTV items, drawn through a view. */
function drawOverlay(V, O, sel, s) {
  const on = (k) => sel.keys.includes(k);
  if (on('cat6')) {
    // As the OFC: white casing first (all runs), then the cable
    for (const c of O.cat6) V.path(polyD(c.path), { borderColor: WHITE, borderWidth: s * 0.32, borderLineCap: 1 });
    for (const c of O.cat6) V.path(polyD(c.path), { borderColor: C.cat6, borderWidth: s * 0.15, borderOpacity: 0.8, borderLineCap: 1 });
  }
  if (on('ofc')) {
    for (const r of O.ofc) {
      for (const pts of r.paths) {
        const d = polyD(pts);
        V.path(d, { borderColor: WHITE, borderWidth: s * 0.46, borderLineCap: 1 });
        V.path(d, { borderColor: r.basis === 'survey' ? C.ofc : C.ofcEst, borderWidth: s * 0.24, borderOpacity: 0.85, borderDashArray: r.basis === 'survey' ? undefined : [s * 0.9, s * 0.5], borderLineCap: 1 });
      }
    }
    for (const j of O.jbs) if (j.tap) V.path(`M${j.tap[0]} ${j.tap[1]} L${j.at[0]} ${j.at[1]}`, { borderColor: C.ofc, borderWidth: s * 0.16, borderDashArray: [s * 0.4, s * 0.3] });
  }
  if (on('joint')) {
    for (const j of O.joints) {
      if (j.kind === 'splice') V.path(circleD(j.at[0], j.at[1], s * 0.75), { borderColor: hex('#f59e0b'), borderWidth: s * 0.12 });
      else mark(V, j.kind, j.at[0], j.at[1], s);
    }
  }
  if (on('jb')) for (const j of O.jbs) mark(V, 'jb', j.at[0], j.at[1], s);
  for (const p of O.points) {
    const [x, y] = p.at;
    const cams = p.cams.filter((c) => on(c.type));
    const pole = p.pole && on('pole');
    if (!cams.length && !pole) continue;
    if (pole) mark(V, 'pole', x, y, s);
    else if (sel.all) mark(V, 'mount', x, y, s);
    const { dirs, ring } = pointLayout({ ...p, cams });
    for (const c of dirs) {
      const off = c.type === 'B' ? 0.72 : 0.8;
      const h = c.heading;
      mark(V, c.type, x + Math.cos((h * Math.PI) / 180) * s * off, y + Math.sin((h * Math.PI) / 180) * s * off, s, h);
    }
    for (const { c, dx, dy } of ring) mark(V, c.type, x + dx * s, y + dy * s, s, 0);
  }
}

/** Wrap text to a width with the real font metrics. */
function wrap(font, text, size, width) {
  const words = pdfText(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (font.widthOfTextAtSize(next, size) > width && line) {
      lines.push(line);
      line = w;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** Page heading, and the footer line with the page number. */
function pageFrame(page, fonts, { title, selLabel, date, n }) {
  const [W, H] = A3;
  page.drawText(pdfText(title), { x: M, y: H - 34, size: 15, font: fonts.bold, color: C.ink });
  const sl = pdfText(selLabel);
  page.drawText(sl, { x: W - M - fonts.bold.widthOfTextAtSize(sl, 10.5), y: H - 32, size: 10.5, font: fonts.bold, color: hex('#1d4ed8') });
  page.drawLine({ start: { x: M, y: H - 44 }, end: { x: W - M, y: H - 44 }, thickness: 0.6, color: C.line });
  page.drawLine({ start: { x: M, y: 30 }, end: { x: W - M, y: 30 }, thickness: 0.6, color: C.line });
  page.drawText(pdfText(`${NAME} station · Nashik Simhastha Kumbh Mela 2027 · Tender BSL-N-SNT-20-2026-27 · Bhusawal Division, Central Railway`), { x: M, y: 16, size: 8, font: fonts.reg, color: C.ink2 });
  const r = pdfText(`SNR EDatas Private Limited · ${date} · Page ${n} of ${PAGES}`);
  page.drawText(r, { x: W - M - fonts.reg.widthOfTextAtSize(r, 8), y: 16, size: 8, font: fonts.reg, color: C.ink2 });
}

/** Rounded-corner-free box with a title, in page units (top-left at x, top). */
function box(page, fonts, x, top, w, h, title, { fill = WHITE, edge = C.line, titleColor = C.ink } = {}) {
  page.drawRectangle({ x, y: top - h, width: w, height: h, color: fill, borderColor: edge, borderWidth: 0.7 });
  page.drawText(pdfText(title), { x: x + 10, y: top - 17, size: 10, font: fonts.bold, color: titleColor });
}

/**
 * Page 1: the plan end to end. The railway's page is cropped to the drawing (no sheet frame, border
 * or heading box) and its "Legends of proposed structures" block is shown under the plan instead,
 * with the CCTV legend.
 */
/**
 * Draw part of the railway's drawing (`box`, clamped to the drawing) at (ox, oy) scale sc: their own
 * PDF page, light as in the portal, with their legend block masked (it is shown under the whole
 * plan), and the selected CCTV items on it, symbol size s.
 */
async function drawRail(doc, page, fonts, O, src, sel, box, ox, oy, sc, s) {
  const [k0, k1, k2, k3] = RAIL.RAIL_EXPORT.crop;
  const crop = [Math.max(box[0], k0), Math.max(box[1], k1), Math.min(box[2], k2), Math.min(box[3], k3)];
  const [cx0, cy0, cx1, cy1] = crop;
  const w = (cx1 - cx0) * sc;
  const h = (cy1 - cy0) * sc;
  const emb = await doc.embedPage(src, { left: cx0, right: cx1, bottom: 842 - cy1, top: 842 - cy0 });
  const P = (u, v) => [ox + (u - cx0) * sc, oy + (cy1 - v) * sc];
  const hole = RAIL.RAIL_EXPORT.legendHole.map(([u, v]) => P(u, v));
  page.pushOperators(pushGraphicsState(), rectangle(ox, oy, w, h), moveTo(...hole[0]), ...hole.slice(1).map((q) => lineTo(...q)), closePath(), clipEvenOdd(), endPath());
  page.drawPage(emb, { x: ox, y: oy, xScale: sc, yScale: sc });
  // Light, as in the portal: a white wash over the drawing (prints the same in every viewer)
  page.drawRectangle({ x: ox, y: oy, width: w, height: h, color: WHITE, opacity: 1 - RAIL_DRAWING_OPACITY });
  page.pushOperators(popGraphicsState());
  page.pushOperators(pushGraphicsState(), rectangle(ox, oy, w, h), clip(), endPath());
  // Lighter, as in the portal; at full strength when the export is of highlighted items only
  drawOverlay(view(page, fonts, crop, ox, oy, sc, sel.all ? CCTV_LAYER_OPACITY : 1), O, sel, s);
  page.pushOperators(popGraphicsState());
  return { crop, w, h };
}

/** CCTV legend rows for the selection. */
const legendRowsFor = (sel) => LEGEND_ROWS.filter(([k]) => sel.keys.some((x) => LEGEND_OF[x].includes(k)) || (sel.all && k === 'mount'));

/**
 * Page 1: the plan end to end, the CCTV legend and the railway's legend of proposed structures
 * under it.
 */
async function planPage(doc, fonts, O, src, sel, meta) {
  const page = doc.addPage(A3);
  const [W, H] = A3;
  const [cx0, cy0, cx1, cy1] = RAIL.RAIL_EXPORT.crop;
  const sc = (W - 2 * M) / (cx1 - cx0);
  const ox = M;
  // Plan and the legend boxes under it, centred between the heading and the footer line
  const planH = (cy1 - cy0) * sc;
  const boxH = 168;
  const gap = 12;
  const free = H - 44 - 30 - (planH + gap + boxH);
  const topY = H - 44 - free / 2;
  const oy = topY - planH;
  await drawRail(doc, page, fonts, O, src, sel, RAIL.RAIL_EXPORT.crop, ox, oy, sc, 3.4);

  // Under the plan: CCTV legend | the railway's legend of proposed structures
  const bTop = oy - gap;
  const bH = boxH;
  const half = (W - 2 * M - 12) / 2;
  box(page, fonts, M, bTop, half, bH, sel.all ? 'CCTV LEGEND' : 'CCTV LEGEND (ITEMS IN THIS EXPORT)');
  const rows = legendRowsFor(sel);
  const per = Math.ceil(rows.length / 2);
  const LV = view(page, fonts, [0, 0, 100, 100], M + 12, bTop - 26 - 100 * 1.45, 1.45, sel.all ? CCTV_LAYER_OPACITY : 1);
  rows.forEach(([key, label], i) => {
    const x = Math.floor(i / per) * ((half - 24) / 2 / 1.45);
    const y = (i % per) * 16;
    legendMark(LV, key, x, y);
    LV.text(x + 15, y + 7.6, label, 7);
  });

  const rx = M + half + 12;
  box(page, fonts, rx, bTop, half, bH, 'RAILWAY: LEGEND OF PROPOSED STRUCTURES');
  const L = RAIL.RAIL_EXPORT.railLegend;
  // Two columns, at least six lines each (Nasik Road: items 1 – 4 with their continuation lines first)
  const col = Math.max(6, Math.ceil(L.length / 2));
  L.forEach(([t, cont], i) => {
    const x = rx + 12 + Math.floor(i / col) * (half / 2 + 10) + (cont ? 14 : 0);
    const y = bTop - 38 - (i % col) * 17;
    page.drawText(pdfText(t), { x, y, size: 9.5, font: fonts.reg, color: C.ink });
  });
  pageFrame(page, fonts, { title: `${NAME_UP} STATION · CCTV LAYOUT ON THE RAILWAY LINE DIAGRAM`, ...meta, n: 1 });
}

/** Pages 2 – 4: one part of the station, larger, with a key plan, what is in it and the legend. */
async function partPage(doc, fonts, O, src, sel, part, n, meta) {
  const page = doc.addPage(A3);
  const [W, H] = A3;
  const sideW = 290;
  const areaW = W - 2 * M - sideW - 30;
  const areaTop = H - 56;
  const areaH = areaTop - 42;
  const [k0, k1, k2, k3] = RAIL.RAIL_EXPORT.crop;
  const b = [Math.max(part.box[0], k0), Math.max(part.box[1], k1), Math.min(part.box[2], k2), Math.min(part.box[3], k3)];
  const sc = Math.min(areaW / (b[2] - b[0]), areaH / (b[3] - b[1]));
  const w = (b[2] - b[0]) * sc;
  const h = (b[3] - b[1]) * sc;
  const ox = M + (areaW - w) / 2;
  const oy = areaTop - h - (areaH - h) / 2;
  // Symbols and IDs about 7 pt and 4.5 pt on the printed page
  const sPart = 7 / sc;
  await drawRail(doc, page, fonts, O, src, sel, b, ox, oy, sc, sPart);
  page.drawRectangle({ x: ox, y: oy, width: w, height: h, borderColor: C.line, borderWidth: 0.6 });
  // IDs of the camera points and JBs in the part (selected kinds)
  const camSel = sel.keys.filter((k) => ['B', 'D', 'P', 'F', 'pole'].includes(k));
  const inB = (q) => q[0] >= b[0] && q[0] <= b[2] && q[1] >= b[1] && q[1] <= b[3];
  const V = view(page, fonts, b, ox, oy, sc);
  const sIds = sPart;
  for (const p of O.points) {
    if (!inB(p.at)) continue;
    if (!p.cams.some((c) => camSel.includes(c.type)) && !(p.pole && camSel.includes('pole'))) continue;
    V.text(p.at[0] + sIds * 1.15, p.at[1] - sIds * 0.75, p.id, 4.6 / sc, { bold: true, color: C.ink2 });
  }
  if (sel.keys.includes('jb')) for (const j of O.jbs) if (inB(j.at)) V.text(j.at[0] + sIds * 0.6, j.at[1] + sIds * 1.2, j.id, 4 / sc, { color: hex('#92400e') });

  // Side column: key plan, what is in this part, legend
  const sx = W - M - sideW;
  let y = areaTop;
  page.drawText(pdfText(part.label.toUpperCase()), { x: sx, y: y - 14, size: 15, font: fonts.bold, color: hex('#1d4ed8') });
  const sub = wrap(fonts.reg, part.name.split(': ')[1] ?? '', 9.5, sideW);
  sub.forEach((ln, i) => page.drawText(ln, { x: sx, y: y - 30 - i * 12, size: 9.5, font: fonts.reg, color: C.ink2 }));
  y -= 36 + sub.length * 12;
  // Key plan
  const [c0, c1, c2, c3] = RAIL.RAIL_EXPORT.crop;
  const ks = sideW / (c2 - c0);
  const kh = (c3 - c1) * ks;
  const kp = await doc.embedPage(src, { left: c0, right: c2, bottom: 842 - c3, top: 842 - c1 });
  page.drawPage(kp, { x: sx, y: y - kh, xScale: ks, yScale: ks, opacity: 0.6 });
  page.drawRectangle({ x: sx, y: y - kh, width: sideW, height: kh, borderColor: C.line, borderWidth: 0.6 });
  page.drawRectangle({ x: sx + (b[0] - c0) * ks, y: y - kh + (c3 - b[3]) * ks, width: (b[2] - b[0]) * ks, height: (b[3] - b[1]) * ks, color: hex('#1d4ed8'), opacity: 0.12, borderColor: hex('#1d4ed8'), borderWidth: 1.2 });
  page.drawText('Key plan: this part', { x: sx, y: y - kh - 12, size: 8.5, font: fonts.reg, color: C.ink2 });
  y -= kh + 30;
  // In this part
  page.drawText('IN THIS PART', { x: sx, y, size: 10, font: fonts.bold, color: C.ink });
  y -= 16;
  const pts = O.points.filter((p) => inB(p.at));
  const lines = [];
  for (const k of ['B', 'D', 'P', 'F']) if (sel.keys.includes(k)) lines.push(`${KIND_NAME[k]} cameras: ${pts.reduce((a, p) => a + p.cams.filter((c) => c.type === k).length, 0)}`);
  if (sel.keys.includes('pole')) lines.push(`GI poles: ${pts.filter((p) => p.pole).length}`);
  if (sel.keys.includes('jb')) lines.push(`Junction boxes: ${O.jbs.filter((j) => inB(j.at)).length}`);
  if (sel.keys.includes('joint')) lines.push(`OFC joints: ${O.joints.filter((j) => j.kind !== 'splice' && inB(j.at)).length}`);
  if (sel.keys.includes('cat6') || sel.keys.includes('ofc')) lines.push(`${['cat6', 'ofc'].filter((k) => sel.keys.includes(k)).map((k) => KIND_NAME[k]).join(' and ')}: routes as drawn`);
  lines.forEach((t) => {
    page.drawText(pdfText(t), { x: sx, y, size: 10, font: fonts.reg, color: C.ink });
    y -= 14;
  });
  y -= 10;
  // Legend
  page.drawText('CCTV LEGEND', { x: sx, y, size: 10, font: fonts.bold, color: C.ink });
  const rows = legendRowsFor(sel);
  const LV = view(page, fonts, [0, 0, 100, 100], sx, y - 12 - 100 * 1.25, 1.25, sel.all ? CCTV_LAYER_OPACITY : 1);
  rows.forEach(([key, label], i) => {
    legendMark(LV, key, 0, i * 14);
    LV.text(15, i * 14 + 7.6, label, 7.4);
  });
  y -= 22 + rows.length * 14 * 1.25;
  page.drawText(pdfText('Railway legend of proposed structures: page 1.'), { x: sx, y: Math.max(48, y), size: 8.5, font: fonts.reg, color: C.ink2 });
  pageFrame(page, fonts, { title: `${NAME_UP} STATION · ${part.label.toUpperCase()}`, ...meta, n });
}

/** What the selection totals to (whole station). */
export function selectionTotals(O, sel) {
  const t = O.totals;
  const tiles = [];
  const cams = sel.keys.filter((k) => ['B', 'D', 'P', 'F'].includes(k));
  if (cams.length) {
    const n = cams.reduce((a, k) => a + t[k], 0);
    const pts = O.points.filter((p) => p.cams.some((c) => cams.includes(c.type))).length;
    tiles.push({ value: fmt(n), label: cams.length === 4 ? 'Cameras' : `${cams.map((k) => KIND_NAME[k]).join(' + ')} cameras`, sub: cams.map((k) => `${KIND_NAME[k]} ${t[k]}`).join(' · ') });
    tiles.push({ value: fmt(pts), label: 'Camera points', sub: 'with these cameras' });
  }
  if (sel.keys.includes('pole')) tiles.push({ value: fmt(t.poles), label: 'GI poles', sub: '5 m, double bracket' });
  // Network items: the station's quantity, as on Details → Materials (as per the LOA / BOQ)
  const L = t.loa;
  if (sel.keys.includes('jb')) tiles.push({ value: fmt(L.jbs.qty), label: 'Junction boxes', sub: `9U rack · PoE switches ${fmt(L.switches.qty)} · LIUs ${fmt(L.lius.qty)}` });
  if (sel.keys.includes('cat6')) tiles.push({ value: `${fmt(L.cat6M.qty)} m`, label: 'Cat-6E cable', sub: 'JB to camera, runs under 90 m' });
  if (sel.keys.includes('ofc')) tiles.push({ value: `${fmt(L.ofcM.qty)} m`, label: 'OFC', sub: 'Aerial armoured, 6-fibre single-mode' });
  if (sel.keys.includes('joint')) tiles.push({ value: fmt(t.jointsBranch + t.jointsThrough), label: 'OFC joints', sub: `${t.jointsBranch} branch · ${t.jointsThrough} through · ${t.splices} splices at JBs` });
  return tiles;
}

/** Page 2: overview summary of the selection, and the caution. */
function summaryPage(doc, fonts, O, sel, meta) {
  const page = doc.addPage(A3);
  const [W, H] = A3;
  const tiles = selectionTotals(O, sel);
  let top = H - 70;
  page.drawText(pdfText(sel.all ? 'All CCTV items of the plan, whole station.' : `Selected in the legend: ${sel.keys.map((k) => KIND_NAME[k]).join(', ')}. Whole station.`), { x: M, y: top, size: 11, font: fonts.reg, color: C.ink2 });
  top -= 22;
  const perRow = 4;
  const tw = (W - 2 * M - (perRow - 1) * 12) / perRow;
  const th = 92;
  tiles.forEach((t, i) => {
    const x = M + (i % perRow) * (tw + 12);
    const y = top - Math.floor(i / perRow) * (th + 12);
    page.drawRectangle({ x, y: y - th, width: tw, height: th, color: hex('#f8fafc'), borderColor: hex('#e2e8f0'), borderWidth: 0.8 });
    page.drawText(pdfText(t.value), { x: x + 16, y: y - 42, size: 30, font: fonts.bold, color: C.ink });
    page.drawText(pdfText(t.label), { x: x + 16, y: y - 62, size: 12, font: fonts.bold, color: C.ink2 });
    // One or two sub-lines, shrunk to fit the tile if needed
    [t.sub ?? []].flat().forEach((ln, k) => {
      const s = pdfText(ln);
      const size = Math.min(9.5, (9.5 * (tw - 28)) / Math.max(1, fonts.reg.widthOfTextAtSize(s, 9.5)));
      page.drawText(s, { x: x + 16, y: y - 79 - k * 13, size, font: fonts.reg, color: C.ink2 });
    });
  });
  top -= Math.ceil(tiles.length / perRow) * (th + 12) + 14;

  // Caution
  const cw = W - 2 * M;
  const lines = O.caution.lines.flatMap((p) => [...wrap(fonts.reg, p, 11, cw - 30), '']);
  const ch = 40 + lines.length * 15;
  box(page, fonts, M, top, cw, ch, 'CAUTION', { fill: C.cautionFill, edge: C.caution, titleColor: C.caution });
  lines.forEach((ln, i) => page.drawText(ln, { x: M + 12, y: top - 38 - i * 15, size: 11, font: fonts.reg, color: C.ink }));
  top -= ch + 18;

  const notes = [
    `Base drawing: "${RAIL.RAIL_PLAN.title}" line diagram, as issued by the railway (not to scale); CCTV items in colour on top, placed at their platform, FOB, building or area.`,
    'Quantities as per the LOA Schedule A and the BOQ, the same as the portal’s Details -> Materials. Region by region: page 6. The three parts, larger: pages 2 – 4.',
  ];
  notes.forEach((n, i) => page.drawText(pdfText(n), { x: M, y: top - i * 16, size: 10, font: fonts.reg, color: C.ink2 }));
  pageFrame(page, fonts, { title: 'OVERVIEW SUMMARY', ...meta, n: 5 });
}

/** Breakdown columns for the selection: [header, value of a region]. */
function breakdownCols(O, sel) {
  const cams = sel.keys.filter((k) => ['B', 'D', 'P', 'F'].includes(k));
  const jointsBy = {};
  for (const j of O.joints) if (j.kind !== 'splice' && j.zone) jointsBy[j.zone] = (jointsBy[j.zone] ?? 0) + 1;
  const cols = [];
  for (const k of cams) cols.push([KIND_NAME[k], (r) => r.counts[k]]);
  if (cams.length > 1) cols.push(['Cameras', (r) => cams.reduce((a, k) => a + r.counts[k], 0)]);
  if (cams.length > 1) cols.push(['Camera points', (r) => O.points.filter((p) => p.zone === r.id && p.cams.some((c) => cams.includes(c.type))).length]);
  if (sel.keys.includes('pole')) cols.push(['GI poles', (r) => r.counts.poles]);
  if (sel.keys.includes('jb')) cols.push(['Junction boxes', (r) => r.counts.jbs]);
  if (sel.keys.includes('cat6')) cols.push(['Cat-6E (m)', (r) => r.counts.cat6M]);
  if (sel.keys.includes('ofc')) cols.push(['OFC (m)', (r) => r.counts.ofcM]);
  if (sel.keys.includes('joint')) cols.push(['OFC joints', (r) => jointsBy[r.id] ?? 0]);
  return cols;
}

/** Page 3: the selection region by region (regions with none of it left out), with totals. */
function breakdownPage(doc, fonts, O, sel, meta) {
  const page = doc.addPage(A3);
  const [W, H] = A3;
  const cols = breakdownCols(O, sel);
  const rows = O.regions
    .map((r) => ({ r, v: cols.map(([, f]) => f(r)) }))
    .filter(({ v }) => v.some((x) => x > 0));
  const nameW = 330;
  const numW = (W - 2 * M - nameW) / cols.length;
  const fs = 10;
  const rh = Math.min(22, (H - 150) / (rows.length + 2));
  let y = H - 78;
  const row = (cells, { bold = false, fill = null } = {}) => {
    if (fill) page.drawRectangle({ x: M, y: y - 6, width: W - 2 * M, height: rh, color: fill });
    const f = bold ? fonts.bold : fonts.reg;
    page.drawText(pdfText(cells[0]), { x: M + 8, y, size: fs, font: f, color: C.ink });
    cells.slice(1).forEach((c, i) => {
      const t = pdfText(typeof c === 'number' ? fmt(c) : c);
      const right = M + nameW + (i + 1) * numW - 10;
      page.drawText(t, { x: right - f.widthOfTextAtSize(t, fs), y, size: fs, font: f, color: C.ink });
    });
    y -= rh;
  };
  row(['Region', ...cols.map(([h]) => h)], { bold: true, fill: hex('#e2e8f0') });
  rows.forEach(({ r, v }, i) => row([r.railName ? `${r.name} (${r.railName})` : r.name, ...v], { fill: i % 2 ? hex('#f8fafc') : null }));
  const totals = cols.map((_, ci) => rows.reduce((a, { v }) => a + v[ci], 0));
  // Total: the station's quantities as on Details -> Materials (network items as per the LOA / BOQ)
  const L = O.totals.loa;
  const loaOf = { 'Junction boxes': L.jbs, 'Cat-6E (m)': L.cat6M, 'OFC (m)': L.ofcM };
  row(['Total, whole station', ...cols.map(([h], ci) => (loaOf[h] ? loaOf[h].qty : totals[ci]))], { bold: true, fill: hex('#fef3c7') });
  y -= 10;
  const note = ['Regions with none of the selected items are left out.'];
  if (sel.keys.includes('cat6')) note.push('Cat-6E per region is rounded up to 10 m.');
  if (sel.keys.includes('ofc')) note.push('OFC: a route serving several regions is counted once, in its first region.');
  page.drawText(pdfText(note.join(' ')), { x: M, y, size: 9, font: fonts.reg, color: C.ink2 });
  pageFrame(page, fonts, { title: 'BREAKDOWN SUMMARY · REGION BY REGION', ...meta, n: 6 });
}

/**
 * Make the 6-page PDF for the selection and download it.
 * @param {NonNullable<ReturnType<import('../../domain/railOverlay.js').buildRailOverlay>>} O
 * @param {string[]} [focus] the legend's highlighted keys (none: everything)
 * @param {(msg: string) => void} [progress]
 */
export async function exportRailPlanPdf(O, focus = [], progress = () => {}) {
  const date = sheetDate();
  const sel = selectionOf(focus);
  const selLabel = sel.all ? 'All CCTV items' : `Showing: ${sel.keys.map((k) => KIND_NAME[k]).join(', ')}`;
  progress('Loading the railway drawing…');
  const res = await fetch(RAIL.RAIL_PLAN.pdf);
  if (!res.ok) throw new Error(`the railway drawing did not load (HTTP ${res.status})`);
  const srcDoc = await PDFDocument.load(new Uint8Array(await res.arrayBuffer()));
  const src = srcDoc.getPage(0);

  const doc = await PDFDocument.create();
  doc.setTitle(`${NAME} station - CCTV plan on the railway line diagram (${sel.all ? 'all items' : sel.keys.map((k) => KIND_NAME[k]).join(', ')})`);
  doc.setAuthor('SNR EDatas Private Limited');
  doc.setSubject('Nashik Simhastha Kumbh Mela 2027 - Tender BSL-N-SNT-20-2026-27 - CCTV layout');
  doc.setCreator('Kumbh Railway Stations - CCTV Plans portal');
  const fonts = { reg: await doc.embedFont(StandardFonts.Helvetica), bold: await doc.embedFont(StandardFonts.HelveticaBold) };
  const meta = { selLabel, date };

  progress('Page 1: the whole plan…');
  await planPage(doc, fonts, O, src, sel, meta);
  for (const [i, part] of RAIL.RAIL_PARTS.entries()) {
    progress(`Page ${i + 2}: ${part.label}…`);
    await partPage(doc, fonts, O, src, sel, part, i + 2, meta);
  }
  progress('Page 5: summary…');
  summaryPage(doc, fonts, O, sel, meta);
  progress('Page 6: breakdown…');
  breakdownPage(doc, fonts, O, sel, meta);

  progress('Saving…');
  const bytes = await doc.save();
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const tag = sel.all ? 'All' : sel.keys.map((k) => KIND_NAME[k].replace(/[^A-Za-z0-9]+/g, '')).join('_');
  a.download = `${NAME.replace(/[^A-Za-z0-9]+/g, '_')}_CCTV_Plan_${tag}_${date}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
  return { bytes, pages: doc.getPageCount(), sel };
}

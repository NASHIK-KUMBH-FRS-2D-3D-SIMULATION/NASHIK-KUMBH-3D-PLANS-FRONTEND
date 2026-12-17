/**
 * Shared by the portal's railway plan and its PDF export: symbol colours, the CCTV legend rows,
 * the sheet date, and where each camera of a point is drawn round it.
 */

/** Symbol colours (hex, for SVG and PDF alike): as in the portal's legend. */
export const COL = Object.freeze({
  B: '#dc2626',
  D: '#2563eb',
  P: '#7c3aed',
  F: '#db2777',
  pole: '#15803d',
  jb: '#d97706',
  jbEdge: '#7c2d12',
  cat6: '#0d9488',
  ofc: '#ea580c',
  ofcEst: '#f59e0b',
  ofcCasing: '#ffffff',
  joint: '#ea580c',
  ink: '#0f172a',
  ink2: '#475569',
  line: '#cbd5e1',
  caution: '#b45309',
  cautionFill: '#fffbeb',
  sel: '#06b6d4',
});

/** How light the railway's drawing is drawn under the CCTV items (portal and export alike). */
export const RAIL_DRAWING_OPACITY = 0.5;

/**
 * How strongly the CCTV layer (icons and cable lines) is drawn: a lighter version, so the plan does
 * not feel cluttered. What the legend highlights comes back at full strength.
 */
export const CCTV_LAYER_OPACITY = 0.7;

/** Legend rows: symbol key and words. */
export const LEGEND_ROWS = Object.freeze([
  ['B', 'Bullet camera (arrow side = view)'],
  ['D', 'Dome camera'],
  ['P', 'PTZ camera'],
  ['F', '4K analytics camera'],
  ['pole', 'GI pole (5 m)'],
  ['mount', 'Column / wall mount'],
  ['jb', 'Junction box (JB)'],
  ['cat6', 'Cat-6E, JB to camera'],
  ['ofc', 'OFC (surveyed route)'],
  ['ofcEst', 'OFC (estimated route)'],
  ['joint', 'OFC joint (branch / through)'],
]);

/** Today's date as dd-mm-yyyy (sheet date, file name). */
export function sheetDate(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getDate())}-${p(d.getMonth() + 1)}-${d.getFullYear()}`;
}

const radians = (d) => (d * Math.PI) / 180;

/** Where each camera of a point is drawn round the point (directional ones towards their view). */
export function pointLayout(p) {
  const dirs = p.cams.filter((c) => (c.type === 'B' || c.type === 'F') && c.heading != null);
  const rest = p.cams.filter((c) => !dirs.includes(c));
  const ring = rest.map((c, i) => {
    if (rest.length === 1 && !dirs.length) return { c, dx: 0, dy: 0 };
    const a = radians(-90 + (i * 360) / rest.length + (dirs.length ? 45 : 0));
    const r = dirs.length ? 0.95 : 0.62;
    return { c, dx: Math.cos(a) * r, dy: Math.sin(a) * r };
  });
  return { dirs, ring };
}


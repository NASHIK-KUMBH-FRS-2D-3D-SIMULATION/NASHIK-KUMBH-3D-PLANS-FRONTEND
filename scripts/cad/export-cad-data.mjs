/**
 * Export one station's plan data (cameras, poles, JBs, Cat-6E, OFC, joints, site layout) to
 * cad/data/<station>.json for scripts/cad/make_cad.py.
 *   node scripts/cad/export-cad-data.mjs nashik      (or devlali, odha, kherwadi, kasbe, all)
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const IDS = ['nashik', 'devlali', 'odha', 'kherwadi', 'kasbe'];
const arg = process.argv[2] ?? 'all';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');

if (arg === 'all') {
  // One process per station: the station is chosen once, when the data modules load
  for (const id of IDS) execFileSync(process.execPath, [fileURLToPath(import.meta.url), id], { stdio: 'inherit' });
  process.exit(0);
}
globalThis.NK_STATION = arg;
const imp = (p) => import(path.join(root, p));
const frame = await imp('src/data/frame.js');
const site = await imp('src/data/site.js');
const fobs = await imp('src/data/fobs.js');
const ofc = await imp('src/data/ofc.js');
const zones = await imp('src/data/zones.js');
const st = await imp('src/data/station.js');
const structures = await imp('src/data/structures.js');
const { PLAN } = await imp('src/domain/plan.js');
const { OFC_JOINTS } = await imp('src/domain/ofcJoints.js');
if (st.STATION_ID !== arg) throw new Error(`station ${arg} not selected (got ${st.STATION_ID})`);

const conn = [];
for (const f of fobs.FOBS) {
  const x0 = f.x - 4;
  const x1 = f.x + 4;
  for (const c of f.connectors) {
    const R = (a, b, c0, c1, kind, lab) => conn.push({ fob: f.id, kind, lab, x0: Math.min(a, b), x1: Math.max(a, b), y0: Math.min(c0, c1), y1: Math.max(c0, c1) });
    if (c.kind === 'framp') {
      const r = fobs.rampGeo(f, c.band, c.side);
      const lo = Math.min(r.xs, r.xe);
      const hi = Math.max(r.xs, r.xe);
      const ld = c.side > 0 ? [r.xe, r.xe + 3] : [r.xe - 3, r.xe];
      R(lo, hi, r.l1[0], r.l1[1], 'ramp', 'RAMP');
      R(lo, hi, r.l2[0], r.l2[1], 'ramp', '');
      R(ld[0], ld[1], r.l1[0], r.l2[1], 'ramp', '');
    } else if (c.kind === 'lift') {
      const center = frame.cy(c.band);
      const lx = c.side > 0 ? x1 : x0 - 8;
      R(lx, lx + 8, center - 4, center + 4, 'lift', 'LIFT');
    } else if (c.kind === 'esc') {
      R(x1, x1 + 28, c.y0, c.y1, 'esc', 'ESC');
    } else if (c.kind === 'stair') {
      const [a0, a1] = c.y0 != null ? [c.y0, c.y1] : [frame.cy(c.band) - 4, frame.cy(c.band) + 4];
      const Lx = c.side * (c.length || (c.side > 0 ? 20 : 24));
      const xs = c.side > 0 ? x1 : x0;
      R(xs, xs + Lx, a0, a1, 'stair', c.band === 'END' ? 'STAIRS TO GROUND' : 'STAIRS');
    } else if (c.kind === 'slope') {
      R(x0 - 44, x0, 28, 36, 'ramp', 'SLOPE');
    }
  }
}
const out = {
  conn, id: arg, station: st, frame, site, fobs: fobs.FOBS, ofc: { CR: ofc.CR }, zones: zones.ZONES, structures,
  plan: { points: PLAN.points, jbs: PLAN.jbs, ofcRoutes: PLAN.ofcRoutes, totals: PLAN.totals, cameras: PLAN.cameras },
  joints: OFC_JOINTS,
};
const dir = path.join(root, 'cad', 'data');
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, `${arg}.json`), JSON.stringify(out, (k, v) => (typeof v === 'function' ? undefined : v)));
console.log('wrote', `cad/data/${arg}.json`);

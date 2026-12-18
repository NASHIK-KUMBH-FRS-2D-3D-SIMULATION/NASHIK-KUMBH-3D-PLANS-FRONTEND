import { STATION_ID, STATIONS } from '../data/station.js';
import { buildBomItems } from './bom.js';
import { LOA_QTY, loaDifference } from './loaSchedule.js';
import { PLAN } from './plan.js';

/**
 * All five stations' materials side by side: one row per material (as on each station's Materials
 * tab), one column per station in line order (Manmad end → Mumbai end) and a grand total.
 *
 * Each station's data is chosen once, when its modules load, so the other four stations are worked
 * out in background workers (bom.worker.js, one per station, the same planning model on their own
 * plans); the station shown comes straight from its own plan.
 */

/** The five stations in line order, Manmad end → Mumbai end (as on the station line). */
export const LINE_ORDER = Object.freeze([...STATIONS].reverse());

/**
 * Merge per-station material lists into one table.
 * @param {Record<string, Array<{ sl: number, item: string, schA: string, unit: string, qty: number }>>} byStation
 * @param {readonly { id: string }[]} [order]
 */
export function mergeStationBoms(byStation, order = LINE_ORDER) {
  const ids = order.map((s) => s.id).filter((id) => byStation[id]);
  const base = byStation[ids[0]] ?? [];
  const rows = base.map((r, i) => {
    const qty = Object.fromEntries(
      ids.map((id) => {
        const it = byStation[id][i];
        if (!it || it.item !== r.item || it.unit !== r.unit) throw new Error(`materials differ at ${id}, row ${r.sl}`);
        return [id, it.qty];
      })
    );
    return { sl: r.sl, item: r.item, schA: r.schA, unit: r.unit, qty, total: ids.reduce((s, id) => s + qty[id], 0) };
  });
  return { ids, rows };
}

const csvCell = (v) => {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/**
 * CSV of the merged table (header, one row per material).
 * @param {ReturnType<typeof mergeStationBoms>} table
 */
export function buildAllStationsCsv(table) {
  const name = (id) => STATIONS.find((s) => s.id === id)?.en ?? id;
  const lines = [['Sl.', 'Material', 'LOA Sch-A item', 'Unit', ...table.ids.map(name), 'Grand total', 'LOA quantity (all five stations)', 'Difference (LOA - plan)']];
  for (const r of table.rows) lines.push([r.sl, r.item, r.schA, r.unit, ...table.ids.map((id) => r.qty[id]), r.total, LOA_QTY[r.schA] ?? '', loaDifference(r.schA, r.total) ?? '']);
  return lines.map((l) => l.map(csvCell).join(',')).join('\n') + '\n';
}

/** @type {Promise<Record<string, any[]>> | null} */
let cache = null;

/** One station's materials from a background worker (rejects after 60 s). */
function fromWorker(id) {
  return new Promise((resolve, reject) => {
    const w = new Worker(new URL('../features/details/bom.worker.js', import.meta.url), { type: 'module', name: id });
    const t = setTimeout(() => {
      w.terminate();
      reject(new Error(`${id}: no answer`));
    }, 60000);
    w.onmessage = (e) => {
      clearTimeout(t);
      w.terminate();
      if (e.data?.items) resolve(e.data.items);
      else reject(new Error(`${id}: ${e.data?.error ?? 'failed'}`));
    };
    w.onerror = (e) => {
      clearTimeout(t);
      w.terminate();
      reject(new Error(`${id}: ${e.message || 'failed'}`));
    };
  });
}

/**
 * Every station's materials, keyed by station id (worked out once per page load).
 * @param {(id: string) => Promise<any[]>} [load] how to get another station's list (tests)
 */
export function loadAllStationBoms(load) {
  if (cache && !load) return cache;
  const get = load ?? (typeof Worker === 'undefined' ? null : fromWorker);
  const p = (async () => {
    if (!get) throw new Error('This browser cannot work out the other stations in the background.');
    const entries = await Promise.all(STATIONS.map(async (s) => [s.id, s.id === STATION_ID ? buildBomItems(PLAN) : await get(s.id)]));
    return Object.fromEntries(entries);
  })();
  if (!load) {
    cache = p;
    p.catch(() => {
      cache = null;
    });
  }
  return p;
}

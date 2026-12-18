import { sumRegionRows } from '../../domain/bom.js';
import { PLAN } from '../../domain/plan.js';
import { useAppStore } from '../../store/useAppStore.js';

const fmt = (n) => n.toLocaleString('en-IN');

/**
 * Region-wise quantities table: what the plan draws (the Materials tab adds the LOA reserve on top).
 */
export function RegionTable() {
  const currentRegion = useAppStore((s) => s.currentRegion);
  const totals = sumRegionRows(PLAN.regionRows);

  return (
    <div className="pane">
      <table className="t">
        <thead>
          <tr>
            <th>Region (Manmad end → Mumbai end)</th>
            <th className="n">Bullet</th>
            <th className="n">Dome</th>
            <th className="n">PTZ</th>
            <th className="n" title="4K UHD cameras with video analytics: face recognition, left object, crowd (LOA Sch-A 31)">4K analytics</th>
            <th className="n">Cameras</th>
            <th className="n">Poles</th>
            <th className="n">JB / PoE switch</th>
            <th className="n">OFC (m)</th>
            <th className="n">Cat-6E (m)</th>
          </tr>
        </thead>
        <tbody>
          {PLAN.regionRows.map((r) => (
            <tr
              key={r.zone.id}
              style={currentRegion === r.zone.id ? { outline: '2px solid var(--accent)' } : undefined}
            >
              <td>
                <b>{r.zone.name}</b>
              </td>
              <td className="n">{r.B}</td>
              <td className="n">{r.D}</td>
              <td className="n">{r.P}</td>
              <td className="n">{r.F || '–'}</td>
              <td className="n">
                <b>{r.n}</b>
              </td>
              <td className="n">{r.poles}</td>
              <td className="n">{r.jb}</td>
              <td className="n">{r.ofc ? fmt(r.ofc) : '–'}</td>
              <td className="n">{fmt(r.cat6)}</td>
            </tr>
          ))}
          <tr className="sum">
            <td>Total</td>
            <td className="n">{totals.B}</td>
            <td className="n">{totals.D}</td>
            <td className="n">{totals.P}</td>
            <td className="n">{totals.F}</td>
            <td className="n">{totals.n}</td>
            <td className="n">{totals.poles}</td>
            <td className="n">{totals.jb}</td>
            <td className="n">{fmt(totals.ofc)}</td>
            <td className="n">{fmt(totals.cat6)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

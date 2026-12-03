import { PLAN } from '../../domain/plan.js';

const fmt = (n) => n.toLocaleString('en-IN');

/**
 * 19 OFC routes table with survey / estimated basis and 7,930 m total.
 */
export function OfcTable() {
  return (
    <div className="pane">
      <table className="t">
        <thead>
          <tr>
            <th>Route</th>
            <th>From → to</th>
            <th>Basis</th>
            <th className="n">Length (m)</th>
          </tr>
        </thead>
        <tbody>
          {PLAN.ofcRoutes.map((r) => (
            <tr key={r.id}>
              <td>
                <b>{r.id}</b>
              </td>
              <td>CCTV control room → {r.name}</td>
              <td>{r.basis === 'survey' ? 'Survey' : r.basis === 'assumed' ? 'Survey / assumed' : 'Estimated'}</td>
              <td className="n">{fmt(r.lengthM)}</td>
            </tr>
          ))}
          <tr className="sum">
            <td />
            <td colSpan={2}>Total aerial armoured OFC, 6-fibre single-mode (LOA Sch-A 27)</td>
            <td className="n">{fmt(PLAN.totals.ofc.total)}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

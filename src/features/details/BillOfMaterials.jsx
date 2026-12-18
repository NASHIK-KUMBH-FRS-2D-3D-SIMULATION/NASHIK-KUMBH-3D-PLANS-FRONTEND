import { buildBomItems } from '../../domain/bom.js';
import { PLAN } from '../../domain/plan.js';

const fmt = (n) => n.toLocaleString('en-IN');

/**
 * Materials tab: every material and its quantity for the station shown, nothing else.
 */
export function BillOfMaterials() {
  const items = buildBomItems(PLAN);

  return (
    <div className="pane">
      <table className="t t-mat">
        <thead>
          <tr>
            <th style={{ width: 56 }}>Sl.</th>
            <th>Material</th>
            <th className="c" style={{ width: 70 }} title="Item number in LOA Schedule A (same as the BOQ)">
              LOA Sch-A
            </th>
            <th className="n" style={{ width: 200 }}>
              Quantity
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((r) => (
            <tr key={r.sl}>
              <td>{r.sl}</td>
              <td>{r.item}</td>
              <td className="c">{r.schA}</td>
              <td className="n" title={r.reserve ? `Drawn on the plan ${fmt(r.drawn)} + LOA reserve ${fmt(r.reserve)}` : undefined}>
                <b>{fmt(r.qty)}</b> <span className="unit">{r.unit}</span>
                {r.reserve ? (
                  <small className="bom-split">
                    drawn {fmt(r.drawn)} + reserve {fmt(r.reserve)}
                  </small>
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="note-loa">Network items include this station's reserve share of the LOA quantity (Schedule A, all five stations); the plans draw the rest.</p>
    </div>
  );
}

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
              <td className="n">
                <b>{fmt(r.qty)}</b> <span className="unit">{r.unit}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="note-loa">Quantities as per the LOA Schedule A and the BOQ; “LOA Sch-A” is the item number (the same numbering as the BOQ).</p>
    </div>
  );
}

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
              <td className="n">
                <b>{fmt(r.qty)}</b> <span className="unit">{r.unit}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

import { useEffect, useState } from "react";
import { STATION_ID, STATIONS } from "../../data/station.js";
import {
  buildAllStationsCsv,
  loadAllStationBoms,
  mergeStationBoms,
} from "../../domain/allStations.js";
import { LOA_EXACT, LOA_QTY, loaDifference } from "../../domain/loaSchedule.js";
import { snrXLlogo } from "../../resources/images.js";
import { Button } from "../../ui/Button.jsx";
import { buildSummarySheetHtml, printSheet } from "./summarySheet.js";

const fmt = (n) => n.toLocaleString("en-IN");
const name = (id) => STATIONS.find((s) => s.id === id);

/** Download text as a file. */
function download(text, filename, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** The row's LOA quantity and whether the five stations' total meets it. */
function LoaCell({ row }) {
  const loa = LOA_QTY[row.schA];
  if (loa == null) return <td className="n loa">–</td>;
  const exact = LOA_EXACT.has(row.schA);
  const ok = exact ? row.total === loa : row.total <= loa;
  return (
    <td className="n loa" title={`LOA Sch-A ${row.schA}: ${fmt(loa)} ${row.unit}`}>
      {fmt(loa)}{" "}
      <span className={ok ? "ok" : "bad"}>
        {ok ? (exact ? "✓ =" : "✓") : row.total > loa ? "over" : "short"}
      </span>
    </td>
  );
}

/** LOA − plan for the row: 0 where they match, what is left of the LOA, or how far over it. */
function DiffCell({ row }) {
  const d = loaDifference(row.schA, row.total);
  if (d == null) return <td className="n diff">–</td>;
  const exact = LOA_EXACT.has(row.schA);
  const title = `LOA ${fmt(LOA_QTY[row.schA])} − plan ${fmt(row.total)} = ${fmt(d)} ${row.unit}`;
  if (d === 0) {
    return (
      <td className="n diff" title={title}>
        0 <span className="ok">✓ matches</span>
      </td>
    );
  }
  if (d < 0) {
    return (
      <td className="n diff" title={title}>
        <span className="bad">{fmt(-d)} over</span>
      </td>
    );
  }
  return (
    <td className="n diff" title={title}>
      {fmt(d)} <span className={exact ? "bad" : "unit"}>{exact ? "short" : "left"}</span>
    </td>
  );
}

/**
 * All Stations tab: every material with its quantity at each of the five stations (line order,
 * Manmad end → Mumbai end) and the grand total; exports a one-sheet PDF and a CSV.
 */
export function AllStationsSummary() {
  const [state, setState] = useState({ table: null, error: null });

  useEffect(() => {
    let live = true;
    loadAllStationBoms()
      .then(
        (by) => live && setState({ table: mergeStationBoms(by), error: null }),
      )
      .catch(
        (e) =>
          live && setState({ table: null, error: String(e?.message ?? e) }),
      );
    return () => {
      live = false;
    };
  }, []);

  const { table, error } = state;
  if (error) {
    return (
      <div className="pane">
        <p className="all-msg">Could not work out all five stations: {error}</p>
      </div>
    );
  }
  if (!table) {
    return (
      <div className="pane">
        <p className="all-msg" role="status">
          Working out the materials of all five stations…
        </p>
      </div>
    );
  }

  const exportPdf = () =>
    printSheet(
      buildSummarySheetHtml(table, {
        logoUrl: new URL(snrXLlogo, window.location.href).href,
      }),
    );
  const exportCsv = () =>
    download(
      buildAllStationsCsv(table),
      "All_Stations_CCTV_material_breakdown.csv",
      "text/csv",
    );

  return (
    <div className="pane all-stations">
      <div className="all-bar">
        <span>
          Materials at all five stations, Manmad end → Mumbai end, with the
          grand total against the LOA and the difference (LOA − plan): cameras exactly as
          the LOA, the rest within it.{" "}
          <b>{name(STATION_ID)?.en}</b> is the station open now.
        </span>
        <span className="sp" />
        <Button
          icon="print"
          title="One-page summary, A4 landscape: choose “Save as PDF” in the print dialog"
          onClick={exportPdf}
        >
          Export PDF (1 sheet)
        </Button>
        <Button
          icon="download"
          title="Station-wise material breakdown as CSV"
          onClick={exportCsv}
        >
          Export CSV
        </Button>
      </div>
      <div className="all-scroll">
        <table className="t t-mat t-all">
          <thead>
            <tr>
              <th style={{ width: 44 }}>Sl.</th>
              <th>Material</th>
              <th style={{ width: 58 }}>Unit</th>
              {table.ids.map((id) => (
                <th key={id} className={`n${id === STATION_ID ? " cur" : ""}`}>
                  {name(id)?.en}
                  <small>{name(id)?.code}</small>
                </th>
              ))}
              <th className="n gt">Grand total</th>
              <th className="n loa" title="LOA Schedule A quantity, all five stations together">
                LOA qty
                <small>Sch-A</small>
              </th>
              <th className="n diff" title="LOA quantity minus the five stations' planned total">
                Difference
                <small>LOA − plan</small>
              </th>
            </tr>
          </thead>
          <tbody>
            {table.rows.map((r) => (
              <tr key={r.sl}>
                <td>{r.sl}</td>
                <td>{r.item}</td>
                <td className="unit">{r.unit}</td>
                {table.ids.map((id) => (
                  <td
                    key={id}
                    className={`n${id === STATION_ID ? " cur" : ""}`}
                  >
                    {fmt(r.qty[id])}
                  </td>
                ))}
                <td className="n gt">
                  <b>{fmt(r.total)}</b>
                </td>
                <LoaCell row={r} />
                <DiffCell row={r} />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

import { useEffect, useState } from "react";
import { STATION_ID, STATIONS } from "../../data/station.js";
import {
  buildAllStationsCsv,
  loadAllStationBoms,
  mergeStationBoms,
} from "../../domain/allStations.js";
import { LOA_QTY } from "../../domain/loaSchedule.js";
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

/** The five stations' total, with a tick where it equals the LOA Schedule A quantity. */
function TotalCell({ row }) {
  const loa = LOA_QTY[row.schA];
  const ok = loa != null && row.total === loa;
  return (
    <td className="n gt" title={loa != null ? `LOA Sch-A ${row.schA}: ${fmt(loa)} ${row.unit}` : undefined}>
      <b>{fmt(row.total)}</b>
      {ok ? <span className="ok tick"> ✓</span> : null}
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
          grand total.{" "}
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
              <th className="c" style={{ width: 70 }} title="Item number in LOA Schedule A (same as the BOQ)">LOA Sch-A</th>
              <th style={{ width: 58 }}>Unit</th>
              {table.ids.map((id) => (
                <th key={id} className={`n${id === STATION_ID ? " cur" : ""}`}>
                  {name(id)?.en}
                  <small>{name(id)?.code}</small>
                </th>
              ))}
              <th className="n gt">Grand total</th>
            </tr>
          </thead>
          <tbody>
            {table.rows.map((r) => (
              <tr key={r.sl}>
                <td>{r.sl}</td>
                <td>{r.item}</td>
                <td className="c">{r.schA}</td>
                <td className="unit">{r.unit}</td>
                {table.ids.map((id) => (
                  <td
                    key={id}
                    className={`n${id === STATION_ID ? " cur" : ""}`}
                  >
                    {fmt(r.qty[id])}
                  </td>
                ))}
                <TotalCell row={r} />
              </tr>
            ))}
          </tbody>
        </table>
        <p className="note-loa">
          ✓ = equal to the LOA Schedule A quantity (BSL-N-SNT-20-2026-27, 02-11-2026), all five stations;
          “LOA Sch-A” is the item number in Schedule A (the same numbering as the BOQ).
          Network items include each station's reserve share of the LOA quantity.
        </p>
      </div>
    </div>
  );
}

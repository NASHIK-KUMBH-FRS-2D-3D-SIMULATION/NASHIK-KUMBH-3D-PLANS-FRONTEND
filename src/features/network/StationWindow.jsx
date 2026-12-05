import { useEffect } from 'react';
import { STATIONS, switchStation } from '../../data/station.js';
import { useAppStore } from '../../store/useAppStore.js';
import { Icon } from '../../ui/icons.jsx';
import { printReport } from '../scenario/report.js';
import { useStations } from './useStations.js';
import { levelOf } from '../../domain/crowdScenario.js';
import { BUSY_WORD, fmt, LEVEL_WORD, needs } from './words.js';

/** A titled part of the window, under a dividing line. */
const Part = ({ title, children }) => (
  <section className="sw-part">
    <h3>{title}</h3>
    {children}
  </section>
);

/**
 * Station window: one station end to end, in a side panel half the screen wide (the model stays in
 * view beside it), opened from a station on the dashboard or the Stations tab — how it is now,
 * every area, the bridges, what to do and the latest alerts, in everyday words, part under part. Works for all five stations (the others from their background runs).
 * SIMULATED.
 */
export function StationWindow() {
  const id = useAppStore((s) => s.stationDetail);
  const close = useAppStore((s) => s.setStationDetail);
  const mode = useAppStore((s) => s.mode);
  const snap = useAppStore((s) => s.scenarioSnap);
  const rows = useStations();

  useEffect(() => {
    if (!id) return undefined;
    const onKey = (e) => e.key === 'Escape' && close(null);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [id, close]);

  if (!id) return null;
  const row = rows.find((r) => r.station.id === id);
  const station = STATIONS.find((st) => st.id === id);
  const s = row?.s;
  const flags = s ? needs(s) : [];

  return (
    <div className="sw-wrap" onPointerDown={(e) => e.target === e.currentTarget && close(null)}>
      <div className="sw" role="dialog" aria-modal="true" aria-label={`${station?.en} station`}>
        <header className="sw-head">
          <Icon name="building" />
          <div>
            <h2>{station?.en}</h2>
            <small>{s ? `Simulated, ${s.clock}` : 'Simulation not running'}</small>
          </div>
          <button type="button" className="sw-x" aria-label="Close" title="Close (Esc)" onClick={() => close(null)}>
            <Icon name="x" />
          </button>
        </header>

        {!s ? (
          <p className="sw-empty">Start a simulation to see this station.</p>
        ) : (
          <div className="sw-body">
            <p className={`sw-state lv-${s.level}`}>
              <b>{LEVEL_WORD[s.level]}</b>
              {s.hotspot ? ` at ${s.hotspot.name}. The station as a whole is ${LEVEL_WORD[s.stationLevel].toLowerCase()}.` : ' — there is room everywhere.'}
            </p>
            {flags.length ? (
              <p className="sw-flags">
                {flags.map(([k, t]) => (
                  <span key={t} className={k}>
                    {t}
                  </span>
                ))}
              </p>
            ) : null}

            <Part title="Right now">
              <dl className="sw-facts">
                <dt>People inside</dt>
                <dd>
                  {fmt(s.inside)} (room for {fmt(s.capacity)})
                </dd>
                <dt>Coming in</dt>
                <dd>{fmt(s.inPerMin)} a minute</dd>
                <dt>Going out</dt>
                <dd>{fmt(s.outPerMin)} a minute</dd>
                <dt>Next train</dt>
                <dd>{s.next ? `${s.next.name}, ${s.next.inMin ? `in ${s.next.inMin} min` : 'arriving now'} — the platform will be ${LEVEL_WORD[s.next.level].toLowerCase()}` : 'None due'}</dd>
              </dl>
            </Part>

            <Part title="Each area">
              <table className="sw-areas">
                <thead>
                  <tr>
                    <th>Area</th>
                    <th className="n">People</th>
                    <th className="n">Room for</th>
                    <th>How it is</th>
                    <th className="n">Waiting</th>
                  </tr>
                </thead>
                <tbody>
                  {s.areas.map((a) => (
                    <tr key={a.name}>
                      <td>
                        {a.name}
                        {a.edge >= 50 ? <small className="crit">{fmt(a.edge)} too close to the edge</small> : null}
                      </td>
                      <td className="n">{fmt(a.people)}</td>
                      <td className="n">{fmt(a.cap)}</td>
                      <td>
                        <span className="sw-bar">
                          <span className={`fill lv-${a.level}`} aria-hidden="true">
                            <i style={{ width: `${Math.min(100, a.pct)}%` }} />
                          </span>
                          <b className={`lv-${a.level}`}>{LEVEL_WORD[a.level]}</b>
                        </span>
                      </td>
                      <td className="n">{a.longestMin ? `up to ${a.longestMin} min` : a.avgMin != null ? `${a.avgMin} min` : '—'}</td>
                    </tr>
                  ))}
                  {s.holding ? (
                    <tr>
                      <td>
                        Holding areas <small>outside the station · {s.holding.mode === 'hold' ? 'holding people' : s.holding.mode === 'release' ? 'letting people through' : 'not in use'}</small>
                      </td>
                      <td className="n">{fmt(s.holding.people)}</td>
                      <td className="n">{fmt(s.holding.cap)}</td>
                      <td>
                        <span className="sw-bar">
                          <span className={`fill lv-${s.holding.level}`} aria-hidden="true">
                            <i style={{ width: `${Math.min(100, s.holding.pct)}%` }} />
                          </span>
                          <b className={`lv-${s.holding.level}`}>{LEVEL_WORD[s.holding.level]}</b>
                        </span>
                      </td>
                      <td className="n">—</td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </Part>

            <Part title={s.bridges.name}>
              <p className="sw-line">
                {fmt(s.bridges.toPlatforms)} a minute going to the platforms, {fmt(s.bridges.toExits)} a minute leaving — {BUSY_WORD[levelOf(s.bridges.pct)]}.
                {s.bridges.twoWay ? <b className="crit"> People are meeting both ways: keep one side of each bridge for each direction.</b> : null}
              </p>
            </Part>

            {s.faults.length || s.aiOpen.length ? (
              <Part title="Breakdowns and camera alerts">
                <ul className="sw-list">
                  {s.faults.map((f) => (
                    <li key={f} className="warn">
                      {f}
                    </li>
                  ))}
                  {s.aiOpen.map((f) => (
                    <li key={f} className="ai">
                      {f}
                    </li>
                  ))}
                </ul>
              </Part>
            ) : null}

            <Part title="What to do">
              <ol className="sw-todo">
                {s.todo.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ol>
            </Part>

            <Part title="Latest alerts">
              {s.alerts.length ? (
                <ul className="sw-alerts">
                  {s.alerts.map((a, k) => (
                    <li key={`${a.clock}-${a.type}-${k}`} className={`lv-${a.level}`}>
                      <span className="tm">{a.clock}</span>
                      <span>
                        <b>{a.type}</b> · {a.location}
                      </span>
                      <span className="sw-do">{a.action}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="sw-line">No alerts.</p>
              )}
            </Part>
          </div>
        )}

        {s ? (
          <footer className="sw-foot">
            {row.current ? (
              <button type="button" className="cd-btn" onClick={() => printReport(snap)}>
                <Icon name="print" size="sm" />
                Print report
              </button>
            ) : (
              <button type="button" className="cd-btn primary" onClick={() => switchStation(id, mode)} title="Its simulation starts again there">
                Open {station?.en} in the model
              </button>
            )}
            <span className="sw-note">Simulated figures, not live.</span>
          </footer>
        ) : null}
      </div>
    </div>
  );
}

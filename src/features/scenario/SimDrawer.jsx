import { useEffect, useState } from 'react';
import { GATES } from '../../data/gates.js';
import { ASSUMPTIONS, FOCUS_AREAS, LEVEL_TEXT, levelOf, TRAIN_KINDS } from '../../domain/crowdScenario.js';
import { useAppStore } from '../../store/useAppStore.js';
import { Icon } from '../../ui/icons.jsx';

const fmt = (n) => Math.round(n).toLocaleString('en-IN');

const TABS = [
  { id: 'alerts', label: 'Alerts' },
  { id: 'entries', label: 'Entries' },
  { id: 'exits', label: 'Exits' },
  { id: 'inside', label: 'Inside' },
  { id: 'trains', label: 'Trains' },
];

const ZONE_OF_AREA = Object.fromEntries(FOCUS_AREAS.map((a) => [a.id, a.zone]));
/** Sides of the station the entries / exits are on, in the station's own words. */
const SIDES = [...new Set(GATES.map((g) => g.side))];
/** Occupancy in plain words, under the percentage. */
const STATE = { normal: 'Normal', busy: 'Busy', crowded: 'Near full', critical: 'Over capacity' };

/** Thin bar showing how full something is. */
const Fill = ({ pct }) => (
  <span className={`fill lv-${levelOf(pct)}`} aria-hidden="true">
    <i style={{ width: `${Math.min(100, pct)}%` }} />
  </span>
);

/** Entries or exits: location, its capacity per hour and how many have passed so far. */
function GateTable({ rows, total, countLabel, trainRow }) {
  const go = useAppStore((s) => s.setCurrentRegion);
  return (
    <table className="dt">
      <thead>
        <tr>
          <th>Location</th>
          <th className="n">Capacity / hr</th>
          <th className="n">{countLabel}</th>
        </tr>
      </thead>
      {SIDES.map((side) => (
        <tbody key={side}>
          <tr className="grp">
            <th colSpan={3}>{side}</th>
          </tr>
          {rows
            .filter((r) => r.side === side)
            .map((r) => (
              <tr key={r.id} className="link-row" tabIndex={0} title="Show on the map" onClick={() => go(r.zone)} onKeyDown={(e) => e.key === 'Enter' && go(r.zone)}>
                <td>{r.name}</td>
                <td className="n muted">{fmt(r.capPerHour)}</td>
                <td className="n">{fmt(r.count)}</td>
              </tr>
            ))}
        </tbody>
      ))}
      <tfoot>
        <tr>
          <td>{trainRow[0]}</td>
          <td className="n muted">—</td>
          <td className="n">{fmt(trainRow[1])}</td>
        </tr>
        <tr className="total">
          <td>Total</td>
          <td />
          <td className="n">{fmt(total)}</td>
        </tr>
      </tfoot>
    </table>
  );
}

/**
 * Right-side drawer for the crowd simulation, full window height: alerts timeline, entries,
 * exits, people inside by area and the trains timeline. Opens from the header counters and the
 * bell; can be widened.
 */
export function SimDrawer() {
  const view = useAppStore((s) => s.scenario.drawer);
  const running = useAppStore((s) => s.scenario.running);
  const snap = useAppStore((s) => s.scenarioSnap);
  const setScenario = useAppStore((s) => s.setScenario);
  const go = useAppStore((s) => s.setCurrentRegion);
  const [wide, setWide] = useState(false);
  const mode = useAppStore((s) => s.mode);
  const pinned = useAppStore((s) => s.scenario.pinned);
  const setPinned = useAppStore((s) => s.setDrawerPinned);

  // Pinned: the sidebar is always there in 3D (alerts first) until unpinned
  useEffect(() => {
    if (pinned && !view && mode === '3d') setScenario({ drawer: 'alerts' });
  }, [pinned, view, mode, setScenario]);

  // The camera card steps aside while the drawer is open
  useEffect(() => {
    document.documentElement.dataset.scn = view && mode === '3d' ? (wide ? 'wide' : 'open') : '';
    return () => {
      document.documentElement.dataset.scn = '';
    };
  }, [view, wide, mode]);

  if (!view || mode !== '3d') return null;
  const v = running ? snap : null;
  const setView = (id) => setScenario(id === 'alerts' ? { drawer: id, seenAlerts: snap?.alerts[0]?.id ?? 0 } : { drawer: id });

  return (
    <aside className={`drawer ${wide ? 'wide' : ''}`} aria-label="Crowd simulation details">
      <header>
        <div>
          <h3>Crowd simulation</h3>
          <small>{v ? `Simulated · ${v.clock}` : 'Simulated · not running'}</small>
        </div>
        <button type="button" className="ibtn" title={wide ? 'Narrow' : 'Widen'} aria-label={wide ? 'Narrow the panel' : 'Widen the panel'} onClick={() => setWide(!wide)}>
          <Icon name={wide ? 'collapse' : 'expand'} />
        </button>
        <button
          type="button"
          className={`ibtn pin-btn ${pinned ? 'on' : ''}`}
          aria-pressed={pinned}
          aria-label={pinned ? 'Unpin the panel' : 'Pin the panel open'}
          title={pinned ? 'Pinned: stays open. Click to unpin' : 'Pin: keep this panel open'}
          onClick={() => setPinned(!pinned)}
        >
          <Icon name="pin" />
        </button>
        {pinned ? null : (
          <button type="button" className="ibtn" aria-label="Close" title="Close" onClick={() => setScenario({ drawer: null })}>
            <Icon name="x" />
          </button>
        )}
      </header>
      <nav className="dr-tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={view === t.id} className={view === t.id ? 'on' : ''} onClick={() => setView(t.id)}>
            {t.label}
          </button>
        ))}
      </nav>

      <div className="dr-body">
        {!v ? (
          <p className="dr-empty">Start a simulation from the Simulation menu in the header to see entries, exits, people inside, trains and alerts here.</p>
        ) : null}

        {v && view === 'alerts' ? (
          v.alerts.length ? (
            <table className="dt alerts-t">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Alert</th>
                  <th className="n">People</th>
                  <th className="n">Capacity</th>
                  <th className="n">Occupancy</th>
                </tr>
              </thead>
              <tbody>
                {v.alerts.map((a) => {
                  const zone = a.area ? (ZONE_OF_AREA[a.area] ?? null) : null;
                  return (
                    <tr
                      key={a.id}
                      className={`lv-${a.level} ${zone ? 'link-row' : ''}`}
                      tabIndex={zone ? 0 : undefined}
                      title={zone ? 'Show on the map' : undefined}
                      onClick={zone ? () => go(zone) : undefined}
                      onKeyDown={zone ? (e) => e.key === 'Enter' && go(zone) : undefined}
                    >
                      <td className="tm">
                        {a.clock}
                        <small>#{a.no}</small>
                      </td>
                      <td>
                        <b className="ty">{a.type}</b>
                        <small>{a.location}</small>
                      </td>
                      <td className="n">{a.pct != null ? fmt(a.people) : '—'}</td>
                      <td className="n muted">{a.pct != null ? fmt(a.cap) : '—'}</td>
                      <td className="n pc">
                        {a.pct == null ? '—' : `${a.pct}%`}
                        {a.pct == null ? null : <small>{a.projected ? `${a.projected}% after train` : STATE[levelOf(a.pct)]}</small>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <p className="dr-empty">No alerts yet. Crowd warnings appear here as they happen.</p>
          )
        ) : null}

        {v && view === 'entries' ? <GateTable rows={v.entries} total={v.entered} countLabel="Entered" trainRow={['Got off trains', v.offTrains]} /> : null}
        {v && view === 'exits' ? <GateTable rows={v.exits} total={v.exited} countLabel="Exited" trainRow={['Boarded trains', v.onTrains]} /> : null}

        {v && view === 'inside' ? (
          <>
            <table className="dt">
              <thead>
                <tr>
                  <th>Area</th>
                  <th className="n">Capacity</th>
                  <th className="n">Now</th>
                  <th className="n">Occupancy</th>
                </tr>
              </thead>
              <tbody>
                {v.areas.map((a) => (
                  <tr key={a.id} className="link-row" tabIndex={0} title="Show on the map" onClick={() => go(ZONE_OF_AREA[a.id] ?? null)} onKeyDown={(e) => e.key === 'Enter' && go(ZONE_OF_AREA[a.id] ?? null)}>
                    <td>{a.name}</td>
                    <td className="n muted">{fmt(a.cap)}</td>
                    <td className="n">{fmt(a.people)}</td>
                    <td className="n occ">
                      <span className={`pc lv-${a.level}`}>{a.pct}%</span>
                      <Fill pct={a.pct} />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="total">
                  <td>Station</td>
                  <td className="n">{fmt(v.capacity)}</td>
                  <td className="n">{fmt(v.inside)}</td>
                  <td className="n occ">
                    <span className={`pc lv-${levelOf(v.pct)}`}>{v.pct}%</span>
                    <Fill pct={v.pct} />
                  </td>
                </tr>
              </tfoot>
            </table>
            <p className="dr-foot">
              {LEVEL_TEXT[v.level]}
              {v.next ? ` · Next train ${v.next.name}, ${v.next.inMin ? `in ${v.next.inMin} min` : 'arriving'}: ${fmt(v.next.alight)} getting off, platform will be ${v.next.projectedPct}% full.` : ''}
              <br />
              Capacity: {ASSUMPTIONS.personsPerM2} person per m² of walkable area (assumption, not verified).
            </p>
          </>
        ) : null}

        {v && view === 'trains' ? (
          <>
            <div className="dr-sum">
              <div>
                <b>{v.trainsArrived}</b>
                <small>arrived</small>
              </div>
              <div>
                <b>{v.trainsDeparted}</b>
                <small>departed</small>
              </div>
              <div>
                <b>{fmt(v.offTrains)}</b>
                <small>got off</small>
              </div>
              <div>
                <b>{fmt(v.onTrains)}</b>
                <small>boarded</small>
              </div>
            </div>
            <div className="kinds" aria-label="Train types">
              {Object.values(TRAIN_KINDS).map((k) => (
                <span key={k.code} style={{ color: k.color }}>
                  <Icon name="train" size="sm" />
                  <b>{k.name}</b>
                </span>
              ))}
            </div>
            <table className="dt trains-t">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Train</th>
                  <th>Status</th>
                  <th className="n">On board</th>
                  <th className="n">Getting off</th>
                  <th className="n">Boarding</th>
                </tr>
              </thead>
              <tbody>
                {[...v.trainList].reverse().map((t) => (
                  <tr key={t.k} className={`st-${t.state.replace(' ', '-')}`} style={{ '--tc': t.color }}>
                    <td className="tm">{t.clock}</td>
                    <td>
                      <b>
                        <span className="kd" aria-hidden="true">
                          <Icon name="train" size="sm" />
                        </span>
                        {t.train}
                      </b>
                      <small>
                        {t.code} · {t.name} · {t.from} · {t.coaches} coaches
                      </small>
                    </td>
                    <td className={`state st-${t.state.replace(' ', '-')}`}>{t.state === 'due' ? `in ${t.inMin} min` : t.state}</td>
                    <td className="n">{fmt(t.onboard)}</td>
                    <td className="n">{fmt(t.off)}</td>
                    <td className="n">{t.state === 'at platform' || t.state === 'departed' ? fmt(t.on) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="dr-foot">Train types and run codes are simulated, not the real timetable.</p>
          </>
        ) : null}
      </div>
    </aside>
  );
}

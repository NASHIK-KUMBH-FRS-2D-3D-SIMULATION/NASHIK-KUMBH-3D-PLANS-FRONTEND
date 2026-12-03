import { useEffect } from 'react';
import { FOCUS_AREAS, LEVEL_TEXT, levelOf } from '../../domain/crowdScenario.js';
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

/** Thin bar showing how full something is. */
const Fill = ({ pct }) => (
  <span className={`fill lv-${levelOf(pct)}`} aria-hidden="true">
    <i style={{ width: `${Math.min(100, pct)}%` }} />
  </span>
);

/** Gate list (entries or exits) with counts, and the train line at the end. */
function GateList({ rows, total, trainRow }) {
  const go = useAppStore((s) => s.setCurrentRegion);
  const sides = ['Station Road side', 'PF-4 side'];
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <>
      <div className="dr-total">
        <span>{fmt(total)}</span>
        <small>people in total</small>
      </div>
      {sides.map((side) => (
        <section key={side}>
          <h5>{side}</h5>
          <ul className="dr-rows">
            {rows
              .filter((r) => r.side === side)
              .map((r) => (
                <li key={r.id}>
                  <button type="button" title="Show on the map" onClick={() => go(r.zone)}>
                    <span className="nm">{r.name}</span>
                    <span className="ct">{fmt(r.count)}</span>
                    <span className="share" aria-hidden="true">
                      <i style={{ width: `${(r.count / max) * 100}%` }} />
                    </span>
                  </button>
                </li>
              ))}
          </ul>
        </section>
      ))}
      <ul className="dr-rows">
        <li className="plain">
          <span className="nm">{trainRow[0]}</span>
          <span className="ct">{fmt(trainRow[1])}</span>
        </li>
      </ul>
    </>
  );
}

/**
 * Right-side drawer for the simulation: alerts timeline, entries, exits, people inside by area,
 * and trains. Opened from the header counters and the bell.
 */
export function SimDrawer() {
  const view = useAppStore((s) => s.scenario.drawer);
  const snap = useAppStore((s) => s.scenarioSnap);
  const setScenario = useAppStore((s) => s.setScenario);
  const go = useAppStore((s) => s.setCurrentRegion);

  // The camera card steps aside while the drawer is open
  useEffect(() => {
    document.documentElement.dataset.scn = view && snap ? 'open' : '';
    return () => {
      document.documentElement.dataset.scn = '';
    };
  }, [view, snap]);

  if (!view || !snap) return null;
  const setView = (v) => setScenario(v === 'alerts' ? { drawer: v, seenAlerts: snap.alerts[0]?.id ?? 0 } : { drawer: v });

  return (
    <aside className="drawer" aria-label="Simulation details">
      <header>
        <h3>Crowd simulation</h3>
        <span className="sim-tag">Simulated</span>
        <button type="button" className="ibtn" aria-label="Close" title="Close" onClick={() => setScenario({ drawer: null })}>
          <Icon name="x" />
        </button>
      </header>
      <nav className="dr-tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={view === t.id} className={view === t.id ? 'on' : ''} onClick={() => setView(t.id)}>
            {t.label}
          </button>
        ))}
      </nav>

      <div className="dr-body">
        {view === 'alerts' ? (
          snap.alerts.length ? (
            <ol className="timeline">
              {snap.alerts.map((a) => (
                <li key={a.id} className={`lv-${a.level}`}>
                  <time>{a.clock}</time>
                  <div>
                    <b>{a.title}</b>
                    <p>{a.text}</p>
                    {a.pct != null ? (
                      <div className="snap">
                        <Fill pct={a.pct} />
                        <span>
                          {fmt(a.people)} / {fmt(a.cap)} · {a.pct}%
                        </span>
                        {a.area ? (
                          <button type="button" className="link" onClick={() => go(ZONE_OF_AREA[a.area] ?? null)}>
                            Show
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className="dr-empty">No alerts yet. Crowd warnings appear here as they happen.</p>
          )
        ) : null}

        {view === 'entries' ? <GateList rows={snap.entries} total={snap.entered} trainRow={['Got off trains', snap.offTrains]} /> : null}
        {view === 'exits' ? <GateList rows={snap.exits} total={snap.exited} trainRow={['Boarded trains', snap.onTrains]} /> : null}

        {view === 'inside' ? (
          <>
            <div className="dr-total">
              <span>{fmt(snap.inside)}</span>
              <small>
                inside of {fmt(snap.capacity)} · {snap.pct}% · {LEVEL_TEXT[levelOf(snap.pct)]}
              </small>
            </div>
            <ul className="dr-rows">
              {snap.areas.map((a) => (
                <li key={a.id}>
                  <button type="button" title="Show on the map" onClick={() => go(ZONE_OF_AREA[a.id] ?? null)}>
                    <span className="nm">{a.name}</span>
                    <span className="ct">
                      {fmt(a.people)} <small>/ {fmt(a.cap)}</small>
                    </span>
                    <span className={`pc lv-${a.level}`}>{a.pct}%</span>
                    <Fill pct={a.pct} />
                  </button>
                </li>
              ))}
            </ul>
            {snap.next ? (
              <p className="dr-foot">
                Next train: {snap.next.name}, {snap.next.inMin ? `in ${snap.next.inMin} min` : 'arriving'} — {fmt(snap.next.alight)} getting off, platform
                will be {snap.next.projectedPct}% full.
              </p>
            ) : null}
          </>
        ) : null}

        {view === 'trains' ? (
          <>
            <div className="dr-total two">
              <div>
                <span>{snap.trainsArrived}</span>
                <small>arrived</small>
              </div>
              <div>
                <span>{snap.trainsDeparted}</span>
                <small>departed</small>
              </div>
            </div>
            <ul className="dr-rows trains">
              {[...snap.trainList].reverse().map((t) => (
                <li key={t.k} className={`st-${t.state.replace(' ', '-')}`}>
                  <time>{t.clock}</time>
                  <span className="nm">
                    {t.name}
                    {t.extra ? <em> · extra, crowded</em> : null}
                    <small>{t.state === 'due' ? `due in ${t.inMin} min` : t.state}</small>
                  </span>
                  <span className="ct">
                    {fmt(t.off)} off{t.state === 'at platform' || t.state === 'departed' ? ` · ${fmt(t.on)} on` : ''}
                  </span>
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </div>
    </aside>
  );
}

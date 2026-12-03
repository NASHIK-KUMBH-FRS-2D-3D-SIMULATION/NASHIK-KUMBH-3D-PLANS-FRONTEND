import { useEffect, useState } from 'react';
import { ASSUMPTIONS, defaultCapacity, LEVEL_TEXT, levelOf, PRESETS, SIM_SPEED, TRAIN_PLATFORMS } from '../../domain/crowdScenario.js';
import { useAppStore } from '../../store/useAppStore.js';
import { Icon } from '../../ui/icons.jsx';
import { scenarioRunner } from './scenarioRunner.js';

const fmt = (n) => Math.round(n).toLocaleString('en-IN');

/** The numbers a user can type, with plain names and sensible limits. */
const FIELDS = [
  { key: 'entryPerMin', label: 'People entering per minute', min: 0, max: 2000, step: 5 },
  { key: 'alightPerTrain', label: 'Passengers getting off each train', min: 0, max: 6000, step: 50 },
  { key: 'trainsPerHour', label: 'Trains per hour', min: 1, max: 30, step: 1 },
  { key: 'capacity', label: 'Station capacity (people)', min: 1000, max: 200000, step: 500 },
];

/** Thin horizontal bar coloured by crowd level. */
function Bar({ pct, level }) {
  return (
    <span className={`scn-bar lv-${level}`} aria-hidden="true">
      <i style={{ width: `${Math.min(100, pct)}%` }} />
    </span>
  );
}

/** Number inputs for a custom situation (applied live while running). */
function Numbers({ preset }) {
  const custom = useAppStore((s) => s.scenario.custom);
  const setScenario = useAppStore((s) => s.setScenario);
  const running = useAppStore((s) => s.scenario.running);
  const base = { ...PRESETS[preset], capacity: defaultCapacity() };
  const set = (key, raw, f) => {
    const v = Math.max(f.min, Math.min(f.max, Number(raw) || 0));
    setScenario({ custom: { ...custom, [key]: v } });
    if (running) scenarioRunner.setParams({ [key]: v });
  };
  return (
    <details className="scn-num">
      <summary>
        <Icon name="chevR" size="sm" />
        Change the numbers
      </summary>
      <div className="scn-fields">
        {FIELDS.map((f) => (
          <label key={f.key}>
            <span>{f.label}</span>
            <input
              type="number"
              inputMode="numeric"
              min={f.min}
              max={f.max}
              step={f.step}
              value={custom[f.key] ?? base[f.key]}
              onChange={(e) => set(f.key, e.target.value, f)}
            />
          </label>
        ))}
        {Object.keys(custom).length ? (
          <button type="button" className="scn-link" onClick={() => {
            setScenario({ custom: {} });
            if (running) scenarioRunner.setParams({ ...base });
          }}>
            Back to the {PRESETS[preset].label.toLowerCase()} numbers
          </button>
        ) : null}
        <p className="scn-note">
          Capacity default: {ASSUMPTIONS.personsPerM2} person per m² of walkable area (platforms, FOBs, halls). Crowd levels:
          busy {ASSUMPTIONS.levels[0]}%, crowded {ASSUMPTIONS.levels[1]}%, critical {ASSUMPTIONS.levels[2]}%. {ASSUMPTIONS.note}
        </p>
      </div>
    </details>
  );
}

/**
 * Crowd simulation panel (SIMULATED): pick Light / Moderate / Heavy (or type numbers) and watch
 * people come in, wait on the platforms, board and leave; trains call in turn on the 3D model.
 */
export function ScenarioPanel() {
  const sc = useAppStore((s) => s.scenario);
  const snap = useAppStore((s) => s.scenarioSnap);
  const setScenario = useAppStore((s) => s.setScenario);
  const mode = useAppStore((s) => s.mode);
  const setMode = useAppStore((s) => s.setMode);
  const [surgePf, setSurgePf] = useState('PF1');

  // Camera card moves aside while the panel is open
  useEffect(() => {
    document.documentElement.dataset.scn = sc.open ? 'open' : '';
    return () => {
      document.documentElement.dataset.scn = '';
    };
  }, [sc.open]);

  if (!sc.open) return null;

  const start = (preset) => {
    scenarioRunner.start(preset);
    if (mode !== '3d') setMode('3d');
  };
  const close = () => setScenario({ open: false });

  return (
    <aside className="scn" aria-label="Crowd simulation">
      <header className="scn-head">
        <Icon name="crowd" />
        <b>Crowd simulation</b>
        <span className="scn-sim" title="Model output for planning and drills, not live counts">SIMULATED</span>
        <button type="button" className="ibtn" title="Hide the panel (the simulation keeps running)" aria-label="Hide panel" onClick={close}>
          <Icon name="x" />
        </button>
      </header>

      <div className="scn-body">
        <div className="scn-presets" role="group" aria-label="Situation">
          {Object.entries(PRESETS).map(([key, p]) => (
            <button
              key={key}
              type="button"
              className={`scn-preset pr-${key} ${sc.running && sc.preset === key ? 'on' : ''}`}
              aria-pressed={sc.running && sc.preset === key}
              title={`${p.hint}: ${p.entryPerMin} people/min at the gates, ${p.trainsPerHour} trains/hour, ${fmt(p.alightPerTrain)} off each train`}
              onClick={() => start(key)}
            >
              <b>{p.label}</b>
              <small>{p.hint}</small>
            </button>
          ))}
        </div>

        {!sc.running || !snap ? (
          <p className="scn-help">
            Tap a situation to start. People enter at the gates, cross the foot over bridges, wait on the platforms and board;
            train passengers get off and leave. Time runs {SIM_SPEED}× faster.
          </p>
        ) : (
          <>
            <div className={`scn-status lv-${snap.level}`} role="status">
              <span className="dot" aria-hidden="true" />
              <b>{LEVEL_TEXT[snap.level]}</b>
              <span>{snap.hotspot ? `${snap.hotspot.name} ${snap.hotspot.pct}%` : 'All areas normal'}</span>
              <time title="Simulated clock">{snap.clock}</time>
            </div>

            <div className="scn-inside">
              <div>
                <small>Inside the station now</small>
                <b>{fmt(snap.inside)}</b>
                <small>
                  of {fmt(snap.capacity)} · <strong>{snap.pct}% full</strong>
                </small>
              </div>
              <Bar pct={snap.pct} level={levelOf(snap.pct)} />
            </div>

            <dl className="scn-kpis">
              <div><dt>Entered</dt><dd>{fmt(snap.entered)}</dd></div>
              <div><dt>Exited</dt><dd>{fmt(snap.exited)}</dd></div>
              <div><dt>Trains in</dt><dd>{snap.trainsArrived}</dd></div>
              <div><dt>Trains out</dt><dd>{snap.trainsDeparted}</dd></div>
            </dl>

            {snap.next ? (
              <div className={`scn-next lv-${snap.next.level}`}>
                <Icon name="train" size="sm" />
                <span>
                  {snap.next.extra ? 'Crowded train' : 'Next train'} · <b>{snap.next.name}</b>{' '}
                  {snap.next.inMin ? `in ${snap.next.inMin} min` : 'arriving'} · {fmt(snap.next.alight)} getting off
                  <small>Platform will be {snap.next.projectedPct}% full</small>
                </span>
              </div>
            ) : null}

            <ul className="scn-areas" aria-label="Areas">
              {snap.areas.map((a) => (
                <li key={a.id} className={`lv-${a.level}`}>
                  <span>{a.name}</span>
                  <Bar pct={a.pct} level={a.level} />
                  <b>{a.pct}%</b>
                </li>
              ))}
            </ul>

            <div className="scn-advice">
              <small>What to do</small>
              <ul>
                {snap.advice.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>

            <div className="scn-actions">
              <div className="scn-surge">
                <button type="button" className="scn-btn warn" title="An extra, packed train arrives in a few minutes" onClick={() => scenarioRunner.surge(surgePf)}>
                  <Icon name="train" size="sm" />
                  Crowded train coming
                </button>
                <select aria-label="Platform for the crowded train" value={surgePf} onChange={(e) => setSurgePf(e.target.value)}>
                  {TRAIN_PLATFORMS.map((t) => (
                    <option key={t.id} value={t.id}>{t.name.replace('Platform', 'PF')}</option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                className={`scn-btn ${snap.holdEntry ? 'on' : ''}`}
                aria-pressed={snap.holdEntry}
                title="Stop people entering at the gates (crowd control)"
                onClick={() => scenarioRunner.setHoldEntry(!snap.holdEntry)}
              >
                <Icon name="gate" size="sm" />
                {snap.holdEntry ? 'Entry held — tap to open gates' : 'Hold entry at gates'}
              </button>
            </div>

            {snap.log.length ? (
              <ul className="scn-log" aria-label="Recent events">
                {snap.log.slice(0, 3).map((e) => (
                  <li key={`${e.t}-${e.text}`}>{e.text}</li>
                ))}
              </ul>
            ) : null}

            <div className="scn-run">
              <button type="button" className="scn-btn" onClick={() => scenarioRunner.togglePause()}>
                <Icon name={sc.paused ? 'play' : 'pause'} size="sm" />
                {sc.paused ? 'Resume' : 'Pause'}
              </button>
              <button type="button" className="scn-btn" onClick={() => scenarioRunner.stop()}>
                <Icon name="stop" size="sm" />
                Stop
              </button>
              {mode !== '3d' ? (
                <button type="button" className="scn-btn" onClick={() => setMode('3d')}>
                  Watch in 3D
                </button>
              ) : null}
            </div>
          </>
        )}

        <Numbers preset={sc.preset} />
      </div>
    </aside>
  );
}

/**
 * Small top-centre strip while a scenario runs: level and inside count, and a clear warning when
 * an area is crowded or critical. Opens the panel when tapped.
 */
export function ScenarioPill() {
  const sc = useAppStore((s) => s.scenario);
  const snap = useAppStore((s) => s.scenarioSnap);
  const setScenario = useAppStore((s) => s.setScenario);
  if (!sc.running || !snap) return null;
  const alarm = snap.level === 'critical' || snap.level === 'crowded';
  const nextRisk = snap.next && snap.next.level === 'critical' && snap.next.inMin <= 5;
  return (
    <button
      type="button"
      className={`scn-pill lv-${alarm ? snap.level : nextRisk ? 'crowded' : snap.level}`}
      title="Crowd simulation — tap to open"
      onClick={() => setScenario({ open: true })}
    >
      {alarm || nextRisk ? <Icon name="alert" size="sm" /> : <Icon name="crowd" size="sm" />}
      <span className="scn-sim">SIMULATED</span>
      {alarm ? (
        <b>
          {snap.level === 'critical' ? 'Crush risk' : 'Crowded'} — {snap.hotspot.name} {snap.hotspot.pct}%
        </b>
      ) : nextRisk ? (
        <b>
          Train to {snap.next.name} in {snap.next.inMin} min — will be {snap.next.projectedPct}% full
        </b>
      ) : (
        <b>{LEVEL_TEXT[snap.level]}</b>
      )}
      <span>
        Inside {fmt(snap.inside)} · {snap.pct}%
      </span>
      {sc.paused ? <span>· paused</span> : null}
    </button>
  );
}

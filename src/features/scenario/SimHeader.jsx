import { useEffect, useRef, useState } from 'react';
import { ASSUMPTIONS, defaultCapacity, FOCUS_AREAS, levelOf, PRESETS, SIM_SPEED, TRAIN_PLATFORMS } from '../../domain/crowdScenario.js';
import { useAppStore } from '../../store/useAppStore.js';
import { Icon } from '../../ui/icons.jsx';
import { scenarioRunner } from './scenarioRunner.js';

const fmt = (n) => Math.round(n).toLocaleString('en-IN');

/**
 * Header counters while a simulation runs: entered, exited, inside, trains. Each opens the
 * matching list in the side drawer.
 */
export function SimStats() {
  const running = useAppStore((s) => s.scenario.running);
  const drawer = useAppStore((s) => s.scenario.drawer);
  const snap = useAppStore((s) => s.scenarioSnap);
  const setScenario = useAppStore((s) => s.setScenario);
  const paused = useAppStore((s) => s.scenario.paused);
  if (!running || !snap) return null;
  const open = (view) => setScenario({ drawer: drawer === view ? null : view });
  const item = (view, label, value, extra) => (
    <button type="button" className={drawer === view ? 'on' : ''} aria-pressed={drawer === view} onClick={() => open(view)}>
      <small>{label}</small>
      <b>{value}</b>
      {extra}
    </button>
  );
  return (
    <div className="sim-stats" role="group" aria-label="Simulation counts (simulated)">
      {item('entries', 'Entered', fmt(snap.entered))}
      {item('exits', 'Exited', fmt(snap.exited))}
      {item(
        'inside',
        'Inside',
        fmt(snap.inside),
        <em className={`lv lv-${levelOf(snap.pct)}`}>{snap.pct}%</em>
      )}
      {item('trains', 'Trains', `${snap.trainsArrived} in · ${snap.trainsDeparted} out`)}
      <span className="sim-clock" title="Simulated clock">
        {snap.clock}
        {paused ? ' · paused' : ''}
      </span>
    </div>
  );
}

/** Bell with the number of unread warnings; opens the alerts timeline. */
export function AlertsBell() {
  const sc = useAppStore((s) => s.scenario);
  const snap = useAppStore((s) => s.scenarioSnap);
  const setScenario = useAppStore((s) => s.setScenario);
  if (!snap) return null;
  const unread = snap.alerts.filter((a) => a.id > sc.seenAlerts && a.level !== 'info');
  const worst = unread.some((a) => a.level === 'critical') ? 'critical' : unread.length ? 'crowded' : '';
  const open = sc.drawer === 'alerts';
  return (
    <button
      type="button"
      className={`ibtn bell ${open ? 'on' : ''}`}
      title="Crowd alerts"
      aria-label={unread.length ? `Crowd alerts, ${unread.length} new` : 'Crowd alerts'}
      aria-pressed={open}
      onClick={() => setScenario({ drawer: open ? null : 'alerts', seenAlerts: snap.alerts[0]?.id ?? sc.seenAlerts })}
    >
      <Icon name="bell" />
      {unread.length ? <span className={`badge ${worst}`}>{unread.length > 9 ? '9+' : unread.length}</span> : null}
    </button>
  );
}

const FIELDS = [
  { key: 'entryPerMin', label: 'People entering per minute', min: 0, max: 2000, step: 5 },
  { key: 'alightPerTrain', label: 'Getting off each train', min: 0, max: 6000, step: 50 },
  { key: 'trainsPerHour', label: 'Trains per hour', min: 1, max: 30, step: 1 },
  { key: 'capacity', label: 'Station capacity', min: 1000, max: 200000, step: 500 },
];

/**
 * "Simulation" header menu (opens on hover or click): choose the area(s) and how busy, then start.
 * While running it also holds the controls: pause, stop, hold entry, crowded train.
 */
export function SimMenu() {
  const sc = useAppStore((s) => s.scenario);
  const snap = useAppStore((s) => s.scenarioSnap);
  const setScenario = useAppStore((s) => s.setScenario);
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [areas, setAreas] = useState(sc.focus);
  const [level, setLevel] = useState(sc.preset);
  const [surgePf, setSurgePf] = useState('PF1');
  const wrap = useRef(null);
  const timer = useRef(0);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (wrap.current && !wrap.current.contains(e.target)) {
        setOpen(false);
        setPinned(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setPinned(false);
      }
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const enter = () => {
    clearTimeout(timer.current);
    setOpen(true);
  };
  const leave = () => {
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      // Stay open while typing in it or after a click opened it
      if (pinned || wrap.current?.contains(document.activeElement)) return;
      setOpen(false);
    }, 280);
  };

  const toggleArea = (id) => setAreas((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]));
  const base = { ...PRESETS[level], capacity: defaultCapacity() };
  const setNum = (f, raw) => {
    const v = Math.max(f.min, Math.min(f.max, Number(raw) || 0));
    setScenario({ custom: { ...sc.custom, [f.key]: v } });
    if (sc.running) scenarioRunner.setParams({ [f.key]: v });
  };
  const start = () => {
    scenarioRunner.start(level, areas);
    setOpen(false);
    setPinned(false);
  };
  const changed = sc.running && (level !== sc.preset || areas.join() !== sc.focus.join());

  return (
    <div className="simmenu" ref={wrap} onMouseEnter={enter} onMouseLeave={leave}>
      <button
        type="button"
        className={`hbtn ${sc.running ? 'live' : ''}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setOpen(!pinned);
          setPinned(!pinned);
        }}
      >
        <Icon name="crowd" />
        <span>Simulation</span>
        {sc.running ? <i className="live-dot" aria-label="running" /> : null}
        <Icon name="chevD" size="sm" />
      </button>

      {open ? (
        <div className="simpop" role="dialog" aria-label="Crowd simulation">
          <div className="simpop-sec">
            <h4>Area</h4>
            <div className="chips" role="group" aria-label="Area">
              <button type="button" className={areas.length ? '' : 'on'} aria-pressed={!areas.length} onClick={() => setAreas([])}>
                Whole station
              </button>
              {FOCUS_AREAS.map((a) => (
                <button key={a.id} type="button" className={areas.includes(a.id) ? 'on' : ''} aria-pressed={areas.includes(a.id)} onClick={() => toggleArea(a.id)}>
                  {a.name}
                </button>
              ))}
            </div>
            <p className="hint">Pick one or more. The rest of the station stays light.</p>
          </div>

          <div className="simpop-sec">
            <h4>Crowd</h4>
            <div className="levels" role="radiogroup" aria-label="Crowd">
              {Object.entries(PRESETS).map(([key, p]) => (
                <label key={key} className={`${level === key ? 'on' : ''} pr-${key}`}>
                  <input type="radio" name="sim-level" value={key} checked={level === key} onChange={() => setLevel(key)} />
                  <b>{p.label}</b>
                  <small>{p.hint}</small>
                </label>
              ))}
            </div>
          </div>

          <details className="simpop-sec nums">
            <summary>
              <Icon name="chevR" size="sm" />
              Numbers
            </summary>
            {FIELDS.map((f) => (
              <label key={f.key} className="num">
                <span>{f.label}</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={f.min}
                  max={f.max}
                  step={f.step}
                  value={sc.custom[f.key] ?? base[f.key]}
                  onChange={(e) => setNum(f, e.target.value)}
                />
              </label>
            ))}
            {Object.keys(sc.custom).length ? (
              <button type="button" className="link" onClick={() => setScenario({ custom: {} })}>
                Reset to {PRESETS[level].label.toLowerCase()} numbers
              </button>
            ) : null}
            <p className="hint">
              Capacity is {ASSUMPTIONS.personsPerM2} person per m² of platforms, FOBs and halls; levels busy {ASSUMPTIONS.levels[0]}%, crowded{' '}
              {ASSUMPTIONS.levels[1]}%, critical {ASSUMPTIONS.levels[2]}%. Assumptions — {ASSUMPTIONS.note}.
            </p>
          </details>

          {sc.running && snap ? (
            <div className="simpop-sec acts">
              <h4>During the run</h4>
              <div className="row">
                <button type="button" className={`btn ${snap.holdEntry ? 'danger' : ''}`} aria-pressed={snap.holdEntry} onClick={() => scenarioRunner.setHoldEntry(!snap.holdEntry)}>
                  <Icon name="gate" size="sm" />
                  {snap.holdEntry ? 'Open the gates' : 'Hold entry at gates'}
                </button>
              </div>
              <div className="row">
                <button type="button" className="btn" onClick={() => scenarioRunner.surge(surgePf)}>
                  <Icon name="train" size="sm" />
                  Crowded train to
                </button>
                <select aria-label="Platform" value={surgePf} onChange={(e) => setSurgePf(e.target.value)}>
                  {TRAIN_PLATFORMS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : null}

          <div className="simpop-foot">
            {sc.running ? (
              <>
                <button type="button" className="btn" onClick={() => scenarioRunner.togglePause()}>
                  <Icon name={sc.paused ? 'play' : 'pause'} size="sm" />
                  {sc.paused ? 'Resume' : 'Pause'}
                </button>
                <button type="button" className="btn" onClick={() => scenarioRunner.stop()}>
                  <Icon name="stop" size="sm" />
                  Stop
                </button>
                <button type="button" className="btn primary" disabled={!changed} onClick={start}>
                  Restart
                </button>
              </>
            ) : (
              <button type="button" className="btn primary wide" onClick={start}>
                <Icon name="play" size="sm" />
                Start simulation
              </button>
            )}
          </div>
          <p className="simpop-note">Simulated — model output, not live counts. Time runs {SIM_SPEED}× faster.</p>
        </div>
      ) : null}
    </div>
  );
}

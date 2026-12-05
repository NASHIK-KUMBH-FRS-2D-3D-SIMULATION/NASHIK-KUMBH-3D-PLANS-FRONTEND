import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { REGION_GROUPS, SIM_AREA_OF_ZONE } from '../../data/regionGroups.js';
import { ZM } from '../../data/zones.js';
import { ASSUMPTIONS, defaultCapacity, PRESETS, TRAIN_PLATFORMS } from '../../domain/crowdScenario.js';
import { useAppStore } from '../../store/useAppStore.js';
import { Icon } from '../../ui/icons.jsx';
import { dashboardFullscreen } from '../navigation/fullscreen.js';
import { HoldingCard } from './HoldingCard.jsx';
import { AiCard } from './AiAlerts.jsx';
import { EvacuateCard } from './Evacuation.jsx';
import { IncidentReporter } from './Incidents.jsx';
import { crowdViewKind, scenarioRunner } from './scenarioRunner.js';

const fmt = (n) => Math.round(n).toLocaleString('en-IN');

/**
 * Header group (always shown): the Simulation menu, then entered, exited, inside, trains and the
 * simulated clock. Each counter opens its table in the side drawer; before a run they read 0.
 */
export function SimStats() {
  const running = useAppStore((s) => s.scenario.running);
  const paused = useAppStore((s) => s.scenario.paused);
  const drawer = useAppStore((s) => s.scenario.drawer);
  const pinned = useAppStore((s) => s.scenario.pinned);
  const snap = useAppStore((s) => s.scenarioSnap);
  const setScenario = useAppStore((s) => s.setScenario);
  const v = running && snap ? snap : null;
  const item = (view, label, value) => (
    <button
      type="button"
      className={drawer === view ? 'on' : ''}
      aria-pressed={drawer === view}
      onClick={() => setScenario({ drawer: drawer === view && !pinned ? null : view })}
    >
      <small>{label}</small>
      <b>{value}</b>
    </button>
  );
  return (
    <div className={`sim-stats ${v ? '' : 'idle'}`} role="group" aria-label="Crowd simulation">
      <SimMenu />
      {item('entries', 'Entered', fmt(v?.entered ?? 0))}
      {item('exits', 'Exited', fmt(v?.exited ?? 0))}
      {item('inside', 'Inside', fmt(v?.inside ?? 0))}
      {item('trains', 'Trains in / out', v ? `${v.trainsArrived} / ${v.trainsDeparted}` : '0 / 0')}
      <span className="sim-clock" title="Simulated clock">
        <small>{v ? (paused ? 'Paused' : 'Sim time') : 'Simulation'}</small>
        <b>{v ? v.clock : 'Off'}</b>
      </span>
      {/* Last, in its own wrapper: the counters before it hide by position on narrower windows */}
      <span className="dash-wrap">
        <DashboardButton />
      </span>
    </div>
  );
}

/** Opens the command-centre dashboard (all stations, everything to act on) full screen, starting a run if none is going. */
function DashboardButton() {
  const open = useAppStore((s) => s.dashboard);
  const setDashboard = useAppStore((s) => s.setDashboard);
  const toggle = () => {
    // Opens straight onto the figures: with no simulation running, a Kumbh day starts first
    if (!open && !useAppStore.getState().scenario.running) scenarioRunner.start('moderate');
    // The whole screen while it is open (from this click: browsers allow full screen only then)
    if (!open) dashboardFullscreen(true);
    setDashboard(!open);
  };
  return (
    <button type="button" className={`sim-open dash-open ${open ? 'on' : ''}`} aria-pressed={open} title="Command-centre dashboard: all five stations and everything to act on" onClick={toggle}>
      <Icon name="layers" />
      <span>Dashboard</span>
    </button>
  );
}

/** Bell with the number of unread warnings; opens the alerts list. */
export function AlertsBell() {
  const sc = useAppStore((s) => s.scenario);
  const snap = useAppStore((s) => s.scenarioSnap);
  const setScenario = useAppStore((s) => s.setScenario);
  const alerts = snap?.alerts ?? [];
  const unread = alerts.filter((a) => a.id > sc.seenAlerts && a.level !== 'info');
  const worst = unread.some((a) => a.level === 'critical') ? 'critical' : unread.length ? 'crowded' : '';
  const open = sc.drawer === 'alerts';
  return (
    <button
      type="button"
      className={`ibtn bell ${open ? 'on' : ''}`}
      title="Crowd alerts"
      aria-label={unread.length ? `Crowd alerts, ${unread.length} new` : 'Crowd alerts'}
      aria-pressed={open}
      onClick={() =>
        setScenario({
          // A pinned sidebar stays open: the bell just shows the alerts
          drawer: open && !sc.pinned ? null : 'alerts',
          seenAlerts: alerts[0]?.id ?? sc.seenAlerts,
        })
      }
    >
      <Icon name="bell" />
      {unread.length ? <span className={`badge ${worst}`}>{unread.length > 9 ? '9+' : unread.length}</span> : null}
    </button>
  );
}

const FIELDS = [
  {
    key: 'entryPerMin',
    label: 'People entering per minute',
    min: 0,
    max: 2000,
    step: 5,
  },
  {
    key: 'alightPerTrain',
    label: 'Getting off each arriving train',
    min: 0,
    max: 6000,
    step: 50,
  },
  {
    key: 'capacity',
    label: 'Station capacity',
    min: 1000,
    max: 200000,
    step: 500,
  },
];

/** Where the 3D view goes when the simulation starts. */
const VIEWS = [
  { id: 'auto', label: 'Auto', hint: 'Best view for the chosen area' },
  { id: 'inside', label: 'Inside', hint: 'Stand at eye level in the area' },
  { id: 'outside', label: 'From above', hint: 'Look down on the area' },
];

/** How fast the people in the 3D view walk (applies at once, also while running). */
const WALK_SPEEDS = [
  { id: 'slow', label: 'Slow', hint: 'elderly, families, heavy luggage' },
  { id: 'normal', label: 'Normal', hint: 'everyday walking pace' },
  { id: 'fast', label: 'Fast', hint: 'hurrying for a train' },
];

/** − value + control for a small whole number. */
function Stepper({ label, value, onChange, min = 0, max = 40 }) {
  const set = (v) => onChange(Math.max(min, Math.min(max, Math.round(Number(v) || 0))));
  return (
    <label className="stepper">
      <span>{label}</span>
      <span className="ctl">
        <button type="button" aria-label={`Fewer ${label.toLowerCase()}`} onClick={() => set(value - 1)}>
          −
        </button>
        <input type="number" inputMode="numeric" min={min} max={max} value={value} onChange={(e) => set(e.target.value)} />
        <button type="button" aria-label={`More ${label.toLowerCase()}`} onClick={() => set(value + 1)}>
          +
        </button>
      </span>
    </label>
  );
}

/**
 * "Simulation" cell: opens a small dialog to pick the area, the crowd level and the trains per
 * hour, then start. While running the same dialog holds the live controls.
 */
function SimMenu() {
  const sc = useAppStore((s) => s.scenario);
  const snap = useAppStore((s) => s.scenarioSnap);
  const setScenario = useAppStore((s) => s.setScenario);
  const [open, setOpen] = useState(false);
  const [regions, setRegions] = useState(sc.regions ?? []);
  const [level, setLevel] = useState(sc.preset);
  const [arrive, setArrive] = useState(sc.trains.arrive ?? PRESETS[sc.preset].trainsPerHour);
  const [depart, setDepart] = useState(sc.trains.depart ?? PRESETS[sc.preset].trainsPerHour);
  const [surgePf, setSurgePf] = useState(TRAIN_PLATFORMS[0].id);
  const [view, setView] = useState(sc.view ?? 'auto');
  const walk = sc.walk ?? 'normal';
  const dialog = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    dialog.current?.querySelector('button, input')?.focus();
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  // Picking a crowd level fills in all its numbers (trains, people, capacity); any can then be changed
  const pickLevel = (key) => {
    setLevel(key);
    setArrive(PRESETS[key].trainsPerHour);
    setDepart(PRESETS[key].trainsPerHour);
    setScenario({ custom: {} });
    // Same level while running: typed numbers were already live, so put the level's back now
    if (sc.running && key === sc.preset && Object.keys(sc.custom).length) {
      const p = { ...PRESETS[key], capacity: defaultCapacity() };
      scenarioRunner.setParams(Object.fromEntries(FIELDS.map((f) => [f.key, p[f.key]])));
    }
  };
  const toggleRegion = (z) => setRegions((a) => (a.includes(z) ? a.filter((x) => x !== z) : [...a, z]));
  const toggleGroup = (zones) => setRegions((a) => (zones.every((z) => a.includes(z)) ? a.filter((x) => !zones.includes(x)) : [...new Set([...a, ...zones])]));
  /** Simulation areas covered by the chosen regions (none chosen = entire station). */
  const focus = [...new Set(regions.map((z) => SIM_AREA_OF_ZONE[z]).filter(Boolean))];
  const base = { ...PRESETS[level], capacity: defaultCapacity() };
  const setNum = (f, raw) => {
    const v = Math.max(f.min, Math.min(f.max, Number(raw) || 0));
    setScenario({ custom: { ...sc.custom, [f.key]: v } });
    if (sc.running) scenarioRunner.setParams({ [f.key]: v });
  };
  const start = () => {
    scenarioRunner.start(level, focus, { arrive, depart }, regions, view);
    setOpen(false);
  };
  const edited = Object.keys(sc.custom).length > 0 || arrive !== PRESETS[level].trainsPerHour || depart !== PRESETS[level].trainsPerHour;
  const changed =
    sc.running &&
    (level !== sc.preset || regions.join() !== (sc.regions ?? []).join() || arrive !== sc.trains.arrive || depart !== sc.trains.depart || view !== sc.view);
  const viewKind = crowdViewKind(regions, view);

  return (
    <div className="simmenu">
      <button type="button" className={`sim-open ${open ? 'on' : ''}`} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="crowd" />
        <span>Simulation</span>
        <Icon name="chevD" size="sm" />
      </button>

      {open
        ? createPortal(
            <div className="sim-modal-wrap" onPointerDown={(e) => e.target === e.currentTarget && setOpen(false)}>
              <div className="sim-modal" role="dialog" aria-modal="true" aria-label="Crowd simulation" ref={dialog}>
                <header>
                  <h3>Crowd simulation</h3>
                  <button type="button" className="ibtn" aria-label="Close" title="Close" onClick={() => setOpen(false)}>
                    <Icon name="x" />
                  </button>
                </header>

                <div className="sim-body">
                  <section>
                    <h4>
                      Area <small>{regions.length ? `${regions.length} selected` : 'entire station'}</small>
                    </h4>
                    <label className={`rg-all ${regions.length ? '' : 'on'}`}>
                      <input type="checkbox" checked={!regions.length} onChange={() => setRegions([])} />
                      <span className="mark" aria-hidden="true" />
                      Entire station
                    </label>
                    <div className="rg-groups">
                      {REGION_GROUPS.map((g) => {
                        const zones = g.zones.filter((z) => SIM_AREA_OF_ZONE[z] && ZM[z]);
                        if (!zones.length) return null;
                        const all = zones.every((z) => regions.includes(z));
                        return (
                          <fieldset key={g.id} className="rg">
                            <legend>
                              <button type="button" className={all ? 'on' : ''} aria-pressed={all} onClick={() => toggleGroup(zones)}>
                                {g.name}
                              </button>
                            </legend>
                            {zones.map((z) => (
                              <label key={z} className={regions.includes(z) ? 'on' : ''}>
                                <input type="checkbox" checked={regions.includes(z)} onChange={() => toggleRegion(z)} />
                                <span className="mark" aria-hidden="true" />
                                <i style={{ background: ZM[z].col }} aria-hidden="true" />
                                {ZM[z].name}
                              </label>
                            ))}
                          </fieldset>
                        );
                      })}
                    </div>
                  </section>

                  <section>
                    <h4>
                      View on start{' '}
                      <small>
                        {viewKind === 'inside'
                          ? `eye level on ${ZM[regions[0]]?.name ?? 'the area'}`
                          : regions.length
                            ? `from above, ${regions.length > 1 ? 'all chosen areas together' : (ZM[regions[0]]?.name ?? 'the area')}`
                            : 'from above, whole station'}
                      </small>
                    </h4>
                    <div className="chips" role="radiogroup" aria-label="View on start">
                      {VIEWS.map((o) => (
                        <button key={o.id} type="button" role="radio" aria-checked={view === o.id} className={view === o.id ? 'on' : ''} title={o.hint} onClick={() => setView(o.id)}>
                          {o.label}
                        </button>
                      ))}
                    </div>
                    <p className="hint">Auto: eye level for one platform or foot over bridge; from above for buildings, open areas and several areas together.</p>
                  </section>

                  <section>
                    <h4>
                      People walk <small>{WALK_SPEEDS.find((o) => o.id === walk)?.hint}</small>
                    </h4>
                    <div className="chips" role="radiogroup" aria-label="People walking speed">
                      {WALK_SPEEDS.map((o) => (
                        <button key={o.id} type="button" role="radio" aria-checked={walk === o.id} className={walk === o.id ? 'on' : ''} onClick={() => setScenario({ walk: o.id })}>
                          {o.label}
                        </button>
                      ))}
                    </div>
                  </section>

                  <section>
                    <h4>Crowd</h4>
                    <div className="seg" role="radiogroup" aria-label="Crowd">
                      {Object.entries(PRESETS).map(([key, p]) => (
                        <button
                          key={key}
                          type="button"
                          role="radio"
                          aria-checked={level === key}
                          className={`${level === key ? 'on' : ''} pr-${key}`}
                          onClick={() => pickLevel(key)}
                        >
                          <b>{p.label}</b>
                          <small>{p.hint}</small>
                        </button>
                      ))}
                    </div>
                  </section>

                  <section>
                    <h4>
                      Numbers <small>filled in for {PRESETS[level].label.toLowerCase()} — change any</small>
                    </h4>
                    <div className="steppers">
                      <Stepper label="Trains arriving / hr" value={arrive} onChange={setArrive} />
                      <Stepper label="Trains departing / hr" value={depart} onChange={setDepart} />
                    </div>
                    <div className="nums">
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
                    </div>
                    {edited ? (
                      <button type="button" className="link" onClick={() => pickLevel(level)}>
                        Reset to the {PRESETS[level].label.toLowerCase()} numbers
                      </button>
                    ) : null}
                    <p className="hint">Capacity is {ASSUMPTIONS.personsPerM2} person per m² of platforms, FOBs and halls (assumption, not verified).</p>
                  </section>

                  {sc.running && snap ? (
                    <section className="acts">
                      <h4>Live controls</h4>
                      <div className="act-grid">
                        <div className={`act ${snap.holdEntry ? 'on' : ''}`}>
                          <span className="act-t">
                            <Icon name="gate" size="sm" />
                            Entry at the gates
                          </span>
                          <small>{snap.holdEntry ? 'Held: no one comes in from outside' : 'Open: people are coming in'}</small>
                          <button
                            type="button"
                            className={`btn ${snap.holdEntry ? 'danger' : ''}`}
                            aria-pressed={snap.holdEntry}
                            onClick={() => scenarioRunner.setHoldEntry(!snap.holdEntry)}
                          >
                            {snap.holdEntry ? 'Open the gates' : 'Hold entry'}
                          </button>
                        </div>
                        <div className="act">
                          <span className="act-t">
                            <Icon name="train" size="sm" />
                            Extra crowded train
                          </span>
                          <small>Arrives in about 4 min, packed</small>
                          <div className="row">
                            <select aria-label="Platform for the crowded train" value={surgePf} onChange={(e) => setSurgePf(e.target.value)}>
                              {TRAIN_PLATFORMS.map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.name}
                                </option>
                              ))}
                            </select>
                            <button type="button" className="btn" onClick={() => scenarioRunner.surge(surgePf)}>
                              Send
                            </button>
                          </div>
                        </div>
                        {snap.holding ? <HoldingCard h={snap.holding} /> : null}
                        <EvacuateCard evac={snap.evac} />
                        <IncidentReporter open={snap.incidents.filter((i) => i.open)} />
                        <AiCard ai={snap.ai} />
                      </div>
                    </section>
                  ) : null}
                </div>

                <footer>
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
                        Apply changes
                      </button>
                    </>
                  ) : (
                    <button type="button" className="btn primary wide" onClick={start}>
                      <Icon name="play" size="sm" />
                      Start simulation
                    </button>
                  )}
                </footer>
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

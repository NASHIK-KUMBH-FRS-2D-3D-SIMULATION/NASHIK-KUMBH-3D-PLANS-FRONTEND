import { useCallback, useEffect, useRef } from 'react';
import { STATION_ID } from '../../data/station.js';
import { useAppStore } from '../../store/useAppStore.js';
import { Icon } from '../../ui/icons.jsx';
import { dashboardFullscreen } from '../navigation/fullscreen.js';
import { useStations } from '../network/useStations.js';
import { fmt, LEVEL_WORD, needs } from '../network/words.js';
import { printReport } from '../scenario/report.js';
import { scenarioRunner } from '../scenario/scenarioRunner.js';


/**
 * Command-centre dashboard (tender Ch. IV item 6: "unified view across all functions"): one
 * see-through strip under the top bar, over the 3D model (which stays in view), read at a glance —
 *   - all five stations side by side, in words (no percentages): how it is, where, what needs
 *     action; a card opens that station's own window (the station end to end);
 *   - "What to do now": only the things to do here, each with its button.
 * The Dashboard button starts the simulation itself, so the strip always has figures; it closes
 * when the simulation is stopped. Nothing the top bar or side panel shows is repeated. SIMULATED.
 */
export function CommandDashboard() {
  const open = useAppStore((s) => s.dashboard);
  const setDashboard = useAppStore((s) => s.setDashboard);
  const running = useAppStore((s) => s.scenario.running);
  const v = useAppStore((s) => (s.scenario.running ? s.scenarioSnap : null));
  const setStationDetail = useAppStore((s) => s.setStationDetail);
  const go = useAppStore((s) => s.setCurrentRegion);
  const openCctv = useAppStore((s) => s.openCctv);
  const stations = useStations();

  useEffect(() => {
    if (!open) return undefined;
    // Escape closes the top-most thing only: a station or camera window open over the strip goes first
    const onKey = (e) => {
      const st = useAppStore.getState();
      if (e.key === 'Escape' && !st.stationDetail && !st.cctv) setDashboard(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, setDashboard]);

  // However it closes (button, ×, Esc, simulation stopped), full screen goes back as it was
  useEffect(() => {
    if (!open) dashboardFullscreen(false);
  }, [open]);

  // Stopping the simulation closes the strip (there is nothing left to show)
  useEffect(() => {
    if (open && !running) setDashboard(false);
  }, [open, running, setDashboard]);

  // The strip's height, for the overlays that sit under it (compass, camera card): it changes with
  // the window width and with what the cards say
  const ro = useRef(null);
  const measure = useCallback((el) => {
    const root = document.documentElement.style;
    ro.current?.();
    ro.current = null;
    if (!el) {
      root.removeProperty('--cd-h');
      return;
    }
    const set = () => root.setProperty('--cd-h', `${Math.ceil(el.getBoundingClientRect().height)}px`);
    set();
    const obs = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(set);
    obs?.observe(el);
    window.addEventListener('resize', set);
    ro.current = () => {
      obs?.disconnect();
      window.removeEventListener('resize', set);
    };
  }, []);

  if (!open || !running) return null;
  const close = () => setDashboard(false);

  if (!v) {
    return (
      <section ref={measure} className="cd" aria-label="Command centre">
        <div className="cd-bar">
          <b>Command centre</b>
          <span className="cd-muted">Getting the five stations ready…</span>
        </div>
      </section>
    );
  }

  const live = stations.filter((r) => r.s);
  const inside = live.reduce((a, r) => a + r.s.inside, 0);
  const faults = v.incidents.filter((i) => i.open);
  const ai = v.ai.events.filter((e) => e.status === 'open');
  // The first piece of advice that is not already one of the items below
  const tip = v.advice.find((a) => !/^(Evacuating|Breakdown|Blockage|Diversion|.*is clear)/.test(a));

  return (
    <section ref={measure} className="cd" aria-label="Command centre">
      <div className="cd-grid">
        <div className="cd-stns">
          {/* First card: the five stations together, the time, Print report and close */}
          <div className="cd-stn cd-all">
            <span className="cd-name">
              <Icon name="layers" size="sm" />
              <span>Command centre</span>
              <button type="button" className="cd-x" aria-label="Close the dashboard" title="Close (Esc)" onClick={close}>
                <Icon name="x" size="sm" />
              </button>
            </span>
            <span className="cd-total">{fmt(inside)}</span>
            <span className="cd-spot">people at the five stations</span>
            <span className="cd-people">
              Time {v.clock} <span className="cd-sim">Simulated</span>
            </span>
            <span className="cd-flags">
              <button type="button" className="cd-btn" onClick={() => printReport(v)} title="Print this station's crowd report (or save it as PDF)">
                <Icon name="print" size="sm" />
                Print report
              </button>
            </span>
          </div>
          {stations.map(({ station, current, s }) => {
            const f = s ? needs(s) : [];
            return (
              <button
                key={station.id}
                type="button"
                className={`cd-stn ${current ? 'cur' : ''}`}
                title={`Open ${station.en}: the whole station in one window`}
                onClick={() => setStationDetail(station.id)}
              >
                <span className="cd-name">
                  <Icon name="building" size="sm" />
                  <span>{station.en}</span>
                  {current ? <small title="The station on the map now">Here</small> : null}
                  <span className="cd-go" aria-hidden="true">
                    <Icon name="open" size="sm" />
                  </span>
                </span>
                {s ? (
                  <>
                    <span className={`cd-state lv-${s.level}`}>
                      <i aria-hidden="true" />
                      {LEVEL_WORD[s.level]}
                    </span>
                    <span className="cd-spot">{s.hotspot ? `at ${s.hotspot.name}` : 'Room everywhere'}</span>
                    <span className="cd-people">{fmt(s.inside)} people inside</span>
                    <span className="cd-flags">
                      {f.length ? f.slice(0, 2).map(([k, t]) => <em key={t} className={k}>{t}</em>) : <em className="ok">Nothing to do</em>}
                      {f.length > 2 ? <em className="more">+{f.length - 2} more</em> : null}
                    </span>
                  </>
                ) : (
                  <span className="cd-muted">Getting ready…</span>
                )}
              </button>
            );
          })}
        </div>

        <div className="cd-act" aria-label="Act now">
          <h3>What to do now · {live.find((r) => r.station.id === STATION_ID)?.station.en}</h3>
          <ul>
            {v.evac?.active ? (
              <li className={v.evac.cleared ? 'ok' : 'crit'}>
                <span>{v.evac.cleared ? `${v.evac.name} clear (${v.evac.tookMin} min)` : `Evacuating ${v.evac.name} — ${fmt(v.evac.people)} left, about ${v.evac.etaMin} min`}</span>
                <button type="button" className="cd-btn" onClick={() => scenarioRunner.endEvacuation()}>
                  End
                </button>
              </li>
            ) : null}
            {faults.map((i) => (
              <li key={`i${i.id}`} className="warn">
                <span>
                  {i.typeLabel}: {i.name}
                  {i.diverted ? ` → diverted to ${i.to.name}` : ''}
                </span>
                {i.to && !i.diverted ? (
                  <button type="button" className="cd-btn" onClick={() => scenarioRunner.divertIncident(i.id)}>
                    Divert
                  </button>
                ) : null}
                <button
                  type="button"
                  className="cd-btn"
                  onClick={() => {
                    close();
                    go(i.zone);
                  }}
                >
                  Show
                </button>
                <button type="button" className="cd-btn primary" onClick={() => scenarioRunner.fixIncident(i.id)}>
                  Put right
                </button>
              </li>
            ))}
            {ai.map((e) => (
              <li key={`a${e.id}`} className="ai">
                <span>
                  {e.label}: {e.place}
                </span>
                <button
                  type="button"
                  className="cd-btn"
                  onClick={() => {
                    close();
                    openCctv(e.pointId, e.camId);
                  }}
                >
                  View camera
                </button>
                <button type="button" className="cd-btn primary" onClick={() => scenarioRunner.closeAiEvent(e.id)}>
                  Done
                </button>
              </li>
            ))}
            {tip && tip !== 'All areas normal' ? (
              <li>
                <span>{tip}</span>
              </li>
            ) : null}
            {!v.evac?.active && !faults.length && !ai.length && (!tip || tip === 'All areas normal') ? (
              <li className="ok">
                <span>Nothing to act on.</span>
              </li>
            ) : null}
          </ul>
        </div>
      </div>
    </section>
  );
}

import { useEffect, useState } from 'react';
import { STATION, stationPath, STATION_ID } from '../../data/station.js';
import { useAppStore } from '../../store/useAppStore.js';
import { Brand } from '../../ui/Brand.jsx';
import { Icon } from '../../ui/icons.jsx';
import { openReport } from '../scenario/report.js';
import { SIM_CHANNEL } from '../scenario/summaryLink.js';

const fmt = (n) => Math.round(n ?? 0).toLocaleString('en-IN');
const mins = (m) => (m == null ? '—' : m < 1 ? 'under 1 min' : `${m} min`);
/** Station state in a word and a short sentence. */
const LEVEL = {
  normal: ['Normal', 'All areas are within capacity.'],
  busy: ['Busy', 'Busy, but within capacity.'],
  crowded: ['Crowded', 'Some areas are close to full.'],
  critical: ['Over capacity', 'Some areas hold more people than is safe.'],
};

/**
 * The running simulation's latest snapshot: this tab's own run if there is one, otherwise the run
 * in another window of this browser (BroadcastChannel; no server).
 */
function useSharedSnap() {
  const local = useAppStore((s) => (s.scenario.running ? s.scenarioSnap : null));
  const localPaused = useAppStore((s) => s.scenario.paused);
  const [remote, setRemote] = useState({ snap: null, paused: false, at: 0 });
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return undefined;
    const ch = new BroadcastChannel(SIM_CHANNEL);
    ch.onmessage = (e) => {
      if (e.data?.type === 'snap') setRemote({ snap: e.data.snap, paused: !!e.data.scenario?.paused, at: Date.now() });
    };
    ch.postMessage({ type: 'hello' });
    return () => ch.close();
  }, []);
  return local ? { snap: local, paused: localPaused, at: 0, local: true } : { ...remote, local: false };
}

/** One figure with its caption. */
const Kpi = ({ value, label, sub, lv }) => (
  <div className={`dm-kpi ${lv ? `lv-${lv}` : ''}`}>
    <small>{label}</small>
    <b>{value}</b>
    {sub ? <span>{sub}</span> : null}
  </div>
);

/** Thin bar showing how full something is. */
const Bar = ({ pct, lv }) => (
  <span className={`fill lv-${lv}`} aria-hidden="true">
    <i style={{ width: `${Math.min(100, pct)}%` }} />
  </span>
);

/**
 * Decision-maker summary (tender Ch. IV item 7): read only, phone friendly. The station's state in
 * one line, the key figures, what to do now, every area, the holding areas, the bridges and the
 * latest alerts. Follows the simulation running in the control-room window of this browser.
 */
export function SummaryView() {
  const { snap: v, paused, at, local } = useSharedSnap();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 2000);
    return () => clearInterval(id);
  }, []);
  // No update for a while (control-room window closed or hidden): say so instead of showing old figures as live
  const stale = v && !local && !paused && now - at > 8000;
  const [word, line] = LEVEL[v?.level ?? 'normal'];
  const alerts = (v?.alerts ?? []).filter((a) => a.level !== 'info').slice(0, 5);

  return (
    <div className="dm-page">
      <header className="dm-top">
        <Brand />
        <div className="dm-title">
          <h1>{STATION.en}</h1>
          <small>Crowd summary · read only</small>
        </div>
        <span className={`dm-live ${v ? (paused ? 'paused' : stale ? 'stale' : 'on') : ''}`}>
          <i aria-hidden="true" />
          {v ? (paused ? 'Paused' : stale ? 'Not updating' : 'Live') : 'Waiting'}
          {v ? <b>{v.clock}</b> : null}
        </span>
      </header>

      {!v ? (
        <main className="dm-main">
          <section className="dm-empty">
            <Icon name="crowd" />
            <h2>No simulation running</h2>
            <p>
              Start a crowd simulation in the station&apos;s 3D view (Simulation in the header). This page follows it on its own, every few seconds, as long as that window stays open in
              this browser.
            </p>
            <a className="dm-btn" href={stationPath(STATION_ID, '3d')}>
              Open the 3D view
            </a>
          </section>
        </main>
      ) : (
        <main className="dm-main">
          {stale ? <p className="dm-warn">No update for a few seconds — keep the control-room window open and visible. Figures below are from {v.clock}.</p> : null}

          <section className={`dm-status lv-${v.level}`} aria-label="Station status">
            <b>{word}</b>
            <span>
              {line} {v.hotspot ? `Busiest: ${v.hotspot.name} at ${v.hotspot.pct}%.` : ''}
            </span>
          </section>

          <section className="dm-kpis" aria-label="Key figures">
            <Kpi label="Inside the station" value={fmt(v.inside)} sub={`${v.pct}% of ${fmt(v.capacity)}`} lv={v.pct >= 100 ? 'critical' : v.pct >= 85 ? 'crowded' : v.pct >= 60 ? 'busy' : 'normal'} />
            <Kpi label="Coming in" value={`${fmt(v.flow.inPerMin)}/min`} sub={`${fmt(v.entered)} so far`} />
            <Kpi label="Going out" value={`${fmt(v.flow.outPerMin)}/min`} sub={`${fmt(v.exited)} so far`} />
            <Kpi
              label="Next train"
              value={v.next ? (v.next.inMin ? `${v.next.inMin} min` : 'Arriving') : '—'}
              sub={v.next ? `${v.next.name} · platform will be ${v.next.projectedPct}%` : 'none due'}
              lv={v.next?.level}
            />
          </section>

          <section className="dm-card">
            <h2>What to do now</h2>
            <ul className="dm-advice">
              {v.advice.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </section>

          <section className="dm-card">
            <h2>Areas</h2>
            <ul className="dm-areas">
              {v.areas.map((a) => (
                <li key={a.id}>
                  <span className="nm">
                    {a.name}
                    <small>
                      {fmt(a.people)} of {fmt(a.cap)} · time here {mins(a.avgMin)}
                      {a.longestMin ? ` (longest ${a.longestMin} min)` : ''}
                    </small>
                  </span>
                  <span className={`pc lv-${a.level}`}>{a.pct}%</span>
                  <Bar pct={a.pct} lv={a.level} />
                </li>
              ))}
              {v.holding ? (
                <li className="hold">
                  <span className="nm">
                    {v.holding.name} <em>outside the station</em>
                    <small>
                      {v.holding.mode === 'hold'
                        ? `Holding ${fmt(v.holding.people)} people`
                        : v.holding.mode === 'release'
                          ? `Letting people through · empty in about ${v.holding.clearMin} min`
                          : 'Not in use'}
                    </small>
                  </span>
                  <span className={`pc lv-${v.holding.level}`}>{v.holding.pct}%</span>
                  <Bar pct={v.holding.pct} lv={v.holding.level} />
                </li>
              ) : null}
            </ul>
          </section>

          <section className="dm-card">
            <h2>{v.flow.bridges.name}</h2>
            <p className={`dm-flow ${v.flow.bridges.twoWay ? 'warn' : ''}`}>
              <span>
                <b>{fmt(v.flow.bridges.toPlatforms)}</b>/min to the platforms
              </span>
              <span>
                <b>{fmt(v.flow.bridges.toExits)}</b>/min leaving
              </span>
              <span>{v.flow.bridges.twoWay ? 'Two-way crowding' : `${v.flow.bridges.pct}% of capacity`}</span>
            </p>
          </section>

          <section className="dm-card">
            <h2>Latest alerts</h2>
            {alerts.length ? (
              <ul className="dm-alerts">
                {alerts.map((a) => (
                  <li key={a.id} className={`lv-${a.level}`}>
                    <span className="tm">{a.clock}</span>
                    <span>
                      <b>{a.type}</b> · {a.location}
                      <small>{a.action}</small>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="dm-none">No warnings.</p>
            )}
          </section>

          <button type="button" className="dm-btn ghost" onClick={() => openReport(v)}>
            <Icon name="print" size="sm" />
            Print / save report
          </button>
        </main>
      )}

      <footer className="dm-foot">Simulated crowd model — planning figures, not live CCTV data.</footer>
    </div>
  );
}

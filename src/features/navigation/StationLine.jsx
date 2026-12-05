import { useCallback, useEffect, useRef, useState } from 'react';
import { arrivedFrom, clearArrival, STATION_ID, STATIONS, switchStation } from '../../data/station.js';
import { useAppStore } from '../../store/useAppStore.js';
import { useStations } from '../network/useStations.js';
import { LEVEL_WORD, PLACE_WORD } from '../network/words.js';

/** Left to right as on the plan: Manmad end on the left, Mumbai end on the right. */
const LINE = [...STATIONS].reverse();
/** Train length on the line (px), the gap it keeps from a station's name, cruising speed (px/s). */
const TRAIN_W = 94;
const GAP = 4;
const SPEED = 170;
/** Wait for the plan to draw before the train sets off; how long it stands before going (ms). */
const START_DELAY_MS = 950;
const STAND_MS = 1300;

const reducedMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
const easeInOut = (u) => (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u));
const runMs = (d) => Math.min(3200, Math.max(1100, (Math.abs(d) / SPEED) * 1000));

/** A short MEMU rake seen from the side, facing right: three trailer cars and the driving car. */
function Train() {
  const cars = [0, 1, 2, 3];
  return (
    <svg viewBox="0 0 94 16" width={TRAIN_W} height="16" aria-hidden="true">
      {cars.map((i) => {
        const x = i * 24;
        const front = i === cars.length - 1;
        return (
          <g key={i}>
            {front ? (
              <path d={`M${x} 3.5h16c3 0 5 1.4 5.8 4.4l.2 1.1v3H${x}z`} fill="#f8fafc" stroke="#334155" strokeWidth="0.9" />
            ) : (
              <rect x={x} y="3.5" width="22" height="8.5" rx="1.2" fill="#f8fafc" stroke="#334155" strokeWidth="0.9" />
            )}
            <rect x={x} y="9.4" width="22" height="1.4" fill="#6d28d9" />
            {[2.5, 8, 13.5].map((wx) => (
              <rect key={wx} x={x + wx} y="5.2" width="3.8" height="2.6" rx="0.5" fill="#1e293b" />
            ))}
            {front ? <path d={`M${x + 17.6} 4.6c1.8.3 3 1.3 3.6 3.2h-3.6z`} fill="#1e293b" /> : null}
            {front ? <circle className="sl-lamp" cx={x + 21} cy="10.9" r="0.9" fill="#fde047" /> : null}
            <circle cx={x + 4.5} cy="13.5" r="1.5" fill="#334155" />
            <circle cx={x + 17.5} cy="13.5" r="1.5" fill="#334155" />
            {i ? <rect x={x - 2} y="8.6" width="2" height="1.2" fill="#334155" /> : null}
          </g>
        );
      })}
    </svg>
  );
}

/**
 * Station line under the map, end to end: the railway as a track line with the five tender
 * stations on it in line order; the station shown is marked. Clicking another station opens it in
 * the same view (2D or 3D). When a station has just been opened this way,
 * a train runs once along the line from the previous station to this one, stops, the station
 * lights up, and the train goes.
 */
export function StationLine() {
  const mode = useAppStore((s) => s.mode);
  // While a crowd simulation runs: each station's fill and warnings (all stations at a glance)
  const byStation = Object.fromEntries(useStations().map((r) => [r.station.id, r.s]));
  const view = mode === '3d' ? '3D' : '2D';
  const trackRef = useRef(null);
  const trainRef = useRef(null);
  const flipRef = useRef(null);
  const btnRefs = useRef({});
  /** 'idle' (no train) · 'run' · 'stand' (station lit) · 'gone' (fading out) */
  const [phase, setPhase] = useState('idle');
  const [leaving, setLeaving] = useState(false);

  const draw = useCallback((x, facing) => {
    if (trainRef.current) trainRef.current.style.transform = `translate(${x - TRAIN_W / 2}px, -14px)`;
    if (flipRef.current) flipRef.current.style.transform = `scaleX(${facing})`;
  }, []);

  /** Centre of station `id`'s name on the line, and its edges (px from the line's left). */
  const spot = useCallback((id) => {
    const track = trackRef.current;
    const btn = btnRefs.current[id];
    if (!track || !btn) return null;
    const t = track.getBoundingClientRect();
    const b = btn.getBoundingClientRect();
    return { mid: (b.left + b.right) / 2 - t.left, left: b.left - t.left, right: b.right - t.left, width: t.width };
  }, []);

  // Arrival run: from the previous station (out from under its name) to this one, once
  useEffect(() => {
    const r = arrivedFrom();
    if (!r || reducedMotion()) {
      if (r) clearArrival();
      return undefined;
    }
    let alive = true;
    let raf = 0;
    const timers = [];
    const later = (fn, ms) => timers.push(window.setTimeout(() => alive && fn(), ms));
    later(() => {
      const from = spot(r.from.id);
      const here = spot(STATION_ID);
      if (!from || !here) return;
      clearArrival();
      const dir = here.mid > from.mid ? 1 : -1;
      // Stop nose-up to this station's name on the side it comes in from (through it if no room)
      let to = dir > 0 ? here.left - GAP - TRAIN_W / 2 : here.right + GAP + TRAIN_W / 2;
      if (to - TRAIN_W / 2 < 0 || to + TRAIN_W / 2 > here.width) to = dir > 0 ? here.right + GAP + TRAIN_W / 2 : here.left - GAP - TRAIN_W / 2;
      const start = from.mid;
      const ms = runMs(to - start);
      draw(start, dir);
      setPhase('run');
      const t0 = performance.now();
      const step = (now) => {
        if (!alive) return;
        const u = Math.min(1, (now - t0) / ms);
        draw(start + (to - start) * easeInOut(u), dir);
        if (u < 1) raf = requestAnimationFrame(step);
        else {
          setPhase('stand');
          later(() => setPhase('gone'), STAND_MS);
          later(() => setPhase('idle'), STAND_MS + 450);
        }
      };
      raf = requestAnimationFrame(step);
    }, START_DELAY_MS);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [draw, spot]);

  const open = (id) => {
    if (id === STATION_ID || leaving) return;
    setLeaving(true);
    switchStation(id, mode);
  };

  return (
    <nav className="stn-line" aria-label="Stations on the line">
      <span className="sl-end" title="Towards Manmad and Bhusawal">
        <span aria-hidden="true">←</span> Manmad
      </span>
      <ol className="sl-track" ref={trackRef}>
        {LINE.map((s) => {
          const cur = s.id === STATION_ID;
          const cls = [cur ? 'cur' : '', cur && phase === 'stand' ? 'halt' : ''].filter(Boolean).join(' ');
          const sum = byStation[s.id];
          return (
            <li key={s.id} className={cls}>
              <button
                ref={(el) => {
                  btnRefs.current[s.id] = el;
                }}
                type="button"
                aria-current={cur ? 'page' : undefined}
                title={`${cur ? `${s.en}: shown now (${view})` : `Open ${s.en} (${view})`}${sum ? ` · simulated: ${LEVEL_WORD[sum.level].toLowerCase()}${sum.hotspot ? ` (${sum.hotspot.name} ${PLACE_WORD[sum.hotspot.level]})` : ''}${sum.critical ? `, ${sum.critical} urgent alert${sum.critical === 1 ? '' : 's'}` : ''}` : ''}`}
                onClick={() => open(s.id)}
              >
                <i className="sl-dot" aria-hidden="true" />
                <span className="sl-name">{s.en}</span>
                <span className="sl-code" aria-hidden="true">
                  {s.code}
                </span>
                {sum ? <span className={`sl-lv lv-${sum.level}${sum.critical ? ' warn' : ''}`} role="img" aria-label={LEVEL_WORD[sum.level]} /> : null}
              </button>
            </li>
          );
        })}
        {/* The rail the train runs on: clipped to the line, under the station names */}
        <span className="sl-rail" aria-hidden="true">
          <span ref={trainRef} className={`sl-train${phase === 'run' || phase === 'stand' ? ' on' : ''}${phase === 'run' ? ' run' : ''}`}>
            <span ref={flipRef}>
              <Train />
            </span>
          </span>
        </span>
      </ol>
      <span className="sl-end" title="Towards Igatpuri and Mumbai">
        Mumbai <span aria-hidden="true">→</span>
      </span>
    </nav>
  );
}

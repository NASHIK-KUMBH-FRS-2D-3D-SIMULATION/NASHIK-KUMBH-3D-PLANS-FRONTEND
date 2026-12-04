import { useCallback, useEffect, useRef, useState } from 'react';
import { STATION_ID, STATIONS, switchStation } from '../../data/station.js';
import { useAppStore } from '../../store/useAppStore.js';

/** Left to right as on the plan: Manmad end on the left, Mumbai end on the right. */
const LINE = [...STATIONS].reverse();
/** Train length on the line (px), the gap it keeps from a station's name, cruising speed (px/s). */
const TRAIN_W = 94;
const GAP = 4;
const SPEED = 150;
/** Time standing at the station shown, and the pause before the next train (ms). */
const DWELL_MS = 3200;
const HEADWAY_MS = 900;
/** Which way the train last travelled (+1 towards Mumbai, −1 towards Manmad), kept across the reload. */
const DIR_KEY = 'nk-line-dir';
const CANCEL = Symbol('cancel');

const readDir = () => {
  try {
    return globalThis.sessionStorage?.getItem(DIR_KEY) === '-1' ? -1 : 1;
  } catch {
    return 1;
  }
};
const saveDir = (d) => {
  try {
    globalThis.sessionStorage?.setItem(DIR_KEY, String(d));
  } catch {
    // storage blocked: the next train simply comes from the Manmad end
  }
};
const reducedMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
const easeOut = (u) => 1 - (1 - u) * (1 - u);
const easeIn = (u) => u * u;
const easeInOut = (u) => (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u));
const runMs = (d) => Math.max(900, (Math.abs(d) / SPEED) * 1000);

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
 * stations on it in line order. A train keeps running on it: it comes in from one end, stops at
 * the station shown (which lights up), departs and runs out at the other end, then the next one
 * comes the other way. Clicking another station sends the train there; it stops, the station
 * lights up, and that station opens in the same view (2D or 3D).
 */
export function StationLine() {
  const mode = useAppStore((s) => s.mode);
  const view = mode === '3d' ? '3D' : '2D';
  const trackRef = useRef(null);
  const trainRef = useRef(null);
  const flipRef = useRef(null);
  const btnRefs = useRef({});
  /** Generation of the running animation: a new run (click, resize) cancels the old one */
  const genRef = useRef(0);
  const posRef = useRef({ x: -TRAIN_W, facing: 1 });
  const goingRef = useRef(null);
  const [goingTo, setGoingTo] = useState(null);
  const [arrived, setArrived] = useState(false);
  const [halt, setHalt] = useState(false);
  const [running, setRunning] = useState(false);

  const draw = useCallback((x, facing) => {
    posRef.current = { x, facing };
    if (trainRef.current) trainRef.current.style.transform = `translate(${x - TRAIN_W / 2}px, -14px)`;
    if (flipRef.current) flipRef.current.style.transform = `scaleX(${facing})`;
  }, []);

  const width = () => trackRef.current?.getBoundingClientRect().width ?? 0;

  /** Where the train stands at station `id` coming in travelling `dir` (centre x), and whether it fits there. */
  const stopAt = useCallback((id, dir) => {
    const track = trackRef.current;
    const btn = btnRefs.current[id];
    if (!track || !btn) return null;
    const t = track.getBoundingClientRect();
    const b = btn.getBoundingClientRect();
    const x = dir > 0 ? b.left - t.left - GAP - TRAIN_W / 2 : b.right - t.left + GAP + TRAIN_W / 2;
    return { x, fits: x - TRAIN_W / 2 >= 0 && x + TRAIN_W / 2 <= t.width };
  }, []);

  const tween = useCallback(
    (gen, from, to, ms, ease, facing) =>
      new Promise((resolve, reject) => {
        const t0 = performance.now();
        const step = (now) => {
          if (genRef.current !== gen) return reject(CANCEL);
          const u = Math.min(1, (now - t0) / ms);
          draw(from + (to - from) * ease(u), facing);
          if (u < 1) requestAnimationFrame(step);
          else resolve();
        };
        requestAnimationFrame(step);
      }),
    [draw]
  );
  const wait = (gen, ms) =>
    new Promise((resolve, reject) => {
      window.setTimeout(() => (genRef.current === gen ? resolve() : reject(CANCEL)), ms);
    });

  /** The train service: in from one end, stop at the station shown, out at the other end, and again. */
  const startService = useCallback(() => {
    const gen = ++genRef.current;
    setHalt(false);
    if (!trackRef.current) return;
    if (reducedMotion()) {
      // Reduced motion: the train simply stands at the station shown
      const d = readDir();
      const s = stopAt(STATION_ID, d);
      if (s) draw(s.fits ? s.x : stopAt(STATION_ID, -d).x, s.fits ? d : -d);
      setRunning(true);
      return;
    }
    const service = async () => {
      let dir = readDir();
      for (;;) {
        // A station at the very end can only be reached from the inner side
        if (!stopAt(STATION_ID, dir)?.fits) dir = -dir;
        const stop = stopAt(STATION_ID, dir);
        if (!stop) return;
        const w = width();
        const start = dir > 0 ? -TRAIN_W / 2 : w + TRAIN_W / 2;
        const end = dir > 0 ? w + TRAIN_W / 2 : -TRAIN_W / 2;
        draw(start, dir);
        setRunning(true);
        await tween(gen, start, stop.x, runMs(stop.x - start) * 1.25, easeOut, dir);
        setHalt(true);
        await wait(gen, DWELL_MS);
        setHalt(false);
        await tween(gen, stop.x, end, runMs(end - stop.x) * 1.25, easeIn, dir);
        await wait(gen, HEADWAY_MS);
        dir = -dir;
      }
    };
    service().catch((e) => {
      if (e !== CANCEL) throw e;
    });
  }, [draw, stopAt, tween]);

  // Start the service once laid out; restart it when the line is resized
  useEffect(() => {
    let timer = 0;
    const restart = () => {
      if (goingRef.current) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(startService, 120);
    };
    restart();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(restart) : null;
    if (ro && trackRef.current) ro.observe(trackRef.current);
    return () => {
      ro?.disconnect();
      window.clearTimeout(timer);
      genRef.current++;
    };
  }, [startService]);

  const open = (id) => {
    if (id === STATION_ID || goingRef.current) return;
    const btn = btnRefs.current[id];
    const track = trackRef.current;
    if (!btn || !track || reducedMotion()) {
      switchStation(id, mode);
      return;
    }
    const t = track.getBoundingClientRect();
    const b = btn.getBoundingClientRect();
    const { x } = posRef.current;
    const dir = (b.left + b.right) / 2 - t.left > x ? 1 : -1;
    saveDir(dir);
    const s = stopAt(id, dir);
    // If the near side has no room, the train runs through and stops just past the station
    const to = s.fits ? s.x : stopAt(id, -dir).x;
    goingRef.current = id;
    setGoingTo(id);
    setHalt(false);
    setRunning(true);
    const gen = ++genRef.current;
    const fallback = window.setTimeout(() => switchStation(id, mode), runMs(to - x) * 1.1 + 1500);
    tween(gen, x, to, Math.min(2600, runMs(to - x)), easeInOut, dir)
      .then(() => {
        setArrived(true);
        window.setTimeout(() => {
          window.clearTimeout(fallback);
          switchStation(id, mode);
        }, 380);
      })
      .catch(() => {});
  };

  const target = LINE.find((s) => s.id === goingTo);

  return (
    <nav className="stn-line" aria-label="Stations on the line">
      <span className="sl-end" title="Towards Manmad and Bhusawal">
        <span aria-hidden="true">←</span> Manmad
      </span>
      <ol className="sl-track" ref={trackRef}>
        {LINE.map((s) => {
          const cur = s.id === STATION_ID;
          const next = s.id === goingTo;
          const cls = [cur && !goingTo ? 'cur' : '', cur && !goingTo && halt ? 'halt' : '', next ? (arrived ? 'cur arrive' : 'next') : '']
            .filter(Boolean)
            .join(' ');
          return (
            <li key={s.id} className={cls}>
              <button
                ref={(el) => {
                  btnRefs.current[s.id] = el;
                }}
                type="button"
                aria-current={cur ? 'page' : undefined}
                title={cur ? `${s.en}: shown now (${view})` : `Open ${s.en} (${view})`}
                onClick={() => open(s.id)}
              >
                <i className="sl-dot" aria-hidden="true" />
                <span className="sl-name">{s.en}</span>
                <span className="sl-code" aria-hidden="true">
                  {s.code}
                </span>
              </button>
            </li>
          );
        })}
        {/* The rail the train runs on: clipped to the line, under the station names */}
        <span className="sl-rail" aria-hidden="true">
          <span ref={trainRef} className={`sl-train${running ? ' on' : ''}${halt ? '' : ' run'}`}>
            <span ref={flipRef}>
              <Train />
            </span>
          </span>
        </span>
      </ol>
      <span className="sl-end" title="Towards Igatpuri and Mumbai">
        Mumbai <span aria-hidden="true">→</span>
      </span>
      <span className="sr-only" role="status" aria-live="polite">
        {target ? `Going to ${target.en}` : ''}
      </span>
    </nav>
  );
}

import { useEffect, useState } from 'react';
import { STATION, stationBySlug, switchStation } from '../../data/station.js';

const EVENT = 'nk:station-change';
let mounted = false;

/**
 * Change station with the change card: the station shown slides away, the next one comes in,
 * then the next station's plan opens in the given view. Falls back to a plain switch when the
 * card is not on screen.
 */
export function changeStation(id, view) {
  if (!mounted) {
    switchStation(id, view);
    return;
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { id, view } }));
}

const reducedMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** One station's name in the card: English, then Marathi and the station code. */
function Name({ st, cls }) {
  return (
    <div className={`stx-name ${cls}`}>
      <b>{st.en}</b>
      <small>
        {st.mr} · {st.code}
      </small>
    </div>
  );
}

/**
 * Station change card (styles in index.html, shared with the card shown while the next page
 * loads). Leaving: the card fades in over the app, the current station's name slides up and away
 * and the next one rises into place while a dot runs from one to the other; then the next station
 * opens. Arriving: index.html already shows the card with the new station; it fades out here.
 */
export function StationChange() {
  /** { to, phase: 'in' | 'show' | 'swap' } while leaving */
  const [leaving, setLeaving] = useState(null);

  useEffect(() => {
    mounted = true;
    // Arriving: fade out the card index.html put up, once the app has drawn
    const boot = document.getElementById('stx-boot');
    let t1 = 0;
    let t2 = 0;
    if (boot) {
      t1 = window.setTimeout(() => {
        boot.classList.remove('show');
        t2 = window.setTimeout(() => boot.remove(), 260);
      }, 650);
    }
    const onChange = (e) => {
      const to = stationBySlug(e.detail?.id);
      if (!to || to.id === STATION.id) return;
      setLeaving((cur) => cur ?? { to, view: e.detail.view, phase: 'in' });
    };
    window.addEventListener(EVENT, onChange);
    return () => {
      mounted = false;
      window.removeEventListener(EVENT, onChange);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);

  // Leaving: in → show (fade in) → swap (names change, dot runs) → open the next station
  useEffect(() => {
    if (!leaving) return undefined;
    const quick = reducedMotion();
    const steps = {
      in: [() => setLeaving((l) => ({ ...l, phase: 'show' })), 20],
      show: [() => setLeaving((l) => ({ ...l, phase: 'swap' })), quick ? 60 : 360],
      swap: [() => switchStation(leaving.to.id, leaving.view), quick ? 150 : 950],
    };
    const [fn, ms] = steps[leaving.phase];
    const t = window.setTimeout(fn, ms);
    return () => window.clearTimeout(t);
  }, [leaving]);

  if (!leaving) return null;
  const cls = `stx${leaving.phase !== 'in' ? ' show' : ''}${leaving.phase === 'swap' ? ' swap' : ''}`;
  return (
    <div className={cls} role="status" aria-live="polite" aria-label={`Changing station to ${leaving.to.en}`}>
      <div className="stx-card">
        <div className="stx-label">Changing station</div>
        <div className="stx-names">
          <Name st={STATION} cls="stx-old" />
          <Name st={leaving.to} cls="stx-new" />
        </div>
        <div className="stx-route">
          <span>{STATION.en}</span>
          <i className="stx-rail">
            <b />
          </i>
          <span className="to">{leaving.to.en}</span>
        </div>
      </div>
    </div>
  );
}

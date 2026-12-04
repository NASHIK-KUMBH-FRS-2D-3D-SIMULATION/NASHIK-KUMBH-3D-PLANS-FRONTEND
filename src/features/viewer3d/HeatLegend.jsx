import { useEffect, useRef, useState } from 'react';
import { HEAT_BANDS } from '../../engines/3d/visualization/HeatMap.js';
import { useAppStore } from '../../store/useAppStore.js';
import { Icon } from '../../ui/icons.jsx';

/** Band range in people per m², for the right-hand column. */
const range = (i) => {
  const lo = i ? HEAT_BANDS[i - 1].upTo : 0;
  const hi = HEAT_BANDS[i].upTo;
  return hi === Infinity ? `${lo}+` : `${lo} – ${hi}`;
};

/** Each colour in everyday words: what it is, and what it means. */
const PLAIN = [
  ['Comfortable', 'Plenty of space. People walk freely.'],
  ['Getting busy', 'People start to slow down.'],
  ['Crowded', 'People bump into each other. Guide them to quieter places.'],
  ['Very crowded', 'People can hardly move. Stop more people coming in.'],
  ['Danger', 'Risk of a crush. Clear the area now.'],
];

/**
 * Crowd heat map key (3D, while the "Heat map" layer is on): a small button with the colour ramp.
 * It opens a card that explains each colour in plain words, one level per row, with the
 * people-per-m² figure alongside.
 */
export function HeatLegend() {
  const on = useAppStore((s) => !!s.layers.heat);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  // Close on Escape or a click elsewhere
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    const onDown = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [open]);

  if (!on) return null;
  return (
    <div className="heat-wrap" ref={ref}>
      {open ? (
        <div className="heat-card" role="dialog" aria-label="What the heat map colours mean">
          <div className="hc-head">
            <div>
              <b>How crowded is it?</b>
              <span>The floor colour shows how many people are standing there.</span>
            </div>
            <button type="button" className="hc-x" aria-label="Close" title="Close" onClick={() => setOpen(false)}>
              <Icon name="x" size="sm" />
            </button>
          </div>
          <div className="hc-cols" aria-hidden="true">
            <span>Level</span>
            <span>People per m²</span>
          </div>
          <ol className="hc-list">
            {HEAT_BANDS.map((b, i) => (
              <li key={b.label}>
                <i style={{ background: b.color }} aria-hidden="true" />
                <div className="hc-text">
                  <b>{PLAIN[i][0]}</b>
                  <p>{PLAIN[i][1]}</p>
                </div>
                <span className="hc-num">{range(i)}</span>
              </li>
            ))}
          </ol>
          <p className="hc-foot">Simulated data, not live camera data.</p>
        </div>
      ) : null}
      <button
        type="button"
        className={`heat-key ${open ? 'on' : ''}`}
        title="What the heat map colours mean"
        aria-label="What the heat map colours mean"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <span className="hk-ramp" aria-hidden="true">
          {HEAT_BANDS.map((b) => (
            <i key={b.label} style={{ background: b.color }} />
          ))}
        </span>
        <Icon name="info" size="sm" />
      </button>
    </div>
  );
}

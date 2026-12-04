import { useEffect, useRef, useState } from 'react';
import { HEAT_BANDS } from '../../engines/3d/visualization/HeatMap.js';
import { useAppStore } from '../../store/useAppStore.js';
import { Icon } from '../../ui/icons.jsx';

/** Band range in people per m². */
const range = (i) => {
  const lo = i ? HEAT_BANDS[i - 1].upTo : 0;
  const hi = HEAT_BANDS[i].upTo;
  return hi === Infinity ? `${lo} or more people per m²` : `${lo} to ${hi} people per m²`;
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
 * It opens a light, see-through card that explains the colours in plain words, for anyone; the
 * working is one click further for those who want it.
 */
export function HeatLegend() {
  const on = useAppStore((s) => !!s.layers.heat);
  const running = useAppStore((s) => !!s.scenarioSnap);
  const [open, setOpen] = useState(false);
  const [more, setMore] = useState(false);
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
              <span>The colour on the floor shows how many people are there.</span>
            </div>
            <button type="button" className="hc-x" aria-label="Close" title="Close" onClick={() => setOpen(false)}>
              <Icon name="x" size="sm" />
            </button>
          </div>
          <ol className="hc-list">
            {HEAT_BANDS.map((b, i) => (
              <li key={b.label}>
                <i style={{ background: b.color }} aria-hidden="true" />
                <div>
                  <b>{PLAIN[i][0]}</b>
                  <p>{PLAIN[i][1]}</p>
                  <small>{range(i)}</small>
                </div>
              </li>
            ))}
          </ol>
          <button type="button" className="hc-more" aria-expanded={more} onClick={() => setMore(!more)}>
            {more ? 'Hide the details' : 'How is this worked out?'}
          </button>
          {more ? (
            <div className="hc-detail">
              <p>
                {running
                  ? 'A crowd simulation is running: each area shows the number of people the simulation has there now.'
                  : 'No simulation is running: every walking passenger counts as one person. Start a simulation to see crowds build up.'}
              </p>
              <p>People are counted in small squares of 1.5 m on platforms, bridges, halls and forecourts. From above, roofs turn see-through.</p>
              <p className="hc-note">Simulated, not live camera data. The levels are a planning guide (after Fruin’s levels of service), not yet checked against a Railways standard.</p>
            </div>
          ) : null}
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

import { useState } from 'react';
import { HEAT_BANDS } from '../../engines/3d/visualization/HeatMap.js';
import { useAppStore } from '../../store/useAppStore.js';
import { Icon } from '../../ui/icons.jsx';
import { Modal } from '../../ui/Modal.jsx';

/** Band range text, persons/m². */
const range = (i) => {
  const lo = i ? HEAT_BANDS[i - 1].upTo : 0;
  const hi = HEAT_BANDS[i].upTo;
  return hi === Infinity ? `${lo} and over` : `${lo} – ${hi}`;
};

/** What each band means for the people in it, and for the station staff (planning guide). */
const MEANING = [
  ['People walk at their own pace and can overtake easily.', 'Normal working.'],
  ['Walking speed is limited; overtaking takes effort.', 'Watch the trend; keep stairs and FOBs clear.'],
  ['People shuffle and touch now and then; cross-flows get difficult.', 'Announce, guide people to the less busy FOB or platform end, watch platform edges.'],
  ['Movement nearly stops; people are pressed together.', 'Hold entry at the gates, open extra exits, deploy staff and RPF.'],
  ['Risk of a crowd crush.', 'Stop entry, divert arrivals, clear the area; raise the stampede alert.'],
];

/**
 * Crowd heat map key (3D, while the "Heat map" layer is on): a small button with the colour ramp;
 * clicking it opens a window explaining what the colours show and each level, one by one.
 */
export function HeatLegend() {
  const on = useAppStore((s) => !!s.layers.heat);
  const running = useAppStore((s) => !!s.scenarioSnap);
  const [open, setOpen] = useState(false);
  if (!on) return null;
  return (
    <>
      <button type="button" className="heat-key" title="Crowd heat map: what the colours mean" aria-label="Crowd heat map: what the colours mean" onClick={() => setOpen(true)}>
        <span className="hk-ramp" aria-hidden="true">
          {HEAT_BANDS.map((b) => (
            <i key={b.label} style={{ background: b.color }} />
          ))}
        </span>
        <Icon name="info" size="sm" />
      </button>

      <Modal open={open} title="Crowd heat map" onClose={() => setOpen(false)}>
        <div className="heat-help">
          <section>
            <h3>What it shows</h3>
            <p>
              How crowded each walkable floor is — platforms, foot over bridge decks, booking and waiting halls,
              forecourts and holding areas — as <b>persons per square metre</b>. The tender asks the command
              centre for a crowd heat map with density monitoring; this is its view in the 3D twin.
            </p>
          </section>

          <section>
            <h3>How it is worked out</h3>
            <ul>
              <li>From the simulated crowd (not from camera analytics): people are counted on a 1.5 m grid and smoothed.</li>
              <li>
                {running
                  ? 'A simulation is running: each area is scaled to the number of people the simulation has there now.'
                  : 'No simulation is running: each walking passenger counts as one person. Start a simulation to see crowds build up.'}
              </li>
              <li>Seen from above, the colours float just over people’s heads and the roofs turn see-through; at eye level they lie on the floor.</li>
            </ul>
          </section>

          <section>
            <h3>The levels, one by one</h3>
            <ol className="hh-levels">
              {HEAT_BANDS.map((b, i) => (
                <li key={b.label}>
                  <i style={{ background: b.color }} aria-hidden="true" />
                  <div>
                    <b>
                      {b.label} <span>{range(i)} persons / m²</span>
                    </b>
                    <p>{MEANING[i][0]}</p>
                    <p className="hh-do">{MEANING[i][1]}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <p className="hh-note">
            Levels are a planning guide after Fruin’s pedestrian levels of service — ENGINEERING REFERENCE
            REQUIRED – NOT VERIFIED against an Indian Railways crowd standard. Simulated data, not live.
          </p>
        </div>
      </Modal>
    </>
  );
}

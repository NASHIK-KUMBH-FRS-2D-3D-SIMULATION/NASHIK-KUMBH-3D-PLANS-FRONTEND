import { useState } from 'react';
import { EVAC_AREAS } from '../../domain/crowdScenario.js';
import { Icon } from '../../ui/icons.jsx';
import { scenarioRunner } from './scenarioRunner.js';

const fmt = (n) => Math.round(n).toLocaleString('en-IN');

/** Where an evacuation stands, in a line. */
function evacLine(e) {
  if (e.cleared) return `${e.name} is clear — took ${e.tookMin} min. End the evacuation when it is safe.`;
  return `${fmt(e.people)} of ${fmt(e.start)} people still to leave · clear in about ${e.etaMin} min`;
}

/** Progress of an evacuation: how much of the area has left. */
const Progress = ({ e }) => (
  <span className="evac-bar">
    <span className={`fill ${e.cleared ? 'lv-normal' : 'lv-critical'}`} aria-hidden="true">
      <i style={{ width: `${e.pctDone}%` }} />
    </span>
    <b>{e.pctDone}% out</b>
  </span>
);

/**
 * Simulation dialog card (tender Ch. IV item 3, "evacuation options"): pick an area and evacuate it;
 * while it runs, how far it has got and "End evacuation".
 * @param {{ evac: any }} props
 */
export function EvacuateCard({ evac }) {
  const [area, setArea] = useState(EVAC_AREAS.find((a) => a.id !== 'STATION')?.id ?? 'STATION');
  const active = evac?.active ? evac : null;
  return (
    <div
      className={`act act-wide evac-card ${active ? 'on' : ''}`}
      title="Nobody goes in, its trains wait outside, people walk out by the nearest open exits (shown on the model)"
    >
      <span className="act-t">
        <Icon name="alert" size="sm" />
        Evacuate an area
        {active ? <span className="inc-count">{active.cleared ? 'Clear' : 'Running'}</span> : null}
      </span>
      {active ? (
        <>
          <small>
            <b>{active.name}</b> since {active.clock}: {evacLine(active)}
          </small>
          <Progress e={active} />
          <div className="row">
            <button type="button" className="btn" onClick={() => scenarioRunner.endEvacuation()}>
              End evacuation
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="row">
            <select aria-label="Area to evacuate" value={area} onChange={(e) => setArea(e.target.value)}>
              {EVAC_AREAS.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <button type="button" className="btn danger" onClick={() => scenarioRunner.startEvacuation(area)}>
              Evacuate
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/**
 * Side panel banner, above every tab while an evacuation runs: the area, people left, time to
 * clear, the exit routes, and "End evacuation".
 * @param {{ evac: any, onShow?: () => void }} props
 */
export function EvacBanner({ evac, onShow }) {
  if (!evac?.active) return null;
  return (
    <section className={`evac-banner ${evac.cleared ? 'done' : ''}`} aria-label="Evacuation">
      <span className="evac-what">
        <b>{evac.cleared ? `✓ ${evac.name} is clear` : `Evacuating ${evac.name}`}</b>
        <small>{evacLine(evac)}</small>
        <small>Exit routes: {evac.exits.join(' · ')}</small>
        <Progress e={evac} />
      </span>
      <span className="inc-btns">
        {onShow ? (
          <button type="button" className="btn" onClick={onShow}>
            Show
          </button>
        ) : null}
        <button type="button" className="btn primary" onClick={() => scenarioRunner.endEvacuation()}>
          End evacuation
        </button>
      </span>
    </section>
  );
}

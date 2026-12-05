import { useState } from 'react';
import { ASSETS } from '../../domain/assets.js';
import { INCIDENT_TYPES } from '../../domain/crowdScenario.js';
import { useAppStore } from '../../store/useAppStore.js';
import { Icon } from '../../ui/icons.jsx';
import { scenarioRunner } from './scenarioRunner.js';

/** Assets grouped as the dropdown shows them: bridges, each bridge's stairs / lifts, entries and exits. */
const GROUPS = [...new Set(ASSETS.map((a) => a.group))].map((g) => ({ name: g, items: ASSETS.filter((a) => a.group === g) }));

/**
 * Simulation dialog card (tender Ch. IV item 5): report a breakdown or a blockage at any bridge,
 * lift, escalator, stair or gate — or let the demo pick one — and see it handled like the real
 * thing: alert, marker on the model, the way round, and a "Put right" button in the side panel.
 * @param {{ open: Array<{ asset: string }> }} props
 */
export function IncidentReporter({ open }) {
  const [asset, setAsset] = useState(ASSETS.find((a) => a.kind === 'esc')?.id ?? ASSETS[0]?.id);
  const [type, setType] = useState('breakdown');
  const busy = new Set(open.map((i) => i.asset));
  return (
    <div className="act act-wide inc-card" title="The model shows it, suggests the way round, and the crowd feels it">
      <span className="act-t">
        <Icon name="alert" size="sm" />
        Breakdown or blockage
        {open.length ? <span className="inc-count">{open.length} open</span> : null}
      </span>
      <div className="row">
        <select aria-label="What broke down or is blocked" value={asset} onChange={(e) => setAsset(e.target.value)}>
          {GROUPS.map((g) => (
            <optgroup key={g.name} label={g.name}>
              {g.items.map((a) => (
                <option key={a.id} value={a.id} disabled={busy.has(a.id)}>
                  {a.name}
                  {busy.has(a.id) ? ' (already reported)' : ''}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>
      <div className="row">
        <span className="seg2" role="radiogroup" aria-label="What happened">
          {Object.entries(INCIDENT_TYPES).map(([id, t]) => (
            <button key={id} type="button" role="radio" aria-checked={type === id} className={type === id ? 'on' : ''} title={t.hint} onClick={() => setType(id)}>
              {t.label}
            </button>
          ))}
        </span>
        <button type="button" className="btn" disabled={busy.has(asset)} onClick={() => scenarioRunner.reportIncident(asset, type)}>
          Report
        </button>
        <button type="button" className="btn ghost" title="Demo: something somewhere breaks down or gets blocked" onClick={() => scenarioRunner.randomIncident()}>
          Random
        </button>
      </div>
    </div>
  );
}

/**
 * Side panel, top of the Alerts tab: breakdowns and blockages still open — what, since when, the
 * way round — with "Show" (go to it on the model), "Divert people" (the other way) and "Put right".
 * @param {{ incidents: any[] }} props
 */
export function OpenIncidents({ incidents }) {
  const go = useAppStore((s) => s.setCurrentRegion);
  const open = incidents.filter((i) => i.open);
  if (!open.length) return null;
  return (
    <section className="inc-open" aria-label="Open breakdowns and blockages">
      <h4>
        Open faults <small>{open.length}</small>
      </h4>
      <ul>
        {open.map((i) => (
          <li key={i.id}>
            <span className="inc-what">
              <b>
                {i.typeLabel} · {i.name}
              </b>
              <small>
                Since {i.clock} ({i.mins} min) · camera {i.camera ?? '—'}
              </small>
              {i.diverted ? (
                <small className="inc-way on">
                  ↪ Diverting to {i.to.name} since {i.divertedClock}
                </small>
              ) : (
                <small className="inc-way">Way round: {i.reroute.replace(/\.$/, '')}</small>
              )}
            </span>
            <span className="inc-btns">
              <button type="button" className="btn" onClick={() => go(i.zone)} title="Go to it on the model">
                Show
              </button>
              {i.to && !i.diverted ? (
                <button type="button" className="btn divert" onClick={() => scenarioRunner.divertIncident(i.id)} title={`Send people to ${i.to.name}: signs and staff in place`}>
                  Divert people
                </button>
              ) : null}
              <button type="button" className="btn primary" onClick={() => scenarioRunner.fixIncident(i.id)} title="It has been repaired or cleared">
                Put right
              </button>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

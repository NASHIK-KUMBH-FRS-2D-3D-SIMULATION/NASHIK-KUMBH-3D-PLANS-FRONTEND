import { useState } from "react";
import { AI_KINDS } from "../../domain/analytics.js";
import { useAppStore } from "../../store/useAppStore.js";
import { Icon } from "../../ui/icons.jsx";
import { scenarioRunner } from "./scenarioRunner.js";

/**
 * Simulation dialog card (tender Ch. IV items 6, 8, 9): the VMS / AI analytics demo — alerts
 * arriving on their own every few minutes, or one of a chosen kind now. SIMULATED (scripted).
 * @param {{ ai: { auto: boolean, open: number } }} props
 */
export function AiCard({ ai }) {
  const [kind, setKind] = useState("intrusion");
  return (
    <div
      className="act act-wide ai-card"
      title="Alerts the VMS / AI analytics would send, from the camera that would see it. Scripted demo events"
    >
      <span className="act-t">
        <Icon name="eye" size="sm" />
        AI alerts (demo)
        {ai.open ? <span className="ai-count">{ai.open} open</span> : null}
      </span>
      <label className="ai-auto">
        <input
          type="checkbox"
          checked={ai.auto}
          onChange={(e) => scenarioRunner.setAiAuto(e.target.checked)}
        />
        <span className="mark" aria-hidden="true" />
        Automatic, every few minutes
      </label>
      <div className="row">
        <select
          aria-label="Kind of analytics alert"
          value={kind}
          onChange={(e) => setKind(e.target.value)}
        >
          {Object.entries(AI_KINDS).map(([id, k]) => (
            <option key={id} value={id}>
              {k.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="btn"
          onClick={() => scenarioRunner.sendAiEvent(kind)}
        >
          Send
        </button>
      </div>
    </div>
  );
}

/**
 * Side panel, top of the Alerts tab: analytics alerts not yet dealt with — what, where, which
 * camera, how sure — with "View camera" (what it sees) and "Done".
 * @param {{ ai: { events: any[] } }} props
 */
export function OpenAiAlerts({ ai }) {
  const openCctv = useAppStore((s) => s.openCctv);
  const open = ai.events.filter((e) => e.status === "open");
  if (!open.length) return null;
  return (
    <section className="ai-open" aria-label="Open AI analytics alerts">
      <h4>
        AI alerts <small>{open.length}</small>
        <em>simulated</em>
      </h4>
      <ul>
        {open.map((e) => (
          <li key={e.id} className={`lv-${e.level}`}>
            <span className="inc-what">
              <b>
                {e.label} · {e.place}
              </b>
              <small>
                {e.clock} · camera {e.camId} · {e.conf}% sure
              </small>
              <small className="inc-way">Suggested: {e.action}</small>
            </span>
            <span className="inc-btns">
              <button
                type="button"
                className="btn"
                onClick={() => openCctv(e.pointId, e.camId)}
                title="See what this camera sees"
              >
                View camera
              </button>
              <button
                type="button"
                className="btn primary"
                onClick={() => scenarioRunner.closeAiEvent(e.id)}
                title="Dealt with: take it off the model"
              >
                Done
              </button>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

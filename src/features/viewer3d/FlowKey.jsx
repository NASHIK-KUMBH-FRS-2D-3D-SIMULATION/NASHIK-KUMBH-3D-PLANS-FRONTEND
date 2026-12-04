import { useAppStore } from '../../store/useAppStore.js';
import { Icon } from '../../ui/icons.jsx';

/**
 * Flow layer key (3D, while the "Flow" layer is on): what the arrow colours mean; before a run,
 * how to see them.
 */
export function FlowKey() {
  const on = useAppStore((s) => !!s.layers.flow);
  const running = useAppStore((s) => s.scenario.running);
  const twoWay = useAppStore((s) => !!s.scenarioSnap?.flow?.bridges.twoWay);
  if (!on) return null;
  return (
    <div
      className={`flow-key ${twoWay && running ? 'clash' : ''}`}
      role="note"
      aria-label="Flow arrows key"
      title="Green ▲: coming in, or walking to the platforms. Blue ▼: going out, or leaving the platforms. Figures: people per minute."
    >
      {running ? (
        <>
          <span>
            <i className="in" aria-hidden="true">
              ▲
            </i>
            In
          </span>
          <span>
            <i className="out" aria-hidden="true">
              ▼
            </i>
            Out
          </span>
          <small>{twoWay ? 'Two-way crowding' : 'people / min'}</small>
        </>
      ) : (
        <span className="idle">
          <Icon name="flow" size="sm" />
          Start a simulation
        </span>
      )}
    </div>
  );
}

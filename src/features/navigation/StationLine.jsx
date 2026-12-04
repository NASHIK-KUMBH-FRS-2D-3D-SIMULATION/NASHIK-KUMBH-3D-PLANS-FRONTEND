import { STATION_ID, STATIONS, switchStation } from '../../data/station.js';
import { useAppStore } from '../../store/useAppStore.js';

/** Left to right as on the plan: Manmad end on the left, Mumbai end on the right. */
const LINE = [...STATIONS].reverse();

/**
 * Station line under the map, end to end: the railway as a track line with the five tender
 * stations on it in line order. The station shown is marked; one click on another station opens
 * it straight away in the same view (2D or 3D).
 */
export function StationLine() {
  const mode = useAppStore((s) => s.mode);
  const view = mode === '3d' ? '3D' : '2D';
  return (
    <nav className="stn-line" aria-label="Stations on the line">
      <span className="sl-end" title="Towards Manmad and Bhusawal">
        <span aria-hidden="true">←</span> Manmad
      </span>
      <ol className="sl-track">
        {LINE.map((s) => {
          const cur = s.id === STATION_ID;
          return (
            <li key={s.id} className={cur ? 'cur' : ''}>
              <button
                type="button"
                aria-current={cur ? 'page' : undefined}
                title={cur ? `${s.en}: shown now (${view})` : `Open ${s.en} (${view})`}
                onClick={() => (cur ? null : switchStation(s.id, mode))}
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
      </ol>
      <span className="sl-end" title="Towards Igatpuri and Mumbai">
        Mumbai <span aria-hidden="true">→</span>
      </span>
    </nav>
  );
}

import { pointCat6TotalM } from '../../domain/cabling.js';
import { PLAN } from '../../domain/plan.js';
import { useAppStore } from '../../store/useAppStore.js';
import { Icon } from '../../ui/icons.jsx';

const TYPE = { B: 'Bullet', D: 'Dome', P: 'PTZ', F: '4K analytics' };

/**
 * Compact camera point card: the cameras at this point (each with "View": what it sees, in the 3D
 * view), their junction box and Cat-6E cable.
 */
export function CameraCard() {
  const selectedPointId = useAppStore((s) => s.selectedPointId);
  const setSelectedPointId = useAppStore((s) => s.setSelectedPointId);
  const openCctv = useAppStore((s) => s.openCctv);
  const watching = useAppStore((s) => s.cctv?.camId);

  if (!selectedPointId) return null;
  const pt = PLAN.pointById[selectedPointId];
  if (!pt) return null;
  const jb = PLAN.jbById[pt.jbId];

  return (
    <div id="card" role="dialog" aria-label="Camera point details">
      <button
        type="button"
        className="x"
        aria-label="Close"
        title="Close"
        onClick={() => setSelectedPointId(null)}
      >
        <Icon name="x" />
      </button>
      <h3>{pt.label}</h3>

      <dl className="card-rows">
        <dt>{pt.cameras.length > 1 ? 'Cameras' : 'Camera'}</dt>
        <dd>
          {pt.cameras.map((c) => (
            <div key={c.id} className="cam-row">
              <b>{c.id}</b> <span>{TYPE[c.type]}</span>
              <button
                type="button"
                className={`cam-view ${watching === c.id ? 'on' : ''}`}
                title="See what this camera sees (simulated view from the 3D model)"
                aria-label={`View camera ${c.id}`}
                onClick={() => openCctv(pt.id, c.id)}
              >
                <Icon name="eye" size="sm" />
                View
              </button>
            </div>
          ))}
        </dd>

        <dt>Junction box</dt>
        <dd>
          <b>{pt.jbId}</b>
        </dd>

        <dt>Cat-6E cable</dt>
        <dd>
          <b>{jb ? `≈${pointCat6TotalM(pt, jb)} m` : '—'}</b>
        </dd>
      </dl>
    </div>
  );
}

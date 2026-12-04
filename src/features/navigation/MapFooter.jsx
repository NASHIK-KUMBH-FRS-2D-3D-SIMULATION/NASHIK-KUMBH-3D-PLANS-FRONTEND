import { PLAN } from '../../domain/plan.js';
import { useAppStore } from '../../store/useAppStore.js';
import { Icon } from '../../ui/icons.jsx';

const ZONE_NAME = Object.fromEntries(PLAN.zones.map((z) => [z.id, z.name]));

/** Compact fly-through status and controls, shown in place of the legend while Follow runs. */
function FollowStrip() {
  const st = useAppStore((s) => s.followState);
  const send = useAppStore((s) => s.sendFollowCommand);
  const setFollowActive = useAppStore((s) => s.setFollowActive);

  return (
    <div className="ft-follow" role="group" aria-label="Follow fly-through" aria-live="polite">
      <button
        type="button"
        className="ff-btn"
        title={st.paused ? 'Resume (Space)' : 'Pause (Space)'}
        aria-label={st.paused ? 'Resume' : 'Pause'}
        onClick={() => send('pause')}
      >
        <Icon name={st.paused ? 'play' : 'pause'} size="sm" />
      </button>
      <span className="ff-speed">
        <button type="button" title="Slower" aria-label="Slower" onClick={() => send('slower')}>
          <Icon name="slower" size="sm" />
        </button>
        <b>{st.speed}×</b>
        <button type="button" title="Faster" aria-label="Faster" onClick={() => send('faster')}>
          <Icon name="faster" size="sm" />
        </button>
      </span>
      <button
        type="button"
        className="ff-btn"
        title="Stop the fly-through"
        aria-label="Stop"
        onClick={() => setFollowActive(false)}
      >
        <Icon name="stop" size="sm" />
      </button>
      <span className="ff-text">
        <small>
          {st.partIndex}/{st.totalParts}
        </small>
        <span className="ff-part">{st.partName}</span>
        {st.regionId ? (
          <span className="ff-region">
            <Icon name="pin" size="sm" />
            {ZONE_NAME[st.regionId]}
          </span>
        ) : null}
      </span>
    </div>
  );
}

const LEGEND = [
  {
    key: 'B',
    label: 'Bullet',
    mark: (
      <svg width="16" height="10" viewBox="0 0 16 10">
        <rect x="2" y="2" width="12" height="6" rx="1.5" fill="var(--bullet)" />
      </svg>
    ),
  },
  {
    key: 'D',
    label: 'Dome',
    mark: (
      <svg width="12" height="12">
        <circle cx="6" cy="6" r="5" fill="var(--dome)" />
        <circle cx="6" cy="6" r="1.8" fill="#fff" />
      </svg>
    ),
  },
  {
    key: 'P',
    label: 'PTZ',
    mark: (
      <svg width="12" height="12">
        <circle cx="6" cy="6" r="5.4" fill="var(--ptz)" />
        <circle cx="6" cy="6" r="2.4" fill="none" stroke="#fff" />
      </svg>
    ),
  },
  {
    key: 'F',
    label: '4K face recognition',
    mark: (
      <svg width="14" height="10" viewBox="0 0 14 10">
        <rect x="1" y="1" width="9" height="8" rx="1.5" fill="var(--frs)" />
        <circle cx="10" cy="5" r="2.6" fill="#fff" stroke="var(--frs)" strokeWidth="1.2" />
      </svg>
    ),
  },
  {
    key: 'pole',
    label: 'GI pole',
    narrow: 'hide-1500',
    mark: (
      <svg width="10" height="10">
        <rect x="2" y="2" width="6" height="6" fill="var(--pole)" />
      </svg>
    ),
  },
  {
    key: 'jb',
    label: 'Junction box',
    narrow: 'hide-1320',
    mark: (
      <svg width="12" height="12">
        <rect x="1" y="1" width="10" height="10" rx="2" fill="var(--jb)" />
      </svg>
    ),
  },
  {
    key: 'cat6',
    label: 'Cat-6E',
    mark: (
      <svg width="20" height="6">
        <line x1="0" y1="3" x2="20" y2="3" stroke="var(--cat6)" strokeWidth="2" />
      </svg>
    ),
  },
  {
    key: 'ofc',
    label: 'OFC',
    mark: (
      <svg width="20" height="6">
        <line x1="0" y1="3" x2="20" y2="3" stroke="var(--ofc)" strokeWidth="3" />
      </svg>
    ),
  },
  {
    key: 'joint',
    label: 'OFC joint',
    narrow: 'hide-1320',
    mark: (
      <svg width="12" height="12">
        <path d="M6 1 L11 6 L6 11 L1 6 Z" fill="#ea580c" stroke="#fff" strokeWidth="1.2" />
      </svg>
    ),
  },
];

/** Layer toggles in three groups: coverage | cabling | scene. */
const LAYER_GROUPS = [
  [['fov', 'Coverage', 'Camera field of view']],
  [
    ['ofc', 'OFC', 'OFC routes: survey solid, estimated dashed'],
    ['joints', 'OFC joints', 'Highlight OFC joints: branch / straight-through joints and JB fusion splices'],
    ['jb', 'JB', 'Junction boxes'],
    ['cat6', 'Cat-6E', 'Cat-6E cable from each junction box to its cameras, whole station'],
  ],
  [
    ['walk', 'People', 'Passenger movement'],
    ['heat', 'Heat map', 'Crowd density on every platform, bridge deck and forecourt, persons per m² (3D, simulated crowd)', '3d'],
    ['labels', 'Labels', 'Place and camera labels'],
  ],
];

/**
 * Full-width bottom bar: map legend (or fly-through controls while Follow runs) on the left,
 * quick layer toggles on the right.
 */
export function MapFooter() {
  const layers = useAppStore((s) => s.layers);
  const toggleLayer = useAppStore((s) => s.toggleLayer);
  const following = useAppStore((s) => s.followActive && s.followState.partIndex > 0);
  const mode = useAppStore((s) => s.mode);
  const focus = useAppStore((s) => s.legendFocus);
  const setFocus = useAppStore((s) => s.setLegendFocus);
  const clearFocus = useAppStore((s) => s.clearLegendFocus);

  return (
    <>
      {following ? <FollowStrip /> : null}
      <ul className={`ft-legend ${focus.length ? 'has-focus' : ''}`} aria-label="Legend" title="Click an item to highlight it in the plan" hidden={following}>
        {LEGEND.map((l) => {
          const on = focus.includes(l.key);
          return (
          <li key={l.label} className={l.narrow}>
            <button
              type="button"
              className={`lg-btn ${on ? 'on' : ''}`}
              aria-pressed={on}
              title={on ? `Stop highlighting ${l.label}` : `Highlight ${l.label} (add to the highlight); everything else dims`}
              onClick={() => {
                // Cables, junction boxes and joints are layers: switch the layer on to see them
                const layer = { jb: 'jb', cat6: 'cat6', ofc: 'ofc', joint: 'joints' }[l.key];
                if (layer && !on && !layers[layer]) toggleLayer(layer);
                setFocus(l.key);
              }}
            >
              <span className="ft-mark" aria-hidden="true">
                {l.mark}
              </span>
              {l.label}
            </button>
          </li>
          );
        })}
        {focus.length ? (
          <li>
            <button type="button" className="lg-clear" title="Stop highlighting, show everything" onClick={clearFocus}>
              <Icon name="x" size="sm" />
              Show all
            </button>
          </li>
        ) : null}
      </ul>
      <span className="hsp" />
      <div className="ft-layers" role="group" aria-label="Layers">
        <span className="ft-cap">Layers</span>
        <div className="ft-seg">
          {LAYER_GROUPS.map((group, gi) => (
            <span key={gi} className="ft-seg-group">
              {group.filter(([, , , only]) => !only || only === mode).map(([key, label, title]) => (
                <button
                  key={key}
                  type="button"
                  className={`lchip ${layers[key] ? 'on' : ''}`}
                  aria-pressed={!!layers[key]}
                  title={title}
                  onClick={() => toggleLayer(key)}
                >
                  <span className="lchip-dot" aria-hidden="true" />
                  {label}
                </button>
              ))}
            </span>
          ))}
        </div>
      </div>
    </>
  );
}

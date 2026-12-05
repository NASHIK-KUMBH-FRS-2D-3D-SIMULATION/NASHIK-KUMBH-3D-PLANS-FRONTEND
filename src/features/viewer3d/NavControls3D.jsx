import { useEffect, useRef, useState } from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { Icon } from '../../ui/icons.jsx';

const PAD = [
  ['zin', 'zin', 'Zoom in (hold)'],
  ['up', 'chevU', 'Move forward (hold)'],
  ['zout', 'zout', 'Zoom out (hold)'],
  ['left', 'chevL', 'Move left (hold)'],
  ['reset', 'target', 'Reset: back to this region (or the whole station)'],
  ['right', 'chevR', 'Move right (hold)'],
  ['rotL', 'rotL', 'Turn left (hold)'],
  ['down', 'chevD', 'Move back (hold)'],
  ['rotR', 'rotR', 'Turn right (hold)'],
  ['tiltUp', 'tiltUp', 'Tilt up (hold)'],
  ['help', 'help', 'All 3D controls'],
  ['tiltDn', 'tiltDn', 'Tilt down (hold)'],
];

const KEY_ACTIONS = {
  arrowup: 'up',
  arrowdown: 'down',
  arrowleft: 'left',
  arrowright: 'right',
  q: 'rotL',
  e: 'rotR',
  r: 'tiltUp',
  f: 'tiltDn',
};

/**
 * Compass, top left: drag it to turn and tilt, click it for the standard view; the
 * viewing direction (children) reads beside it in the same pill.
 * @param {{ engineRef: import('react').RefObject<import('../../engines/3d/index.js').Engine | null>, needleDeg: number, children?: import('react').ReactNode }} props
 */
export function Compass({ engineRef, needleDeg, children }) {
  const compassDrag = useRef(null);
  return (
    <div className="dock-item dock-compass">
      <button
        id="compass"
        type="button"
        title="Drag to turn and tilt · click: standard view (Manmad end on the left)"
        aria-label="Compass: turn and tilt"
        onPointerDown={(e) => {
          compassDrag.current = { x: e.clientX, y: e.clientY, moved: false };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = compassDrag.current;
          if (!d) return;
          const dx = e.clientX - d.x;
          const dy = e.clientY - d.y;
          if (Math.abs(dx) + Math.abs(dy) > 2) d.moved = true;
          d.x = e.clientX;
          d.y = e.clientY;
          engineRef.current?.turn(dx * 0.012, dy * 0.008);
        }}
        onPointerUp={() => {
          if (compassDrag.current && !compassDrag.current.moved) engineRef.current?.standard();
          compassDrag.current = null;
        }}
      >
        <svg viewBox="0 0 46 46" width="34" height="34" aria-hidden="true">
          <circle cx="23" cy="23" r="19" fill="none" stroke="currentColor" strokeOpacity=".18" strokeWidth="2" />
          <g transform={`rotate(${needleDeg} 23 23)`}>
            <path d="M23 6 L28 23 L18 23 Z" fill="#ef4444" />
            <path d="M23 40 L28 23 L18 23 Z" fill="#94a3b8" />
            <text x="23" y="5.2" fontSize="6" fontWeight="700" textAnchor="middle" fill="currentColor">
              N
            </text>
          </g>
          <circle cx="23" cy="23" r="2.4" fill="#fff" stroke="#334155" />
        </svg>
      </button>
      {children}
    </div>
  );
}

/**
 * 3D navigation ported from the survey HTML: Move / Turn drag mode, hold-to-repeat direction pad,
 * keyboard (arrows, Q/E, R/F, + / −, 0, H) and a controls help card.
 * @param {{ engineRef: import('react').RefObject<import('../../engines/3d/index.js').Engine | null> }} props
 */
export function NavControls3D({ engineRef }) {
  const dragMode = useAppStore((s) => s.dragMode);
  const setDragMode = useAppStore((s) => s.setDragMode);
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => engineRef.current?.setDragMode(dragMode), [dragMode, engineRef]);

  // Keyboard navigation while the 3D view is active
  useEffect(() => {
    const typing = () => /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName ?? '');
    const blocked = () => {
      const st = useAppStore.getState();
      return typing() || st.menuOpen || st.detailsOpen;
    };
    const onDown = (e) => {
      if (blocked()) return;
      const e3 = engineRef.current;
      if (!e3) return;
      const k = e.key.toLowerCase();
      if (k === ' ' && e3.follow.active) {
        e.preventDefault();
        e3.followPause();
        return;
      }
      if (KEY_ACTIONS[k]) {
        e.preventDefault();
        e3.hold(KEY_ACTIONS[k], true);
      } else if (k === '+' || k === '=') e3.dolly(0.8);
      else if (k === '-' || k === '_') e3.dolly(1.25);
      else if (k === '0') useAppStore.getState().setCurrentRegion(null);
      else if (k === 'h') e3.standard();
    };
    const onUp = (e) => {
      const k = e.key.toLowerCase();
      if (KEY_ACTIONS[k]) engineRef.current?.hold(KEY_ACTIONS[k], false);
    };
    const onBlur = () => engineRef.current?.held.clear();
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [engineRef]);

  const padHandlers = (action) => {
    if (action === 'reset') return { onClick: () => engineRef.current?.resetView() };
    if (action === 'help') return { onClick: () => setHelpOpen((v) => !v), 'aria-expanded': helpOpen };
    const stop = (e) => {
      e.currentTarget.classList.remove('on');
      engineRef.current?.hold(action, false);
    };
    return {
      onPointerDown: (e) => {
        e.preventDefault();
        e.currentTarget.classList.add('on');
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // pointer capture is best-effort
        }
        engineRef.current?.hold(action, true);
      },
      onPointerUp: stop,
      onPointerCancel: stop,
      onLostPointerCapture: stop,
    };
  };

  return (
    <>
      <div id="pad3" role="group" aria-label="Move, turn and zoom (hold a button)">
        <div className="pad-mode" role="radiogroup" aria-label="Left-drag action">
          <button
            type="button"
            role="radio"
            aria-checked={dragMode === 'move'}
            className={dragMode === 'move' ? 'on' : ''}
            title="Dragging moves around the station, like a map (right-drag turns)"
            onClick={() => setDragMode('move')}
          >
            <Icon name="move" size="sm" />
            Move
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={dragMode === 'turn'}
            className={dragMode === 'turn' ? 'on' : ''}
            title="Dragging turns and tilts the view (right-drag moves)"
            onClick={() => setDragMode('turn')}
          >
            <Icon name="turn" size="sm" />
            Turn
          </button>
        </div>
        {PAD.map(([action, icon, title]) => (
          <button
            key={action}
            type="button"
            className={action === 'reset' || action === 'help' ? `mid ${action === 'help' && helpOpen ? 'on' : ''}` : ''}
            title={title}
            aria-label={title}
            {...padHandlers(action)}
          >
            <Icon name={icon} />
          </button>
        ))}
      </div>

      {helpOpen ? (
        <div id="help3" role="dialog" aria-label="3D controls">
          <b>3D controls</b>
          <table>
            <tbody>
              <tr>
                <td>Move around</td>
                <td>Drag in Move mode · right-drag in Turn mode · arrow keys · direction pad</td>
              </tr>
              <tr>
                <td>Turn / tilt</td>
                <td>Right-drag in Move mode · drag in Turn mode · Q / E turn · R / F tilt · drag the compass</td>
              </tr>
              <tr>
                <td>Zoom</td>
                <td>Mouse wheel · pinch · + / − keys · hold the zoom buttons</td>
              </tr>
              <tr>
                <td>Views</td>
                <td>Follow (header): fly-through · Street View figure: walk inside at eye level</td>
              </tr>
              <tr>
                <td>Reset</td>
                <td>Centre pad button · 0 whole station · H standard orientation (click the compass)</td>
              </tr>
            </tbody>
          </table>
        </div>
      ) : null}
    </>
  );
}

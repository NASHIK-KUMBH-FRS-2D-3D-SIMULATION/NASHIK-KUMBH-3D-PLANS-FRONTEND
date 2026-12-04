import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

/** Google-style "pegman" figure. */
function Pegman({ size = 26 }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <circle cx="12" cy="5" r="3.3" fill="#f9ab00" stroke="#b06000" strokeWidth=".6" />
      <path
        d="M7.3 10.6c0-1.5 1.2-2.7 2.7-2.7h4c1.5 0 2.7 1.2 2.7 2.7v4.6h-1.9l-.7 7.1h-4.2l-.7-7.1H7.3z"
        fill="#f9ab00"
        stroke="#b06000"
        strokeWidth=".6"
      />
    </svg>
  );
}

/**
 * Street View controls for the 3D view.
 * - Drag the pegman onto any blue (walkable) area — platforms, FOB decks, buildings, forecourts,
 *   holding areas, walkways — and drop it to stand there at eye level.
 * - Click the pegman to show the blue areas and the "go inside" place icons without dragging.
 * - In Street View: drag to look around, click the floor or an arrow to walk, use the stair /
 *   escalator chips to change level, Esc or Exit to return to the 3D map.
 * @param {{ engineRef: import('react').RefObject<any>, street: { active: boolean, place: string, level: string }, dockSlot?: HTMLElement | null }} props
 */
export function StreetView3D({ engineRef, street, dockSlot }) {
  const [drag, setDrag] = useState(null);
  const [armed, setArmed] = useState(false);
  const dragRef = useRef(null);

  useEffect(() => {
    if (!street.active) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') engineRef.current?.streetExit();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [street.active, engineRef]);

  const onPointerDown = (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    dragRef.current = { x0: e.clientX, y0: e.clientY, moved: false };
    try {
      e.currentTarget.setPointerCapture(e.pointerId); // keep receiving moves while over the 3D canvas
    } catch {
      /* capture unavailable: moves still arrive while the pointer stays over the button */
    }
  };

  const onPointerMove = (e) => {
    const d = dragRef.current;
    if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 4) return;
    const eng = engineRef.current;
    if (!d.moved) {
      d.moved = true;
      eng?.streetHighlight(true);
    }
    setDrag({ x: e.clientX, y: e.clientY, place: eng?.streetHover(e.clientX, e.clientY) ?? null });
  };

  const onPointerUp = (e) => {
    const d = dragRef.current;
    dragRef.current = null;
    if (!d) return;
    const eng = engineRef.current;
    if (!d.moved) {
      const on = !armed;
      setArmed(on);
      eng?.streetHighlight(on);
      return;
    }
    setDrag(null);
    setArmed(false);
    if (!eng?.streetDrop(e.clientX, e.clientY)) eng?.streetHighlight(false);
  };

  const onPointerCancel = () => {
    dragRef.current = null;
    setDrag(null);
    engineRef.current?.streetHighlight(false);
  };

  return (
    <>
      {/* The pegman sits in the bottom-right dock beside the compass and heat key */}
      {!street.active && dockSlot
        ? createPortal(
            <button
              type="button"
              className={`sv-dock${armed || drag ? ' on' : ''}${drag ? ' lifted' : ''}`}
              title="Street View: drag onto a blue area to walk inside (click to show the walkable areas)"
              aria-label="Street View. Drag onto a highlighted area to walk inside; click to show walkable areas"
              aria-pressed={armed}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerCancel}
            >
              <Pegman />
            </button>,
            dockSlot
          )
        : null}

      {armed && !drag && !street.active ? (
        <div className="sv-tip" role="status">
          Drag the figure onto a <b>blue area</b> to walk inside, or click a place icon.
        </div>
      ) : null}

      {drag ? (
        <div className={`sv-drag${drag.place ? '' : ' bad'}`} style={{ left: drag.x, top: drag.y }} aria-hidden="true">
          <span>{drag.place ?? 'Not walkable'}</span>
          <Pegman size={34} />
        </div>
      ) : null}

      {street.active ? (
        <>
          <div className="sv-card" role="status" aria-live="polite">
            <Pegman size={22} />
            <div>
              <b>{street.place || 'Street View'}</b>
              <span>Street View · {street.level}</span>
            </div>
            <button type="button" onClick={() => engineRef.current?.streetExit()} aria-label="Exit Street View">
              Exit
            </button>
          </div>
          <div className="sv-hint">
            Drag to look around · Click the floor or an arrow to walk · Stair chips change level · ↑ ↓ walk, ← → turn · Esc
            to exit
          </div>
        </>
      ) : null}
    </>
  );
}

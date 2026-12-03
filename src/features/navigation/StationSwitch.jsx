import { useEffect, useRef, useState } from 'react';
import { STATION, STATIONS, switchStation } from '../../data/station.js';
import { Icon } from '../../ui/icons.jsx';

/**
 * Header station switch (in place of the station title): the station shown, and a list of the
 * five tender stations in line order (Mumbai end → Manmad end). Choosing one reloads the app on
 * that station's plan, 2D and 3D.
 */
export function StationSwitch() {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', onDoc);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onDoc);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  return (
    <div className="stn-switch" ref={rootRef}>
      <h1>
        <button
          type="button"
          className={`stn-btn ${open ? 'on' : ''}`}
          aria-haspopup="listbox"
          aria-expanded={open}
          title="Switch station"
          onClick={() => setOpen((v) => !v)}
        >
          <span className="stn-title">
            {STATION.en} <span className="stn-rs">Railway Station</span>
          </span>
          <Icon name="chevD" />
        </button>
      </h1>

      {open ? (
        <div className="stn-pop" role="listbox" aria-label="Station">
          <div className="stn-pop-head">Stations · Mumbai end → Manmad end</div>
          {STATIONS.map((s) => {
            const cur = s.id === STATION.id;
            return (
              <button
                key={s.id}
                type="button"
                role="option"
                aria-selected={cur}
                className={`stn-opt ${cur ? 'cur' : ''}`}
                onClick={() => {
                  setOpen(false);
                  switchStation(s.id);
                }}
              >
                <span className="stn-code">{s.code}</span>
                <span className="stn-name">
                  <b>{s.en}</b>
                  <small>{s.mr}</small>
                </span>
                {cur ? <span className="stn-cur">Showing</span> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

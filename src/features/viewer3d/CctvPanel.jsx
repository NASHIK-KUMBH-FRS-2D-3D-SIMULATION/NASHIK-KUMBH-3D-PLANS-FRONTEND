import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ZM } from '../../data/zones.js';
import { pointCat6TotalM } from '../../domain/cabling.js';
import { PLAN } from '../../domain/plan.js';
import { useAppStore } from '../../store/useAppStore.js';
import { Icon } from '../../ui/icons.jsx';

const TYPE = { B: 'Bullet', D: 'Dome', P: 'PTZ', F: '4K analytics' };
/** Frames per second of the view (each frame is a render of the model from the camera). */
const FPS = 5;

/** Every camera, in plan order, with its point: for Previous / Next within the same area. */
const ALL = PLAN.points.flatMap((p) => p.cameras.map((c) => ({ pointId: p.id, camId: c.id, zone: p.zone, label: p.label, jbId: p.jbId })));

/**
 * CCTV view panel (tender Ch. IV items 6 and 8): a side panel from the right, half the screen wide
 * and the full height (like the station window), the model in view beside it — the chosen camera's
 * view, large, with a CCTV-style overlay (camera ID, clock, recording dot); under it where the
 * camera is, its junction box and cable, and the other cameras on the same pole (the camera card
 * steps away meanwhile); at the bottom Previous / Next camera in the same area and Show on the model. SIMULATED VIEW from the digital twin — the real system shows
 * the camera's live video from the VMS here.
 * @param {{ engineRef: { current: any } }} props
 */
export function CctvPanel({ engineRef }) {
  const cctv = useAppStore((s) => s.cctv);
  const openCctv = useAppStore((s) => s.openCctv);
  const setSelectedPointId = useAppStore((s) => s.setSelectedPointId);
  const setCurrentRegion = useAppStore((s) => s.setCurrentRegion);
  const clock = useAppStore((s) => (s.scenario.running ? s.scenarioSnap?.clock : null));
  const canvas = useRef(null);
  const [info, setInfo] = useState(null);
  const [now, setNow] = useState(() => new Date());

  // Render the camera's view a few times a second while the panel is open
  useEffect(() => {
    if (!cctv) return undefined;
    const tick = () => {
      const r = engineRef.current?.renderCctv(cctv.pointId, cctv.camId, canvas.current);
      if (r) setInfo((was) => (was?.id === r.id && was?.sweeping === r.sweeping ? was : r));
      setNow(new Date());
    };
    tick();
    const id = setInterval(tick, 1000 / FPS);
    return () => clearInterval(id);
  }, [cctv, engineRef]);

  // Close with Escape
  useEffect(() => {
    if (!cctv) return undefined;
    const onKey = (e) => e.key === 'Escape' && openCctv(null);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [cctv, openCctv]);

  const nav = useMemo(() => {
    if (!cctv) return null;
    const here = ALL.find((c) => c.camId === cctv.camId) ?? ALL.find((c) => c.pointId === cctv.pointId);
    const same = ALL.filter((c) => c.zone === here?.zone);
    const i = same.findIndex((c) => c.camId === here?.camId);
    return { here, same, i };
  }, [cctv]);

  if (!cctv || !nav?.here) return null;
  const { here, same, i } = nav;
  const step = (d) => {
    const next = same[(i + d + same.length) % same.length];
    openCctv(next.pointId, next.camId);
  };
  const pt = PLAN.pointById[here.pointId];
  const jb = pt ? PLAN.jbById[pt.jbId] : null;
  const time = clock ?? now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
  const type = TYPE[info?.type] ?? '';

  // On the page itself (not inside the viewer, which keeps its layers under the top and bottom bars)
  return createPortal(
    <section className="cctv" role="dialog" aria-label={`Camera view ${here.camId}`}>
      <header className="cctv-head">
        <Icon name="eye" />
        <div>
          <h2>{here.camId}</h2>
          <small>
            {type}
            {info?.sweeping ? ' · on tour' : ''} · {here.label}
          </small>
        </div>
        <button type="button" className="sw-x" title="Close (Esc)" aria-label="Close the camera view" onClick={() => openCctv(null)}>
          <Icon name="x" />
        </button>
      </header>

      <div className="cctv-body">
        <div className="cctv-screen">
          <canvas ref={canvas} aria-label="Simulated camera view" />
          <span className="osd tl">{here.camId}</span>
          <span className="osd tr">
            <i className="rec" aria-hidden="true" />
            {time}
          </span>
          <span className="osd bl">SIMULATED VIEW</span>
        </div>

        <dl className="sw-facts cctv-facts">
          <dt>Where</dt>
          <dd>{here.label}</dd>
          <dt>Area</dt>
          <dd>{ZM[here.zone]?.name ?? '—'}</dd>
          <dt>Junction box</dt>
          <dd>{here.jbId ?? '—'}</dd>
          <dt>Cat-6E cable</dt>
          <dd>{pt && jb ? `≈${pointCat6TotalM(pt, jb)} m` : '—'}</dd>
        </dl>

        {pt ? (
          <section className="cctv-pole">
            <h3>{pt.cameras.length > 1 ? `Cameras on this pole (${pt.cameras.length})` : 'Camera on this pole'}</h3>
            <ul>
              {pt.cameras.map((c) => {
                const on = c.id === here.camId;
                return (
                  <li key={c.id} className={on ? 'on' : ''}>
                    <b>{c.id}</b>
                    <span>{TYPE[c.type]}</span>
                    {on ? (
                      <em>Showing now</em>
                    ) : (
                      <button type="button" className="cd-btn" onClick={() => openCctv(pt.id, c.id)}>
                        <Icon name="eye" size="sm" />
                        View
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}
        <p className="cctv-note">Seen from the 3D model at this camera&apos;s place and lens. In the real system this is the camera&apos;s live video from the VMS.</p>
      </div>

      <footer className="cctv-foot">
        <button type="button" className="cd-btn" title="Previous camera in this area" onClick={() => step(-1)} disabled={same.length < 2}>
          <Icon name="chevL" size="sm" />
          Previous
        </button>
        <span className="cctv-n">
          Camera {i + 1} of {same.length} in this area
        </span>
        <button type="button" className="cd-btn" title="Next camera in this area" onClick={() => step(1)} disabled={same.length < 2}>
          Next
          <Icon name="chevR" size="sm" />
        </button>
        <button
          type="button"
          className="cd-btn primary"
          title="Show this camera on the model"
          onClick={() => {
            setCurrentRegion(here.zone);
            setSelectedPointId(here.pointId);
          }}
        >
          <Icon name="target" size="sm" />
          Show on the model
        </button>
      </footer>
    </section>,
    document.body,
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import { PLAN } from '../../domain/plan.js';
import { useAppStore } from '../../store/useAppStore.js';
import { Icon } from '../../ui/icons.jsx';

const TYPE = { B: 'Bullet', D: 'Dome', P: 'PTZ', F: '4K analytics' };
/** Frames per second of the view (each frame is a render of the model from the camera). */
const FPS = 5;

/** Every camera, in plan order, with its point: for Previous / Next within the same area. */
const ALL = PLAN.points.flatMap((p) => p.cameras.map((c) => ({ pointId: p.id, camId: c.id, zone: p.zone, label: p.label })));

/**
 * CCTV view panel (tender Ch. IV items 6 and 8), top left over the 3D model: the chosen camera's
 * view with a CCTV-style overlay (camera ID, type, clock, recording dot), Previous / Next camera in
 * the same area, Show on map, Close. SIMULATED VIEW from the digital twin — the real system shows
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
  const time = clock ?? now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
  const type = TYPE[info?.type] ?? '';

  return (
    <section className="cctv" role="dialog" aria-label={`Camera view ${here.camId}`}>
      <header>
        <span className="cctv-t">
          <b>{here.camId}</b>
          <small>
            {type}
            {info?.sweeping ? ' · tour' : ''} · {here.label}
          </small>
        </span>
        <button type="button" className="ibtn" title="Previous camera in this area" aria-label="Previous camera" onClick={() => step(-1)} disabled={same.length < 2}>
          <Icon name="chevL" />
        </button>
        <span className="cctv-n">
          {i + 1} / {same.length}
        </span>
        <button type="button" className="ibtn" title="Next camera in this area" aria-label="Next camera" onClick={() => step(1)} disabled={same.length < 2}>
          <Icon name="chevR" />
        </button>
        <button
          type="button"
          className="ibtn"
          title="Show this camera on the model"
          aria-label="Show this camera on the model"
          onClick={() => {
            setCurrentRegion(here.zone);
            setSelectedPointId(here.pointId);
          }}
        >
          <Icon name="target" />
        </button>
        <button type="button" className="ibtn" title="Close (Esc)" aria-label="Close the camera view" onClick={() => openCctv(null)}>
          <Icon name="x" />
        </button>
      </header>
      <div className="cctv-screen">
        <canvas ref={canvas} width={480} height={270} aria-label="Simulated camera view" />
        <span className="osd tl">{here.camId}</span>
        <span className="osd tr">
          <i className="rec" aria-hidden="true" />
          {time}
        </span>
        <span className="osd bl">SIMULATED VIEW</span>
      </div>
      <p className="cctv-note">View rendered from the 3D model at this camera&apos;s mount and lens. In the real system: the camera&apos;s live video from the VMS.</p>
    </section>
  );
}

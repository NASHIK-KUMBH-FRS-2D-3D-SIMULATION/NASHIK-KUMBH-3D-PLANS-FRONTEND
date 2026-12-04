import { useCallback, useEffect, useRef, useState } from 'react';
import { WORLD } from '../../data/frame.js';
import { regionAt, ZM } from '../../data/zones.js';
import { camSummary } from '../../domain/cameras.js';
import { PLAN } from '../../domain/plan.js';
import { useAppStore } from '../../store/useAppStore.js';
import { CameraCard } from './CameraCard.jsx';
import {
  FovLayer,
  JointsLayer,
  NetworkAndCamerasLayer,
  OfcLayer,
} from './NetworkAndCamerasLayer.jsx';
import {
  FobsLayer,
  GroundLayer,
  StructLayer,
  TracksLayer,
  WalkwaysLayer,
} from './StaticLayers.jsx';
import { usePanZoom } from './usePanZoom.js';

/**
 * Interactive 2D SVG station CCTV plan with pan/zoom, region focus, obstruction-clipped FOVs,
 * and end-to-end network chain highlighting.
 * @param {{ jumpRequest?: { pointId: string, seq: number } | null }} props
 */
export function Plan2D({ jumpRequest }) {
  const svgRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [hoveredPin, setHoveredPin] = useState(null);
  const [tip, setTip] = useState(null);

  const currentRegion = useAppStore((s) => s.currentRegion);
  const legendFocus = useAppStore((s) => s.legendFocus);
  const setCurrentRegion = useAppStore((s) => s.setCurrentRegion);
  const selectedPointId = useAppStore((s) => s.selectedPointId);
  const setSelectedPointId = useAppStore((s) => s.setSelectedPointId);
  const layers = useAppStore((s) => s.layers);
  const setTourActive = useAppStore((s) => s.setTourActive);
  const cameraDirOverrides = useAppStore((s) => s.cameraDirOverrides);

  const {
    vb,
    scalePxPerUnit,
    aspect,
    goTo,
    focusBox,
    zoomAt,
    onWheel,
    onPointerDown,
    onPointerMove,
    onPointerUp,
  } = usePanZoom(svgRef);

  // Sync SVG viewBox when currentRegion changes
  useEffect(() => {
    if (!currentRegion) {
      focusBox(WORLD, 0.01);
    } else if (ZM[currentRegion]) {
      focusBox(ZM[currentRegion].box, 0.08);
    }
  }, [currentRegion, focusBox]);

  // "Reset" in the footer: back to the whole plan
  const viewResetSeq = useAppStore((s) => s.viewResetSeq);
  useEffect(() => {
    if (viewResetSeq) focusBox(WORLD, 0.01);
  }, [viewResetSeq, focusBox]);

  // Zoom directly onto a searched camera point
  useEffect(() => {
    if (!jumpRequest?.pointId) return;
    const pt = PLAN.pointById[jumpRequest.pointId];
    if (!pt) return;
    const timer = window.setTimeout(() => {
      const a = aspect();
      goTo({ x: pt.x - 60, y: pt.y - 60 / a, w: 120, h: 120 / a });
    }, 580);
    return () => window.clearTimeout(timer);
  }, [aspect, goTo, jumpRequest]);

  // Attach non-passive wheel listener for smooth zoom
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, [onWheel]);

  const near = scalePxPerUnit >= 2.2;
  const cur = currentRegion || (near ? regionAt(vb.x + vb.w / 2, vb.y + vb.h / 2) : null);
  const far = !currentRegion && scalePxPerUnit < 1.6;
  const selectedRouteId = selectedPointId ? PLAN.pointById[selectedPointId]?.routeId : null;

  const handleHoverPin = useCallback((z, e) => {
    setHoveredPin(z);
    if (!z || !e) {
      setTip(null);
      return;
    }
    const n = PLAN.regionRows.find((r) => r.zone.id === z)?.n ?? 0;
    setTip({
      x: Math.min(window.innerWidth - 330, e.clientX + 14),
      y: e.clientY + 14,
      title: ZM[z].name,
      sub: `${n} cameras · click to go there`,
    });
  }, []);

  const handleHoverPoint = useCallback((pt, e) => {
    if (!pt || !e) {
      setTip(null);
      return;
    }
    setTip({
      x: Math.min(window.innerWidth - 330, e.clientX + 14),
      y: e.clientY + 14,
      title: pt.label,
      sub: `${camSummary(pt)} · ${pt.jbId}`,
    });
  }, []);

  const handleSelectZone = useCallback(
    (z) => {
      setTourActive(false);
      setTip(null);
      setCurrentRegion(z);
    },
    [setCurrentRegion, setTourActive]
  );

  const svgClasses = [
    dragging ? 'drag' : '',
    currentRegion ? 'focus' : '',
    far ? 'far' : '',
    legendFocus.length ? `lf ${legendFocus.map((k) => `lf-${k}`).join(' ')}` : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <>
      <svg
        ref={svgRef}
        id="map"
        className={svgClasses}
        xmlns="http://www.w3.org/2000/svg"
        aria-label="Station CCTV plan"
        viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
        onPointerDown={(e) => {
          setTourActive(false);
          setDragging(true);
          onPointerDown(e);
        }}
        onPointerMove={(e) => {
          onPointerMove(e);
        }}
        onPointerUp={(e) => {
          setDragging(false);
          const moved = onPointerUp(e);
          if (!moved && e.target === svgRef.current) {
            setSelectedPointId(null);
          }
        }}
        onPointerCancel={(e) => {
          setDragging(false);
          onPointerUp(e);
        }}
        onPointerLeave={() => setTip(null)}
        onDoubleClick={(e) => zoomAt(0.5, e.clientX, e.clientY)}
      >
        <GroundLayer cur={cur} near={near} />
        <TracksLayer cur={cur} />
        <StructLayer cur={cur} />
        {layers.walk ? <WalkwaysLayer cur={cur} /> : null}
        <FobsLayer cur={cur} onSelectFob={handleSelectZone} />
        {layers.ofc ? <OfcLayer cur={cur} selectedRouteId={selectedRouteId} /> : null}
        {layers.ofc || layers.joints ? <JointsLayer highlight={!!layers.joints} scalePxPerUnit={scalePxPerUnit} /> : null}
        <FovLayer
          cur={cur}
          selectedPointId={selectedPointId}
          dirOverrides={cameraDirOverrides}
          visible={layers.fov && (!far || !!selectedPointId)}
        />
        <NetworkAndCamerasLayer
          cur={cur}
          near={near}
          scalePxPerUnit={scalePxPerUnit}
          layers={layers}
          selectedPointId={selectedPointId}
          hoveredPin={hoveredPin}
          onHoverPin={handleHoverPin}
          onSelectZone={handleSelectZone}
          onHoverPoint={handleHoverPoint}
          onSelectPoint={(pt) => setSelectedPointId(pt.id)}
        />
      </svg>

      <div id="zoomc">
        <button type="button" title="Zoom in" onClick={() => zoomAt(1 / 1.5)}>
          +
        </button>
        <button type="button" title="Zoom out" onClick={() => zoomAt(1.5)}>
          −
        </button>
      </div>

      {tip ? (
        <div id="tip" style={{ display: 'block', left: tip.x, top: tip.y }}>
          <b>{tip.title}</b>
          <br />
          {tip.sub}
        </div>
      ) : null}

      <CameraCard />
    </>
  );
}

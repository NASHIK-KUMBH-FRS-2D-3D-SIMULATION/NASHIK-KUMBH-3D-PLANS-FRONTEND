import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { RAIL } from '../../data/railPlan.js';
import { STATION } from '../../data/station.js';
import { RAIL_OVERLAY } from '../../domain/railOverlay.js';
import { useAppStore } from '../../store/useAppStore.js';
import { Icon } from '../../ui/icons.jsx';
import { CameraCard } from '../plan2d/CameraCard.jsx';
import { usePanZoom } from '../plan2d/usePanZoom.js';
import { CCTV_LAYER_OPACITY, COL, pointLayout, RAIL_DRAWING_OPACITY } from './sheet.js';

/**
 * Railways Plan (2D): the station's own railway line diagram, exactly as issued, edge to edge, with the
 * CCTV layout on it (cameras, GI poles, junction boxes, Cat-6E, OFC and OFC joints). Every tool is
 * in one slim icon strip on the left (views, zoom, fade, the railway's PDF, Export plan); the
 * title, quantities and caution go on the exported PDF. Clicking a legend item in the footer
 * highlights those items across the whole plan. Symbols keep a readable size at every zoom; IDs
 * show up close in.
 * @param {{ jumpRequest?: { pointId: string, seq: number } | null }} props
 */
export function RailPlan2D({ jumpRequest }) {
  const O = RAIL_OVERLAY;
  const plan = RAIL.RAIL_PLAN;
  const svgRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [tip, setTip] = useState(null);
  // The railway drawing is shown light by default, so the CCTV items read first; full colour on demand
  const [fullColour, setFullColour] = useState(false);
  /** The part of the station chosen in the sidebar (CSMT end / Station centre / BSL end), with the Reset count it was chosen at. */
  const [partPick, setPartPick] = useState({ part: null, seq: 0 });
  const [exporting, setExporting] = useState(null);

  const currentRegion = useAppStore((s) => s.currentRegion);
  const setCurrentRegion = useAppStore((s) => s.setCurrentRegion);
  const legendFocus = useAppStore((s) => s.legendFocus);
  const selectedPointId = useAppStore((s) => s.selectedPointId);
  const setSelectedPointId = useAppStore((s) => s.setSelectedPointId);
  const layers = useAppStore((s) => s.layers);
  const setTourActive = useAppStore((s) => s.setTourActive);
  const viewResetSeq = useAppStore((s) => s.viewResetSeq);
  const resetView = useAppStore((s) => s.resetView);

  const { vb, scalePxPerUnit, aspect, goTo, focusBox, zoomAt, onWheel, onPointerDown, onPointerMove, onPointerUp } = usePanZoom(svgRef, plan.view);

  const regionBox = useCallback((id) => O.regions.find((r) => r.id === id)?.box ?? null, [O]);

  /** The part just chosen in the sidebar (read when the menu region is cleared for it). */
  const partBoxRef = useRef(null);

  // Region chosen in the menu: frame it on the drawing; none: the part chosen, or the whole plan
  useEffect(() => {
    const b = currentRegion ? regionBox(currentRegion) : null;
    if (b) {
      const pad = 14;
      focusBox([b[0] - pad, b[1] - pad, b[2] + pad, b[3] + pad], 0.04);
    } else if (partBoxRef.current) focusBox(partBoxRef.current, 0.01);
    else focusBox(plan.view, 0.005);
  }, [currentRegion, focusBox, plan.view, regionBox]);

  useEffect(() => {
    if (!viewResetSeq) return;
    partBoxRef.current = null;
    focusBox(plan.view, 0.005);
  }, [viewResetSeq, focusBox, plan.view]);

  // The part in view: cleared by Reset, by a region chosen in the menu, or by Whole plan
  const part = partPick.seq === viewResetSeq && !currentRegion ? partPick.part : null;
  const showPart = useCallback(
    (p) => {
      setPartPick({ part: p, seq: viewResetSeq });
      partBoxRef.current = p.box;
      if (currentRegion) setCurrentRegion(null);
      focusBox(p.box, 0.01);
    },
    [currentRegion, focusBox, setCurrentRegion, viewResetSeq]
  );
  const showWhole = useCallback(() => {
    setPartPick({ part: null, seq: viewResetSeq });
    partBoxRef.current = null;
    if (currentRegion) setCurrentRegion(null);
    else focusBox(plan.view, 0.005);
  }, [currentRegion, focusBox, plan.view, setCurrentRegion, viewResetSeq]);

  // A searched camera point: zoom straight onto it
  useEffect(() => {
    if (!jumpRequest?.pointId) return;
    const p = O.pointById[jumpRequest.pointId];
    if (!p) return;
    const timer = window.setTimeout(() => {
      const a = aspect();
      const w = 70;
      goTo({ x: p.at[0] - w / 2, y: p.at[1] - w / a / 2, w, h: w / a });
    }, 450);
    return () => window.clearTimeout(timer);
  }, [O, aspect, goTo, jumpRequest]);

  // Development only: lets the screenshot scripts frame any part of the drawing
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    window.__railView = (b) => focusBox(b, 0, 1);
    return () => delete window.__railView;
  }, [focusBox]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, [onWheel]);

  // Symbol size in drawing points: readable on screen at every zoom (quantised, so layers re-draw
  // only when the size steps)
  const step = Math.round(Math.log2(Math.max(0.05, scalePxPerUnit)) * 4) / 4;
  const k = 2 ** step;
  // ≈ 6 px on the whole plan, growing to ≈ 12 px close in
  const targetPx = 7 + 6 * Math.min(1, Math.max(0, (k - 1.4) / 2.6));
  const s = Math.min(6, Math.max(0.5, targetPx / k));
  const showIds = layers.labels !== false && k >= 5.5;
  const showTags = layers.labels !== false && k >= 2.4;

  const focus = legendFocus;
  const sel = selectedPointId ? O.pointById[selectedPointId] : null;
  const selJb = sel ? O.jbs.find((j) => j.id === sel.jbId) : null;

  const onHoverPoint = useCallback((p, e) => {
    if (!p || !e) return setTip(null);
    setTip({
      x: Math.min(window.innerWidth - 330, e.clientX + 14),
      y: e.clientY + 14,
      title: `${p.id} · ${p.label}`,
      sub: `${p.summary}${p.pole ? ' · GI pole' : ''} · ${p.jbId}`,
    });
  }, []);

  const onSelectPoint = useCallback((p) => setSelectedPointId(p.id), [setSelectedPointId]);
  const onSelectRegion = useCallback((id) => setCurrentRegion(id), [setCurrentRegion]);

  const doExport = useCallback(async () => {
    if (exporting) return;
    setExporting('Preparing the PDF…');
    try {
      const { exportRailPlanPdf } = await import('./exportPlan.js');
      await exportRailPlanPdf(O, useAppStore.getState().legendFocus, (msg) => setExporting(msg));
      setExporting(null);
    } catch (err) {
      console.error(err);
      setExporting(`Could not make the PDF: ${err instanceof Error ? err.message : String(err)}`);
      window.setTimeout(() => setExporting(null), 6000);
    }
  }, [O, exporting]);

  const svgClasses = ['railplan', dragging ? 'drag' : '', focus.length ? 'lf' : ''].filter(Boolean).join(' ');

  return (
    <>
      <svg
        ref={svgRef}
        id="map"
        className={svgClasses}
        xmlns="http://www.w3.org/2000/svg"
        aria-label="Station CCTV plan"
        aria-description={`${STATION?.en ?? ''} CCTV plan on the railway line diagram`}
        viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
        onPointerDown={(e) => {
          setTourActive(false);
          setDragging(true);
          onPointerDown(e);
        }}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => {
          setDragging(false);
          const moved = onPointerUp(e);
          if (!moved && (e.target === svgRef.current || e.target.dataset?.bg)) setSelectedPointId(null);
        }}
        onPointerCancel={(e) => {
          setDragging(false);
          onPointerUp(e);
        }}
        onPointerLeave={() => setTip(null)}
        onDoubleClick={(e) => zoomAt(0.5, e.clientX, e.clientY)}
      >
        {/* The sheet: the railway's drawing as issued */}
        <rect data-bg="1" x={-4000} y={-4000} width={9000} height={9000} fill="#fff" />
        <image data-bg="1" href={plan.svg} x={0} y={0} width={plan.page[0]} height={plan.page[1]} opacity={fullColour ? (focus.length ? 0.45 : 1) : focus.length ? 0.3 : RAIL_DRAWING_OPACITY} />

        {/* CCTV layout */}
        {/* CCTV layer, lighter; full strength while the legend highlights something */}
        <g className="rp-cctv" opacity={focus.length ? 1 : CCTV_LAYER_OPACITY}>
          {layers.ofc ? <OfcLayer ofc={O.ofc} jbs={O.jbs} s={s * hiScale(focus, 'ofc')} dim={dimmer(focus, 'ofc')} selRoute={sel?.routeId} /> : null}
          {layers.cat6 ? <Cat6Layer cat6={O.cat6} s={s * hiScale(focus, 'cat6')} dim={dimmer(focus, 'cat6')} selPoint={sel?.id} /> : null}
          {layers.ofc || layers.joints ? <JointsLayer joints={O.joints} s={s * hiScale(focus, 'joint')} strong={!!layers.joints || focus.includes('joint')} dim={dimmer(focus, 'joint')} showIds={showIds} /> : null}
          {layers.jb ? <JbLayer jbs={O.jbs} s={s * hiScale(focus, 'jb')} hi={focus.includes('jb')} dim={dimmer(focus, 'jb')} showIds={showIds} selJb={selJb?.id} /> : null}
          <PointsLayer points={O.points} s={s} focus={focus} showIds={showIds} selId={sel?.id} onHover={onHoverPoint} onSelect={onSelectPoint} />
          {showTags ? <RegionTags regions={O.regions} s={s} cur={currentRegion} onSelect={onSelectRegion} /> : null}
        </g>
        {part ? <PartVeil box={part.box} /> : null}
      </svg>

      <nav className="rp-strip" aria-label="Plan tools">
        <StripBtn icon="home" tip="Whole plan" on={!part} onClick={showWhole} />
        <StripBtn icon="rotL" tip="Reset: clear highlights and selection, whole plan centred" onClick={resetView} />
        {RAIL.RAIL_PARTS.map((v) => (
          <StripBtn key={v.id} icon={v.id === 'csmt' ? 'chevL' : v.id === 'bsl' ? 'chevR' : 'target'} tip={v.name} on={part?.id === v.id} onClick={() => showPart(v)} />
        ))}
        <span className="rp-sep" />
        <StripBtn icon="zin" tip="Zoom in" onClick={() => zoomAt(1 / 1.5)} />
        <StripBtn icon="zout" tip="Zoom out" onClick={() => zoomAt(1.5)} />
        <span className="rp-sep" />
        <StripBtn icon="eye" tip={fullColour ? 'Railway drawing light (CCTV items stand out)' : 'Railway drawing in full colour'} on={fullColour} onClick={() => setFullColour(!fullColour)} />
        <StripBtn icon="open" tip="Open the railway’s line diagram as issued (PDF)" href={plan.pdf} />
        <span className="rp-grow" />
        <StripBtn
          icon="download"
          tip={exporting ? 'Exporting…' : focus.length ? 'Export plan (PDF, 6 pages): what is highlighted in the legend — the whole plan, its three parts, the summary and the region-by-region breakdown' : 'Export plan (PDF, 6 pages): all CCTV items — the whole plan, its three parts, the summary and the region-by-region breakdown. Highlight legend items first to export only those'}
          accent
          busy={!!exporting}
          onClick={doExport}
        />
      </nav>
      {part ? (
        <div className="rp-part" role="status" aria-live="polite">
          <b>{part.label}</b>
          <span>{part.name.split(': ')[1]}</span>
          <button type="button" onClick={showWhole} title="Back to the whole plan">
            Whole plan
          </button>
        </div>
      ) : null}
      {exporting ? (
        <div className="rp-busy" role="status" aria-live="polite">
          {exporting}
        </div>
      ) : null}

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

/** Opacity for a layer under the legend highlight: full when highlighted or nothing is, faint otherwise. */
function dimmer(focus, key) {
  return !focus.length || focus.includes(key) ? 1 : 0.1;
}

/** Everything outside the part in view, softly whitened (the part itself stays as it is). */
function PartVeil({ box: [x0, y0, x1, y1] }) {
  const d = `M-5000 -5000 H6000 V6000 H-5000 Z M${x0} ${y0} V${y1} H${x1} V${y0} Z`;
  return (
    <g pointerEvents="none">
      <path d={d} fill="#fff" fillOpacity={0.72} fillRule="evenodd" />
      <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} fill="none" stroke="#1d4ed8" strokeOpacity={0.5} strokeWidth={1} strokeDasharray="6 4" vectorEffect="non-scaling-stroke" />
    </g>
  );
}

/** Bigger symbols for what the legend highlights. */
function hiScale(focus, key) {
  return focus.includes(key) ? 1.3 : 1;
}

/** One icon button of the strip (a link when `href` is given). */
function StripBtn({ icon, tip, onClick, href, on = false, accent = false, busy = false }) {
  const cls = `rp-btn${on ? ' on' : ''}${accent ? ' accent' : ''}${busy ? ' busy' : ''}`;
  if (href) {
    return (
      <a className={cls} href={href} target="_blank" rel="noreferrer" title={tip} aria-label={tip} data-tip={tip}>
        <Icon name={icon} size="sm" />
      </a>
    );
  }
  return (
    <button type="button" className={cls} title={tip} aria-label={tip} aria-pressed={on || undefined} data-tip={tip} onClick={onClick} disabled={busy}>
      <Icon name={icon} size="sm" />
    </button>
  );
}

/* ── Symbols (s = symbol size in drawing points) ─────────────────────────── */

const rad = (d) => (d * Math.PI) / 180;

export function BulletMark({ x, y, h, s, offset = 0.72, sel }) {
  const cx = x + Math.cos(rad(h)) * s * offset;
  const cy = y + Math.sin(rad(h)) * s * offset;
  const L = s * 1.05;
  const W = s * 0.5;
  return (
    <g transform={`translate(${cx} ${cy}) rotate(${h})`}>
      <rect x={-L / 2} y={-W / 2} width={L} height={W} rx={W * 0.3} fill={COL.B} stroke={sel ? COL.sel : '#fff'} strokeWidth={s * 0.12} />
      <path d={`M${L / 2} ${-W / 2} L${L / 2 + W * 0.75} 0 L${L / 2} ${W / 2} Z`} fill={COL.B} />
    </g>
  );
}

export function FourKMark({ x, y, h, s, offset = 0.8, sel }) {
  const hh = h ?? 0;
  const cx = x + (h == null ? 0 : Math.cos(rad(hh)) * s * offset);
  const cy = y + (h == null ? 0 : Math.sin(rad(hh)) * s * offset);
  const a = s * 0.78;
  return (
    <g transform={`translate(${cx} ${cy}) rotate(${hh})`}>
      <rect x={-a / 2} y={-a / 2} width={a} height={a} rx={a * 0.2} fill={COL.F} stroke={sel ? COL.sel : '#fff'} strokeWidth={s * 0.12} />
      <circle cx={a * 0.42} cy={0} r={a * 0.24} fill="#fff" stroke={COL.F} strokeWidth={s * 0.08} />
    </g>
  );
}

export function DomeMark({ x, y, s, sel }) {
  return (
    <g>
      <circle cx={x} cy={y} r={s * 0.46} fill={COL.D} stroke={sel ? COL.sel : '#fff'} strokeWidth={s * 0.12} />
      <circle cx={x} cy={y} r={s * 0.16} fill="#fff" />
    </g>
  );
}

export function PtzMark({ x, y, s, sel }) {
  return (
    <g>
      <circle cx={x} cy={y} r={s * 0.56} fill={COL.P} stroke={sel ? COL.sel : '#fff'} strokeWidth={s * 0.12} />
      <circle cx={x} cy={y} r={s * 0.26} fill="none" stroke="#fff" strokeWidth={s * 0.09} />
    </g>
  );
}

const PointMark = memo(function PointMark({ p, s, focus, sel, onHover, onSelect }) {
  const hi = focus.length > 0;
  const [x, y] = p.at;
  const { dirs, ring } = pointLayout(p);
  const lit = (kind) => !hi || focus.includes(kind);
  // Highlighted kinds stand out: bigger, full colour, ringed; the rest go faint
  const lifted = [...p.cams.map((c) => c.type), ...(p.pole ? ['pole'] : [])].filter((k) => hi && focus.includes(k));
  const ringCol = lifted.length ? COL[lifted[0]] : null;
  const sz = (kind) => (hi && focus.includes(kind) ? s * 1.3 : s);
  const op = (kind) => (lit(kind) ? 1 : 0.12);
  return (
    <g
      className="rp-pt"
      onPointerEnter={(e) => onHover(p, e)}
      onPointerMove={(e) => onHover(p, e)}
      onPointerLeave={() => onHover(null)}
      onPointerUp={(e) => {
        e.stopPropagation();
        onSelect(p);
      }}
    >
      {sel ? <circle cx={x} cy={y} r={s * 2} fill={COL.sel} fillOpacity={0.16} stroke={COL.sel} strokeWidth={s * 0.16} /> : null}
      {ringCol ? <circle cx={x} cy={y} r={s * 1.35} fill={ringCol} fillOpacity={0.1} stroke={ringCol} strokeOpacity={0.55} strokeWidth={s * 0.08} /> : null}
      <circle cx={x} cy={y} r={s * 1.25} fill="transparent" />
      {p.pole ? (
        <rect
          x={x - sz('pole') * 0.42}
          y={y - sz('pole') * 0.42}
          width={sz('pole') * 0.84}
          height={sz('pole') * 0.84}
          rx={sz('pole') * 0.1}
          fill={COL.pole}
          stroke="#fff"
          strokeWidth={s * 0.1}
          opacity={op('pole')}
        />
      ) : (
        <circle cx={x} cy={y} r={s * 0.2} fill={COL.ink} opacity={hi ? 0.12 : 1} />
      )}
      {dirs.map((c) => (
        <g key={c.id} opacity={op(c.type)}>
          {c.type === 'B' ? <BulletMark x={x} y={y} h={c.heading} s={sz('B')} sel={sel} /> : <FourKMark x={x} y={y} h={c.heading} s={sz('F')} sel={sel} />}
        </g>
      ))}
      {ring.map(({ c, dx, dy }) => {
        const cx = x + dx * s;
        const cy = y + dy * s;
        const k = sz(c.type);
        return (
          <g key={c.id} opacity={op(c.type)}>
            {c.type === 'P' ? (
              <PtzMark x={cx} y={cy} s={k} sel={sel} />
            ) : c.type === 'D' ? (
              <DomeMark x={cx} y={cy} s={k} sel={sel} />
            ) : c.type === 'F' ? (
              <FourKMark x={cx} y={cy} h={null} s={k} sel={sel} />
            ) : (
              <BulletMark x={cx} y={cy} h={0} s={k} offset={0} sel={sel} />
            )}
          </g>
        );
      })}
    </g>
  );
});

const PointsLayer = memo(function PointsLayer({ points, s, focus, showIds, selId, onHover, onSelect }) {
  return (
    <g id="R-points">
      {points.map((p) => (
        <PointMark key={p.id} p={p} s={s} focus={focus} sel={p.id === selId} onHover={onHover} onSelect={onSelect} />
      ))}
      {showIds
        ? points.map((p) => (
            <text key={`t-${p.id}`} x={p.at[0] + s * 1.3} y={p.at[1] - s * 0.9} fontSize={s * 0.95} fontWeight={700} fill={COL.ink} className="rp-id" paintOrder="stroke" stroke="#fff" strokeWidth={s * 0.3}>
              {p.id}
            </text>
          ))
        : null}
    </g>
  );
});

/** Cat-6E runs, drawn like the OFC (white casing, then the cable), thinner. */
const Cat6Layer = memo(function Cat6Layer({ cat6, s, dim, selPoint }) {
  return (
    <g id="R-cat6" opacity={dim} fill="none" strokeLinejoin="round" strokeLinecap="round">
      {cat6.map((c) => (
        <polyline key={`k-${c.jbId}-${c.pointId}`} points={c.path.map((q) => q.join(',')).join(' ')} stroke={COL.ofcCasing} strokeWidth={s * 0.32} />
      ))}
      {cat6.map((c) => {
        const on = c.pointId === selPoint;
        return (
          <polyline key={`${c.jbId}-${c.pointId}`} points={c.path.map((q) => q.join(',')).join(' ')} stroke={on ? COL.sel : COL.cat6} strokeOpacity={on ? 1 : 0.75} strokeWidth={s * (on ? 0.3 : 0.15)}>
            <title>{`Cat-6E · ${c.jbId} → ${c.pointId}`}</title>
          </polyline>
        );
      })}
    </g>
  );
});

const OfcLayer = memo(function OfcLayer({ ofc, jbs, s, dim, selRoute }) {
  return (
    <g id="R-ofc" opacity={dim} fill="none" strokeLinejoin="round" strokeLinecap="round">
      {ofc.map((r) =>
        r.paths.map((pts, i) => {
          const d = pts.map((q) => q.join(',')).join(' ');
          const on = r.id === selRoute;
          return (
            <g key={`${r.id}-${i}`}>
              <polyline points={d} stroke={COL.ofcCasing} strokeWidth={s * 0.46} />
              <polyline
                points={d}
                stroke={on ? COL.sel : r.basis === 'survey' ? COL.ofc : COL.ofcEst}
                strokeOpacity={on ? 1 : 0.8}
                strokeWidth={s * (on ? 0.4 : 0.24)}
                strokeDasharray={r.basis === 'survey' || on ? undefined : `${s * 0.9} ${s * 0.5}`}
              >
                <title>{`${r.id} · ${r.name} · ${r.lengthM} m (${r.basis === 'survey' ? 'surveyed route' : 'estimated route'})`}</title>
              </polyline>
            </g>
          );
        })
      )}
      {jbs.map((j) =>
        j.tap ? (
          <line key={`tap-${j.id}`} x1={j.tap[0]} y1={j.tap[1]} x2={j.at[0]} y2={j.at[1]} stroke={j.routeId === selRoute ? COL.sel : COL.ofc} strokeWidth={s * 0.18} strokeDasharray={`${s * 0.4} ${s * 0.3}`} />
        ) : null
      )}
    </g>
  );
});

const JointsLayer = memo(function JointsLayer({ joints, s, strong, dim, showIds }) {
  return (
    <g id="R-joints" opacity={dim}>
      {joints.map((j) => {
        const [x, y] = j.at;
        if (j.kind === 'splice') {
          return strong ? <circle key={j.id} cx={x} cy={y} r={s * 0.75} fill="none" stroke="#f59e0b" strokeWidth={s * 0.14} /> : null;
        }
        const a = s * (strong ? 0.62 : 0.45);
        return (
          <g key={j.id}>
            <path d={`M${x} ${y - a} L${x + a} ${y} L${x} ${y + a} L${x - a} ${y} Z`} fill={j.kind === 'through' ? '#fff' : COL.joint} stroke={j.kind === 'through' ? COL.joint : '#fff'} strokeWidth={s * 0.12}>
              <title>{`${j.id} · ${j.label}`}</title>
            </path>
            {strong && showIds ? (
              <text x={x + a * 1.4} y={y + a * 1.9} fontSize={s * 0.8} fontWeight={700} fill="#b45309" paintOrder="stroke" stroke="#fff" strokeWidth={s * 0.25}>
                {j.id}
              </text>
            ) : null}
          </g>
        );
      })}
    </g>
  );
});

const JbLayer = memo(function JbLayer({ jbs, s, hi, dim, showIds, selJb }) {
  const a = s * 0.78;
  return (
    <g id="R-jb" opacity={dim}>
      {jbs.map((j) => (
        <g key={j.id}>
          {hi ? <circle cx={j.at[0]} cy={j.at[1]} r={a * 1.1} fill={COL.jb} fillOpacity={0.12} stroke={COL.jb} strokeOpacity={0.55} strokeWidth={s * 0.08} /> : null}
          <rect
            x={j.at[0] - a / 2}
            y={j.at[1] - a / 2}
            width={a}
            height={a}
            rx={a * 0.18}
            fill={COL.jb}
            stroke={j.id === selJb ? COL.sel : COL.jbEdge}
            strokeWidth={s * (j.id === selJb ? 0.22 : 0.1)}
          >
            <title>{`${j.id} · ${j.cameras} cameras · Cat-6E ${j.cat6M} m · ${j.routeId}`}</title>
          </rect>
          {showIds ? (
            <text x={j.at[0] + a * 0.8} y={j.at[1] + a * 1.25} fontSize={s * 0.75} fontWeight={650} fill="#92400e" paintOrder="stroke" stroke="#fff" strokeWidth={s * 0.25}>
              {j.id}
            </text>
          ) : null}
        </g>
      ))}
    </g>
  );
});

/** Region tags (closer in): short name and camera count, above each region's items. */
const RegionTags = memo(function RegionTags({ regions, s, cur, onSelect }) {
  const fs = s * 0.95;
  return (
    <g id="R-tags">
      {regions.map((r) => {
        const label = `${r.tag} · ${r.counts?.n ?? 0} cam`;
        const w = label.length * fs * 0.55 + fs * 1.2;
        const x = r.centre[0] - w / 2;
        const y = r.box[1] - fs * 2.6;
        const on = r.id === cur;
        return (
          <g key={r.id} className="rp-tag" onPointerUp={(e) => (e.stopPropagation(), onSelect(r.id))}>
            <title>{`${r.name}${r.railName ? ` — ${r.railName}` : ''} · ${r.counts?.n ?? 0} cameras, ${r.points} points, ${r.counts?.poles ?? 0} GI poles, ${r.counts?.jbs ?? 0} JBs`}</title>
            <rect x={x} y={y} width={w} height={fs * 1.7} rx={fs * 0.85} fill={on ? '#1d4ed8' : '#0f172a'} fillOpacity={on ? 0.95 : 0.78} />
            <text x={r.centre[0]} y={y + fs * 1.18} fontSize={fs} fontWeight={650} fill="#fff" textAnchor="middle">
              {label}
            </text>
          </g>
        );
      })}
    </g>
  );
});

export default RailPlan2D;

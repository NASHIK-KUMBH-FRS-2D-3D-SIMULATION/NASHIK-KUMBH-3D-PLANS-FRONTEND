import { memo, useMemo } from 'react';
import { STATION_ID } from '../../data/station.js';
import { PIN, ZM, ZONES } from '../../data/zones.js';
import { computeCameraCoveragePolygon, getObstructionBoxes } from '../../domain/coverageEngine.js';
import { OFC_JOINTS } from '../../domain/ofcJoints.js';
import { PLAN } from '../../domain/plan.js';

const NSS = { vectorEffect: 'non-scaling-stroke' };

function fadeClass(zones, cur) {
  if (!cur) return 'fade';
  const match = Array.isArray(zones) ? zones.includes(cur) : zones === cur;
  return match ? 'fade on' : 'fade';
}

export const OfcLayer = memo(function OfcLayer({ cur, selectedRouteId }) {
  return (
    <g id="L-ofc">
      {PLAN.ofcRoutes.map((r) => {
        const isHighlighted = selectedRouteId === r.id;
        const fc = fadeClass(r.zones, cur);
        return r.segments.map((seg, idx) => (
          <polyline
            key={`${r.id}-${idx}`}
            points={seg.map((q) => q.join(',')).join(' ')}
            fill="none"
            stroke={isHighlighted ? '#22d3ee' : r.basis === 'survey' ? 'var(--ofc)' : 'var(--ofc-est)'}
            strokeWidth={isHighlighted ? 3.8 : 2.2}
            strokeDasharray={r.basis === 'survey' || isHighlighted ? undefined : '6 3'}
            strokeLinejoin="round"
            className={`ofc ${fc}`}
            {...NSS}
          />
        ));
      })}

      {PLAN.jbs.map((jb) =>
        jb.tap ? (
          <polyline
            key={`tap-${jb.id}`}
            points={`${jb.tap.x},${jb.tap.y} ${jb.x},${jb.y}`}
            fill="none"
            stroke={selectedRouteId === jb.routeId ? '#22d3ee' : 'var(--ofc)'}
            strokeWidth={1.4}
            strokeDasharray="2 1.5"
            className={`ofc ${fadeClass(jb.zone, cur)}`}
            {...NSS}
          />
        ) : null
      )}

      {cur ? (
        <>
          {cur === 'PF1' || cur === 'STN' || cur === 'NBLD' || cur === 'PCL' ? (
            <text x={-300} y={265} fontSize={4.2} fill="var(--ofc)" fontWeight={700} className="lab ofc rl fade on">
              OF-01 · PF-1 · 750 m
            </text>
          ) : null}
          {cur === 'PF23' ? (
            <text x={260} y={168} fontSize={4.2} fill="var(--ofc)" fontWeight={700} className="lab ofc rl fade on">
              OF-02 · PF-2 &amp; PF-3 shared · 750 m
            </text>
          ) : null}
          {cur === 'PF4' ? (
            <text x={300} y={70.5} fontSize={4.2} fill="var(--ofc)" fontWeight={700} className="lab ofc rl fade on">
              OF-03 · PF-4 · 750 m
            </text>
          ) : null}
          {cur === 'YD1' ? (
            <text x={600} y={329.5} fontSize={4.2} fill="var(--ofc)" fontWeight={700} className="lab ofc rl fade on">
              OF-16 · Yard 1 · 600 m
            </text>
          ) : null}
        </>
      ) : null}
    </g>
  );
});

/**
 * OFC joints on the 2D plan: small diamonds on the cable whenever the OFC layer is on; with the
 * "OFC joints" chip they are highlighted (bigger, amber halo, ID labels) and JB splices are ringed.
 */
export const JointsLayer = memo(function JointsLayer({ highlight, scalePxPerUnit }) {
  const k = Math.max(0.35, Math.min(1.6, 2.6 / Math.max(0.1, scalePxPerUnit)));
  const fs = 10 / Math.max(0.1, scalePxPerUnit);
  return (
    <g id="L-joints" aria-label="OFC joints">
      {OFC_JOINTS.map((j) => {
        if (j.kind === 'splice') {
          return highlight ? (
            <circle key={j.id} cx={j.x} cy={j.y} r={2.6 * k} fill="none" stroke="#f59e0b" strokeWidth={1.4} {...NSS}>
              <title>{j.label}</title>
            </circle>
          ) : null;
        }
        const s = (highlight ? 3.4 : 2) * k;
        return (
          <g key={j.id} className="joint">
            {highlight ? <circle cx={j.x} cy={j.y} r={s * 2} fill="#f59e0b" fillOpacity={0.18} stroke="#f59e0b" strokeWidth={1} {...NSS} /> : null}
            <path
              d={`M${j.x} ${j.y - s} L${j.x + s} ${j.y} L${j.x} ${j.y + s} L${j.x - s} ${j.y} Z`}
              fill={j.kind === 'through' ? '#ffffff' : '#ea580c'}
              stroke={j.kind === 'through' ? '#ea580c' : '#ffffff'}
              strokeWidth={1.4}
              {...NSS}
            >
              <title>{`${j.id} · ${j.label}`}</title>
            </path>
            {highlight ? (
              <text x={j.x + s * 1.6} y={j.y - s * 1.2} fontSize={fs} fontWeight={700} fill="#b45309" paintOrder="stroke" stroke="var(--paper)" strokeWidth={fs * 0.35}>
                {j.id}
              </text>
            ) : null}
          </g>
        );
      })}
    </g>
  );
});

const FOV_FILL = { B: 'var(--bullet)', D: 'var(--dome)', P: 'var(--ptz)', F: 'var(--frs)' };

export function FovLayer({ cur, selectedPointId, dirOverrides, visible }) {
  const boxes = useMemo(() => getObstructionBoxes(), []);

  const polygons = useMemo(() => {
    const out = [];
    for (const pt of PLAN.points) {
      for (const cam of pt.cameras) {
        const res = computeCameraCoveragePolygon(pt, cam, boxes, {
          dirOverride: dirOverrides[cam.id],
          steps: cam.type === 'B' || cam.type === 'F' ? 12 : 24,
        });
        out.push({
          key: cam.id,
          pointId: pt.id,
          zone: pt.zone,
          type: cam.type,
          pts: res.polygon.map((q) => `${q[0].toFixed(2)},${q[1].toFixed(2)}`).join(' '),
        });
      }
    }
    return out;
  }, [boxes, dirOverrides]);

  if (!visible) return null;

  return (
    <g id="L-fov">
      {polygons.map((poly) => {
        const isSel = poly.pointId === selectedPointId;
        const fc = fadeClass(poly.zone, cur);
        const fill = FOV_FILL[poly.type];
        return (
          <polygon
            key={poly.key}
            points={poly.pts}
            fill={fill}
            fillOpacity={isSel ? 0.22 : poly.type === 'P' ? 0.04 : poly.type === 'F' ? 0.14 : poly.type === 'D' ? 0.08 : 0.07}
            stroke={poly.type === 'P' || isSel ? fill : undefined}
            strokeOpacity={isSel ? 0.85 : 0.35}
            strokeDasharray={poly.type === 'P' && !isSel ? '3 3' : undefined}
            strokeWidth={isSel ? 1.4 : 0.8}
            className={`fov ${fc}`}
            {...NSS}
          />
        );
      })}
    </g>
  );
}

export function NetworkAndCamerasLayer({
  cur,
  near,
  scalePxPerUnit,
  layers,
  selectedPointId,
  hoveredPin,
  onHoverPin,
  onSelectZone,
  onHoverPoint,
  onSelectPoint,
}) {
  const k = Math.max(0.2, Math.min(1.35, 2.2 / Math.max(0.1, scalePxPerUnit)));
  const jbScale = Math.max(0.3, Math.min(1.3, 2.4 / Math.max(0.1, scalePxPerUnit)));
  const pinScale = 1 / Math.max(0.1, scalePxPerUnit);

  const selectedPoint = selectedPointId ? PLAN.pointById[selectedPointId] : null;
  const selectedJbId = selectedPoint?.jbId ?? null;

  // Collision-free label placement for points in the current region
  const visibleLabels = useMemo(() => {
    if (!layers.labels || !cur || scalePxPerUnit < 2.2) return [];
    const fs = 10.5 / scalePxPerUnit;
    const placed = [];
    const out = [];

    for (const p of PLAN.points) {
      if (p.zone !== cur) continue;
      const w = p.label.length * fs * 0.53;
      const h = fs * 1.15;
      const candidates = [
        [p.x + 6 * k, p.y - 4 * k, 'start'],
        [p.x + 6 * k, p.y + 4 * k + h * 0.8, 'start'],
        [p.x - 6 * k, p.y - 4 * k, 'end'],
        [p.x - 6 * k, p.y + 4 * k + h * 0.8, 'end'],
      ];
      for (const [x, y, anchor] of candidates) {
        const bx = anchor === 'start' ? x : x - w;
        const box = [bx, y - h * 0.85, bx + w, y + h * 0.15];
        if (placed.some((o) => box[0] < o[2] && box[2] > o[0] && box[1] < o[3] && box[3] > o[1])) {
          continue;
        }
        placed.push(box);
        out.push({ id: p.id, x, y, anchor, fs, label: p.label });
        break;
      }
    }
    return out;
  }, [cur, k, layers.labels, scalePxPerUnit]);

  const zoneTitles = STATION_ID !== 'nashik' ? ZONES.filter((z) => !/^(PF|FOB)/.test(z.id)).map((z) => [z.id, (z.box[0] + z.box[2]) / 2, z.box[1] - 3, 'middle']) : [
    ['PF4B', -250, 7, 'start'],
    ['STB', -345, 44, 'middle'],
    ['HA1', 301, 467, 'middle'],
    ['HA2', 398, 467, 'middle'],
    ['HOP', 186, 467, 'middle'],
    ['PCL', -388, 340, 'middle'],
    ['NBLD', 75, 277, 'middle'],
    ['STN', -130, 338, 'middle'],
    ['GDS', 1080, 326, 'middle'],
    ['LCR', 840, 38, 'middle'],
  ];

  return (
    <>
      {/* Cat-6E drops */}
      <g id="L-c6">
        {PLAN.jbs.map((jb) => {
          const show = layers.cat6 || (selectedJbId === jb.id && selectedPointId);
          if (!show) return null;
          return jb.pointIds.map((pid) => {
            const p = PLAN.pointById[pid];
            const isSel = pid === selectedPointId;
            return (
              <polyline
                key={`c6-${jb.id}-${pid}`}
                points={`${jb.x},${jb.y} ${p.x},${jb.y} ${p.x},${p.y}`}
                fill="none"
                stroke={isSel ? '#22d3ee' : 'var(--cat6)'}
                strokeWidth={isSel ? 2 : 1.1}
                className="c6 on"
                {...NSS}
              />
            );
          });
        })}
      </g>

      {/* Junction Boxes */}
      {layers.jb ? (
        <g id="L-jb">
          {PLAN.jbs.map((jb) => {
            const isSelJb = jb.id === selectedJbId;
            return (
              <g
                key={jb.id}
                className={`jb ${fadeClass(jb.zone, cur)}`}
                transform={`translate(${jb.x},${jb.y}) scale(${jbScale})`}
              >
                <rect
                  x={-3.4}
                  y={-2.6}
                  width={6.8}
                  height={5.2}
                  fill={isSelJb ? '#22d3ee' : 'var(--jb)'}
                  stroke="#fff"
                  strokeWidth={0.8}
                  rx={0.8}
                />
                <text x={0} y={1.3} fontSize={3.2} textAnchor="middle" fontWeight={800} fill="#fff">
                  JB
                </text>
                {layers.labels && cur === jb.zone ? (
                  <text x={4.5} y={1.4} fontSize={3.4} fontWeight={700} fill="var(--jb)" className="lab jbid rl">
                    {jb.id} · PoE switch ({jb.cameras} cam)
                  </text>
                ) : null}
              </g>
            );
          })}
        </g>
      ) : null}

      {/* Camera Points */}
      <g id="L-cam">
        {PLAN.points.map((p) => {
          const isSel = p.id === selectedPointId;
          const others = p.domes + p.ptz;
          const off = (i) => (others > 1 ? [(i - (others - 1) / 2) * 4.2, 0] : [0, 0]);
          let idx = 0;

          return (
            <g
              key={p.id}
              data-pt={p.id}
              className={`cam ${p.src === 'A' ? 'addn' : ''} ${isSel ? 'sel' : ''} ${fadeClass(p.zone, cur)} ${p.bullets.length ? 'has-B' : ''} ${p.domes ? 'has-D' : ''} ${p.ptz ? 'has-P' : ''} ${p.frs?.length ? 'has-F' : ''} ${p.pole ? 'has-pole' : ''}`}
              transform={`translate(${p.x},${p.y})`}
              onPointerEnter={(e) => onHoverPoint(p, e)}
              onPointerLeave={() => onHoverPoint(null, null)}
              onClick={(e) => {
                e.stopPropagation();
                onSelectPoint(p);
              }}
            >
              <g className="ico" transform={`scale(${k})`}>
                <circle className="hit" r={6} fill="transparent" />
                {p.src === 'A' ? (
                  <circle r={5.2} fill="none" stroke="var(--add)" strokeWidth={1.1} strokeDasharray="1.6 1.2" />
                ) : null}
                {p.pole ? <rect x={-1.3} y={-1.3} width={2.6} height={2.6} fill="var(--pole)" /> : null}
                {p.bullets.map((d, bi) => (
                  <g key={bi} transform={`rotate(${d})`}>
                    <rect x={0.8} y={-1.5} width={5.2} height={3} rx={0.8} fill="var(--bullet)" stroke="#fff" strokeWidth={0.45} />
                    <circle cx={6} cy={0} r={0.8} fill="#fff" />
                  </g>
                ))}
                {Array.from({ length: p.domes }).map((_, di) => {
                  const [ox, oy] = off(idx++);
                  return (
                    <g key={`d-${di}`}>
                      <circle cx={ox} cy={oy} r={2.3} fill="var(--dome)" stroke="#fff" strokeWidth={0.5} />
                      <circle cx={ox} cy={oy} r={0.8} fill="#fff" />
                    </g>
                  );
                })}
                {Array.from({ length: p.ptz }).map((_, pi) => {
                  const [ox, oy] = off(idx++);
                  return (
                    <g key={`p-${pi}`}>
                      <circle cx={ox} cy={oy} r={2.7} fill="var(--ptz)" stroke="#fff" strokeWidth={0.5} />
                      <circle cx={ox} cy={oy} r={1.2} fill="none" stroke="#fff" strokeWidth={0.5} />
                    </g>
                  );
                })}
                {p.frs.map((d, fi) => (
                  <g key={`f-${fi}`} transform={`rotate(${d})`}>
                    <rect x={0.6} y={-1.9} width={4.4} height={3.8} rx={0.7} fill="var(--frs)" stroke="#fff" strokeWidth={0.45} />
                    <circle cx={5} cy={0} r={1.15} fill="#fff" />
                    <circle cx={5} cy={0} r={0.5} fill="var(--frs)" />
                  </g>
                ))}
                {!p.pole && !p.domes && !p.ptz ? <circle r={1} fill="var(--ink)" /> : null}
              </g>
            </g>
          );
        })}
      </g>

      {/* Labels (shown only for current region) */}
      {layers.labels ? (
        <g id="L-label">
          {zoneTitles.map(([z, x, y, anchor]) =>
            cur === z ? (
              <text key={z} x={x} y={y} fontSize={6.2} className="zl lab ztitle rl fade on" textAnchor={anchor} fill={ZM[z].col}>
                {ZM[z].name.toUpperCase()}
              </text>
            ) : null
          )}
          {visibleLabels.map((l) => (
            <text
              key={l.id}
              x={l.x}
              y={l.y}
              fontSize={l.fs}
              textAnchor={l.anchor}
              className="lab plab fade on"
            >
              {l.label}
            </text>
          ))}
        </g>
      ) : null}

      {/* Region Map Pins */}
      <g id="L-pins">
        {Object.entries(PIN).map(([z, [x, y]]) => {
          const isHere = z === cur;
          const visible = isHere || (!cur && !near);
          if (!visible) return null;
          const count = PLAN.regionRows.find((r) => r.zone.id === z)?.n ?? 0;
          const showName = isHere || hoveredPin === z;
          const w = ZM[z].name.length * 5.2 + 20;

          return (
            <g
              key={z}
              className="pin"
              data-zone={z}
              transform={`translate(${x},${y}) scale(${pinScale})`}
              onPointerEnter={(e) => onHoverPin(z, e)}
              onPointerLeave={() => onHoverPin(null, null)}
              onClick={(e) => {
                e.stopPropagation();
                onSelectZone(z);
              }}
            >
              <ellipse cx={0} cy={0} rx={4} ry={1.6} fill="#000" opacity={0.18} />
              <path
                d="M0 0 C-3 -6 -9 -9 -9 -15 A9 9 0 1 1 9 -15 C9 -9 3 -6 0 0 Z"
                fill={ZM[z].col}
                stroke="#fff"
                strokeWidth={1.4}
              />
              <circle cx={0} cy={-15} r={6} fill="#fff" />
              <text
                x={0}
                y={-12.6}
                fontSize={count > 99 ? 6 : 7}
                textAnchor="middle"
                fontWeight={800}
                fill={ZM[z].col}
              >
                {count}
              </text>
              {showName ? (
                <g className="pinname">
                  <rect x={11} y={-22} width={w} height={14} rx={4} fill="#1d4ed8" />
                  <path
                    d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0z"
                    transform="translate(14.5,-20) scale(.42)"
                    fill="none"
                    stroke="#fff"
                    strokeWidth={2.6}
                  />
                  <text x={26} y={-12} fontSize={8.5} fontWeight={700} fill="#fff">
                    {ZM[z].name}
                  </text>
                </g>
              ) : null}
            </g>
          );
        })}
      </g>
    </>
  );
}

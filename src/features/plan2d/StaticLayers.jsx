import { memo, useMemo } from 'react';
import { cy, ENDS, LCS, LINE_NAMES, MAIN_LINES_Y, TRACK_BAND, X_LIMITS } from '../../data/frame.js';
import { FOBS, rampGeo, RLEN } from '../../data/fobs.js';
import { CR } from '../../data/ofc.js';
import { AREAS, BLDS, GATES, GOODS_PLATFORMS, GOODS_SHEDS, PARCEL_PASSAGE, PARCEL_SIDING, PLATS, ROADS, WALKS, YARD_LINKS, YARD_TRACKS } from '../../data/site.js';
import { STATION_ID } from '../../data/station.js';
import { ZM } from '../../data/zones.js';

/** Nashik Road keeps its hand-drawn details; the other stations draw from their data only. */
const NK = STATION_ID === 'nashik';
const [TB0, TB1] = TRACK_BAND;

const NSS = { vectorEffect: 'non-scaling-stroke' };

function zoneMatches(zones, cur) {
  if (!cur) return false;
  return Array.isArray(zones) ? zones.includes(cur) : zones === cur;
}

function fadeClass(zones, cur) {
  return zoneMatches(zones, cur) ? 'fade on' : 'fade';
}

function wrapBuildingName(b) {
  const w = b.x1 - b.x0;
  const words = b.n.replace(' · ', '|').split(/\s*\|\s*/);
  if (w >= 30) return words;
  return b.n.split(' ').reduce((acc, wd) => {
    const last = acc[acc.length - 1];
    if (last && (last + ' ' + wd).length <= Math.max(6, w / 2.4)) {
      acc[acc.length - 1] = last + ' ' + wd;
    } else {
      acc.push(wd);
    }
    return acc;
  }, []);
}

export const GroundLayer = memo(function GroundLayer({ cur, near }) {
  const ticks = useMemo(() => {
    const arr = [];
    for (let m = Math.ceil((X_LIMITS[0] + 40) / 50) * 50; m <= X_LIMITS[1]; m += 50) arr.push(m);
    return arr;
  }, []);

  const areaFill = { pave: '#94a3b8', park: '#64748b', sand: '#d4a72c', yard: '#a8a29e' };
  const showAllNear = !!cur && near;

  return (
    <g id="L-ground">
      <line x1={ticks[0]} y1={-14} x2={X_LIMITS[1]} y2={-14} stroke="var(--ink2)" strokeWidth={1} {...NSS} />
      {ticks.map((m) => (
        <g key={m}>
          <line
            x1={m}
            y1={-14}
            x2={m}
            y2={m % 100 ? -11 : -8}
            stroke="var(--ink2)"
            strokeWidth={1}
            {...NSS}
          />
          {m % 100 === 0 ? (
            <text x={m} y={-18} fontSize={6.5} textAnchor="middle" className="lab2 fade">
              {m === 0 ? '0 · station' : Math.abs(m) + ' m'}
            </text>
          ) : null}
        </g>
      ))}
      <text x={NK ? -300 : X_LIMITS[0] + 40} y={-28} fontSize={6.5} className="lab2 fade">
        Chainage from the station building (OSM / Esri) — left: towards Manmad · right: towards {NK ? 'Devlali' : 'Mumbai'}
      </text>
      <text x={X_LIMITS[0]} y={-40} fontSize={12} className="zl fade">
        {ENDS[0]}
      </text>
      <text x={X_LIMITS[1]} y={-40} fontSize={12} className="zl fade" textAnchor="end">
        {ENDS[1]}
      </text>
      <text x={X_LIMITS[0] + 4} y={NK ? 112 : TB0 + 4} fontSize={6} className="lab2 fade">
        {NK ? 'PF-4 side (east)' : 'Far side'}
      </text>
      <text x={X_LIMITS[0] + 4} y={NK ? 234 : TB1 - 2} fontSize={6} className="lab2 fade">
        {NK ? 'PF-1 / station side (west)' : 'Station side'}
      </text>

      {ROADS.map(([x0, y0, x1, y1, name], idx) => (
        <g key={idx}>
          <rect
            x={Math.min(x0, x1)}
            y={Math.min(y0, y1)}
            width={Math.abs(x1 - x0)}
            height={Math.abs(y1 - y0)}
            fill="var(--plat)"
            opacity={0.55}
            className="fade"
          />
          {name ? (
            <text
              x={x0 + (x0 < 0 ? 60 : 20)}
              y={(y0 + y1) / 2 + 2.2}
              fontSize={6}
              className="lab2 fade"
              letterSpacing=".2em"
            >
              {name}
            </text>
          ) : null}
        </g>
      ))}

      {LCS.map((l) => {
        const w = l.name.length * 3.3 + 8;
        const fc = fadeClass(l.z, cur);
        const showTag = cur ? zoneMatches(l.z, cur) : showAllNear;
        const bars = [];
        for (let x = l.x - 6; x < l.x + 5; x += 3) bars.push(x);
        return (
          <g key={l.name}>
            <rect
              x={l.x - 6}
              y={TB0 + 4}
              width={12}
              height={TB1 - TB0 - 8}
              fill="var(--plat)"
              opacity={0.9}
              className={fc}
            />
            {[TB0 + 3, TB1 - 3].map((y) => (
              <g key={y} className={fc}>
                <rect x={l.x - 8} y={y - 1.1} width={13.5} height={2.2} fill="#dc2626" />
                {bars.map((bx) => (
                  <rect key={bx} x={bx} y={y - 1.1} width={1.4} height={2.2} fill="#fff" />
                ))}
                <rect x={l.x - 9.5} y={y - 1.8} width={3} height={3.6} fill="#111827" />
              </g>
            ))}
            {showTag ? (
              <g className={fc}>
                <rect x={l.x - w / 2} y={TB0 - 11} width={w} height={10} fill="#0f172a" rx={2} className="lctag rl" />
                <text x={l.x} y={TB0 - 4.4} fontSize={6} textAnchor="middle" fill="#fde68a" fontWeight={700} className="rl">
                  {l.name}
                </text>
              </g>
            ) : null}
          </g>
        );
      })}

      {AREAS.map(([z, x0, y0, x1, y1, k, lab]) => {
        const fc = fadeClass(z, cur);
        return (
          <g key={`${z}-${x0}-${y0}`}>
            <rect
              x={x0}
              y={y0}
              width={x1 - x0}
              height={y1 - y0}
              fill={k === 'sand' ? areaFill.sand : ZM[z].col}
              fillOpacity={k === 'sand' ? 0.14 : 0.06}
              stroke={ZM[z].col}
              strokeOpacity={0.6}
              strokeDasharray={k === 'yard' ? '5 3' : undefined}
              strokeWidth={1}
              rx={3}
              className={fc}
              {...NSS}
            />
            {lab ? (
              <text x={x0 + 4} y={y0 + 8.5} fontSize={6} className={`zl ${fc}`} fill={ZM[z].col}>
                {lab}
              </text>
            ) : null}
          </g>
        );
      })}
    </g>
  );
});

function Track({ pts, z, lab, cur }) {
  const points = pts.map((q) => q.join(',')).join(' ');
  const fc = fadeClass(z, cur);
  const last = pts[pts.length - 1];
  return (
    <g>
      <polyline points={points} fill="none" stroke="var(--rail)" strokeWidth={2.6} strokeLinejoin="round" className={fc} {...NSS} />
      <polyline points={points} fill="none" stroke="var(--paper)" strokeWidth={1} strokeLinejoin="round" className={fc} {...NSS} />
      <polyline points={points} fill="none" stroke="var(--rail)" strokeWidth={3.2} strokeDasharray="0.7 3.3" opacity={0.45} className={fc} />
      {lab && cur ? (
        <text x={last[0] + 4} y={last[1] + 2.5} fontSize={5.5} className={`lab2 rl ${fc}`}>
          {lab}
        </text>
      ) : null}
    </g>
  );
}

export const TracksLayer = memo(function TracksLayer({ cur }) {
  return (
    <g id="L-rail">
      {MAIN_LINES_Y.map((y, i) => (
        <Track key={y} pts={[[X_LIMITS[0], y], [X_LIMITS[1], y]]} lab={LINE_NAMES[i]} cur={cur} />
      ))}
      {/* Yard tracks (OSM positions) with buffer stops at their dead ends */}
      {YARD_TRACKS.map((t, i) => (
        <g key={`yt-${i}`}>
          <Track pts={[[t.x0, t.y], [t.x1, t.y]]} z={t.z} cur={cur} />
          {t.stop0 ? <rect x={t.x0 - 4} y={t.y - 4} width={4} height={8} fill="#dc2626" /> : null}
          {t.stop1 ? <rect x={t.x1} y={t.y - 4} width={4} height={8} fill="#dc2626" /> : null}
        </g>
      ))}
      {/* Goods platforms and roofed goods sheds in the yards */}
      {GOODS_PLATFORMS.map((p, i) => (
        <rect key={`gp-${i}`} x={p.x0} y={p.y0} width={p.x1 - p.x0} height={p.y1 - p.y0} fill="var(--plat, #d6d3cb)" stroke="#7b2e24" strokeWidth={0.6} className={fadeClass(p.z, cur)} />
      ))}
      {GOODS_SHEDS.map((s, i) => (
        <g key={`gs-${i}`} className={fadeClass(s.z, cur)}>
          <rect x={s.x0} y={s.y0} width={s.x1 - s.x0} height={s.y1 - s.y0} fill="#3f93d6" fillOpacity={0.18} stroke="#2f5d8a" strokeWidth={0.8} strokeDasharray="4 2" />
          <line x1={s.x0} y1={(s.y0 + s.y1) / 2} x2={s.x1} y2={(s.y0 + s.y1) / 2} stroke="#7a2420" strokeWidth={0.6} />
          {cur && cur === s.z ? (
            <text x={(s.x0 + s.x1) / 2} y={s.y0 - 2} fontSize={4.5} textAnchor="middle" className="lab2 rl fade on">
              GOODS SHED (roofed) · goods platform
            </text>
          ) : null}
        </g>
      ))}
      {YARD_LINKS.map((l, i) => (
        <Track key={`yl-${i}`} pts={l.pts} z={l.z} cur={cur} />
      ))}
      {NK && cur === 'GDS' ? (
        <text x={1262} y={242} fontSize={4.5} textAnchor="end" className="lab2 rl fade on">
          END SHUNT
        </text>
      ) : null}
      {/* Covered passage: parcel office ⇄ parcel parking */}
      {PARCEL_PASSAGE ? (
      <rect
        x={PARCEL_PASSAGE.x0}
        y={PARCEL_PASSAGE.y0}
        width={PARCEL_PASSAGE.x1 - PARCEL_PASSAGE.x0}
        height={PARCEL_PASSAGE.y1 - PARCEL_PASSAGE.y0}
        fill="#3f93d6"
        fillOpacity={0.25}
        stroke="#2f5d8a"
        strokeWidth={0.6}
        className={fadeClass('PCL', cur)}
      />
      ) : null}
      {PARCEL_PASSAGE && cur === 'PCL' ? (
        <text x={PARCEL_PASSAGE.x0 - 2} y={(PARCEL_PASSAGE.y0 + PARCEL_PASSAGE.y1) / 2} fontSize={4} textAnchor="end" className="lab2 rl fade on">
          COVERED PASSAGE → PARCEL PARKING
        </text>
      ) : null}
      {PARCEL_SIDING.length ? (
        <>
          <Track pts={PARCEL_SIDING} z="PCL" cur={cur} />
          <rect x={-337} y={268} width={4} height={8} fill="#dc2626" />
        </>
      ) : null}
      {PARCEL_SIDING.length && cur === 'PCL' ? (
        <text x={-436} y={280} fontSize={4.5} className="lab2 rl fade on">
          PARCEL SIDING · buffer stop at the parcel office
        </text>
      ) : null}
    </g>
  );
});

export const StructLayer = memo(function StructLayer({ cur }) {
  const showName = (z) => !!cur && zoneMatches(z, cur);
  return (
    <g id="L-struct">
      {PLATS.map((p) => (
        <rect
          key={p.z}
          x={p.x0}
          y={p.y0}
          width={p.x1 - p.x0}
          height={p.y1 - p.y0}
          fill="var(--plat)"
          stroke="var(--plat-edge)"
          fillOpacity={p.ext ? 0.6 : 1}
          strokeDasharray={p.ext ? '3 2' : undefined}
          strokeWidth={1}
          rx={2}
          className={fadeClass(p.z, cur)}
          {...NSS}
        />
      ))}
      {NK ? (
        <>
      <text x={180} y={101} fontSize={6.5} textAnchor="middle" className={`zl ${fadeClass('PF4', cur)}`} opacity={0.7} letterSpacing=".25em">
        PLATFORM 4 · 610 m
      </text>
      <text x={60} y={146.5} fontSize={6.5} textAnchor="middle" className={`zl ${fadeClass('PF23', cur)}`} opacity={0.7} letterSpacing=".25em">
        PLATFORM 3 · 650 m
      </text>
      <text x={60} y={198} fontSize={6.5} textAnchor="middle" className={`zl ${fadeClass('PF23', cur)}`} opacity={0.7} letterSpacing=".25em">
        PLATFORM 2 · 650 m
      </text>
      <line x1={-256} y1={170} x2={378} y2={170} stroke="var(--plat-edge)" strokeDasharray="2 3" strokeWidth={0.8} opacity={0.6} {...NSS} />
      <text x={-150} y={243} fontSize={6.5} textAnchor="middle" className={`zl ${fadeClass('PF1', cur)}`} opacity={0.7} letterSpacing=".25em">
        PLATFORM 1
      </text>

      {showName('PCL') ? (
        <text x={-386} y={247} fontSize={5} textAnchor="middle" className="lab2 rl fade on">
          PF-1 END → END BOARD
        </text>
      ) : null}
      <rect x={-446} y={238} width={5} height={30} fill="var(--ink2)" className={fadeClass('PF1', cur)} />
      {showName('PF1') ? (
        <>
          <text x={-450} y={250} fontSize={5} className="lab2 rl fade on" textAnchor="end">
            NASHIK ROAD board
          </text>
          <text x={-450} y={257} fontSize={5} className="lab2 rl fade on" textAnchor="end">
            signal / shutter
          </text>
        </>
      ) : null}
      <rect x={481} y={72} width={4} height={30} fill="var(--ink2)" className={fadeClass('LCR', cur)} />
      {showName(['PF4', 'LCR']) ? (
        <text x={489} y={82} fontSize={5} className="lab2 rl fade on">
          PF-4 signal shutter
        </text>
      ) : null}
      {showName(['STB']) ? (
        <text x={-530} y={64} fontSize={4.6} className="lab2 rl fade on">
          Stabling lines 1–4 (Bhusawal side) · exact position to be confirmed at site
        </text>
      ) : null}

        </>
      ) : (
        PLATS.map((p) => (
          <g key={`pl-${p.z}`} className={fadeClass(p.z, cur)}>
            <text x={(p.x0 + p.x1) / 2} y={(p.y0 + p.y1) / 2 + 2.2} fontSize={6.5} textAnchor="middle" className="zl" opacity={0.7} letterSpacing=".25em">
              {p.lab}
            </text>
          </g>
        ))
      )}

      {BLDS.map((b) => {
        const w = b.x1 - b.x0;
        const sz = Math.min(5, Math.max(3.4, w / 9));
        const lines = wrapBuildingName(b);
        const fc = fadeClass(b.z, cur);
        const roomDivs = [];
        if (b.rooms) {
          for (let i = 1; i < b.rooms; i++) roomDivs.push(b.x0 + (w * i) / b.rooms);
        }
        return (
          <g key={b.n}>
            <rect x={b.x0} y={b.y0} width={w} height={b.y1 - b.y0} fill="var(--bld)" stroke="var(--bld-edge)" strokeWidth={1} className={fc} {...NSS} />
            {roomDivs.map((rx) => (
              <line key={rx} x1={rx} y1={b.y0} x2={rx} y2={b.y1} stroke="var(--bld-edge)" strokeWidth={0.6} {...NSS} />
            ))}
            {showName(b.z)
              ? lines.map((lineText, idx) => (
                  <text
                    key={idx}
                    x={(b.x0 + b.x1) / 2}
                    y={b.y0 + 7 + idx * sz * 1.15}
                    fontSize={sz}
                    textAnchor="middle"
                    fill="var(--ink2)"
                    className={`rl ${fc}`}
                  >
                    {lineText.toUpperCase()}
                  </text>
                ))
              : null}
          </g>
        );
      })}

      {NK ? <rect x={118} y={282} width={18} height={48} fill="var(--paper)" stroke="var(--bld-edge)" strokeWidth={1} className={fadeClass('EXPK', cur)} {...NSS} /> : null}
      {NK && showName('EXPK') ? (
        <text x={127} y={289} fontSize={4} textAnchor="middle" fill="var(--ink2)" className="rl fade on">
          PF-1 EXIT
        </text>
      ) : null}

      <rect
        x={CR.x}
        y={CR.y}
        width={CR.w}
        height={CR.h}
        fill="#1e293b"
        stroke="var(--ofc)"
        strokeWidth={1.6}
        rx={2}
        className={fadeClass(['STN', 'PF1', 'PF23', 'PF4', 'FOB3', 'PF4B', 'ENT1', 'ENT2', 'EXPK'], cur)}
        {...NSS}
      />
      {cur ? (
        <>
          <text x={CR.x + CR.w / 2} y={CR.y + 11} fontSize={5} textAnchor="middle" fill="#fff" fontWeight={700} className="rl">
            CCTV
          </text>
          <text x={CR.x + CR.w / 2} y={CR.y + 17.5} fontSize={4.2} textAnchor="middle" fill="#fff" className="rl">
            CONTROL
          </text>
          <text x={CR.x + CR.w / 2} y={CR.y + 22.5} fontSize={4.2} textAnchor="middle" fill="#fff" className="rl">
            ROOM
          </text>
        </>
      ) : null}
    </g>
  );
});

export const WalkwaysLayer = memo(function WalkwaysLayer({ cur }) {
  return (
    <g id="L-walk" className="walk">
      <defs>
        <marker id="arw" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0 1 L9 5 L0 9 z" fill="var(--walk)" />
        </marker>
        <marker id="arwi" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0 1 L9 5 L0 9 z" fill="var(--add)" />
        </marker>
      </defs>
      {WALKS.map((w, idx) => {
        const col = w.k === 'in' ? 'var(--add)' : 'var(--walk)';
        const mk = w.k === 'in' ? 'url(#arwi)' : 'url(#arw)';
        const pts = w.pts.map((q) => q.join(',')).join(' ');
        const fc = fadeClass(w.z, cur);
        const last = w.pts[w.pts.length - 1];
        const mid =
          w.lab &&
          (w.k === 'in'
            ? [w.pts[0][0], w.pts[0][1] + 5]
            : w.pts.length > 2
              ? [(w.pts[1][0] + w.pts[2][0]) / 2, w.pts[1][1] - 2.5]
              : [(w.pts[0][0] + last[0]) / 2 + 3, (w.pts[0][1] + last[1]) / 2]);
        return (
          <g key={idx}>
            <polyline
              points={pts}
              fill="none"
              stroke={w.k === 'in' ? '#fde68a' : '#bbf7d0'}
              strokeWidth={4}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.55}
              className={`walk ${fc}`}
              {...NSS}
            />
            <polyline
              points={pts}
              fill="none"
              stroke={col}
              strokeWidth={2}
              strokeDasharray="1 4"
              strokeLinecap="round"
              markerEnd={mk}
              markerStart={w.k === 'two' ? mk : undefined}
              className={`walk ${fc}`}
              {...NSS}
            />
            {w.lab && cur && zoneMatches(w.z, cur) ? (
              <text x={mid[0]} y={mid[1]} fontSize={4.6} textAnchor="middle" className={`lab walk rl ${fc}`} fill={col} fontWeight={700}>
                {w.lab}
              </text>
            ) : null}
          </g>
        );
      })}
      {GATES.map(([z, x, y, lab, k], idx) => (
        <g key={idx} className={fadeClass(z, cur)}>
          <rect x={x - 11} y={y - 2.2} width={22} height={4.4} fill={k === 'in' ? 'var(--add)' : 'var(--walk)'} rx={1} />
          <text x={x} y={y + 1.6} fontSize={3.4} textAnchor="middle" fill="#fff" fontWeight={800}>
            {lab}
          </text>
        </g>
      ))}
    </g>
  );
});

export const FobsLayer = memo(function FobsLayer({ cur, onSelectFob }) {
  return (
    <g id="L-fob">
      {FOBS.map((f) => {
        const z = f.id;
        const x0 = f.x - 4;
        const x1 = f.x + 4;
        const fc = fadeClass(z, cur);
        const showText = cur === z;

        return (
          <g key={z}>
            {f.connectors.map((c, ci) => {
              if (c.kind === 'framp') {
                const r = rampGeo(f, c.band, c.side);
                const lo = Math.min(r.xs, r.xe);
                const hi = Math.max(r.xs, r.xe);
                const ld = c.side > 0 ? [r.xe, r.xe + 3] : [r.xe - 3, r.xe];
                const chevrons = [];
                for (let d = 8; d < RLEN; d += 9) chevrons.push(d);
                const h = (r.l1[1] - r.l1[0]) / 2 - 0.6;
                return (
                  <g key={ci} className={fc}>
                    <rect x={lo} y={r.l1[0]} width={hi - lo} height={r.l1[1] - r.l1[0]} fill="var(--ramp)" fillOpacity={0.32} stroke="var(--conn)" strokeWidth={1} {...NSS} />
                    <rect x={lo} y={r.l2[0]} width={hi - lo} height={r.l2[1] - r.l2[0]} fill="var(--ramp)" fillOpacity={0.18} stroke="var(--conn)" strokeWidth={1} {...NSS} />
                    <rect x={ld[0]} y={r.l1[0]} width={ld[1] - ld[0]} height={r.l2[1] - r.l1[0]} fill="var(--ramp)" fillOpacity={0.45} stroke="var(--conn)" strokeWidth={1} {...NSS} />
                    {chevrons.map((d) => {
                      const xx = r.xs + c.side * d;
                      return (
                        <g key={d}>
                          <polyline
                            points={`${xx - c.side * 1.6},${r.c1 - h} ${xx + c.side * 0.8},${r.c1} ${xx - c.side * 1.6},${r.c1 + h}`}
                            fill="none"
                            stroke="var(--conn)"
                            strokeWidth={1}
                            opacity={0.8}
                            {...NSS}
                          />
                          <polyline
                            points={`${xx + c.side * 1.6},${r.c2 - h} ${xx - c.side * 0.8},${r.c2} ${xx + c.side * 1.6},${r.c2 + h}`}
                            fill="none"
                            stroke="var(--conn)"
                            strokeWidth={1}
                            opacity={0.8}
                            {...NSS}
                          />
                        </g>
                      );
                    })}
                    {showText ? (
                      <text x={(r.xs + r.xe) / 2} y={r.l1[0] - 0.8} fontSize={2.8} textAnchor="middle" fill="var(--conn)" fontWeight={700} className="rl">
                        RAMP 90 m (2 × 45 m)
                      </text>
                    ) : null}
                  </g>
                );
              }

              if (c.kind === 'lift') {
                const center = cy(c.band);
                const lx = c.side > 0 ? x1 : x0 - 8;
                return (
                  <g key={ci} className={fc}>
                    <rect x={lx} y={center - 4} width={8} height={8} fill="var(--panel)" stroke="var(--conn)" strokeWidth={1.2} {...NSS} />
                    <polyline points={`${lx},${center - 4} ${lx + 8},${center + 4}`} fill="none" stroke="var(--conn)" strokeWidth={0.8} {...NSS} />
                    <polyline points={`${lx},${center + 4} ${lx + 8},${center - 4}`} fill="none" stroke="var(--conn)" strokeWidth={0.8} {...NSS} />
                    {showText ? (
                      <text x={lx + 4} y={center - 5.5} fontSize={3.4} textAnchor="middle" fill="var(--conn)" fontWeight={700} className="rl">
                        LIFT
                      </text>
                    ) : null}
                  </g>
                );
              }

              if (c.kind === 'esc') {
                const treads = [];
                for (let d = 3; d < 28; d += 3) treads.push(d);
                return (
                  <g key={ci} className={fc}>
                    <rect x={x1} y={c.y0} width={28} height={c.y1 - c.y0} fill="var(--ramp)" fillOpacity={0.18} stroke="var(--conn)" strokeWidth={1} {...NSS} />
                    {treads.map((d) => (
                      <line key={d} x1={x1 + d} y1={c.y0 + 1} x2={x1 + d} y2={c.y1 - 1} stroke="var(--conn)" strokeWidth={0.5} opacity={0.6} {...NSS} />
                    ))}
                    {showText ? (
                      <text x={x1 + 14} y={c.y0 - 1} fontSize={3} textAnchor="middle" fill="var(--conn)" fontWeight={700} className="rl">
                        ESCALATOR
                      </text>
                    ) : null}
                  </g>
                );
              }

              if (c.kind === 'stair') {
                const [a0, a1] = c.y0 != null ? [c.y0, c.y1] : [cy(c.band) - 4, cy(c.band) + 4];
                const Lx = c.side * (c.length || (c.side > 0 ? 20 : 24));
                const xs = c.side > 0 ? x1 : x0;
                const steps = [];
                for (let d = 2; d < Math.abs(Lx); d += 2) steps.push(d);
                return (
                  <g key={ci} className={fc}>
                    <rect x={Math.min(xs, xs + Lx)} y={a0} width={Math.abs(Lx)} height={a1 - a0} fill="var(--panel)" stroke="var(--conn)" strokeWidth={1} {...NSS} />
                    {steps.map((d) => (
                      <line key={d} x1={xs + Math.sign(Lx) * d} y1={a0} x2={xs + Math.sign(Lx) * d} y2={a1} stroke="var(--conn)" strokeWidth={0.6} {...NSS} />
                    ))}
                    {showText ? (
                      <text x={xs + Lx / 2} y={a0 - 1} fontSize={3} textAnchor="middle" fill="var(--conn)" fontWeight={700} className="rl">
                        {c.band === 'END' ? 'STAIRS TO GROUND' : 'STAIRS'}
                      </text>
                    ) : null}
                  </g>
                );
              }

              if (c.kind === 'slope') {
                const chevs = [];
                for (let d = 8; d < 44; d += 9) chevs.push(d);
                return (
                  <g key={ci} className={fc}>
                    <rect x={x0 - 44} y={28} width={44} height={8} fill="var(--ramp)" fillOpacity={0.28} stroke="var(--conn)" strokeWidth={1} {...NSS} />
                    {chevs.map((d) => {
                      const xx = x0 - d;
                      return (
                        <polyline key={d} points={`${xx + 2},30 ${xx - 1},32 ${xx + 2},34`} fill="none" stroke="var(--conn)" strokeWidth={1} {...NSS} />
                      );
                    })}
                    {showText ? (
                      <text x={x0 - 22} y={26} fontSize={3.4} textAnchor="middle" fill="var(--conn)" fontWeight={700} className="rl">
                        SLOPE · LEAVE PF-4
                      </text>
                    ) : null}
                  </g>
                );
              }
              return null;
            })}

            <rect x={x0 + 1.2} y={f.top + 1.2} width={8} height={f.bot - f.top} fill="#000" opacity={0.08} className={fc} />
            <rect x={x0} y={f.top} width={8} height={f.bot - f.top} fill="var(--panel)" stroke="var(--fob)" strokeWidth={1.6} rx={1.5} className={fc} {...NSS} />
            <rect x={x0} y={f.top} width={8} height={f.bot - f.top} fill="var(--fob-fill)" className={fc} />
            <g
              transform={`translate(${f.x},${f.top - 4})`}
              className={`fobtag ${fc}`}
              style={{ cursor: 'pointer' }}
              onClick={(e) => {
                e.stopPropagation();
                onSelectFob(z);
              }}
            >
              <rect x={-13} y={-8} width={26} height={9} rx={2} fill="var(--fob)" />
              <text x={0} y={-1.6} fontSize={6} textAnchor="middle" fill="#fff" fontWeight={700}>
                {z.replace('FOB', 'FOB-')}
              </text>
            </g>
          </g>
        );
      })}
    </g>
  );
});

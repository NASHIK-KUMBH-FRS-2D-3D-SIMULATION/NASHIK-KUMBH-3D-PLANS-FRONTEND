import { segLen } from './nashik/ofc.js';
import { RLEN, rampGeo as nkRampGeo } from './nashik/fobs.js';
import { turnoutCurve } from './nashik/site.js';
import { PLATFORM_LEVEL_M } from './nashik/structures.js';

/**
 * Station data generator for the stations other than Nashik Road (Devlali, Odha, Kherwadi,
 * Kasbe Sukene). A compact spec — tracks, platforms, foot over bridges, buildings, areas, roads,
 * level crossings, entries — measured from OpenStreetMap and Esri World Imagery (2026-12-03) is
 * expanded into exactly the exports the Nashik Road data modules have, so every plan, 2D and 3D
 * module works unchanged on any station.
 *
 * Frame (same as Nashik Road): x = chainage in metres from the station building, + towards
 * Devlali / Mumbai; across the line the spec gives `v` metres (+ towards the station building),
 * stored as plan y = 250 + v / 0.4 (true scale; 1 plan unit = 0.4 m).
 *
 * Platform slots (so the shared builders know each platform's role): PF1 = the platform on the
 * station-building side, PF23 = an island platform (band ISL, faces PF3 / PF2), PF4 = the
 * platform on the far side. Display names come from the spec.
 *
 * Cameras: where a station has been surveyed (`spec.survey`, 09-12-2026) every bullet, dome and PTZ
 * point is one the survey records; a survey group drawn with fewer cameras than it lists (to stay
 * within the LOA quantities, `reason`) keeps the survey's figure as its `survey` count. Elsewhere they are a PLANNED DESIGN (no station-wise
 * allocation exists in the LOA / tender, and no site survey yet): bullets back-to-back along each
 * platform, PTZ at platform ends and station limits, domes at FOB landings and in the halls. 4K
 * analytics cameras at entries / exits and FOB decks are planned at every station.
 */

const KY = 0.4;
const Y0 = 250;
/** Plan y for a distance across the line (m, + towards the station building). */
export const yv = (v) => Math.round((Y0 + v / KY) * 100) / 100;

const freeze = (o) => Object.freeze(o);
/** Track centre to platform coping (m), IRSOD BG 2022 Ch II item 3(i): 1670–1680 mm. */
const COPING = 1.675;

/**
 * Foot crossings between platforms at track level (stations without a FOB): the crossing is a
 * rail-level deck (as at a level crossing) the width of the walkway drawn on the plan; where it
 * meets a platform's track face a notch is cut into the platform edge — a level landing at deck
 * level and a ramp along the face up to platform level at 1 in 6, as the platform-end ramps
 * (IRSOD BG 2022 Ch II note (b) to items 4–6). Notch depth and the crossing's place are VISUAL
 * PLACEMENT — confirm at site.
 */
const CROSS_W = 4; // walkway width (m), as drawn on the plan
const CROSS_D = 1.5; // depth of the notch from the platform face (m)
const CROSS_RAMP = Math.round(6 * (PLATFORM_LEVEL_M - 0.02) * 10) / 10; // 1 in 6 from deck to platform level
/** Length of the 1 in 6 end ramps of a platform (m), as the 3D draws them (ground to platform level). */
const END_RAMP = 6 * (PLATFORM_LEVEL_M + 0.36);

/**
 * The station's main entrance, as it stands at that station (`spec.entrance.style`):
 *  - heritage: single-storey block on the platform's back, porch on the circulating area, concourse
 *    rising to platform level (Devlali, 1900)
 *  - gateway: open forecourt beside a small booking office, entry arch onto the platform (Odha)
 *  - halt: small office with a lean-to canopy at its forecourt end; people cross at a foot
 *    crossing (Kherwadi)
 *  - porch: single-storey building with a gable porch and a concourse to the platform (Kasbe Sukene)
 * `path` is the walk in (plan x, plan y, level: g ground, f porch floor, p platform); `cams` are the
 * entrance bullets.
 */
function entranceOf(S, stn, hall, pf1) {
  const E = S.entrance ?? { style: 'porch' };
  if (!stn) return null;
  const mid = (stn.y0 + stn.y1) / 2;
  const PORCH = 5 / KY; // porch depth (plan units)
  if (E.style === 'heritage' || E.style === 'porch') {
    const cx = (hall.door0 + hall.door1) / 2;
    const out = E.style === 'heritage' ? stn.y1 + PORCH : stn.y1;
    const path = [[cx, stn.y1 + 50, 'g'], [cx, out + 6, 'g']];
    if (E.style === 'heritage') path.push([cx, out - 1.5, 'f'], [cx, stn.y1, 'f']);
    else path.push([cx, stn.y1, 'g']);
    // The concourse floor ramps evenly from the forecourt doorway up to the platform doorway
    // (EntranceBuilder concourseRamp), so the walk goes straight from one doorway to the other
    path.push([cx, stn.y0, 'p']);
    if (pf1) path.push([cx, pf1.y1 - 4, 'p']);
    const cams = [
      { x: cx + 4, y: out + 2, label: E.style === 'heritage' ? 'Main entrance porch (circulating area side)' : 'Entrance porch (forecourt side)', mount: 'Porch beam' },
      { x: cx + 4, y: stn.y0 - 3, label: 'Platform doorway', mount: E.style === 'heritage' ? 'Verandah column' : 'Platform canopy column' },
    ];
    // Heritage block: its tiled verandah roof reaches out over the platform's back (to v = E.verandah)
    const verandah = E.verandah != null ? freeze({ x0: stn.x0 - 0.5, x1: stn.x1 + 0.5, y0: yv(E.verandah), y1: stn.y0 }) : null;
    return freeze({ style: E.style, x: cx, face: stn.y1, porch: E.style === 'heritage' ? PORCH : 0, verandah, path: freeze(path), cams: freeze(cams) });
  }
  if (E.style === 'gateway') {
    const [g0, g1] = E.gate;
    const gx = (g0 + g1) / 2;
    const top = pf1.y1;
    const path = [[gx, yv(E.from ?? 28), 'g'], [gx, top + 12, 'g'], [gx, top + 5.5, 'g'], [gx, top, 'p'], [gx - 6, pf1.y1 - 6, 'p']];
    const cams = [
      { x: gx + 4, y: top + 8, label: 'Entry gate (forecourt side)', mount: 'Gate pillar' },
      { x: gx + 4, y: top - 4, label: 'Entry gate (platform side)', mount: 'Gate pillar' },
    ];
    return freeze({ style: 'gateway', x: gx, gate: freeze([g0, g1]), face: top, path: freeze(path), cams: freeze(cams) });
  }
  // halt: the canopy on the building's forecourt end, the walk to the foot crossing
  const end = E.end ?? 'x0';
  const ex = end === 'x0' ? stn.x0 : stn.x1;
  const s = end === 'x0' ? -1 : 1;
  const path = (E.path ?? []).map(([x, v, l]) => [x, yv(v), l]);
  const cams = [{ x: ex + s * 2, y: mid, label: 'Booking window canopy', mount: 'Canopy post' }];
  return freeze({ style: 'halt', x: ex, end, face: mid, path: freeze(path), cams: freeze(cams) });
}

/** Make the pack for one station spec. */
export function makePack(S) {
  // Every track centre (m across): running lines and yard / loop lines
  const trackVs = [...S.tracks.map((t) => t.v), ...(S.yard ?? []).map((t) => t.v)];
  /** Platform face snapped to 1.675 m from the line it serves (IRSOD Ch II item 3(i)), if one is within 5 m. */
  const snap = (v, out) => {
    const near = trackVs.filter((t) => (out > 0 ? t > v - 1 : t < v + 1) && Math.abs(t - v) < 5).sort((a, b) => Math.abs(a - v) - Math.abs(b - v))[0];
    return near == null ? v : Math.round((near - out * COPING) * 1000) / 1000;
  };
  const plats = S.platforms.map((p) => {
    const v0 = snap(p.v0, -1);
    const v1 = snap(p.v1, 1);
    return { ...p, v0, v1, y0: yv(v0), y1: yv(v1) };
  });
  const slot = Object.fromEntries(plats.map((p) => [p.slot, p]));
  const fobs = (S.fobs ?? []).map((f) => ({ ...f, top: yv(f.vTop), bot: yv(f.vBot) }));
  const bld = (b) => ({ ...b, y0: yv(b.v0), y1: yv(b.v1) });
  const blds = S.buildings.map(bld);
  const stn = blds.find((b) => b.z === 'STN');
  /** Entrance forms with a concourse through the station building. */
  const CONCOURSE = ['heritage', 'porch'].includes(S.entrance?.style);
  const [WX0, WX1] = S.world;

  // ---- frame: platform bands and camera / cable lanes per slot ----
  const BAND = {};
  const LANE = { ofc4: 0, cam4: 0, ofc23: 0, cam3: 0, cam2: 0, cam1: 0, ofc1: 0 };
  const BAND_NAMES = { END: { en: 'Exit', hi: 'निकास' } };
  for (const p of plats) {
    const w = p.y1 - p.y0;
    if (p.slot === 'PF1') {
      BAND.PF1 = [p.y0 + 0.15 * w, p.y0 + 0.55 * w];
      LANE.cam1 = p.y1 - 0.27 * w;
      LANE.ofc1 = p.y1 - 0.1 * w;
      BAND_NAMES.PF1 = { en: p.name, hi: p.nameHi };
    } else if (p.slot === 'PF4') {
      BAND.PF4 = [p.y0 + 0.45 * w, p.y0 + 0.85 * w];
      LANE.cam4 = p.y0 + 0.24 * w;
      LANE.ofc4 = p.y0 + 0.08 * w;
      BAND_NAMES.PF4 = { en: p.name, hi: p.nameHi };
    } else {
      BAND.PF3 = [p.y0 + 0.2 * w, p.y0 + 0.45 * w];
      BAND.PF2 = [p.y0 + 0.55 * w, p.y0 + 0.8 * w];
      BAND.ISL = [p.y0 + 0.2 * w, p.y0 + 0.8 * w];
      LANE.cam3 = p.y0 + 0.1 * w;
      LANE.cam2 = p.y1 - 0.1 * w;
      LANE.ofc23 = (p.y0 + p.y1) / 2;
      BAND_NAMES.ISL = { en: p.name, hi: p.nameHi };
      BAND_NAMES.PF3 = { en: p.faceNames?.[0] ?? p.name, hi: p.nameHi };
      BAND_NAMES.PF2 = { en: p.faceNames?.[1] ?? p.name, hi: p.nameHi };
    }
  }
  const cy = (b) => (BAND[b][0] + BAND[b][1]) / 2;
  // Running lines end to end; loops with their own extents are drawn with the yard tracks
  const lines = S.tracks.filter((t) => t.main && t.x0 == null).map((t) => yv(t.v));
  const loops = S.tracks.filter((t) => t.x0 != null);
  const PLAT = Object.fromEntries(plats.map((p) => [p.slot, [p.x0, p.x1]]));
  const LCS = (S.lcs ?? []).map((l) => freeze({ x: l.x, km: '', name: l.name, z: l.z }));
  const allY = [...plats.flatMap((p) => [p.y0, p.y1]), ...lines];
  const runY = [...lines, ...loops.map((t) => yv(t.v))];
  const TRACK_BAND = [Math.min(...runY) - 12, Math.max(...runY) + 12];
  const allTrackY = trackVs.map(yv);
  /** A mast position is clear if it is off every platform and ≥ 2 m from every other track. */
  const mastOk = (y, own) => plats.every((p) => y < p.y0 - 1 || y > p.y1 + 1) && allTrackY.every((t) => t === own || Math.abs(t - y) * KY >= 2);
  const OHE_LINES = S.tracks
    .filter((t) => t.main || t.ohe)
    .map((t) => {
      const y = yv(t.v);
      // Masts 2.4 m off the track centre, on whichever side is clear (away from the building first)
      const mastY = [y - 6, y + 6].find((m) => mastOk(m, y)) ?? y - 6;
      return freeze({ y, mastY, x0: t.x0 ?? WX0 + 10, x1: t.x1 ?? WX1 - 10 });
    });
  /** Train runs; a run on a loop crosses over from its main line (`via`) at the loop's ends. */
  const TRAIN_RUNS = (S.trains ?? []).map((t) => {
    const lp = t.via != null ? loops.find((l) => l.v === t.v) : null;
    return freeze({ ...t, y: yv(t.v), ...(lp ? { loop: freeze({ y: yv(t.via), x0: lp.x0, x1: lp.x1 }) } : {}) });
  });
  const frame = {
    Y: freeze({ pf4: slot.PF4 ? [slot.PF4.y0, slot.PF4.y1] : null, isl: slot.PF23 ? [slot.PF23.y0, slot.PF23.y1] : null, pf1: slot.PF1 ? [slot.PF1.y0, slot.PF1.y1] : null, bld: stn ? [stn.y0, stn.y1] : null }),
    LANE: freeze(LANE),
    BAND: freeze(BAND),
    BAND_NAMES: freeze(BAND_NAMES),
    cy,
    MAIN_LINES_Y: freeze(lines),
    KY,
    PLAT: freeze(PLAT),
    LC: LCS[1] ?? LCS[0] ?? null,
    LCM: LCS[0] ?? null,
    LCS: freeze(LCS),
    // Everything drawn across the line: platforms, running lines, roads and areas (e.g. a holding area beyond a road)
    WORLD: freeze([WX0, Math.min(...allY, ...S.roads.map((r) => yv(r.v0)), ...S.areas.map((a) => yv(a.v0))) - 20, WX1, Math.max(...allY, ...S.roads.map((r) => yv(r.v1)), ...S.areas.map((a) => yv(a.v1))) + 20]),
    TRACK_BAND: freeze(TRACK_BAND),
    OHE_LINES: freeze(OHE_LINES),
    TRAIN_RUNS: freeze(TRAIN_RUNS),
    X_LIMITS: freeze([WX0, WX1]),
    ENDS: freeze(S.ends ?? ['← MANMAD', 'MUMBAI →']),
    LINE_NAMES: freeze(S.tracks.filter((t) => t.main && t.x0 == null).map((t) => t.name ?? '')),
  };

  // ---- site ----
  const PLATS = plats.map((p) => freeze({ z: p.slot, x0: p.x0, y0: p.y0, x1: p.x1, y1: p.y1, lab: `${p.name.toUpperCase()} · ${Math.round(p.x1 - p.x0)} m` }));
  // The station building is drawn like Nashik Road's main building (wings either side of the concourse)
  // Buildings with a concourse (heritage block, porch building) are drawn like Nashik Road's main
  // building, wings either side of the concourse; `roof` marks a pitched roof (no flat-roof parapet)
  const BLDS = blds.map((b) =>
    freeze({ z: b.z, x0: b.x0, x1: b.x1, y0: b.y0, y1: b.y1, n: b === stn && CONCOURSE ? 'Main station building' : b.n, h: b.h, ...(b.indoor ? { indoor: 1 } : {}), ...(b.roof ? { roof: b.roof } : {}) })
  );
  const AREAS = S.areas.map((a) => freeze([a.id, a.x0, yv(a.v0), a.x1, yv(a.v1), a.kind, a.label ?? '']));
  const ROADS = S.roads.map((r) => freeze([r.x0, yv(r.v0), r.x1, yv(r.v1), r.name ?? '']));
  const WALKS = (S.walks ?? []).map((w) => freeze({ z: w.z, k: w.k ?? 'two', pts: w.pts.map(([x, v]) => [x, yv(v)]), lab: w.lab }));
  // ---- foot crossings: notches in the platform faces and the walk across at rail level ----
  /** Track faces of each platform slot (plan y), as PlatformBuilder / platformEdges have them. */
  const faceYs = (p) => (p.slot === 'PF1' ? [p.y0] : p.slot === 'PF4' ? [p.y1] : [p.y0, p.y1]);
  const CROSSINGS = [];
  const CROSS_WALKS = [];
  WALKS.forEach((w, wi) => {
    const ends = [w.pts[0], w.pts[w.pts.length - 1]];
    /** The platform face an end of the walk meets, with the notch cut there. */
    const notchAt = ([x, y]) => {
      for (const p of plats) {
        if (x < p.x0 || x > p.x1) continue;
        const face = faceYs(p).find((f) => Math.abs(f - y) < 0.5);
        if (face == null) continue;
        const dir = face === p.y0 ? 1 : -1; // into the platform
        // Ramp along the face towards the side with room (clear of the end ramps)
        const room = (s) => (s < 0 ? x - CROSS_W / 2 - CROSS_RAMP - (p.x0 + END_RAMP) : p.x1 - END_RAMP - (x + CROSS_W / 2 + CROSS_RAMP));
        const side = room(-1) >= 2 ? -1 : 1;
        const land = [x - CROSS_W / 2, x + CROSS_W / 2];
        const ramp = side < 0 ? [land[0] - CROSS_RAMP, land[0]] : [land[1], land[1] + CROSS_RAMP];
        return freeze({ z: p.slot, band: p.slot === 'PF23' ? 'ISL' : p.slot, x, face, dir, side, land: freeze(land), ramp: freeze(ramp), y0: Math.min(face, face + (dir * CROSS_D) / KY), y1: Math.max(face, face + (dir * CROSS_D) / KY), walk: wi });
      }
      return null;
    };
    const notches = ends.map(notchAt);
    if (!notches.some(Boolean)) return;
    for (const n of notches) if (n) CROSSINGS.push(n);
    // The walk: platform → down the ramp → landing → across on the deck → (landing → up the ramp →
    // platform) or out onto the ground. Levels: p platform, d rail-level deck, g ground.
    const tracksOn = (ya, yb) => trackVs.map(yv).filter((t) => t > Math.min(ya, yb) && t < Math.max(ya, yb));
    const ts = tracksOn(ends[0][1], ends[1][1]);
    const yA = ends[0][1];
    const yB = ends[1][1];
    const toB = Math.sign(yB - yA);
    const pts = [];
    const side = (n, first) => {
      const ym = n.face + (n.dir * CROSS_D) / 2 / KY;
      const xr = n.side < 0 ? n.ramp[0] : n.ramp[1];
      const run = [
        [xr + n.side * 1.5, n.face + (n.dir * (CROSS_D + 0.9)) / KY, 'p'],
        [xr, ym, 'p'],
        [n.x + (n.side * CROSS_W) / 2, ym, 'd'],
        [n.x, ym, 'd'],
      ];
      return first ? run : run.reverse();
    };
    // A ground end: the walk, a place to wait 3.5 m back from the nearest track while a train
    // passes, and a short slope up onto the deck, which starts 1.8 m outside that track
    const nearA = Math.min(...ts.map((t) => t * toB)) * toB;
    const nearB = Math.max(...ts.map((t) => t * toB)) * toB;
    if (notches[0]) pts.push(...side(notches[0], true));
    else pts.push([ends[0][0], yA, 'g'], [ends[0][0], nearA - (toB * 3.5) / KY, 'g'], [ends[0][0], nearA - (toB * 1.8) / KY, 'd']);
    if (notches[1]) pts.push(...side(notches[1], false));
    else pts.push([ends[1][0], nearB + (toB * 1.8) / KY, 'd'], [ends[1][0], nearB + (toB * 3.5) / KY, 'g'], [ends[1][0], yB, 'g']);
    // Deck across the tracks: from face to face, or from 1.8 m outside the outermost track
    const dk = pts.filter((q) => q[2] === 'd').map((q) => q[1]);
    CROSS_WALKS.push(freeze({ walk: wi, x: ends[0][0], pts: freeze(pts.map((q) => freeze(q))), deck: freeze([Math.min(...dk), Math.max(...dk)]), notches: freeze(notches.filter(Boolean)) }));
  });
  const YARD_TRACKS = [...loops.map((t) => ({ ...t, z: t.z ?? 'PF1' })), ...(S.yard ?? [])].map((t) => freeze({ z: t.z, y: yv(t.v), x0: t.x0, x1: t.x1, stop0: !!t.stop0, stop1: !!t.stop1 }));
  const YARD_LINKS = (S.links ?? []).map((l) => freeze({ z: l.z, pts: l.pts ? l.pts.map(([x, v]) => [x, yv(v)]) : turnoutCurve([l.from[0], yv(l.from[1])], [l.to[0], yv(l.to[1])]) }));
  const site = {
    PLATS: freeze(PLATS),
    BLDS: freeze(BLDS),
    AREAS: freeze(AREAS),
    ROADS: freeze(ROADS),
    GATES: freeze([]),
    WALKS: freeze(WALKS),
    CROSS_WALKS: freeze(CROSS_WALKS),
    YTRK: freeze({}),
    YARD_TRACKS: freeze(YARD_TRACKS),
    YARD_LINKS: freeze(YARD_LINKS),
    // Goods platforms beside a siding, and roofed goods sheds over platform and siding (column line yc)
    GOODS_PLATFORMS: freeze((S.goods?.platforms ?? []).map((g) => freeze({ z: g.z, x0: g.x0, x1: g.x1, y0: yv(g.v0), y1: yv(g.v1) }))),
    GOODS_SHEDS: freeze((S.goods?.sheds ?? []).map((g) => freeze({ z: g.z, x0: g.x0, x1: g.x1, y0: yv(g.v0), y1: yv(g.v1), yc: yv(g.vc) }))),
    GOODS_START: freeze({}),
    STABLING_LINES: freeze([]),
    PARCEL_SIDING: freeze([]),
    PARCEL_BUFFER_X: null,
    PARCEL_PASSAGE: null,
    HAX: freeze({}),
  };

  // ---- foot over bridges ----
  const FOBS = fobs.map((f) =>
    freeze({
      id: f.id,
      x: f.x,
      top: f.top,
      bot: f.bot,
      ends: f.ends,
      connectors: freeze(f.connectors.map(([kind, band, side, v0, v1]) => freeze({ kind, band, side, ...(v0 != null ? { y0: yv(v0), y1: yv(v1) } : {}) }))),
      kind: f.kind,
      ofc: f.ofc,
    })
  );
  const decks = FOBS.map((f) => f.x);
  const clear = (x) => {
    for (const d of decks) if (Math.abs(x - d) < 12) return x < d ? d - 12 : d + 12;
    return x;
  };
  const rampGeo = (f, b, s) => {
    const [a0, a1] = BAND[b];
    const m = (a0 + a1) / 2;
    const xs = s > 0 ? f.x + 4 : f.x - 4;
    return { xs, xe: xs + s * RLEN, l1: [a0 + 0.6, m - 0.4], l2: [m + 0.4, a1 - 0.6], c1: (a0 + m) / 2, c2: (m + a1) / 2 };
  };
  const fobMod = { decks: freeze(decks), clear, FOBS: freeze(FOBS), FB: freeze(Object.fromEntries(FOBS.map((f) => [f.id, f]))), RLEN, rampGeo: FOBS.length ? rampGeo : nkRampGeo };

  // ---- zones (regions), in tour order Manmad → Devlali ----
  const pad = (b, px, py) => [b[0] - px, b[1] - py, b[2] + px, b[3] + py];
  const ZONES = S.zones.map((z) => freeze({ ...z, box: freeze(z.box ? [z.box[0], yv(z.box[1]), z.box[2], yv(z.box[3])] : pad(boxOf(z.id), 6, 6)) }));
  function boxOf(id) {
    const p = plats.find((q) => q.slot === id);
    if (p) return [p.x0, p.y0, p.x1, p.y1];
    const f = fobs.find((q) => q.id === id);
    if (f) return [f.x - 8, f.top, f.x + 8, f.bot];
    // Buildings and areas of the zone together
    const rs = [...blds.filter((b) => b.z === id).map((b) => [b.x0, b.y0, b.x1, b.y1]), ...S.areas.filter((a) => a.id === id).map((a) => [a.x0, yv(a.v0), a.x1, yv(a.v1)])];
    if (rs.length) return [Math.min(...rs.map((r) => r[0])), Math.min(...rs.map((r) => r[1])), Math.max(...rs.map((r) => r[2])), Math.max(...rs.map((r) => r[3]))];
    throw new Error(`zone ${id}: give it a box`);
  }
  const ZM = Object.fromEntries(ZONES.map((z) => [z.id, z]));
  const regionAt = (x, y) => {
    let best = null;
    let ba = 1e12;
    for (const z of ZONES) {
      const b = z.box;
      if (x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3]) {
        const a = (b[2] - b[0]) * (b[3] - b[1]);
        if (a < ba) {
          ba = a;
          best = z.id;
        }
      }
    }
    return best;
  };
  const PIN = Object.fromEntries(ZONES.filter((z) => !z.id.startsWith('FOB')).map((z) => [z.id, [(z.box[0] + z.box[2]) / 2, (z.box[1] + z.box[3]) / 2]]));
  const zones = { ZONES: freeze(ZONES), ZM: freeze(ZM), regionAt, PIN: freeze(PIN) };

  // ---- shelters (roof segments over each platform, gapped at FOB stairs) ----
  /**
   * Stretches of a platform band taken up by a FOB: the deck and its piers, and every stair /
   * ramp / lift coming down onto the band, with 3 m to spare (as Nashik Road's shelters are gapped),
   * so no roof sheet stands over a stair and nobody walks or waits on one.
   */
  const fobBlocks = (band) => {
    const out = [];
    for (const f of fobs) {
      out.push([f.x - 9, f.x + 9]);
      for (const [kind, b, side] of f.connectors) {
        const cb = b === 'PF23' || b === 'PF2' || b === 'PF3' ? 'ISL' : b;
        if (b === 'END' || cb !== band) continue;
        // FobBuilder: a stair leaves the deck edge (centreline ± 4 m) and runs 20 m (+x) or 24 m (−x)
        const len = kind === 'stair' ? (side > 0 ? 20 : 24) : kind === 'esc' ? 28 : 8;
        const xs = side > 0 ? f.x + 4 : f.x - 4;
        out.push([Math.min(xs, xs + side * len) - 3, Math.max(xs, xs + side * len) + 3]);
      }
    }
    return out;
  };
  const shelterSegments = () => {
    const out = [];
    for (const p of plats) {
      const band = p.slot === 'PF23' ? 'ISL' : p.slot;
      const w = p.y1 - p.y0;
      // One stretch [x0, x1], or several where a building stands on the platform's back
      const sh = p.shelter ?? [p.x0 + 20, p.x1 - 20];
      let segs = Array.isArray(sh[0]) ? sh.map((q) => [...q]) : [[...sh]];
      for (const [a, c] of fobBlocks(band)) segs = segs.flatMap(([s, e]) => (c <= s || a >= e ? [[s, e]] : [[s, a], [c, e]].filter(([u, v]) => v - u > 12)));
      const yc = p.slot === 'PF1' ? p.y1 - 0.27 * w : p.slot === 'PF4' ? p.y0 + 0.24 * w : (p.y0 + p.y1) / 2;
      for (const [s, e] of segs) out.push({ band, x0: s, x1: e, y0: p.y0 + 0.05 * w + 1.5, y1: p.y1 - 0.05 * w - 1.5, yc });
    }
    return out;
  };
  // Concourse through the middle of the station building, doorways on the forecourt and platform sides
  const MAIN_HALL = stn && CONCOURSE
    ? (() => {
        const cx = Math.round(S.entrance?.x ?? (stn.x0 + stn.x1) / 2);
        // Concourse up to 20 m wide, leaving wings of at least 6 m (control room, booking office)
        const hh = Math.min(10, Math.round((stn.x1 - stn.x0) * 0.3), Math.floor((stn.x1 - stn.x0 - 12) / 2));
        const dh = Math.round(hh * 0.6);
        return freeze({ x0: cx - hh, x1: cx + hh, door0: cx - dh, door1: cx + dh, doorH: Math.min(4.2, stn.h - 1.2) });
      })()
    : null;
  const ENTRANCE = entranceOf(S, stn, MAIN_HALL, slot.PF1);
  const structures = {
    shelterSegments,
    MAIN_HALL,
    ENTRANCE,
    WASHROOM_PF1: null,
    RPF_PF1: null,
    POST_PF1: null,
    PF1_BLOCKS: freeze([]),
    FRONTAGE_CANOPY: null,
    CROSSINGS: freeze(CROSSINGS),
  };

  // ---- cameras: a PLANNED DESIGN, or the site survey where the station has one ----
  const pts = [];
  const P = (z, line, x, y, label, c, o = {}) => {
    const pole = !!o.pole;
    pts.push({ zone: z, line, x, y, label, bullets: c.b ? [...c.b] : [], domes: c.d || 0, ptz: c.p || 0, frs: c.f ? [...c.f] : [], pole, mount: o.mount || (pole ? 'GI pole, 5 m' : 'Column / wall bracket'), note: o.note || '' });
  };
  const L = (n) => 'P' + String(n).padStart(2, '0');
  let ln = 0;
  /** Survey lines (surveyed station): one per survey group, as Nashik Road's survey.js has them. */
  const SURVEY_LINES = [];
  if (S.survey) surveyCams();
  else plannedCams();

  /**
   * Surveyed station: every bullet, dome and PTZ point comes from the site survey
   * (`S.survey.groups`), one plan line per group. A point is placed across the line by `lane` (a
   * camera lane of the frame: cam1 / cam2 / cam3 / cam4), `band` (the middle of a platform band)
   * or `v` (m across the line); a group's `run` spreads n points evenly from x0 to x1, kept clear
   * of the FOB decks. Fields not given on a point come from its group.
   */
  function surveyCams() {
    const yOf = (c) => (c.lane ? LANE[c.lane] : c.band ? cy(c.band) : yv(c.v));
    for (const g of S.survey.groups) {
      ln++;
      const line = 'S' + String(ln).padStart(2, '0');
      const first = pts.length;
      const cams = (c) => ({ b: c.b ?? g.b, d: c.d ?? g.d, p: c.p ?? g.p });
      const opt = (c) => ({ pole: !!(c.pole ?? g.pole), mount: c.mount ?? g.mount, note: c.note ?? g.note ?? S.survey.note });
      if (g.run) {
        const { x0, x1, n } = g.run;
        for (let i = 0; i < n; i++) {
          const x = Math.round(clear(x0 + ((x1 - x0) * i) / Math.max(1, n - 1)));
          P(g.z, line, x, yOf(g), `${g.label} ${i + 1}`, cams(g), opt(g));
        }
      }
      for (const c of g.points ?? []) P(c.z ?? g.z, line, c.x, yOf(c.lane != null || c.band != null || c.v != null ? c : g), c.label, cams(c), opt(c));
      // The survey line: what the survey lists (`count`) against what is drawn
      const drawn = pts.slice(first).reduce((a, q) => ({ B: a.B + q.bullets.length, D: a.D + q.domes, P: a.P + q.ptz }), { B: 0, D: 0, P: 0 });
      const plan = Object.fromEntries(Object.entries(drawn).filter(([, n]) => n));
      SURVEY_LINES.push(freeze({ id: line, zone: g.z, text: g.item ?? g.label ?? line, survey: freeze({ ...(g.count ?? plan) }), plan: freeze(plan), reason: g.reason ?? '', src: 'S' }));
    }
  }

  /** Planned design: bullets along the platforms, PTZ at the ends, domes at FOBs and halls. */
  function plannedCams() {
    for (const p of plats) {
      const z = p.slot;
      const lanes = p.slot === 'PF23' ? [[LANE.cam3, p.faceNames?.[0] ?? p.name], [LANE.cam2, p.faceNames?.[1] ?? p.name]] : [[p.slot === 'PF1' ? LANE.cam1 : LANE.cam4, p.name]];
      ln++;
      const len = p.x1 - p.x0;
      const n = Math.max(2, Math.round(len / 75) + 1);
      for (const [lane, nm] of lanes) {
        for (let i = 0; i < n; i++) {
          const x = Math.round(clear(p.x0 + 25 + ((len - 50) * i) / (n - 1)));
          P(z, L(ln), x, lane, `${nm} column ${i + 1}`, { b: [0, 180] }, { note: 'Back-to-back along the platform (planned).' });
        }
        P(z, L(ln), p.x0 + 6, lane, `${nm} Manmad end`, { p: 1 }, { pole: true, mount: 'Platform-end pole' });
        P(z, L(ln), p.x1 - 6, lane, `${nm} Devlali / Mumbai end`, { p: 1 }, { pole: true, mount: 'Platform-end pole' });
      }
    }
    ln++;
    for (const f of fobs) {
      const fid = f.id.replace('FOB', 'FOB-');
      P(f.id, L(ln), f.x, f.bot - 6, `${fid} deck: station-side end`, { b: [270] }, { mount: 'FOB roof truss' });
      P(f.id, L(ln), f.x, f.top + 6, `${fid} deck: far end`, { b: [90] }, { mount: 'FOB roof truss' });
      P(f.id, L(ln), f.x, (f.top + f.bot) / 2, `${fid} deck: over the running lines`, { b: [90, 270] }, { mount: 'FOB roof truss' });
      for (const [kind, band] of f.connectors) {
        if (kind === 'stair' && band !== 'END' && BAND[band]) P(f.id, L(ln), f.x - 8, cy(band), `${fid} stair foot (${BAND_NAMES[band]?.en ?? band})`, { d: 1 }, { mount: 'Column beside the stair foot' });
      }
    }
    ln++;
    if (stn) {
      const mx = (stn.x0 + stn.x1) / 2;
      // Small stations: one dome covers the combined booking & waiting hall
      if (S.halls === 1) P('STN', L(ln), mx, (stn.y0 + stn.y1) / 2, 'Booking & waiting hall', { d: 1 }, { mount: 'Ceiling (indoor)' });
      else {
        P('STN', L(ln), stn.x0 + (stn.x1 - stn.x0) * 0.3, (stn.y0 + stn.y1) / 2, 'Booking hall', { d: 1 }, { mount: 'Ceiling (indoor)' });
        P('STN', L(ln), stn.x0 + (stn.x1 - stn.x0) * 0.72, (stn.y0 + stn.y1) / 2, 'Waiting hall', { d: 1 }, { mount: 'Ceiling (indoor)' });
      }
      // Bullets either side of the main entrance (its own form at each station)
      for (const c of ENTRANCE.cams) P('STN', L(ln), c.x, c.y, c.label, { b: [0, 180] }, { mount: c.mount });
    }
    ln++;
    for (const a of S.areas.filter((q) => q.cams)) {
      const y = yv((a.v0 + a.v1) / 2);
      const n = Math.max(1, Math.round((a.x1 - a.x0) / 35));
      for (let i = 0; i < n; i++) P(a.id, L(ln), Math.round(a.x0 + ((a.x1 - a.x0) * (i + 0.5)) / n), y, `${a.label || a.id} pole ${i + 1}`, { b: [0, 180] }, { pole: true });
      if (a.cams === 'ptz') P(a.id, L(ln), Math.round((a.x0 + a.x1) / 2), y + 6, `${a.label || a.id} (PTZ)`, { p: 1 }, { pole: true });
    }
    ln++;
    for (const ap of S.approaches ?? []) {
      const y = yv(ap.v);
      const dir = ap.x1 > ap.x0 ? 1 : -1;
      for (let x = ap.x0, i = 1; dir > 0 ? x <= ap.x1 : x >= ap.x1; x += dir * 100, i++) {
        const last = Math.abs(x - ap.x1) < 100;
        P(ap.z, L(ln), x, y, `${ap.label} pole ${i}${last ? ' (station limit)' : ''}`, { b: [0, 180], p: last ? 1 : 0 }, { pole: true });
      }
    }
    ln++;
    for (const l of S.lcs ?? []) P(l.z[0], L(ln), l.x + 8, yv(l.camV ?? 30), `${l.name}`, { b: [90, 270], p: 1 }, { pole: true, note: 'Covers both LC gates and the road crossing.' });
  }
  // 4K UHD analytics cameras (LOA Sch-A 31): entries / exits, FOB exits and decks
  let fr = 0;
  const FR = (z, x, v, label, f, mount, pole = false) => P(z, 'F' + String(++fr).padStart(2, '0'), x, typeof v === 'number' ? v : yv(v[0]), label, { f }, { mount, pole, note: 'Faces the people walking towards it (planned).' });
  // An entry may stand on its own GI pole (`pole`), e.g. an open parking entry with no frame to fix to
  for (const e of S.entries ?? []) FR(e.z, e.x, [e.v], `${e.name} (4K analytics)`, e.dirs ?? [90, 270], e.mount ?? (e.pole ? 'GI pole, 5 m' : 'Entry portal frame'), !!e.pole);
  for (const f of fobs) {
    const fid = f.id.replace('FOB', 'FOB-');
    FR(f.id, f.x + 2.5, (f.top + f.bot) / 2 + 6, `${fid} mid-deck (4K analytics)`, [90, 270], 'FOB roof truss');
  }
  const buildPoints = () => pts.map((p) => ({ ...p, bullets: [...p.bullets], frs: [...p.frs] }));

  // ---- cable routes: control room in the station building, a trench per platform, risers ----
  // CCTV control room in the wider wing of the station building, beside the concourse
  const CR = (() => {
    if (!stn || !MAIN_HALL) return freeze({ x: stn ? stn.x0 + 4 : 0, y: stn ? stn.y0 + 4 : yv(15), w: 10, h: 10 });
    const [a, b] = MAIN_HALL.x0 - stn.x0 >= stn.x1 - MAIN_HALL.x1 ? [stn.x0, MAIN_HALL.x0] : [MAIN_HALL.x1, stn.x1];
    return freeze({ x: a + 0.6, y: stn.y0 + 2, w: b - a - 1.2, h: Math.min(26, stn.y1 - stn.y0 - 4) });
  })();
  const raw = S.ofc(LANE, CR, yv);
  const OFC = raw.map((r) => {
    const segs = r.segs.map((seg) => seg.map(([x, y]) => [x, y]));
    const drawnM = segs.reduce((a, s) => a + segLen(s), 0);
    return freeze({ id: r.id, name: r.name, zones: freeze([...r.z]), lengthM: Math.ceil((drawnM * 1.15 + 30) / 10) * 10, drawnM, basis: 'estimated', segments: freeze(segs.map((s) => freeze(s.map((q) => freeze(q))))) });
  });
  const ZROUTE = OFC.reduce((acc, route) => {
    for (const z of route.zones) (acc[z] ??= []).push(route);
    return acc;
  }, {});
  const ofc = { CR, segLen, OFC: freeze(OFC), ZROUTE: freeze(ZROUTE) };

  // ---- entries / exits for the crowd model ----
  const GATES = (S.gates ?? []).map((g) => freeze({ ...g, y: yv(g.v) }));
  const gates = { GATES: freeze(GATES), ENTRIES: freeze(GATES.filter((g) => g.use !== 'out')), EXITS: freeze(GATES.filter((g) => g.use !== 'in')) };

  // ---- groups, simulation areas, budget ----
  const hd = pts.reduce((a, p) => a + p.bullets.length + p.domes + p.ptz, 0);
  const regionGroups = {
    REGION_GROUPS: freeze(S.groups.map((g) => freeze({ ...g, zones: g.zones.filter((z) => ZM[z]) })).filter((g) => g.zones.length)),
    SIM_AREA_OF_ZONE: freeze(S.simAreas),
  };
  const survey = { SV: freeze(SURVEY_LINES), SVM: freeze(Object.fromEntries(SURVEY_LINES.map((l) => [l.id, l]))), BUDGET: freeze([hd, hd]) };

  return freeze({
    frame: freeze(frame),
    site: freeze(site),
    zones: freeze(zones),
    fobs: freeze(fobMod),
    ofc: freeze(ofc),
    gates: freeze(gates),
    structures: freeze(structures),
    survey: freeze(survey),
    points: freeze({ buildPoints }),
    regionGroups: freeze(regionGroups),
    meta: freeze({ id: S.id, sources: S.sources, survey: S.survey?.date ?? null }),
  });
}

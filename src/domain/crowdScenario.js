import { FOBS } from '../data/fobs.js';
import { KY, PLAT } from '../data/frame.js';
import { AREAS, BLDS, PLATS } from '../data/site.js';
import { FOB_DECK_HALF_WIDTH_M } from '../data/structures.js';

/**
 * Crowd scenario simulation (SIMULATED — not live data, not a timetable).
 *
 * A simple flow model of passengers through the station: people come in at the gates, cross the
 * entrance halls and a foot over bridge, wait on the platform of their train and board it; train
 * passengers get off, cross a FOB and leave by the gates. Every count here is model output.
 *
 * Planning assumptions (editable in the panel where marked) — ENGINEERING REFERENCE REQUIRED –
 * NOT VERIFIED (no Indian Railways crowd-capacity standard was obtained):
 *   - holding capacity: 0.5 person per m² of walkable area
 *   - FOB walking flow: 40 persons per minute per metre of deck width
 *   - crowd levels: Normal < 60 %, Busy 60–85 %, Crowded 85–100 %, Critical ≥ 100 % of capacity
 */

export const ASSUMPTIONS = Object.freeze({
  personsPerM2: 0.5,
  fobFlowPerMinPerM: 40,
  levels: [60, 85, 100],
  note: 'ENGINEERING REFERENCE REQUIRED – NOT VERIFIED',
});

/** Simulated seconds per real second while running. */
export const SIM_SPEED = 10;

/** Train timeline (simulated seconds): braking in, standing at the platform, pulling out. */
export const TRAIN_APPROACH_S = 120;
export const TRAIN_DWELL_S = 120;
export const TRAIN_DEPART_S = 120;

/** Platforms that receive trains, in rotation, and the walkable area each one's passengers use. */
export const TRAIN_PLATFORMS = Object.freeze([
  { id: 'PF1', name: 'Platform 1', area: 'PF1' },
  { id: 'PF2', name: 'Platform 2', area: 'PF23' },
  { id: 'PF4', name: 'Platform 4', area: 'PF4' },
  { id: 'PF3', name: 'Platform 3', area: 'PF23' },
]);

/** Ready-made situations for non-technical users. */
export const PRESETS = Object.freeze({
  light: { label: 'Light', hint: 'Normal weekday', startPct: 8, entryPerMin: 15, alightPerTrain: 250, trainsPerHour: 6, boardShare: 0.85 },
  moderate: { label: 'Moderate', hint: 'Festival day', startPct: 40, entryPerMin: 160, alightPerTrain: 1600, trainsPerHour: 10, boardShare: 0.4 },
  heavy: { label: 'Heavy', hint: 'Kumbh peak', startPct: 75, entryPerMin: 300, alightPerTrain: 3000, trainsPerHour: 14, boardShare: 0.3 },
});

const plat = (z) => PLATS.find((p) => p.z === z);
const platArea = (z) => {
  const p = plat(z);
  return (PLAT[z][1] - PLAT[z][0]) * (p.y1 - p.y0) * KY;
};
const boxArea = (x0, y0, x1, y1) => (x1 - x0) * (y1 - y0) * KY;

/** Walkable areas (m²) of the station, measured from the plan. */
export function stationAreas() {
  const fobM2 = FOBS.reduce((s, f) => s + (f.bot - f.top) * KY * 2 * FOB_DECK_HALF_WIDTH_M, 0);
  const halls =
    BLDS.filter((b) => b.indoor).reduce((s, b) => s + boxArea(b.x0, b.y0, b.x1, b.y1), 0) +
    AREAS.filter((a) => a[0] === 'ENT1' || a[0] === 'ENT2').reduce((s, a) => s + boxArea(a[1], a[2], a[3], a[4]), 0);
  return [
    { id: 'HALL', name: 'Entrance & halls', m2: Math.round(halls) },
    { id: 'FOB', name: 'Foot over bridges', m2: Math.round(fobM2) },
    { id: 'PF1', name: 'Platform 1', m2: Math.round(platArea('PF1')) },
    { id: 'PF23', name: 'Platform 2 / 3', m2: Math.round(platArea('PF23')) },
    { id: 'PF4', name: 'Platform 4', m2: Math.round(platArea('PF4')) },
  ];
}

/** Default station capacity (persons) from the walkable area and the assumed density. */
export function defaultCapacity(areas = stationAreas()) {
  return Math.round((areas.reduce((s, a) => s + a.m2, 0) * ASSUMPTIONS.personsPerM2) / 100) * 100;
}

/** FOB walking capacity, persons per simulated second (all FOBs together). */
export function fobFlowPerS() {
  return (FOBS.length * 2 * FOB_DECK_HALF_WIDTH_M * ASSUMPTIONS.fobFlowPerMinPerM) / 60;
}

/** @param {number} pct */
export function levelOf(pct) {
  const [busy, crowded, critical] = ASSUMPTIONS.levels;
  if (pct >= critical) return 'critical';
  if (pct >= crowded) return 'crowded';
  if (pct >= busy) return 'busy';
  return 'normal';
}

export const LEVEL_TEXT = Object.freeze({ normal: 'Normal', busy: 'Busy', crowded: 'Crowded', critical: 'Critical' });

/**
 * @typedef {{ entryPerMin: number, alightPerTrain: number, trainsPerHour: number, boardShare: number, capacity: number }} ScenarioParams
 */

/**
 * New simulation.
 * @param {Partial<ScenarioParams>} params
 */
export function createScenario(params = {}) {
  const areas = stationAreas();
  const p = { ...PRESETS.moderate, capacity: defaultCapacity(areas), ...params };
  const total = areas.reduce((s, a) => s + a.m2, 0);
  const s = {
    params: p,
    areas: areas.map((a) => ({ ...a, cap: Math.max(1, Math.round((p.capacity * a.m2) / total)) })),
    t: 0,
    entered: 0,
    exited: 0,
    trainsArrived: 0,
    trainsDeparted: 0,
    holdEntry: false,
    // Where people are: going in (hall → FOB → platform) and going out (platform → FOB → hall)
    hallIn: 0,
    fobIn: Object.fromEntries(TRAIN_PLATFORMS.map((t) => [t.id, 0])),
    waiting: Object.fromEntries(TRAIN_PLATFORMS.map((t) => [t.id, 0])),
    alighted: Object.fromEntries(TRAIN_PLATFORMS.map((t) => [t.id, 0])),
    fobOut: 0,
    hallOut: 0,
    /** @type {Array<{ k: number, platform: string, tArr: number, alight: number, extra?: boolean, done?: boolean, gone?: boolean }>} */
    trains: [],
    nextK: 0,
    /** @type {Array<{ t: number, text: string }>} */
    log: [],
    /** People already in the station when the scenario starts */
    initial: 0,
  };
  // Start the situation part-filled (startPct of each area), so its effect shows at once
  const f = (p.startPct ?? 0) / 100;
  const cap = Object.fromEntries(s.areas.map((a) => [a.id, a.cap]));
  s.hallIn = cap.HALL * f * 0.6;
  s.hallOut = cap.HALL * f * 0.4;
  s.fobOut = cap.FOB * f * 0.5;
  for (const t of TRAIN_PLATFORMS) {
    const shared = TRAIN_PLATFORMS.filter((q) => q.area === t.area).length;
    s.fobIn[t.id] = (cap.FOB * f * 0.5) / TRAIN_PLATFORMS.length;
    s.waiting[t.id] = (cap[t.area] * f * 0.8) / shared;
    s.alighted[t.id] = (cap[t.area] * f * 0.2) / shared;
  }
  s.initial = Object.values(areaCounts(s)).reduce((a, b) => a + b, 0);
  return s;
}

/** Schedule regular trains so there is always at least an hour ahead. */
function schedule(s) {
  const gap = 3600 / Math.max(1, s.params.trainsPerHour);
  const regular = s.trains.filter((t) => !t.extra);
  let last = regular.length ? regular[regular.length - 1].tArr : TRAIN_APPROACH_S + 60 - gap;
  while (last < s.t + 3600) {
    last += gap;
    const platform = TRAIN_PLATFORMS[s.nextK % TRAIN_PLATFORMS.length].id;
    s.trains.push({ k: s.nextK++, platform, tArr: last, alight: s.params.alightPerTrain });
  }
  s.trains.sort((a, b) => a.tArr - b.tArr);
}

/** Change the situation while running (keeps everyone already in the station). */
export function updateParams(s, params) {
  const regenerate = params.trainsPerHour !== undefined && params.trainsPerHour !== s.params.trainsPerHour;
  Object.assign(s.params, params);
  if (params.capacity !== undefined) {
    const total = s.areas.reduce((a, b) => a + b.m2, 0);
    for (const a of s.areas) a.cap = Math.max(1, Math.round((s.params.capacity * a.m2) / total));
  }
  // Future trains take the new numbers
  s.trains = s.trains.filter((t) => t.extra || t.tArr - TRAIN_APPROACH_S <= s.t || !regenerate);
  for (const t of s.trains) if (!t.extra && t.tArr - TRAIN_APPROACH_S > s.t) t.alight = s.params.alightPerTrain;
  schedule(s);
}

/**
 * "A crowded train is coming": an extra, packed train to the given platform in a few minutes.
 * @param {string} [platform]
 */
export function addSurgeTrain(s, platform) {
  const pf = platform ?? TRAIN_PLATFORMS[0].id;
  const tArr = s.t + TRAIN_APPROACH_S + 30;
  s.trains.push({ k: s.nextK++, platform: pf, tArr, alight: Math.round(s.params.alightPerTrain * 2.5), extra: true });
  s.trains.sort((a, b) => a.tArr - b.tArr);
  s.log.push({ t: s.t, text: `Extra crowded train announced for ${nameOf(pf)}` });
}

const nameOf = (pf) => TRAIN_PLATFORMS.find((t) => t.id === pf)?.name ?? pf;
const areaOf = (pf) => TRAIN_PLATFORMS.find((t) => t.id === pf)?.area ?? 'PF1';

/** Move a share of `from` towards its next place, settling over `tau` seconds. */
const drain = (stock, dt, tau) => Math.min(stock, (stock * dt) / tau);

/**
 * Advance the simulation by `dt` simulated seconds (pure model; call in small steps).
 * @param {ReturnType<typeof createScenario>} s
 * @param {number} dt
 */
export function step(s, dt) {
  schedule(s);
  const P = s.params;
  const ids = TRAIN_PLATFORMS.map((t) => t.id);

  // Gates: people come in unless entry is held
  const inflow = s.holdEntry ? 0 : (P.entryPerMin / 60) * dt;
  s.hallIn += inflow;
  s.entered += inflow;

  // Each person heads for the platform of an upcoming train (the next two that they can reach)
  const upcoming = s.trains.filter((t) => !t.done && t.tArr > s.t + 90).slice(0, 2);
  const targets = upcoming.length ? upcoming.map((t) => t.platform) : [ids[0]];

  // FOB walking capacity is shared by both directions (each gets half; spare half goes across)
  const budget = fobFlowPerS() * dt;
  const totalAlighted = ids.reduce((a, pf) => a + s.alighted[pf], 0);
  const wantUp = drain(s.hallIn, dt, 150);
  const wantOut = drain(totalAlighted, dt, 90);
  const up = Math.min(wantUp, budget / 2 + Math.max(0, budget / 2 - wantOut));
  const out = Math.min(wantOut, budget - up);
  s.hallIn -= up;
  for (const pf of targets) s.fobIn[pf] += up / targets.length;
  for (const pf of ids) {
    const m = drain(s.fobIn[pf], dt, 90);
    s.fobIn[pf] -= m;
    s.waiting[pf] += m;
  }
  // Alighted passengers walk to a FOB, cross it and leave by the gates
  for (const pf of ids) if (totalAlighted > 0) s.alighted[pf] -= (out * s.alighted[pf]) / totalAlighted;
  s.fobOut += out;
  const down = drain(s.fobOut, dt, 90);
  s.fobOut -= down;
  s.hallOut += down;
  const gone = drain(s.hallOut, dt, 120);
  s.hallOut -= gone;
  s.exited += gone;

  // Trains: arrive (passengers get off, waiting passengers board), then depart
  for (const t of s.trains) {
    if (!t.done && s.t + dt >= t.tArr) {
      t.done = true;
      s.trainsArrived++;
      s.alighted[t.platform] += t.alight;
      s.entered += t.alight;
      const board = s.waiting[t.platform] * P.boardShare;
      s.waiting[t.platform] -= board;
      s.exited += board;
      s.log.push({ t: t.tArr, text: `Train arrived at ${nameOf(t.platform)}: ${Math.round(t.alight)} off, ${Math.round(board)} on` });
    }
    if (t.done && !t.gone && s.t + dt >= t.tArr + TRAIN_DWELL_S) {
      t.gone = true;
      s.trainsDeparted++;
    }
  }
  s.t += dt;
  // Keep the train list and the log short
  s.trains = s.trains.filter((t) => !t.gone || t.tArr + TRAIN_DWELL_S + TRAIN_DEPART_S > s.t);
  if (s.log.length > 30) s.log.splice(0, s.log.length - 30);
}

/** Run `seconds` of simulated time in 5 s steps (tests and fast-forward). */
export function run(s, seconds) {
  for (let k = 0; k < seconds; k += 5) step(s, Math.min(5, seconds - k));
  return s;
}

/** People in each area right now. */
export function areaCounts(s) {
  const c = { HALL: s.hallIn + s.hallOut, FOB: s.fobOut, PF1: 0, PF23: 0, PF4: 0 };
  for (const t of TRAIN_PLATFORMS) {
    c.FOB += s.fobIn[t.id];
    c[t.area] += s.waiting[t.id] + s.alighted[t.id];
  }
  return c;
}

/** Trains visible on the 3D model: stage and progress on each platform line. */
export function trainStages(s) {
  /** @type {Record<string, { stage: 'approach' | 'dwell' | 'depart', u: number, extra: boolean }>} */
  const out = {};
  for (const t of s.trains) {
    const a = s.t - (t.tArr - TRAIN_APPROACH_S);
    if (a < 0) continue;
    let st = null;
    if (a < TRAIN_APPROACH_S) st = { stage: 'approach', u: a / TRAIN_APPROACH_S };
    else if (a < TRAIN_APPROACH_S + TRAIN_DWELL_S) st = { stage: 'dwell', u: (a - TRAIN_APPROACH_S) / TRAIN_DWELL_S };
    else if (a < TRAIN_APPROACH_S + TRAIN_DWELL_S + TRAIN_DEPART_S) st = { stage: 'depart', u: (a - TRAIN_APPROACH_S - TRAIN_DWELL_S) / TRAIN_DEPART_S };
    if (st && !out[t.platform]) out[t.platform] = { ...st, extra: !!t.extra };
  }
  return out;
}

/** Simulated clock, starting at 08:00. */
export const clockText = (t) => {
  const m = Math.floor(t / 60) + 8 * 60;
  return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

/**
 * Everything the panel and the 3D model show, in plain numbers and words.
 * @param {ReturnType<typeof createScenario>} s
 */
export function snapshot(s) {
  const counts = areaCounts(s);
  const inside = Object.values(counts).reduce((a, b) => a + b, 0);
  const areas = s.areas.map((a) => {
    const people = Math.round(counts[a.id]);
    const pct = Math.round((people / a.cap) * 100);
    return { id: a.id, name: a.name, people, cap: a.cap, pct, level: levelOf(pct) };
  });
  const pct = Math.round((inside / s.params.capacity) * 100);
  const order = ['normal', 'busy', 'crowded', 'critical'];
  const worst = areas.reduce((w, a) => (order.indexOf(a.level) > order.indexOf(w.level) ? a : w), { level: levelOf(pct), name: 'Station', pct });

  const nextT = s.trains.find((t) => !t.done);
  let next = null;
  if (nextT) {
    const area = areas.find((a) => a.id === areaOf(nextT.platform));
    const projected = Math.round(((area.people + nextT.alight) / area.cap) * 100);
    next = {
      platform: nextT.platform,
      name: nameOf(nextT.platform),
      inMin: Math.max(0, Math.ceil((nextT.tArr - s.t) / 60)),
      alight: Math.round(nextT.alight),
      waiting: Math.round(s.waiting[nextT.platform]),
      projectedPct: projected,
      level: levelOf(projected),
      extra: !!nextT.extra,
    };
  }

  return {
    t: s.t,
    clock: clockText(s.t),
    entered: Math.round(s.entered),
    exited: Math.round(s.exited),
    inside: Math.round(inside),
    capacity: s.params.capacity,
    pct,
    level: worst.level,
    hotspot: worst.level === 'normal' ? null : worst,
    areas,
    trainsArrived: s.trainsArrived,
    trainsDeparted: s.trainsDeparted,
    next,
    holdEntry: s.holdEntry,
    advice: adviceFor(worst, next, s.holdEntry),
    trains: trainStages(s),
    log: s.log.slice(-4).reverse(),
  };
}

/** Plain-language actions for station staff (operational suggestions, not a standard). */
function adviceFor(worst, next, holdEntry) {
  const out = [];
  if (worst.level === 'critical') {
    out.push(holdEntry ? 'Entry is held at the gates — keep it held until the level drops' : 'Hold entry at the gates now');
    out.push(`Clear ${worst.name}: open all exits and FOB stairs, stop people stopping on stairs`);
    out.push('Send RPF / GRP staff to the FOB stair heads; announce on PA');
  } else if (worst.level === 'crowded') {
    out.push(`${worst.name} is crowded — regulate entry and keep people moving`);
    out.push('Use the holding areas to queue passengers before letting them up');
  } else if (worst.level === 'busy') {
    out.push('Busy — watch the FOB stairs and platform ends on CCTV');
  }
  if (next && (next.level === 'critical' || next.level === 'crowded')) {
    out.push(`Train to ${next.name} in ${next.inMin} min will push it to ${next.projectedPct}% — announce early, staff the stairs`);
  }
  if (!out.length) out.push('All areas normal');
  return out;
}

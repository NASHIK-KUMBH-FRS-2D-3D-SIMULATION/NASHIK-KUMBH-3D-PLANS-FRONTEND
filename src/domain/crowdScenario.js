import { FOBS } from '../data/fobs.js';
import { SAFETY_LINE_M, TRACK_FACES } from '../data/platformEdges.js';
import { GATES } from '../data/gates.js';
import { BAND_NAMES, KY, PLAT, TRAIN_RUNS } from '../data/frame.js';
import { AREAS, BLDS, PLATS } from '../data/site.js';
import { STATION_ID } from '../data/station.js';
import { AI_KINDS, makeAiEvent } from './analytics.js';
import { ASSET, ASSETS, fobName } from './assets.js';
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
 *   - share of people at each entry / exit and each one's clear width (data/gates.js)
 *
 * A situation can be focused on chosen areas: those areas get the chosen crowd level (start
 * fill, trains to their platforms, people heading there), the rest of the station stays light.
 */

export const ASSUMPTIONS = Object.freeze({
  personsPerM2: 0.5,
  fobFlowPerMinPerM: 40,
  levels: [60, 85, 100],
  note: 'ENGINEERING REFERENCE REQUIRED – NOT VERIFIED',
});

/**
 * When the model warns about waiting times and flow (planning assumptions — ENGINEERING REFERENCE
 * REQUIRED – NOT VERIFIED):
 *   - long wait: at least `longWaitPeople` people waiting on a platform or in the holding areas
 *     for more than `longWaitMin` minutes; slow moving: average time in the halls / on the bridges
 *     above `slowMin` minutes
 *   - sudden rise: an area's occupancy up by `surgePts` points of its capacity within 5 minutes
 *   - two-way crowding: both directions on the bridges each above `twoWayShare` of the bridges'
 *     walking capacity, and together above `twoWayTotal`
 *   - past the yellow line: at least `edgePeople` people standing between the yellow line and the
 *     platform edge (repeated every 15 minutes while it lasts, and whenever a train is coming in)
 * The same warning for the same place is repeated at most every `repeatS` seconds.
 */
export const WATCH = Object.freeze({
  longWaitMin: 40,
  longWaitPeople: 200,
  slowMin: Object.freeze({ HALL: 20, FOB: 5 }),
  surgePts: 40,
  surgeWindowS: 300,
  twoWayShare: 0.25,
  twoWayTotal: 0.7,
  edgePeople: 50,
  repeatS: 1800,
});

/** Simulated seconds per real second while running. */
export const SIM_SPEED = 10;

/** Train timeline (simulated seconds): braking in, standing at the platform, pulling out. */
export const TRAIN_APPROACH_S = 120;
export const TRAIN_DWELL_S = 120;
export const TRAIN_DEPART_S = 120;

/** Platforms that receive trains, in rotation, and the walkable area each one's passengers use. */
/** Platform area (slot) each platform face belongs to. */
const AREA_OF_FACE = { PF1: 'PF1', PF2: 'PF23', PF3: 'PF23', PF4: 'PF4' };
export const TRAIN_PLATFORMS = Object.freeze(
  STATION_ID === 'nashik'
    ? [
        { id: 'PF1', name: 'Platform 1', area: 'PF1' },
        { id: 'PF2', name: 'Platform 2', area: 'PF23' },
        { id: 'PF4', name: 'Platform 4', area: 'PF4' },
        { id: 'PF3', name: 'Platform 3', area: 'PF23' },
      ]
    : // Every platform face a passenger run of the station serves, alternating the two sides
      [...new Set(TRAIN_RUNS.filter((r) => r.pf).map((r) => r.pf))].map((id) => ({ id, name: BAND_NAMES[id]?.en ?? id, area: AREA_OF_FACE[id] }))
);

/**
 * Crowd level (pick one), tuned to Nashik Road conditions: an everyday crowd, a festival / Kumbh
 * day, and the Kumbh peak (Amrit Snan). Figures are simulation settings, not counts. Trains
 * arriving and departing per hour can be set separately (Kumbh specials come in full and often
 * leave empty, return trains the other way round).
 */
const BASE_PRESETS = Object.freeze({
  light: { label: 'Light', hint: 'Everyday', startPct: 8, kumbhShare: 0, entryPerMin: 15, alightPerTrain: 250, trainsPerHour: 6, boardShare: 0.85 },
  moderate: { label: 'Moderate', hint: 'Festival / Kumbh day', startPct: 45, kumbhShare: 0.3, entryPerMin: 160, alightPerTrain: 1600, trainsPerHour: 10, boardShare: 0.4 },
  heavy: { label: 'Heavy', hint: 'Kumbh peak, Amrit Snan', startPct: 75, kumbhShare: 0.7, entryPerMin: 300, alightPerTrain: 3000, trainsPerHour: 14, boardShare: 0.3 },
});


/** Things that can happen on top of the day (pick any). */
/** The two platforms that get trains together in the 'bunch' event (the island's faces where there is one). */
export const BUNCH_PLATFORMS = Object.freeze(
  TRAIN_PLATFORMS.some((t) => t.id === 'PF2') && TRAIN_PLATFORMS.some((t) => t.id === 'PF3') ? ['PF2', 'PF3'] : TRAIN_PLATFORMS.slice(0, 2).map((t) => t.id)
);
const bunchNames = BUNCH_PLATFORMS.map((id) => TRAIN_PLATFORMS.find((t) => t.id === id)?.name ?? id);

/**
 * The bridge shut for maintenance in the 'fobClosed' event (two or more FOBs only): the one with the
 * fewest ways on and off, so the station's main bridges stay open (first in line order on a tie).
 */
export const MAINTENANCE_FOB = FOBS.length > 1 ? [...FOBS].sort((a, b) => a.connectors.length - b.connectors.length)[0].id : null;

/** Things that can happen on top of the day (pick any; FOB closure only where there are two or more FOBs). */
export const EVENTS = Object.freeze(
  [
    { id: 'delay', label: 'A train runs 45 min late', hint: 'Its passengers keep collecting on the platform, then it comes in packed', platform: true },
    { id: 'bunch', label: 'Two crowded trains arrive together', hint: `${bunchNames.join(' and ')} at the same time, in about 10 minutes` },
    { id: 'fobClosed', label: 'One foot over bridge closed', hint: `${MAINTENANCE_FOB ? fobName(MAINTENANCE_FOB) : 'A bridge'} under maintenance — the other bridges take its load` },
    { id: 'autoHold', label: 'Crowd control at the gates', hint: 'Entry is held whenever the station passes 80% full' },
  ].filter((e) => e.id !== 'fobClosed' || FOBS.length > 1)
);


/**
 * Kinds of train in the simulation. Names are generic service types with simulated run codes —
 * not real train numbers or a timetable. `mult`: passengers getting off relative to the
 * situation's figure; `offShare`: share of those on board who get off at Nashik Road; colours are
 * for the trains list.
 */
export const TRAIN_KINDS = Object.freeze({
  KMS: { name: 'Kumbh Mela Special', code: 'KMS', coaches: 22, mult: 1.5, offShare: 0.9, color: '#ea580c' },
  ME: { name: 'Mail / Express', code: 'ME', coaches: 22, mult: 0.6, offShare: 0.35, color: '#2563eb' },
  MEMU: { name: 'MEMU', code: 'MEMU', coaches: 12, mult: 0.5, offShare: 0.5, color: '#059669' },
  PAS: { name: 'Passenger', code: 'PAS', coaches: 18, mult: 0.4, offShare: 0.45, color: '#64748b' },
});
const ORDINARY = ['ME', 'MEMU', 'ME', 'PAS'];
/** Direction of each call (Devlali end is the Mumbai side, as on the plan). */
const FROM = ['from Mumbai side', 'from Manmad side'];

/** Kind of the k-th regular train: Kumbh specials make up `kumbhShare` of the trains. */
function kindFor(k, share) {
  const frac = (k * 0.6180339887) % 1;
  return frac < share ? 'KMS' : ORDINARY[k % ORDINARY.length];
}

const plat = (z) => PLATS.find((p) => p.z === z);
/** Display name of a platform area (Nashik Road keeps its own names). */
const areaName = (z, band) => (STATION_ID === 'nashik' ? { PF1: 'Platform 1', PF23: 'Platform 2 / 3', PF4: 'Platform 4' }[z] : (BAND_NAMES[band]?.en ?? z));
const FOB_NAME = FOBS.length ? 'Foot over bridges' : 'Foot crossing';
const platArea = (z) => {
  const p = plat(z);
  return p ? (PLAT[z][1] - PLAT[z][0]) * (p.y1 - p.y0) * KY : 0;
};
/**
 * Stations without a FOB cross the lines at a level foot crossing at the platform ends: modelled as
 * one crossing CROSSING_W m wide and CROSSING_L m long (ENGINEERING REFERENCE REQUIRED – NOT VERIFIED).
 */
const CROSSING_W = 4;
const CROSSING_L = 40;
const PLATFORM_AREAS = [
  ['PF1', 'PF1'],
  ['PF23', 'ISL'],
  ['PF4', 'PF4'],
].filter(([z]) => plat(z));

/**
 * Yellow line (tender Ch. IV item 3, "platform safety line monitoring"): the strip between the
 * platform edge and the yellow line along each track face is no place to stand. The space behind
 * the line is the safe space, so once a platform holds more people than that space takes, the
 * extra people have nowhere to stand but beyond the line.
 * EDGE_SHARE: share of each platform area that lies beyond the yellow line.
 */
export const EDGE_SHARE = Object.freeze(
  Object.fromEntries(
    PLATFORM_AREAS.map(([z]) => {
      const m2 = platArea(z);
      const strip = (PLAT[z][1] - PLAT[z][0]) * SAFETY_LINE_M * (TRACK_FACES[z] ?? []).length;
      return [z, m2 ? Math.min(0.5, strip / m2) : 0];
    })
  )
);
/** People standing beyond the yellow line on a platform area. */
const pastLine = (people, cap, z) => (z in EDGE_SHARE ? Math.max(0, people - cap * (1 - EDGE_SHARE[z])) : 0);
const boxArea = (x0, y0, x1, y1) => (x1 - x0) * (y1 - y0) * KY;

/**
 * Pilgrim holding areas outside the station (where the plan has them, e.g. Nashik Road): people
 * arriving from the road can be held there and let through to the platforms in batches. They are
 * outside the station, so they do not count towards the station's capacity or "inside".
 */
const HOLD_BOXES = AREAS.filter((a) => /^HA\d/.test(a[0]));
export const HOLDING = HOLD_BOXES.length
  ? Object.freeze({ id: 'HOLD', name: 'Holding areas', zone: HOLD_BOXES[0][0], m2: Math.round(HOLD_BOXES.reduce((s, a) => s + boxArea(a[1], a[2], a[3], a[4]), 0)) })
  : null;
/** Entry the holding areas lead into (people let through are counted there). */
const HOLD_GATE = GATES.find((g) => /^HA\d/.test(g.zone))?.id ?? null;
/** Letting people through: full holding areas empty in about this many minutes (steady batches). */
const RELEASE_MIN = 20;
/** People let through per second (a steady share of the holding areas' capacity). */
const releaseRate = (H) => H.cap / (RELEASE_MIN * 60);

/** Walkable areas (m²) of the station, measured from the plan. */
export function stationAreas() {
  const fobM2 = FOBS.length ? FOBS.reduce((s, f) => s + (f.bot - f.top) * KY * 2 * FOB_DECK_HALF_WIDTH_M, 0) : CROSSING_W * CROSSING_L;
  const halls =
    BLDS.filter((b) => b.indoor).reduce((s, b) => s + boxArea(b.x0, b.y0, b.x1, b.y1), 0) +
    AREAS.filter((a) => a[0] === 'ENT1' || a[0] === 'ENT2').reduce((s, a) => s + boxArea(a[1], a[2], a[3], a[4]), 0);
  return [
    { id: 'HALL', name: 'Entrance & halls', m2: Math.round(halls) },
    { id: 'FOB', name: FOB_NAME, m2: Math.round(fobM2) },
    ...PLATFORM_AREAS.map(([z, band]) => ({ id: z, name: areaName(z, band), m2: Math.round(platArea(z)) })),
  ];
}

/** Areas a simulation can be focused on, and the plan region the view goes to for each. */
export const FOCUS_AREAS = Object.freeze([
  { id: 'HALL', name: 'Entrance & halls', zone: 'STN' },
  { id: 'FOB', name: FOB_NAME, zone: STATION_ID === 'nashik' ? 'FOB1' : (FOBS[0]?.id ?? PLATFORM_AREAS[PLATFORM_AREAS.length - 1][0]) },
  ...PLATFORM_AREAS.map(([z, band]) => ({ id: z, name: areaName(z, band), zone: z })),
]);

/** Nashik Road's walkable area (m², from its plan), the scale the crowd levels were tuned at. */
const NASHIK_M2 = 44905;
/** Station size relative to Nashik Road (1 there; 0.12–1 elsewhere). */
const SIZE = STATION_ID === 'nashik' ? 1 : Math.min(1, Math.max(0.12, stationAreas().reduce((a, b) => a + b.m2, 0) / NASHIK_M2));

/**
 * Crowd levels for this station: Nashik Road's figures, with the flows (people coming in, people
 * getting off each train) in proportion to the station's walkable area elsewhere.
 */
export const PRESETS = Object.freeze(
  Object.fromEntries(
    Object.entries(BASE_PRESETS).map(([k, p]) => [
      k,
      Object.freeze({ ...p, entryPerMin: Math.max(5, Math.round((p.entryPerMin * SIZE) / 5) * 5), alightPerTrain: Math.max(20, Math.round((p.alightPerTrain * SIZE) / 10) * 10) }),
    ])
  )
);

/** Default station capacity (persons) from the walkable area and the assumed density. */
export function defaultCapacity(areas = stationAreas()) {
  return Math.round((areas.reduce((s, a) => s + a.m2, 0) * ASSUMPTIONS.personsPerM2) / 100) * 100;
}

/** FOB walking capacity, persons per simulated second (all FOBs together). */
export function fobFlowPerS() {
  return ((FOBS.length ? FOBS.length * 2 * FOB_DECK_HALF_WIDTH_M : CROSSING_W) * ASSUMPTIONS.fobFlowPerMinPerM) / 60;
}

/**
 * Walking capacity of a gate, people per hour each way: its assumed clear width × the assumed
 * walking flow (ENGINEERING REFERENCE REQUIRED – NOT VERIFIED).
 * @param {{ widthM: number }} gate
 */
export function gateCapacityPerHour(gate) {
  return Math.round((gate.widthM * ASSUMPTIONS.fobFlowPerMinPerM * 60) / 100) * 100;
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
  p.trainsArrive = p.trainsArrive ?? p.trainsPerHour;
  p.trainsDepart = p.trainsDepart ?? p.trainsPerHour;
  p.trainsPerHour = Math.max(1, p.trainsArrive, p.trainsDepart);
  const total = areas.reduce((s, a) => s + a.m2, 0);
  p.focus = p.focus ?? [];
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
    gateIn: Object.fromEntries(GATES.map((g) => [g.id, 0])),
    gateOut: Object.fromEntries(GATES.map((g) => [g.id, 0])),
    offTrains: 0,
    onTrains: 0,
    /** @type {Array<{ id: number, t: number, level: 'info' | 'busy' | 'crowded' | 'critical', title: string, text: string, area: string | null, people?: number, cap?: number, pct?: number }>} */
    alerts: [],
    alertSeq: 0,
    lastLevel: {},
    stationMark: 0,
    warned: {},
    /** Stampede forecasts waiting for their train: did the platform actually go over? */
    pending: [],
    rot: 0,
    /** People per second right now (smoothed over about a minute): each gate, and both ways on the bridges. */
    rate: { gateIn: Object.fromEntries(GATES.map((g) => [g.id, 0])), gateOut: Object.fromEntries(GATES.map((g) => [g.id, 0])), up: 0, out: 0 },
    /** People leaving each area per second (smoothed over 10 minutes): gives the average time spent there. */
    leave: Object.fromEntries(areas.map((a) => [a.id, 0])),
    /** Waiting passengers on each platform face by the time they started waiting (oldest first). */
    queue: Object.fromEntries(TRAIN_PLATFORMS.map((t) => [t.id, []])),
    /** People in each area every 30 s over the last few minutes (sudden-rise check). */
    hist: [],
    /** Busiest moment of each area, the station ('STATION') and the holding areas: { pct, t, people }. */
    peak: {},
    twoWay: false,
    /** Most people beyond the yellow line on each platform area so far: { n, t }. */
    edgePeak: {},
    /** Last yellow-line alert on each platform area: { t, train }. */
    edgeLast: {},
    /** Breakdowns and blockages: { id, asset, type: 'breakdown' | 'blockage', t, fixedAt, reroute }. */
    incidents: [],
    incSeq: 0,
    /** Evacuation in progress or last finished: { area, t, start, last, rate, clearedAt, ended, held, heldEntry }. */
    evac: null,
    /** VMS / AI analytics alerts (scripted demo): automatic stream on/off, next one due, the events. */
    ai: { auto: false, next: 0, seq: 0, seed: 11, events: [] },
    /** Seed for the random-fault demo (repeatable). */
    seed: 7,
    /** Holding areas: 'off' not in use · 'hold' people arriving wait there · 'release' let through in batches. */
    hold: HOLDING ? { mode: 'off', people: 0, cap: Math.max(1, Math.round((p.capacity * HOLDING.m2) / total)), since: 0, queue: [] } : null,
  };
  // Start the situation part-filled (startPct of each area), so its effect shows at once;
  // with a focus, only the chosen areas start at the chosen level
  const f = (id) => (inFocus(s, id) ? (p.startPct ?? 0) : PRESETS.light.startPct) / 100;
  const cap = Object.fromEntries(s.areas.map((a) => [a.id, a.cap]));
  s.hallIn = cap.HALL * f('HALL') * 0.6;
  s.hallOut = cap.HALL * f('HALL') * 0.4;
  s.fobOut = cap.FOB * f('FOB') * 0.5;
  for (const t of TRAIN_PLATFORMS) {
    const shared = TRAIN_PLATFORMS.filter((q) => q.area === t.area).length;
    s.fobIn[t.id] = (cap.FOB * f('FOB') * 0.5) / TRAIN_PLATFORMS.length;
    s.waiting[t.id] = (cap[t.area] * f(t.area) * 0.8) / shared;
    s.alighted[t.id] = (cap[t.area] * f(t.area) * 0.2) / shared;
    addCohort(s.queue[t.id], 0, s.waiting[t.id]);
  }
  s.initial = Object.values(areaCounts(s)).reduce((a, b) => a + b, 0);
  for (const a of s.areas) s.lastLevel[a.id] = 'normal';
  applyEvents(s);
  return s;
}

/** Set up the chosen events (late train, two trains together). */
function applyEvents(s) {
  const ev = s.params.events ?? {};
  const pf = ev.delay;
  if (pf) {
    const t = makeTrain(s, pf, DELAY_S, s.params.kumbhShare ? 'KMS' : 'ME', true);
    t.delayed = true;
    s.trains.push(t);
    alert(s, 'busy', 'Train running late', nameOf(pf), `Expected about 45 minutes late (${clockText(DELAY_S)}). Its passengers will keep waiting on the platform; it will arrive with around ${fmtN(t.alight)} to get off.`, areaOf(pf), { note: `Due ${clockText(DELAY_S)} · ${fmtN(t.alight)} off` });
  }
  if (ev.bunch) {
    for (const p2 of BUNCH_PLATFORMS) s.trains.push(makeTrain(s, p2, 600, 'KMS', true));
    const island = BUNCH_PLATFORMS.every((id) => areaOf(id) === 'PF23');
    alert(
      s,
      'busy',
      'Two trains together',
      island ? areaName('PF23', 'ISL') : bunchNames.join(' / '),
      `Two crowded trains are due at ${bunchNames.join(' and ')} at ${clockText(600)}${island ? ', both on the island platform at once' : ' at the same time'}.`,
      areaOf(BUNCH_PLATFORMS[0]),
      { note: `Both due ${clockText(600)}` }
    );
  }
  s.trains.sort((x, y) => x.tArr - y.tArr);
}

/** A late train: no regular calls at its platform until it arrives. */
const DELAY_S = 2700;

/** Whether an area gets the chosen level (no focus = the whole station). */
const inFocus = (s, area) => !s.params.focus.length || s.params.focus.includes(area);

/** Passengers getting off a train at this platform (focused platforms get the chosen level). */
const alightFor = (s, pf, kind = 'ME') =>
  (inFocus(s, areaOf(pf)) ? s.params.alightPerTrain : Math.min(s.params.alightPerTrain, PRESETS.light.alightPerTrain)) * TRAIN_KINDS[kind].mult;

/** New train record. */
function makeTrain(s, platform, tArr, kind, extra = false) {
  const K = TRAIN_KINDS[kind] ?? TRAIN_KINDS.ME;
  const k = s.nextK++;
  // Of the calls each hour, `trainsArrive` bring passengers and `trainsDepart` take them away
  const calls = s.params.trainsPerHour;
  const brings = extra || spread(k, (s.params.trainsArrive ?? calls) / calls);
  const takes = extra || spread(k, (s.params.trainsDepart ?? calls) / calls);
  const alight = !brings ? 0 : extra ? Math.round(s.params.alightPerTrain * 2.5) : Math.round(alightFor(s, platform, kind));
  return {
    brings,
    takes,
    k,
    kind,
    name: K.name,
    code: `${K.code}-${String(k + 1).padStart(2, '0')}`,
    from: FROM[k % 2],
    coaches: K.coaches,
    platform,
    tArr,
    alight,
    onboard: brings ? Math.round(alight / K.offShare) : K.coaches * 10,
    board: 0,
    extra,
  };
}

/** Spread `share` (0–1) of a run of items evenly: whether item k is one of them. */
const spread = (k, share) => Math.floor((k + 1) * share + 1e-9) > Math.floor(k * share + 1e-9);

/** Schedule regular trains so there is always at least an hour ahead. */
function schedule(s) {
  const gap = 3600 / Math.max(1, s.params.trainsPerHour);
  const regular = s.trains.filter((t) => !t.extra);
  let last = regular.length ? regular[regular.length - 1].tArr : TRAIN_APPROACH_S + 60 - gap;
  while (last < s.t + 3600) {
    last += gap;
    let platform = TRAIN_PLATFORMS[s.rot++ % TRAIN_PLATFORMS.length].id;
    // The late train's platform gets no other calls before it arrives
    if (platform === s.params.events?.delay && last < DELAY_S + 120) platform = TRAIN_PLATFORMS[s.rot++ % TRAIN_PLATFORMS.length].id;
    s.trains.push(makeTrain(s, platform, last, kindFor(s.nextK, s.params.kumbhShare ?? 0)));
  }
  s.trains.sort((a, b) => a.tArr - b.tArr);
}

/** Change the situation while running (keeps everyone already in the station). */
export function updateParams(s, params) {
  const before = s.params.trainsPerHour;
  Object.assign(s.params, params);
  if (params.trainsPerHour !== undefined) s.params.trainsArrive = s.params.trainsDepart = params.trainsPerHour;
  s.params.trainsPerHour = Math.max(1, s.params.trainsArrive, s.params.trainsDepart);
  const regenerate = s.params.trainsPerHour !== before || params.trainsArrive !== undefined || params.trainsDepart !== undefined;
  if (params.capacity !== undefined) {
    const total = s.areas.reduce((a, b) => a + b.m2, 0);
    for (const a of s.areas) a.cap = Math.max(1, Math.round((s.params.capacity * a.m2) / total));
    if (s.hold) s.hold.cap = Math.max(1, Math.round((s.params.capacity * HOLDING.m2) / total));
  }
  // Future trains take the new numbers
  s.trains = s.trains.filter((t) => t.extra || t.tArr - TRAIN_APPROACH_S <= s.t || !regenerate);
  for (const t of s.trains) {
    if (t.extra || t.tArr - TRAIN_APPROACH_S <= s.t) continue;
    if (!t.brings) continue;
    t.alight = Math.round(alightFor(s, t.platform, t.kind));
    t.onboard = Math.round(t.alight / (TRAIN_KINDS[t.kind] ?? TRAIN_KINDS.ME).offShare);
  }
  schedule(s);
}

/**
 * "A crowded train is coming": an extra, packed train to the given platform in a few minutes.
 * @param {string} [platform]
 */
export function addSurgeTrain(s, platform) {
  const pf = platform ?? TRAIN_PLATFORMS[0].id;
  const tArr = s.t + TRAIN_APPROACH_S + 30;
  const train = makeTrain(s, pf, tArr, 'KMS', true);
  const alight = train.alight;
  s.trains.push(train);
  s.trains.sort((a, b) => a.tArr - b.tArr);
  s.log.push({ t: s.t, text: `Extra crowded train announced for ${nameOf(pf)}` });
  alert(s, 'busy', 'Extra crowded train', nameOf(pf), `Arrives in about ${Math.round((tArr - s.t) / 60)} min with around ${fmtN(alight)} passengers to get off.`, areaOf(pf), { note: `In ${Math.round((tArr - s.t) / 60)} min · ${fmtN(alight)} off` });
}

/** Entry held at / reopened at the gates (crowd control). */
export function setHoldEntry(s, on) {
  if (s.holdEntry === on) return;
  s.holdEntry = on;
  alert(s, 'info', on ? 'Entry held' : 'Gates reopened', 'All gates', on ? 'No one enters from outside for now; train passengers still arrive.' : 'People are entering at the gates again.', null);
}

/**
 * Evacuation (tender Ch. IV item 3, "evacuation options in case of a stampede situation"): the
 * areas that can be cleared, with the middle of each on the plan (where its exit routes start on the
 * model). 'STATION' clears the whole station.
 */
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
const platCentre = (z) => {
  const p = plat(z);
  return { x: (p.x0 + p.x1) / 2, y: (p.y0 + p.y1) / 2 };
};
const PLAT_CENTRES = PLATFORM_AREAS.map(([z]) => platCentre(z));
const indoor = BLDS.filter((b) => b.indoor);
export const EVAC_AREAS = Object.freeze([
  { id: 'STATION', name: 'Whole station', x: mean(PLAT_CENTRES.map((c) => c.x)), y: mean(PLAT_CENTRES.map((c) => c.y)) },
  ...PLATFORM_AREAS.map(([z, band]) => ({ id: z, name: areaName(z, band), ...platCentre(z) })),
  FOBS.length
    ? { id: 'FOB', name: FOB_NAME, x: mean(FOBS.map((f) => f.x)), y: mean(FOBS.map((f) => (f.top + f.bot) / 2)) }
    : { id: 'FOB', name: FOB_NAME, x: mean(PLAT_CENTRES.map((c) => c.x)), y: mean(PLAT_CENTRES.map((c) => c.y)) },
  indoor.length
    ? { id: 'HALL', name: 'Entrance & halls', x: mean(indoor.map((b) => (b.x0 + b.x1) / 2)), y: mean(indoor.map((b) => (b.y0 + b.y1) / 2)) }
    : { id: 'HALL', name: 'Entrance & halls', x: mean(GATES.map((g) => g.x)), y: mean(GATES.map((g) => g.y)) },
]);
const EVAC = Object.fromEntries(EVAC_AREAS.map((a) => [a.id, a]));

/** Whether an area (platform area, 'FOB', 'HALL') is being cleared now. */
const evacuating = (s, areaId) => !!s.evac && !s.evac.ended && (s.evac.area === 'STATION' || s.evac.area === areaId);
/** Whether trains for a platform area wait outside: its own evacuation, the whole station, or the bridges (nobody can leave the platforms). */
const trainsHeld = (s, areaId) => evacuating(s, areaId) || (!!s.evac && !s.evac.ended && s.evac.area === 'FOB');

/** People in the area being cleared ('STATION': everyone inside). */
function evacPeople(s, area) {
  const c = areaCounts(s);
  return area === 'STATION' ? Object.values(c).reduce((a, b) => a + b, 0) : (c[area] ?? 0);
}
function evacCap(s, area) {
  return area === 'STATION' ? s.params.capacity : (s.areas.find((a) => a.id === area)?.cap ?? 1);
}

/** Exits the evacuation sends people to: the open exits nearest the area (three; four for the whole station). */
function evacExits(s, area) {
  const c = EVAC[area];
  const closed = new Set(openIncidents(s).map((i) => ASSET[i.asset]?.gate).filter(Boolean));
  return GATES.filter((g) => g.use !== 'in' && !closed.has(g.id))
    .map((g) => ({ id: g.id, name: g.name, zone: g.zone, x: g.x, y: g.y, d: Math.hypot(g.x - c.x, (g.y - c.y) * KY) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, area === 'STATION' ? 4 : 3);
}

/** People per second the area can be emptied at: by the bridges (platforms, bridges) or by the exit gates (halls). */
function evacRate(s, area) {
  const bridges = fobFlowPerS() * fobOpenShare(s);
  const gates = evacExits(s, 'STATION').reduce((a, g) => a + gateCapacityPerHour(GATES.find((q) => q.id === g.id)) / 3600, 0);
  if (area === 'HALL') return Math.max(1, gates);
  if (area === 'STATION') return Math.max(1, Math.min(bridges + gates, gates * 1.5));
  return Math.max(1, bridges);
}

/**
 * Minutes to clear an area: its people (plus, for a platform, everyone else leaving the other
 * platforms by the same bridges) over what the exits can take.
 */
function evacEtaMin(s, area, people) {
  let load = people;
  if (TRAIN_PLATFORMS.some((t) => t.area === area)) {
    for (const t of TRAIN_PLATFORMS) if (t.area !== area) load += s.alighted[t.id];
  }
  return Math.max(1, Math.ceil(load / evacRate(s, area) / 60));
}

/** Each step of an evacuation: the area's platforms empty towards the bridges, its trains wait outside. */
function holdForEvacuation(s, E) {
  for (const t of TRAIN_PLATFORMS) {
    if (!evacuating(s, t.area)) continue;
    // Waiting passengers give up and leave; people on the bridges heading here turn back
    s.alighted[t.id] += s.waiting[t.id];
    s.waiting[t.id] = 0;
    s.queue[t.id].length = 0;
    s.fobOut += s.fobIn[t.id];
    s.fobIn[t.id] = 0;
  }
  // The halls: everyone heads out
  if (E.area === 'HALL' || E.area === 'STATION') {
    s.hallOut += s.hallIn;
    s.hallIn = 0;
  }
  // Trains for the area are held outside until the evacuation ends
  for (const t of s.trains) {
    if (t.done || !trainsHeld(s, areaOf(t.platform))) continue;
    if (t.tArr - s.t <= TRAIN_APPROACH_S + 30) {
      t.tArr = s.t + TRAIN_APPROACH_S + 60;
      if (!t.held) E.held++;
      t.held = true;
    }
  }
}

/** How fast the area is emptying, and the moment it is clear. */
function trackEvacuation(s, E, dt) {
  const now = evacPeople(s, E.area);
  E.rate = ema(E.rate, Math.max(0, E.last - now), dt, 30);
  E.last = now;
  if (E.clearedAt == null && now <= Math.max(20, evacCap(s, E.area) * 0.01)) {
    E.clearedAt = s.t;
    const mins = Math.max(1, Math.round((s.t - E.t) / 60));
    alert(s, 'info', 'Area clear', EVAC[E.area].name, `${EVAC[E.area].name} cleared in ${mins} min — about ${fmtN(E.start)} people moved out. End the evacuation when it is safe to let people back.`, E.area === 'STATION' ? null : E.area, {
      note: `Cleared in ${mins} min`,
    });
  }
}

/**
 * Start clearing an area: nobody goes in, its trains wait outside, the people in it walk out by the
 * nearest open exits (entry is held at the gates for the halls or the whole station).
 * @param {string} area one of EVAC_AREAS
 */
export function startEvacuation(s, area) {
  if (!EVAC[area]) return;
  if (s.evac && !s.evac.ended) endEvacuation(s);
  const people = evacPeople(s, area);
  const holdGates = (area === 'STATION' || area === 'HALL') && !s.holdEntry;
  s.evac = { area, t: s.t, start: Math.round(people), last: people, rate: 0, clearedAt: null, ended: false, held: 0, heldEntry: holdGates };
  if (holdGates) setHoldEntry(s, true);
  // A range: other platforms' trains keep using the same bridges while this one is cleared
  const eta = evacEtaMin(s, area, people);
  const etaHigh = Math.ceil(eta * 1.5);
  const exits = evacExits(s, area).map((g) => g.name);
  const trains =
    area === 'HALL' ? '' : area === 'FOB' ? ' Trains wait outside and people on the platforms stay there until the bridges are clear.' : ` Trains for ${area === 'STATION' ? 'the station' : EVAC[area].name} wait outside.`;
  alert(
    s,
    'critical',
    'Evacuation started',
    EVAC[area].name,
    `Clear ${EVAC[area].name}: about ${fmtN(people)} people. Exit routes: ${exits.join('; ') || 'none open'}.${trains}${holdGates ? ' Entry is held at the gates.' : ''} Estimated time to clear: ${eta}–${etaHigh} min. Announce on PA, open every exit, staff at the stairs.`,
    area === 'STATION' ? null : area,
    { note: `${fmtN(people)} to move · ${eta}–${etaHigh} min` }
  );
}

/** End the evacuation: trains run again, the gates reopen if the evacuation held them. */
export function endEvacuation(s) {
  const E = s.evac;
  if (!E || E.ended) return;
  E.ended = true;
  E.endedAt = s.t;
  for (const t of s.trains) t.held = false;
  if (E.heldEntry && s.holdEntry) setHoldEntry(s, false);
  const mins = Math.max(1, Math.round((s.t - E.t) / 60));
  alert(s, 'info', 'Evacuation ended', EVAC[E.area].name, `Evacuation of ${EVAC[E.area].name} ended after ${mins} min${E.clearedAt != null ? ` (clear after ${Math.max(1, Math.round((E.clearedAt - E.t) / 60))} min)` : ''}. Trains and passengers move as normal again.`, E.area === 'STATION' ? null : E.area, {
    note: `${mins} min`,
  });
}

/** The evacuation for the panel, the summary and the report (null when there is none). */
function evacSnapshot(s) {
  const E = s.evac;
  if (!E) return null;
  const people = Math.round(evacPeople(s, E.area));
  // At the start (no measure yet) what the exits can take; then how fast it is actually emptying
  const measured = Math.max(1, Math.ceil(people / Math.max(E.rate, 0.5) / 60));
  return {
    area: E.area,
    name: EVAC[E.area].name,
    active: !E.ended,
    clock: clockText(E.t),
    start: E.start,
    people,
    pctDone: E.start ? Math.min(100, Math.round(((E.start - people) / E.start) * 100)) : 100,
    etaMin: E.clearedAt != null || E.ended ? 0 : s.t - E.t < 60 ? evacEtaMin(s, E.area, people) : measured,
    cleared: E.clearedAt != null,
    clearedClock: E.clearedAt == null ? null : clockText(E.clearedAt),
    tookMin: E.clearedAt == null ? null : Math.max(1, Math.round((E.clearedAt - E.t) / 60)),
    heldTrains: E.held,
    exits: evacExits(s, E.area).map((g) => g.name),
  };
}

/** The evacuation on the model: where it starts, the exit routes, people left (null when none is running). */
export function evacMark(s) {
  const E = s.evac;
  if (!E || E.ended) return null;
  const v = evacSnapshot(s);
  return { area: E.area, name: v.name, from: { x: EVAC[E.area].x, y: EVAC[E.area].y }, exits: evacExits(s, E.area), people: v.people, etaMin: v.etaMin, cleared: v.cleared };
}

/** Next number in the analytics demo's repeatable random stream, in [0, 1). */
function aiRandom(s) {
  s.ai.seed = (s.ai.seed * 9301 + 49297) % 233280;
  return s.ai.seed / 233280;
}
/** Kinds the automatic demo stream sends, most often first. */
const AI_STREAM = ['density', 'loitering', 'abandoned', 'intrusion', 'tampering', 'vehicle', 'fallen', 'face', 'density', 'loitering', 'abandoned'];

/**
 * A VMS / AI analytics alert (SIMULATED, scripted demo): from the camera that would raise it, into
 * the alerts and onto the model.
 * @param {string} [kind] one of AI_KINDS (a mix when left out)
 */
export function sendAiEvent(s, kind) {
  const k = kind && AI_KINDS[kind] ? kind : AI_STREAM[Math.floor(aiRandom(s) * AI_STREAM.length)];
  const ev = { id: ++s.ai.seq, t: s.t, status: 'open', ...makeAiEvent(k, aiRandom(s)) };
  s.ai.events.push(ev);
  if (s.ai.events.length > 40) s.ai.events.splice(0, s.ai.events.length - 40);
  alert(s, ev.level, `AI · ${ev.label}`, ev.place, `${ev.text}. Camera ${ev.camId}, ${ev.conf}% sure (simulated analytics). Suggested: ${ev.action}.`, null, {
    zone: ev.zone,
    camId: ev.camId,
    pointId: ev.pointId,
    ai: ev.id,
    action: ev.action,
    note: `${ev.camId} · ${ev.conf}%`,
  });
  return ev;
}

/** Automatic demo stream of analytics alerts on or off (the first one comes within a minute). */
export function setAiAuto(s, on) {
  s.ai.auto = !!on;
  if (on) s.ai.next = s.t + 45;
}

/** An analytics alert dealt with: off the model and out of the open list. */
export function closeAiEvent(s, id) {
  const ev = s.ai.events.find((e) => e.id === id);
  if (ev && ev.status === 'open') {
    ev.status = 'done';
    ev.doneAt = s.t;
  }
}

/** Open analytics alerts on the model (for the 3D markers). */
export function aiMarks(s) {
  return s.ai.events.filter((e) => e.status === 'open').map((e) => ({ id: e.id, kind: e.kind, label: e.label, level: e.level, camId: e.camId, pointId: e.pointId, x: e.x, y: e.y }));
}

/** What happened, in a few words. */
export const INCIDENT_TYPES = Object.freeze({
  breakdown: { label: 'Breakdown', hint: 'Out of order (lift or escalator stopped, gate or stairs shut)' },
  blockage: { label: 'Blockage', hint: 'Something in the way (luggage, a fallen person, a crowd jam)' },
});

/** Towards which end of the station a plan x lies from another (plan: Manmad end at −x). */
const endWord = (from, to) => (to < from ? 'Manmad end' : 'Mumbai end');

/**
 * Proactive routing guidance for a fault: the best way round it, and where that is.
 * @returns {{ text: string, to: { id: string, name: string, zone: string, x: number, y: number } | null }}
 */
function rerouteFor(s, a) {
  const closed = new Set(openIncidents(s).map((i) => i.asset));
  const deckClosed = (fob) => closed.has(fob);
  const pick = (b) => ({ id: b.id, kind: b.kind, name: b.name, zone: b.zone, x: b.x, y: b.y, m: Math.round(Math.abs(b.x - a.x)) });
  if (a.kind === 'gate') {
    const g = GATES.find((q) => q.id === a.gate);
    const others = ASSETS.filter((b) => b.kind === 'gate' && b.id !== a.id && !closed.has(b.id))
      .map((b) => ({ b, g: GATES.find((q) => q.id === b.gate) }))
      .filter(({ g: q }) => (g.use === 'out' ? q.use !== 'in' : g.use === 'in' ? q.use !== 'out' : true))
      .sort((x, y) => (x.g.side === g.side ? 0 : 1) - (y.g.side === g.side ? 0 : 1) || Math.abs(x.b.x - a.x) - Math.abs(y.b.x - a.x));
    const alt = others[0]?.b;
    return alt
      ? { text: `send people to ${alt.name} (about ${Math.round(Math.abs(alt.x - a.x))} m towards the ${endWord(a.x, alt.x)}); put a sign and staff at ${a.name}`, to: pick(alt) }
      : { text: 'no other entry or exit is open — open a temporary exit and hold entry at the gates', to: null };
  }
  // Another way up on the same bridge and platform (stairs, escalator, lift, ramp)
  if (a.kind !== 'deck' && a.band && !deckClosed(a.fob)) {
    const near = ASSETS.find((b) => b.fob === a.fob && b.band === a.band && b.id !== a.id && b.kind !== 'lift' && !closed.has(b.id));
    if (near) {
      const lift = a.kind === 'lift' ? ' Help elderly and wheelchair users, or send them to the lift of another bridge.' : '';
      return { text: `use the ${near.name.replace(/^FOB-\d+ /, '').split(',')[0]} next to it on the same bridge; staff at the foot to guide people.${lift}`, to: pick(near) };
    }
  }
  // Another bridge: the nearest one still open
  const decks = ASSETS.filter((b) => b.kind === 'deck' && b.fob !== a.fob && !deckClosed(b.fob)).sort((x, y) => Math.abs(x.x - a.x) - Math.abs(y.x - a.x));
  const alt = decks[0];
  return alt
    ? { text: `send people to ${fobName(alt.fob)} (about ${Math.round(Math.abs(alt.x - a.x))} m towards the ${endWord(a.x, alt.x)}); announce on PA and put staff at both ends of ${fobName(a.fob)}`, to: pick(alt) }
    : { text: 'no other bridge is open — hold people on the platforms and at the gates, and open the level crossing for staff-escorted crossing only', to: null };
}

/**
 * A breakdown or blockage spotted (simulated detection by the nearest camera): its effect on the
 * crowd and the way round it.
 * @param {string} assetId one of ASSETS
 * @param {'breakdown' | 'blockage'} type
 */
export function reportIncident(s, assetId, type = 'breakdown') {
  const a = ASSET[assetId];
  if (!a || openIncidents(s).some((i) => i.asset === assetId)) return null;
  const inc = { id: ++s.incSeq, asset: assetId, type, t: s.t, fixedAt: null, reroute: null, diverted: false, divertedAt: null };
  s.incidents.push(inc);
  inc.reroute = rerouteFor(s, a);
  const what = type === 'blockage' ? 'Blocked' : a.kind === 'lift' || a.kind === 'esc' ? 'Stopped' : 'Closed';
  let effect = '';
  let note = '';
  if (a.fob) {
    const pct = Math.round(fobOpenShare(s) * 100);
    effect = ` The bridges can now carry about ${pct}% of their usual flow.`;
    note = `Bridges ${pct}% open`;
  } else if (a.gate) {
    note = inc.reroute.to ? `Use ${inc.reroute.to.name}` : 'No other gate open';
  }
  alert(
    s,
    a.kind === 'lift' ? 'busy' : 'crowded',
    INCIDENT_TYPES[type].label,
    a.name,
    `${what}: ${a.name}. Spotted on camera ${a.camera ?? '—'} (simulated detection).${effect} Suggested: ${inc.reroute.text.replace(/\.$/, '')}.`,
    a.fob ? 'FOB' : null,
    { note, incident: inc.id, zone: a.zone }
  );
  return inc;
}

/**
 * Divert people round a breakdown or blockage, to the way suggested for it: signs and staff in
 * place, the crowd takes the other way.
 */
export function divertIncident(s, id) {
  const inc = s.incidents.find((i) => i.id === id && i.fixedAt == null);
  if (!inc || inc.diverted || !inc.reroute?.to) return;
  inc.diverted = true;
  inc.divertedAt = s.t;
  const a = ASSET[inc.asset];
  const to = inc.reroute.to;
  const flow = a.fob ? ` The bridges are back to about ${Math.round(fobOpenShare(s) * 100)}% of their usual flow.` : '';
  alert(s, 'info', 'Diversion in place', a.name, `People are being sent from ${a.name} to ${to.name} (about ${to.m} m). Signs and staff in place.${flow}`, a.fob ? 'FOB' : null, {
    note: `To ${to.name}`,
    incident: inc.id,
    zone: to.zone,
  });
}

/** A breakdown or blockage put right: back in service, with the time it took. */
export function fixIncident(s, id) {
  const inc = s.incidents.find((i) => i.id === id && i.fixedAt == null);
  if (!inc) return;
  inc.fixedAt = s.t;
  const a = ASSET[inc.asset];
  const mins = Math.max(1, Math.round((s.t - inc.t) / 60));
  alert(s, 'info', 'Back in service', a.name, `${INCIDENT_TYPES[inc.type].label} put right after ${mins} min (spotted ${clockText(inc.t)}, cleared ${clockText(s.t)}).`, a.fob ? 'FOB' : null, {
    note: `${mins} min to put right`,
    incident: inc.id,
    zone: a.zone,
  });
}

/** Demo: something somewhere breaks down or gets blocked (a repeatable random pick). */
export function randomIncident(s) {
  const open = new Set(openIncidents(s).map((i) => i.asset));
  const pool = ASSETS.filter((a) => !open.has(a.id) && a.kind !== 'deck');
  if (!pool.length) return null;
  s.seed = (s.seed * 9301 + 49297) % 233280;
  const a = pool[Math.floor((s.seed / 233280) * pool.length)];
  return reportIncident(s, a.id, a.kind === 'lift' || a.kind === 'esc' ? 'breakdown' : s.seed % 2 ? 'blockage' : 'breakdown');
}

/**
 * Holding areas (where the station has them): 'hold' — people arriving from the road wait there;
 * 'release' — let them through to the platforms in batches (goes back to 'off' once empty).
 * @param {'hold' | 'release'} mode
 */
export function setHolding(s, mode) {
  const H = s.hold;
  if (!H || H.mode === mode) return;
  if (mode === 'release' && H.people < 1) mode = 'off';
  H.mode = mode;
  if (mode === 'hold') {
    H.since = s.t;
    alert(s, 'info', 'Holding areas in use', HOLDING.name, `People arriving from the road now wait in the holding areas (room for about ${fmtN(H.cap)}). They go on to the platforms when you let them through.`, 'HOLD', { people: Math.round(H.people), cap: H.cap, pct: pctOf(H.people, H.cap) });
  } else if (mode === 'release') {
    alert(s, 'info', 'Letting people through', HOLDING.name, `About ${fmtN(H.people)} people walk on to the platforms in batches over the next ${clearMinutes(H)} minutes.`, 'HOLD', { people: Math.round(H.people), cap: H.cap, pct: pctOf(H.people, H.cap) });
  }
}

const pctOf = (n, cap) => Math.round((n / Math.max(1, cap)) * 100);
/** Minutes until the holding areas are empty when letting people through. */
const clearMinutes = (H) => Math.max(1, Math.ceil(H.people / (releaseRate(H) * 60)));

const fmtN = (n) => Math.round(n).toLocaleString('en-IN');

/** Add an alert to the timeline. */
/** What staff should do, in a few words (operational suggestion, not a standard). */
const ACTIONS = {
  'Stampede risk': 'Hold people at FOB, clear stairs',
  'Over capacity': 'Stop inflow, open all exits',
  Crowding: 'Regulate entry',
  'Back to normal': 'No action',
  'Entry held': 'Gates closed',
  'Gates reopened': 'No action',
  'Extra crowded train': 'Announce platform early',
  'Train running late': 'Announce delay',
  'Two trains together': 'Staff PF-2 / 3 stairs',
  'Sudden rise': 'Slow the flow towards it',
  'Two-way crowding': 'One side per direction',
  'Long wait': 'Announce, give water',
  'Slow moving': 'Check for a blockage',
  'Holding areas in use': 'Hold arrivals outside',
  'Letting people through': 'Release in batches',
  'Holding areas full': 'Let a batch through',
  'Holding areas empty': 'No action',
  'Past the yellow line': 'Clear the edge, PA call',
  Breakdown: 'Send staff, use the other route',
  Blockage: 'Clear it, use the other route',
  'Back in service': 'No action',
  'Diversion in place': 'Keep signs and staff',
  'Evacuation started': 'PA, open all exits, staff stairs',
  'Area clear': 'Keep it closed until safe',
  'Evacuation ended': 'No action',
};
const actionFor = (type, pct) =>
  ACTIONS[type] ?? (type.startsWith('Station') ? (pct >= 80 ? 'Regulate gates, use holding areas' : 'Watch on CCTV') : 'Watch on CCTV');

/**
 * @param {string} type kind of alert, e.g. 'Stampede risk'
 * @param {string} location where (platform, area, gates)
 * @param {{ people?: number, cap?: number, pct?: number, crossed?: 'yes' | 'no' | 'waiting' }} [extra]
 */
function alert(s, level, type, location, text, area, extra = {}) {
  const a = { id: ++s.alertSeq, t: s.t, level, type, location, title: `${type} · ${location}`, text, area, action: actionFor(type, extra.pct), note: '', ...extra };
  if (a.pct != null && a.crossed == null) a.crossed = a.pct >= 100 ? 'yes' : 'no';
  s.alerts.push(a);
  if (s.alerts.length > 60) s.alerts.splice(0, s.alerts.length - 60);
}

const nameOf = (pf) => TRAIN_PLATFORMS.find((t) => t.id === pf)?.name ?? pf;
const areaOf = (pf) => TRAIN_PLATFORMS.find((t) => t.id === pf)?.area ?? 'PF1';

/** Move a share of `from` towards its next place, settling over `tau` seconds. */
const drain = (stock, dt, tau) => Math.min(stock, (stock * dt) / tau);

/** Smoothed rate (per second) of `amount` moved in `dt`, over about `tau` seconds. */
const ema = (rate, amount, dt, tau) => rate + (amount / dt - rate) * Math.min(1, dt / tau);
/** People per second → people per minute, rounded. */
const perMin = (rate) => Math.round(rate * 60);

/** Add people who start waiting at time `t` (joined to the last group if within a minute). */
function addCohort(list, t, n) {
  if (!(n > 0)) return;
  const last = list[list.length - 1];
  if (last && t - last.t < 60) last.n += n;
  else list.push({ t, n });
}

/** Take `n` waiting people away, those waiting longest first. */
function takeCohort(list, n) {
  let left = n;
  while (left > 1e-9 && list.length) {
    const c = list[0];
    const k = Math.min(c.n, left);
    c.n -= k;
    left -= k;
    if (c.n <= 1e-6) list.shift();
  }
}

/** Average and longest wait (s) of a waiting group, and how many have waited `limitS` or more. */
function cohortStats(list, now, limitS) {
  let n = 0;
  let age = 0;
  let over = 0;
  let longest = 0;
  for (const c of list) {
    n += c.n;
    age += c.n * (now - c.t);
    if (now - c.t >= limitS) over += c.n;
    if (!longest && c.n >= 0.5) longest = now - c.t;
  }
  return { n, avgS: n >= 1 ? age / n : 0, longestS: longest, over };
}

/** Share of the bridges' walking capacity open (one bridge closed in the 'fobClosed' event). */
function fobOpenShare(s) {
  let share = s.params.events?.fobClosed && FOBS.length > 1 ? (FOBS.length - 1) / FOBS.length : 1;
  // Broken down or blocked bridges, stairs, lifts and escalators take away their share
  const open = openIncidents(s).map((i) => ASSET[i.asset]);
  const closedDecks = new Set(open.filter((a) => a.kind === 'deck').map((a) => a.fob));
  for (const i of openIncidents(s)) {
    const a = ASSET[i.asset];
    if (!a.fob || (a.kind !== 'deck' && closedDecks.has(a.fob))) continue;
    // People sent round to the other way get much of the lost flow back
    share -= a.capShare * (i.diverted && i.reroute?.to ? 1 - DIVERT_RECOVERY : 1);
  }
  return Math.max(0.05, share);
}

/**
 * Route / path diversion (tender Ch. IV item 3): with a diversion in place, the other way takes
 * this share of the flow the fault took away (ENGINEERING REFERENCE REQUIRED – NOT VERIFIED; the
 * rest is lost to the longer walk and the turning back).
 */
export const DIVERT_RECOVERY = 0.6;

/** Incidents not yet fixed. */
const openIncidents = (s) => s.incidents.filter((i) => i.fixedAt == null);

/**
 * What is out of use on the bridges now, for the 3D crowd: whole bridges (the maintenance closure,
 * a blocked or broken-down deck) and single stairs, escalators, lifts or slopes (asset ids).
 * @returns {{ fobs: string[], assets: string[] }}
 */
export function closedWays(s) {
  const fobs = new Set();
  const assets = [];
  if (s.params.events?.fobClosed && MAINTENANCE_FOB) fobs.add(MAINTENANCE_FOB);
  for (const i of openIncidents(s)) {
    const a = ASSET[i.asset];
    if (!a?.fob) continue;
    if (a.kind === 'deck') fobs.add(a.fob);
    else assets.push(a.id);
  }
  return { fobs: [...fobs], assets };
}

/**
 * Share of the people coming in ('inShare') or going out ('outShare') using a gate: a closed gate
 * (broken down or blocked) gets none and the other gates share its people.
 */
function gateShare(s, g, key) {
  const closed = new Set(openIncidents(s).map((i) => ASSET[i.asset]?.gate).filter(Boolean));
  if (!closed.size) return g[key];
  if (closed.has(g.id)) return 0;
  const open = GATES.filter((q) => !closed.has(q.id)).reduce((a, q) => a + q[key], 0);
  return open > 0 ? g[key] / open : g[key];
}

/**
 * Advance the simulation by `dt` simulated seconds (pure model; call in small steps).
 * @param {ReturnType<typeof createScenario>} s
 * @param {number} dt
 */
export function step(s, dt) {
  schedule(s);
  const P = s.params;
  const ids = TRAIN_PLATFORMS.map((t) => t.id);

  // Gates: people come in unless entry is held. With the holding areas in use, people arriving
  // wait there (outside the station) and come in when they are let through.
  const arriving = s.holdEntry ? 0 : (P.entryPerMin / 60) * dt;
  let inflow = arriving;
  let released = 0;
  const H = s.hold;
  if (H) {
    if (H.mode === 'hold') {
      const take = Math.min(arriving, Math.max(0, H.cap - H.people));
      H.people += take;
      addCohort(H.queue, s.t, take);
      inflow -= take;
    } else if (H.people > 0) {
      released = Math.min(H.people, releaseRate(H) * dt);
      H.people -= released;
      takeCohort(H.queue, released);
    }
  }
  s.hallIn += inflow + released;
  s.entered += inflow + released;
  /** People through each gate this step, in and out. */
  const gIn = {};
  // People let through from the holding areas come in by its entry (by the others if it is closed)
  const holdGate = HOLD_GATE ? GATES.find((q) => q.id === HOLD_GATE) : null;
  const holdGateOpen = !!holdGate && gateShare(s, holdGate, 'inShare') > 0;
  for (const g of GATES) {
    const share = gateShare(s, g, 'inShare');
    gIn[g.id] = inflow * share + (holdGateOpen ? (g.id === HOLD_GATE ? released : 0) : released * share);
    s.gateIn[g.id] += gIn[g.id];
  }
  /** People leaving each area this step (for the average time spent there). */
  const left = Object.fromEntries(s.areas.map((a) => [a.id, 0]));

  // Each person heads for the platform of an upcoming train (the next two that they can reach)
  // (with a focus, most head for the focused platforms' trains)
  // An evacuation keeps everyone away from the area being cleared (and its trains outside)
  const E = s.evac && !s.evac.ended ? s.evac : null;
  if (E) holdForEvacuation(s, E);
  const upcoming = s.trains.filter((t) => !t.done && t.tArr > s.t + 90 && !evacuating(s, areaOf(t.platform))).slice(0, 3);
  let targets = upcoming.length ? upcoming.map((t) => t.platform) : [ids[0]];
  // People for the late train wait on its platform until it comes
  if (P.events?.delay && s.t < DELAY_S && !targets.includes(P.events.delay)) targets.push(P.events.delay);
  targets = targets.filter((pf) => !evacuating(s, areaOf(pf)));
  const weight = targets.map((pf) => (pf === P.events?.delay && s.t < DELAY_S ? 2 : P.focus.length && inFocus(s, areaOf(pf)) ? 4 : 1));
  const wSum = weight.reduce((a, b) => a + b, 0) || 1;

  // FOB walking capacity is shared by both directions (each gets half; spare half goes across)
  const budget = fobFlowPerS() * fobOpenShare(s) * dt;
  const totalAlighted = ids.reduce((a, pf) => a + s.alighted[pf], 0);
  // Nobody goes up to the platforms while the bridges, the halls or the whole station are cleared
  const noneUp = !targets.length || (E && ['STATION', 'FOB', 'HALL'].includes(E.area));
  const wantUp = noneUp ? 0 : drain(s.hallIn, dt, 150);
  // While evacuating, everyone leaving heads out at once and gets the bridges first (at their full
  // capacity); while the bridges themselves are cleared, people on the platforms stay there
  const wantOut = E ? (E.area === 'FOB' ? 0 : totalAlighted) : drain(totalAlighted, dt, 90);
  const up = E ? Math.min(wantUp, Math.max(0, budget - wantOut)) : Math.min(wantUp, budget / 2 + Math.max(0, budget / 2 - wantOut));
  const out = Math.min(wantOut, budget - up);
  s.hallIn -= up;
  targets.forEach((pf, i) => {
    s.fobIn[pf] += (up * weight[i]) / wSum;
  });
  for (const pf of ids) {
    const m = drain(s.fobIn[pf], dt, 90);
    s.fobIn[pf] -= m;
    s.waiting[pf] += m;
    addCohort(s.queue[pf], s.t, m);
    left.FOB += m;
  }
  // Alighted passengers walk to a FOB, cross it and leave by the gates
  for (const pf of ids) {
    if (totalAlighted <= 0) continue;
    const k = (out * s.alighted[pf]) / totalAlighted;
    s.alighted[pf] -= k;
    left[areaOf(pf)] += k;
  }
  s.fobOut += out;
  const down = drain(s.fobOut, dt, E ? 30 : 90);
  s.fobOut -= down;
  // While the halls are cleared, people coming off the bridges leave by the outside exits directly
  if (E?.area === 'HALL') {
    s.exited += down;
    for (const g of GATES) s.gateOut[g.id] += down * gateShare(s, g, 'outShare');
  } else s.hallOut += down;
  const gone = drain(s.hallOut, dt, E ? 40 : 120);
  s.hallOut -= gone;
  s.exited += gone;
  left.HALL += up + gone;
  left.FOB += down;
  for (const g of GATES) s.gateOut[g.id] += gone * gateShare(s, g, 'outShare');
  // Flow right now: each gate both ways, and the bridges towards the platforms and towards the exits
  for (const g of GATES) {
    s.rate.gateIn[g.id] = ema(s.rate.gateIn[g.id], gIn[g.id], dt, 60);
    s.rate.gateOut[g.id] = ema(s.rate.gateOut[g.id], gone * gateShare(s, g, 'outShare'), dt, 60);
  }
  s.rate.up = ema(s.rate.up, up, dt, 60);
  s.rate.out = ema(s.rate.out, out, dt, 60);

  // Trains: arrive (passengers get off, waiting passengers board), then depart
  for (const t of s.trains) {
    if (!t.done && s.t + dt >= t.tArr) {
      t.done = true;
      s.trainsArrived++;
      s.alighted[t.platform] += t.alight;
      s.entered += t.alight;
      s.offTrains += t.alight;
      const board = t.takes === false ? 0 : s.waiting[t.platform] * P.boardShare;
      s.waiting[t.platform] -= board;
      takeCohort(s.queue[t.platform], board);
      left[areaOf(t.platform)] += board;
      s.exited += board;
      s.onTrains += board;
      t.board = board;
      s.log.push({ t: t.tArr, text: `Train arrived at ${nameOf(t.platform)}: ${Math.round(t.alight)} off, ${Math.round(board)} on` });
    }
    if (t.done && !t.gone && s.t + dt >= t.tArr + TRAIN_DWELL_S) {
      t.gone = true;
      s.trainsDeparted++;
    }
  }
  for (const a of s.areas) s.leave[a.id] = ema(s.leave[a.id], left[a.id] ?? 0, dt, 600);
  s.t += dt;
  // Keep the train list and the log short (recent departures stay for the trains list)
  s.trains = s.trains.filter((t) => !t.gone || t.tArr + 1800 > s.t);
  if (s.log.length > 30) s.log.splice(0, s.log.length - 30);
  // People in each area every 30 s, kept for the last few minutes
  if (!s.hist.length || s.t - s.hist[s.hist.length - 1].t >= 30) {
    s.hist.push({ t: s.t, c: areaCounts(s) });
    s.hist = s.hist.filter((h) => h.t >= s.t - WATCH.surgeWindowS - 30);
  }
  if (E) trackEvacuation(s, E, dt);
  // Analytics demo stream: the next alert every 2½–6 minutes
  if (s.ai.auto && s.t >= s.ai.next) {
    sendAiEvent(s);
    s.ai.next = s.t + 150 + aiRandom(s) * 210;
  }
  // Holding areas emptied by letting people through: no longer in use
  if (H && H.mode === 'release' && H.people < 1) {
    H.people = 0;
    H.queue.length = 0;
    H.mode = 'off';
    alert(s, 'info', 'Holding areas empty', HOLDING.name, 'Everyone held there has gone on to the platforms.', 'HOLD');
  }
  checkAlerts(s);
}

/**
 * Raise alerts when the situation changes: an area turning crowded / critical (and back to
 * normal), the station passing 60 / 80 / 95 / 100 % full, and a train about to overfill a platform.
 */
function checkAlerts(s) {
  const counts = areaCounts(s);
  const order = ['normal', 'busy', 'crowded', 'critical'];
  for (const a of s.areas) {
    const people = counts[a.id];
    const pct = Math.round((people / a.cap) * 100);
    const lv = levelOf(pct);
    const was = s.lastLevel[a.id];
    const snap = { people: Math.round(people), cap: a.cap, pct, note: '' };
    const key = `${a.id}:${lv}`;
    const quiet = s.t - (s.warned[key] ?? -1e9) < 900; // same alert again only after 15 min
    if (order.indexOf(lv) > order.indexOf(was) && (lv === 'crowded' || lv === 'critical') && !quiet) {
      s.warned[key] = s.t;
      const next = s.trains.find((t) => !t.done && areaOf(t.platform) === a.id);
      const coming = next ? ` Next train here in ${Math.max(1, Math.ceil((next.tArr - s.t) / 60))} min brings about ${fmtN(next.alight)} more.` : '';
      if (next) snap.note = `Next train ${Math.max(1, Math.ceil((next.tArr - s.t) / 60))} min · ${fmtN(next.alight)} off`;
      if (lv === 'critical') {
        alert(s, 'critical', 'Over capacity', a.name, `More people than the area can safely hold.${coming} Suggested: stop people moving towards it, open all stairs and exits, PA announcement, RPF / GRP at the stair heads.`, a.id, snap);
      } else {
        alert(s, 'crowded', 'Crowding', a.name, `Getting close to capacity.${coming} Suggested: regulate entry and keep people moving.`, a.id, snap);
      }
      s.lastLevel[a.id] = lv;
    } else if (lv === 'normal' && (was === 'crowded' || was === 'critical')) {
      alert(s, 'info', 'Back to normal', a.name, 'Crowd has eased.', a.id, snap);
      s.lastLevel[a.id] = lv;
    } else if (order.indexOf(lv) < order.indexOf(was) - 1 || (lv === 'busy' && was === 'normal')) {
      s.lastLevel[a.id] = lv;
    }
  }

  const inside = Object.values(counts).reduce((x, y) => x + y, 0);
  const pct = (inside / s.params.capacity) * 100;
  const mark = [100, 95, 80, 60].find((m) => pct >= m) ?? 0;
  if (mark > s.stationMark) {
    const due = s.trains.filter((t) => !t.done && t.tArr <= s.t + 3600);
    const bring = due.reduce((x, t) => x + t.alight, 0);
    const lv = mark >= 100 ? 'critical' : mark >= 80 ? 'crowded' : 'busy';
    alert(
      s,
      lv,
      `Station ${mark}% full`,
      'Whole station',
      `${due.length} more trains are due in the next hour, bringing about ${fmtN(bring)} people.${mark >= 80 ? ' Risk of crowding across the station. Suggested: regulate entry at the gates and use the holding areas.' : ''}`,
      null,
      { people: Math.round(inside), cap: s.params.capacity, pct: Math.round(pct), note: `${due.length} trains due · ${fmtN(bring)} people` }
    );
    s.stationMark = mark;
  } else if (pct < s.stationMark - 10) {
    s.stationMark = [80, 60].find((m) => pct >= m) ?? 0;
  }

  // Crowd control: hold entry above 80 %, reopen below 65 %
  if (s.params.events?.autoHold) {
    if (!s.holdEntry && pct >= 80) setHoldEntry(s, true);
    else if (s.holdEntry && pct < 65) setHoldEntry(s, false);
  }

  // Stampede forecasts: once the train has come, record whether the platform went over capacity
  for (const f of s.pending) {
    const t = s.trains.find((q) => q.k === f.k);
    if (t && !t.done) continue;
    const a = s.alerts.find((q) => q.id === f.alertId);
    const cap = s.areas.find((q) => q.id === f.area).cap;
    if (a) a.crossed = counts[f.area] >= cap ? 'yes' : 'no';
    f.resolved = true;
  }
  s.pending = s.pending.filter((f) => !f.resolved);

  // A train about to overfill its platform (5 minutes ahead)
  for (const t of s.trains) {
    if (t.done || s.warned[t.k] || t.tArr - s.t > 300) continue;
    const area = s.areas.find((a) => a.id === areaOf(t.platform));
    const proj = Math.round(((counts[area.id] + t.alight) / area.cap) * 100);
    if (proj >= 100) {
      s.warned[t.k] = true;
      alert(
        s,
        'critical',
        'Stampede risk',
        nameOf(t.platform),
        `Train due in ${Math.max(1, Math.ceil((t.tArr - s.t) / 60))} min with about ${fmtN(t.alight)} getting off — the platform would reach ${proj}%. Suggested: hold passengers at the FOB and holding areas, keep the stairs clear.`,
        area.id,
        { people: Math.round(counts[area.id]), cap: area.cap, pct: Math.round((counts[area.id] / area.cap) * 100), projected: proj, crossed: 'waiting', note: `Train in ${Math.max(1, Math.ceil((t.tArr - s.t) / 60))} min · ${fmtN(t.alight)} off` }
      );
      s.pending.push({ alertId: s.alertSeq, k: t.k, area: area.id });
    }
  }

  watchTimeAndFlow(s, counts, inside);
}

/** Whether a warning of this key was given within the last `quietS` seconds (else note it now). */
function quiet(s, key, quietS) {
  if (s.t - (s.warned[key] ?? -1e9) < quietS) return true;
  s.warned[key] = s.t;
  return false;
}

/** Note the busiest moment of something. */
function notePeak(s, id, people, cap) {
  const pct = pctOf(people, cap);
  if (pct > (s.peak[id]?.pct ?? -1)) s.peak[id] = { pct, t: s.t, people: Math.round(people) };
}

/**
 * Waiting times, sudden rises, two-way crowding on the bridges and the holding areas; also notes
 * the busiest moments for the report.
 */
function watchTimeAndFlow(s, counts, inside) {
  for (const a of s.areas) notePeak(s, a.id, counts[a.id], a.cap);
  notePeak(s, 'STATION', inside, s.params.capacity);
  const H = s.hold;
  if (H) notePeak(s, 'HOLD', H.people, H.cap);

  // Yellow line: people pushed beyond it on a platform — critical while a train is coming in or standing there
  for (const a of s.areas) {
    const n = pastLine(counts[a.id], a.cap, a.id);
    if (n > (s.edgePeak[a.id]?.n ?? 0)) s.edgePeak[a.id] = { n: Math.round(n), t: s.t };
    const train = trainHere(s, a.id);
    // Repeat every 15 min while it lasts; a train coming in always raises it again (critical)
    const last = s.edgeLast[a.id];
    if (n < WATCH.edgePeople || (last && s.t - last.t < 900 && (last.train || !train))) continue;
    s.edgeLast[a.id] = { t: s.t, train };
    alert(
      s,
      train ? 'critical' : 'crowded',
      'Past the yellow line',
      a.name,
      `About ${fmtN(n)} people are standing between the yellow line and the platform edge${train ? ', and a train is coming in' : ''}. Suggested: announce on PA to stand behind the yellow line, RPF / GRP to clear the edge, and hold people at the bridges until there is room.`,
      a.id,
      { people: Math.round(counts[a.id]), cap: a.cap, pct: pctOf(counts[a.id], a.cap), edge: Math.round(n), note: `${fmtN(n)} past the line${train ? ' · train coming in' : ''}` }
    );
  }

  // Sudden rise: an area's occupancy up by surgePts points of its capacity within 5 minutes
  const recent = s.hist.filter((h) => h.t >= s.t - WATCH.surgeWindowS);
  if (recent.length >= 2) {
    for (const a of s.areas) {
      const low = Math.min(...recent.map((h) => h.c[a.id]));
      const rise = pctOf(counts[a.id] - low, a.cap);
      const pct = pctOf(counts[a.id], a.cap);
      if (rise < WATCH.surgePts || pct < ASSUMPTIONS.levels[0] || quiet(s, `surge:${a.id}`, WATCH.repeatS)) continue;
      const fromTrain = s.trains.some((t) => t.done && areaOf(t.platform) === a.id && s.t - t.tArr < WATCH.surgeWindowS);
      alert(
        s,
        'crowded',
        'Sudden rise',
        a.name,
        `People here went up from about ${fmtN(low)} to ${fmtN(counts[a.id])} in the last few minutes (${rise}% of its capacity).${fromTrain ? ' A train has just come in.' : ''} Suggested: slow down the flow towards it and keep the stairs and exits clear.`,
        a.id,
        { people: Math.round(counts[a.id]), cap: a.cap, pct, note: `+${rise}% in ${Math.round(WATCH.surgeWindowS / 60)} min` }
      );
    }
  }

  // Two-way crowding: people going to the platforms and people leaving trains meet on the bridges
  const fobCap = fobFlowPerS() * fobOpenShare(s);
  const { up, out } = s.rate;
  s.twoWay = up >= WATCH.twoWayShare * fobCap && out >= WATCH.twoWayShare * fobCap && up + out >= WATCH.twoWayTotal * fobCap;
  if (s.twoWay && !quiet(s, 'twoway', WATCH.repeatS)) {
    const where = FOBS.length ? 'each bridge' : 'the crossing';
    alert(
      s,
      'crowded',
      'Two-way crowding',
      FOB_NAME,
      `People walking to the platforms (about ${perMin(up)} a minute) and people leaving trains (about ${perMin(out)} a minute) are meeting on the ${FOB_NAME.toLowerCase()}. Suggested: keep one side of ${where} for each direction and put staff at the stair heads.`,
      'FOB',
      { note: `${perMin(up)} to platforms · ${perMin(out)} leaving per min` }
    );
  }

  // Holding areas full: people arriving now go straight into the station
  if (H && H.mode === 'hold' && H.people >= H.cap * 0.98 && !quiet(s, 'hold:full', WATCH.repeatS)) {
    alert(
      s,
      'crowded',
      'Holding areas full',
      HOLDING.name,
      `The holding areas are full (about ${fmtN(H.people)} people). People arriving now go straight into the station. Suggested: let a batch through when the platforms have room, or hold entry at the gates.`,
      'HOLD',
      { people: Math.round(H.people), cap: H.cap, pct: pctOf(H.people, H.cap) }
    );
  }

  // Waiting times (after the first ten minutes, once the figures have settled)
  if (s.t < 600) return;
  const limit = WATCH.longWaitMin * 60;
  for (const t of TRAIN_PLATFORMS) {
    const st = cohortStats(s.queue[t.id], s.t, limit);
    const over = Math.min(st.over, s.waiting[t.id]);
    if (over < WATCH.longWaitPeople || quiet(s, `wait:${t.id}`, WATCH.repeatS)) continue;
    const next = s.trains.find((q) => !q.done && q.platform === t.id);
    alert(
      s,
      'busy',
      'Long wait',
      t.name,
      `About ${fmtN(over)} people have been waiting more than ${WATCH.longWaitMin} minutes (longest ${Math.round(st.longestS / 60)} min). ${next ? `Their next train is due in ${Math.max(1, Math.ceil((next.tArr - s.t) / 60))} min.` : 'No train is due here yet.'} Suggested: announce when their train is due; give water and shade.`,
      t.area,
      { note: `${fmtN(over)} waiting over ${WATCH.longWaitMin} min` }
    );
  }
  if (H && H.mode === 'hold') {
    const st = cohortStats(H.queue, s.t, limit);
    if (st.over >= WATCH.longWaitPeople && !quiet(s, 'wait:HOLD', WATCH.repeatS)) {
      alert(
        s,
        'busy',
        'Long wait',
        HOLDING.name,
        `About ${fmtN(st.over)} people have been held for more than ${WATCH.longWaitMin} minutes (longest ${Math.round(st.longestS / 60)} min). Suggested: let a batch through when the platforms have room.`,
        'HOLD',
        { people: Math.round(H.people), cap: H.cap, pct: pctOf(H.people, H.cap), note: `${fmtN(st.over)} held over ${WATCH.longWaitMin} min` }
      );
    }
  }
  for (const a of s.areas) {
    const slow = WATCH.slowMin[a.id];
    const avgMin = avgMinutes(s, a.id, counts[a.id]);
    if (!slow || avgMin == null || avgMin < slow || counts[a.id] < a.cap * 0.3 || quiet(s, `slow:${a.id}`, WATCH.repeatS)) continue;
    alert(
      s,
      'busy',
      'Slow moving',
      a.name,
      `People are taking about ${Math.round(avgMin)} minutes to get through (usually under ${slow}). Suggested: check for a blockage and open more stairs or gates.`,
      a.id,
      { people: Math.round(counts[a.id]), cap: a.cap, pct: pctOf(counts[a.id], a.cap) }
    );
  }
}

/**
 * Breakdowns and blockages for the panel, the summary and the report: open ones first, then the
 * ones put right (newest first), with how long each took.
 */
function incidentList(s) {
  const rows = s.incidents.map((i) => {
    const a = ASSET[i.asset];
    return {
      id: i.id,
      asset: i.asset,
      name: a.name,
      kind: a.kind,
      type: i.type,
      typeLabel: INCIDENT_TYPES[i.type].label,
      open: i.fixedAt == null,
      clock: clockText(i.t),
      fixedClock: i.fixedAt == null ? null : clockText(i.fixedAt),
      mins: Math.max(i.fixedAt == null ? 0 : 1, Math.round(((i.fixedAt ?? s.t) - i.t) / 60)),
      camera: a.camera,
      zone: a.zone,
      reroute: i.reroute?.text ?? '',
      to: i.reroute?.to ?? null,
      diverted: i.diverted,
      divertedClock: i.divertedAt == null ? null : clockText(i.divertedAt),
    };
  });
  return [...rows.filter((r) => r.open).reverse(), ...rows.filter((r) => !r.open).reverse()];
}

/** Open breakdowns and blockages on the model: where, what, and the way round (for the 3D markers). */
export function incidentMarks(s) {
  return openIncidents(s).map((i) => {
    const a = ASSET[i.asset];
    return { id: i.id, kind: a.kind, type: i.type, name: a.name, x: a.x, y: a.y, to: i.reroute?.to ?? null, diverted: i.diverted };
  });
}

/** Whether a train is coming in to, or standing at, a platform area (the dangerous time to be near the edge). */
function trainHere(s, areaId) {
  return s.trains.some((t) => areaOf(t.platform) === areaId && !t.gone && t.tArr - s.t <= TRAIN_APPROACH_S);
}

/** People beyond the yellow line on each platform area now (for the 3D model). */
export function edgeCounts(s) {
  const counts = areaCounts(s);
  return Object.fromEntries(s.areas.filter((a) => a.id in EDGE_SHARE).map((a) => [a.id, { n: pastLine(counts[a.id], a.cap, a.id), train: trainHere(s, a.id) }]));
}

/** Average minutes people spend in a hall / bridge area (people there ÷ people leaving), or null early on. */
function avgMinutes(s, id, people) {
  const leave = s.leave[id] ?? 0;
  if (s.t < 300 || leave < 0.01) return null;
  return people / leave / 60;
}

/** Waiting time on a platform area (all its faces): average and longest, minutes. */
function platformWait(s, areaId) {
  let n = 0;
  let age = 0;
  let longest = 0;
  for (const t of TRAIN_PLATFORMS) {
    if (t.area !== areaId) continue;
    const st = cohortStats(s.queue[t.id], s.t, Infinity);
    n += st.n;
    age += st.avgS * st.n;
    longest = Math.max(longest, st.longestS);
  }
  return { avgMin: n >= 1 ? age / n / 60 : 0, longestMin: longest / 60 };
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
    // Time spent there: waiting passengers on platforms (average and longest), passing through elsewhere
    const isPlatform = TRAIN_PLATFORMS.some((t) => t.area === a.id);
    const wait = isPlatform ? platformWait(s, a.id) : null;
    const avg = isPlatform ? (s.t >= 300 ? wait.avgMin : null) : avgMinutes(s, a.id, counts[a.id]);
    return {
      id: a.id,
      name: a.name,
      people,
      cap: a.cap,
      pct,
      level: levelOf(pct),
      avgMin: avg == null ? null : Math.round(avg),
      longestMin: wait && s.t >= 300 ? Math.round(wait.longestMin) : null,
      peak: s.peak[a.id] ? { pct: s.peak[a.id].pct, clock: clockText(s.peak[a.id].t) } : null,
      // Yellow line (platforms only): people beyond it now, whether a train is coming in, the most so far
      edge: isPlatform ? Math.round(pastLine(counts[a.id], a.cap, a.id)) : null,
      edgeTrain: isPlatform ? trainHere(s, a.id) : false,
      edgePeak: s.edgePeak[a.id] ? { n: s.edgePeak[a.id].n, clock: clockText(s.edgePeak[a.id].t) } : null,
    };
  });
  const H = s.hold;
  const held = H ? cohortStats(H.queue, s.t, Infinity) : null;
  const holding = H
    ? {
        name: HOLDING.name,
        zone: HOLDING.zone,
        mode: H.mode,
        people: Math.round(H.people),
        cap: H.cap,
        pct: pctOf(H.people, H.cap),
        level: levelOf(pctOf(H.people, H.cap)),
        avgMin: held.n >= 1 ? Math.round(held.avgS / 60) : null,
        longestMin: held.n >= 1 ? Math.round(held.longestS / 60) : null,
        releasePerMin: H.mode === 'release' ? perMin(releaseRate(H)) : 0,
        clearMin: H.mode === 'release' ? clearMinutes(H) : null,
        peak: s.peak.HOLD ? { pct: s.peak.HOLD.pct, clock: clockText(s.peak.HOLD.t) } : null,
      }
    : null;
  const fobCap = fobFlowPerS() * fobOpenShare(s);
  const flow = {
    gates: GATES.map((g) => ({
      id: g.id,
      name: g.name,
      side: g.side,
      zone: g.zone,
      use: g.use,
      inPerMin: perMin(s.rate.gateIn[g.id]),
      outPerMin: perMin(s.rate.gateOut[g.id]),
      capPerMin: Math.round(gateCapacityPerHour(g) / 60),
    })),
    bridges: {
      name: FOB_NAME,
      count: FOBS.length,
      toPlatforms: perMin(s.rate.up),
      toExits: perMin(s.rate.out),
      capPerMin: perMin(fobCap),
      pct: pctOf(s.rate.up + s.rate.out, fobCap),
      twoWay: s.twoWay,
      closed: !!s.params.events?.fobClosed && FOBS.length > 1,
      openPct: Math.round(fobOpenShare(s) * 100),
    },
  };
  flow.inPerMin = flow.gates.reduce((a, g) => a + g.inPerMin, 0);
  flow.outPerMin = flow.gates.reduce((a, g) => a + g.outPerMin, 0);
  const pct = Math.round((inside / s.params.capacity) * 100);
  const order = ['normal', 'busy', 'crowded', 'critical'];
  const worst = areas.reduce((w, a) => (order.indexOf(a.level) > order.indexOf(w.level) ? a : w), { level: levelOf(pct), name: 'the whole station', pct });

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
    focus: [...s.params.focus],
    entries: GATES.filter((g) => g.use !== 'out').map((g) => ({ id: g.id, name: g.name, side: g.side, zone: g.zone, capPerHour: gateCapacityPerHour(g), count: Math.round(s.gateIn[g.id]) })),
    exits: GATES.filter((g) => g.use !== 'in').map((g) => ({ id: g.id, name: g.name, side: g.side, zone: g.zone, capPerHour: gateCapacityPerHour(g), count: Math.round(s.gateOut[g.id]) })),
    offTrains: Math.round(s.offTrains),
    onTrains: Math.round(s.onTrains),
    trainList: s.trains
      .filter((t) => t.tArr - s.t < 1800)
      .map((t) => ({
        k: t.k,
        train: t.name,
        code: t.code,
        kind: t.kind,
        color: TRAIN_KINDS[t.kind].color,
        from: t.from,
        coaches: t.coaches,
        onboard: t.onboard,
        service: t.brings && t.takes ? 'stops' : t.brings ? 'terminates' : 'starts',
        name: nameOf(t.platform),
        platform: t.platform,
        clock: clockText(t.tArr),
        state: t.gone ? 'departed' : t.done ? 'at platform' : t.tArr - s.t <= TRAIN_APPROACH_S ? 'arriving' : 'due',
        inMin: Math.max(0, Math.ceil((t.tArr - s.t) / 60)),
        off: Math.round(t.alight),
        on: Math.round(t.board ?? 0),
        extra: !!t.extra,
      })),
    alerts: s.alerts.map((a) => ({ ...a, no: a.id, clock: clockText(a.t) })).reverse(),
    events: { ...(s.params.events ?? {}) },
    advice: adviceFor(worst, next, s.holdEntry, holding, areas, incidentList(s).filter((i) => i.open), evacSnapshot(s)),
    trains: trainStages(s),
    log: s.log.slice(-4).reverse(),
    holding,
    flow,
    incidents: incidentList(s),
    evac: evacSnapshot(s),
    ai: {
      auto: s.ai.auto,
      open: s.ai.events.filter((e) => e.status === 'open').length,
      events: s.ai.events
        .map((e) => ({ id: e.id, kind: e.kind, label: e.label, level: e.level, camId: e.camId, pointId: e.pointId, zone: e.zone, place: e.place, conf: e.conf, text: e.text, action: e.action, status: e.status, clock: clockText(e.t), doneClock: e.doneAt == null ? null : clockText(e.doneAt) }))
        .reverse(),
    },
    peak: s.peak.STATION ? { pct: s.peak.STATION.pct, people: s.peak.STATION.people, clock: clockText(s.peak.STATION.t) } : null,
    params: { ...s.params, events: { ...(s.params.events ?? {}) } },
  };
}

/** Plain-language actions for station staff (operational suggestions, not a standard). */
function adviceFor(worst, next, holdEntry, holding, areas = [], incidents = [], evac = null) {
  const out = [];
  // An evacuation in progress comes before everything else
  if (evac?.active) {
    out.push(
      evac.cleared
        ? `${evac.name} is clear (took ${evac.tookMin} min) — end the evacuation when it is safe to let people back`
        : `Evacuating ${evac.name}: ${evac.people.toLocaleString('en-IN')} people left, clear in about ${evac.etaMin} min — keep the exit routes open (${evac.exits.join('; ')})`
    );
  }
  // Safety first: people beyond the yellow line
  for (const a of areas.filter((q) => q.edge >= WATCH.edgePeople).sort((x, y) => y.edge - x.edge)) {
    out.push(`${a.edgeTrain ? 'Train coming in — c' : 'C'}lear the edge of ${a.name}: ${a.edge.toLocaleString('en-IN')} people too close to the edge (PA call, RPF / GRP to the edge)`);
  }
  // Then the way round each breakdown or blockage (the three newest)
  for (const i of incidents.slice(0, 3)) {
    const way = i.reroute.replace(/\.$/, '');
    if (i.diverted) out.push(`Diversion in place: ${i.name} → ${i.to.name}. Put the ${i.typeLabel.toLowerCase()} right as soon as possible`);
    else out.push(`${i.typeLabel} at ${i.name}: ${i.to ? 'divert people — ' : ''}${way.charAt(0).toLowerCase()}${way.slice(1)}`);
  }
  if (incidents.length > 3) out.push(`${incidents.length - 3} more breakdowns or blockages open — see Alerts`);
  const holdNow = holding && holding.mode !== 'hold';
  if (worst.level === 'critical') {
    out.push(holdEntry ? 'Entry is held at the gates — keep it held until the level drops' : 'Hold entry at the gates now');
    out.push(`Clear ${worst.name}: open all exits and FOB stairs, stop people stopping on stairs`);
    out.push('Send RPF / GRP staff to the FOB stair heads; announce on PA');
    if (holdNow) out.push('Start using the holding areas for people arriving from the road');
  } else if (worst.level === 'crowded') {
    out.push(`${worst.name.charAt(0).toUpperCase()}${worst.name.slice(1)} is crowded — regulate entry and keep people moving`);
    out.push(holdNow ? 'Start using the holding areas for people arriving from the road' : 'Use the holding areas to queue passengers before letting them up');
  } else if (worst.level === 'busy') {
    out.push('Busy — watch the FOB stairs and platform ends on CCTV');
  } else if (holding?.mode === 'hold' && holding.people > 0) {
    out.push(`Platforms have room — let a batch through from the holding areas (${holding.people.toLocaleString('en-IN')} waiting)`);
  }
  if (next && (next.level === 'critical' || next.level === 'crowded')) {
    out.push(`Train to ${next.name} in ${next.inMin} min will push it to ${next.projectedPct}% — announce early, staff the stairs`);
  }
  if (!out.length) out.push('All areas normal');
  return out;
}

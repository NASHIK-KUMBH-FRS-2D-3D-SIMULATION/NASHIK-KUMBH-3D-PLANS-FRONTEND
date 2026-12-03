import { FOBS } from '../data/fobs.js';
import { GATES } from '../data/gates.js';
import { BAND_NAMES, KY, PLAT, TRAIN_RUNS } from '../data/frame.js';
import { AREAS, BLDS, PLATS } from '../data/site.js';
import { STATION_ID } from '../data/station.js';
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

/** Things that can happen on top of the day (pick any; FOB closure only where there are two or more FOBs). */
export const EVENTS = Object.freeze(
  [
    { id: 'delay', label: 'A train runs 45 min late', hint: 'Its passengers keep collecting on the platform, then it comes in packed', platform: true },
    { id: 'bunch', label: 'Two crowded trains arrive together', hint: `${bunchNames.join(' and ')} at the same time, in about 10 minutes` },
    { id: 'fobClosed', label: 'One foot over bridge closed', hint: 'Under maintenance — the other bridges take its load' },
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
const boxArea = (x0, y0, x1, y1) => (x1 - x0) * (y1 - y0) * KY;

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
  { id: 'FOB', name: FOB_NAME, zone: STATION_ID === 'nashik' ? 'FOB3' : (FOBS[0]?.id ?? PLATFORM_AREAS[PLATFORM_AREAS.length - 1][0]) },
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
  for (const g of GATES) s.gateIn[g.id] += inflow * g.inShare;

  // Each person heads for the platform of an upcoming train (the next two that they can reach)
  // (with a focus, most head for the focused platforms' trains)
  const upcoming = s.trains.filter((t) => !t.done && t.tArr > s.t + 90).slice(0, 3);
  const targets = upcoming.length ? upcoming.map((t) => t.platform) : [ids[0]];
  // People for the late train wait on its platform until it comes
  if (P.events?.delay && s.t < DELAY_S && !targets.includes(P.events.delay)) targets.push(P.events.delay);
  const weight = targets.map((pf) => (pf === P.events?.delay && s.t < DELAY_S ? 2 : P.focus.length && inFocus(s, areaOf(pf)) ? 4 : 1));
  const wSum = weight.reduce((a, b) => a + b, 0);

  // FOB walking capacity is shared by both directions (each gets half; spare half goes across)
  const budget = fobFlowPerS() * (P.events?.fobClosed ? (FOBS.length - 1) / FOBS.length : 1) * dt;
  const totalAlighted = ids.reduce((a, pf) => a + s.alighted[pf], 0);
  const wantUp = drain(s.hallIn, dt, 150);
  const wantOut = drain(totalAlighted, dt, 90);
  const up = Math.min(wantUp, budget / 2 + Math.max(0, budget / 2 - wantOut));
  const out = Math.min(wantOut, budget - up);
  s.hallIn -= up;
  targets.forEach((pf, i) => {
    s.fobIn[pf] += (up * weight[i]) / wSum;
  });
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
  for (const g of GATES) s.gateOut[g.id] += gone * g.outShare;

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
  s.t += dt;
  // Keep the train list and the log short (recent departures stay for the trains list)
  s.trains = s.trains.filter((t) => !t.gone || t.tArr + 1800 > s.t);
  if (s.log.length > 30) s.log.splice(0, s.log.length - 30);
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

import {
  addSurgeTrain,
  areaCounts,
  createScenario,
  PRESETS,
  setHoldEntry,
  SIM_SPEED,
  snapshot,
  step,
  trainStages,
  updateParams,
} from '../../domain/crowdScenario.js';
import { useAppStore } from '../../store/useAppStore.js';

/**
 * Runs the crowd scenario (SIMULATED) in real time, independent of 2D / 3D: the model advances
 * every animation frame, the panel gets a fresh snapshot a few times a second, and the 3D
 * engine reads `live()` each frame for train positions and crowd load.
 */

/** @type {ReturnType<typeof createScenario> | null} */
let sim = null;
/** Crowd level of the running scenario. */
let level = 'moderate';
/** Share of each area the 3D crowd covers at each level. */
const COVER = { light: 0.3, moderate: 0.5, heavy: 0.76 };
/**
 * Regions best felt from inside at eye level: platforms and bridge decks, whose canopies and roofs
 * hide the crowd from above. Buildings, entries, parking and holding areas read better from above
 * (the crowd there is in the forecourts and open areas).
 */
const INSIDE_BEST = new Set(['PF1', 'PF23', 'PF4', 'FOB1', 'FOB2', 'FOB3', 'FOB4', 'FOB5']);
/** Inside or outside for the chosen regions: 'auto' goes inside for a single platform or bridge. */
export const crowdViewKind = (regions, view) =>
  view === 'auto' ? (regions.length === 1 && INSIDE_BEST.has(regions[0]) ? 'inside' : 'outside') : view;
let viewSeq = 0;
let raf = 0;
let last = 0;
let lastPush = 0;

const push = () => useAppStore.getState().setScenarioSnap(sim ? snapshot(sim) : null);

function loop(now) {
  raf = requestAnimationFrame(loop);
  const st = useAppStore.getState().scenario;
  const dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  if (!sim || st.paused) return;
  let t = dt * SIM_SPEED;
  while (t > 0) {
    step(sim, Math.min(5, t));
    t -= 5;
  }
  if (now - lastPush > 400) {
    lastPush = now;
    push();
  }
}

export const scenarioRunner = {
  /**
   * Start (or restart): crowd level, the areas it applies to (none = entire station), trains
   * arriving / departing per hour, and any numbers the user typed. The view goes to a single
   * chosen area, otherwise the whole station.
   */
  start(lv, focus = [], trains = {}, regions = [], view = 'auto') {
    const st = useAppStore.getState();
    const was = st.scenario;
    // The view moves on a new run, or when the area or the view choice changed (not for numbers only)
    const move = !was.running || regions.join() !== (was.regions ?? []).join() || view !== was.view;
    level = lv;
    sim = createScenario({ ...PRESETS[lv], ...st.scenario.custom, focus, trainsArrive: trains.arrive, trainsDepart: trains.depart });
    const viewReq = move ? { zones: regions, kind: crowdViewKind(regions, view), seq: ++viewSeq } : was.viewReq;
    st.setScenario({ running: true, paused: false, preset: lv, focus, regions, trains, seenAlerts: 0, view, viewReq });
    if (st.mode !== '3d') st.setMode('3d');
    st.setSelectedPointId(null);
    if (move) {
      // The simulation takes the view: the fly-through stops
      if (useAppStore.getState().followActive) useAppStore.setState({ followActive: false });
      st.setCurrentRegion(regions.length === 1 ? regions[0] : null);
    }
    // The crowd is the point of the scenario: make sure people are shown
    if (!st.layers.walk) st.toggleLayer('walk');
    push();
    cancelAnimationFrame(raf);
    last = performance.now();
    raf = requestAnimationFrame(loop);
  },
  stop() {
    cancelAnimationFrame(raf);
    sim = null;
    useAppStore.getState().setScenario({ running: false, paused: false });
    push();
  },
  togglePause() {
    const st = useAppStore.getState();
    st.setScenario({ paused: !st.scenario.paused });
  },
  /** Change numbers while running (future trains take them). */
  setParams(params) {
    if (sim) {
      updateParams(sim, params);
      push();
    }
  },
  surge(platform) {
    if (sim) {
      addSurgeTrain(sim, platform);
      push();
    }
  },
  setHoldEntry(on) {
    if (sim) {
      setHoldEntry(sim, on);
      push();
    }
  },
  /** For the 3D model each frame: trains on each platform line and each area's load (0–1+). */
  live() {
    if (!sim) return null;
    const counts = areaCounts(sim);
    const load = Object.fromEntries(sim.areas.map((a) => [a.id, counts[a.id] / a.cap]));
    // How much of each area the 3D crowd covers: set by the crowd level (light ¼–⅓, moderate ½,
    // heavy ¾; areas outside the chosen ones stay light), nudged up or down by how full it is now
    const focus = sim.params.focus;
    const cover = {};
    for (const a of sim.areas) {
      const lv = !focus.length || focus.includes(a.id) ? level : 'light';
      const expected = Math.max(0.05, PRESETS[lv].startPct / 100);
      cover[a.id] = COVER[lv] * Math.max(0.8, Math.min(1.2, load[a.id] / expected));
    }
    // Modelled crowd density of each area, persons per m² (for the heat map)
    const density = Object.fromEntries(sim.areas.map((a) => [a.id, counts[a.id] / Math.max(1, a.m2)]));
    return { trains: trainStages(sim), load, cover, density };
  },
};

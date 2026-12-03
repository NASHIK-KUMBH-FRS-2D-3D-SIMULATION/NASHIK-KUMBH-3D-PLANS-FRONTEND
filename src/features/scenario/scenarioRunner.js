import {
  addSurgeTrain,
  areaCounts,
  createScenario,
  FOCUS_AREAS,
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
   * Start (or restart) a situation: crowd level, the areas it applies to (none = whole station)
   * and any numbers the user typed. The view goes to the chosen area.
   */
  start(preset, focus = []) {
    const st = useAppStore.getState();
    sim = createScenario({ ...PRESETS[preset], ...st.scenario.custom, focus });
    st.setScenario({ running: true, paused: false, preset, focus, seenAlerts: 0 });
    if (st.mode !== '3d') st.setMode('3d');
    st.setSelectedPointId(null);
    st.setCurrentRegion(focus.length === 1 ? (FOCUS_AREAS.find((a) => a.id === focus[0])?.zone ?? null) : null);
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
    return { trains: trainStages(sim), load };
  },
};

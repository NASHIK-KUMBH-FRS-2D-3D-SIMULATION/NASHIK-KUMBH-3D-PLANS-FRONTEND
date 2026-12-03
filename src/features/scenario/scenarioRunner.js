import {
  addSurgeTrain,
  areaCounts,
  createScenario,
  PRESETS,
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
  /** Start (or restart) a situation: a preset name plus any numbers the user typed. */
  start(preset, overrides = {}) {
    const st = useAppStore.getState();
    const custom = { ...st.scenario.custom, ...overrides };
    sim = createScenario({ ...PRESETS[preset], ...custom });
    st.setScenario({ running: true, paused: false, preset });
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
      sim.holdEntry = on;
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

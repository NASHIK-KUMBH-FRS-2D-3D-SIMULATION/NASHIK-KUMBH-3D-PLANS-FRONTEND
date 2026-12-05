import { STATION_ID, STATIONS } from '../../data/station.js';
import { useAppStore } from '../../store/useAppStore.js';

/**
 * All five tender stations at a glance (tender Ch. IV item 2): while a crowd simulation runs here,
 * the other four stations run the same crowd level in background workers (one each, the same model
 * on their own plans), and their figures arrive twice a second in the store (`network`). SIMULATED.
 * Without worker support (tests, very old browsers) only this station is shown.
 */

/** @type {Map<string, Worker>} */
const workers = new Map();

export const networkRunner = {
  /** Start (or restart) the other stations at the same crowd level. */
  start(level) {
    if (typeof Worker === 'undefined') return;
    for (const st of STATIONS) {
      if (st.id === STATION_ID) continue;
      let w = workers.get(st.id);
      if (!w) {
        w = new Worker(new URL('./station.worker.js', import.meta.url), { type: 'module', name: st.id });
        w.onmessage = (e) => {
          if (e.data?.type === 'summary') useAppStore.getState().setNetwork(st.id, e.data.summary);
        };
        workers.set(st.id, w);
      }
      w.postMessage({ type: 'start', level });
    }
  },
  /** @param {boolean} paused */
  pause(paused) {
    for (const w of workers.values()) w.postMessage({ type: 'pause', paused });
  },
  stop() {
    for (const w of workers.values()) w.terminate();
    workers.clear();
    useAppStore.getState().setNetwork(null);
  },
};

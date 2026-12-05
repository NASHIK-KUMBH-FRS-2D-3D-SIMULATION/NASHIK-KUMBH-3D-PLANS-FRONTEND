/**
 * Background worker: the crowd simulation of one other tender station, so all five stations can be
 * watched together (tender Ch. IV item 2). The station comes from the worker's name; it is set
 * before the model loads, because the station data is chosen once when its modules load.
 *
 * Messages in: { type: 'start', level } · { type: 'pause', paused } · { type: 'stop' }.
 * Messages out (twice a second while running): { type: 'summary', station, summary }.
 */
self.NK_STATION = self.name;

let C = null;
let S = null;
let sim = null;
let paused = false;
let timer = 0;
let last = 0;

const post = () => self.postMessage({ type: 'summary', station: self.name, summary: sim ? S.summarize(C.snapshot(sim)) : null });

function tick() {
  const now = performance.now();
  const dt = Math.min(0.5, (now - last) / 1000);
  last = now;
  if (sim && !paused) {
    let t = dt * C.SIM_SPEED;
    while (t > 0) {
      C.step(sim, Math.min(5, t));
      t -= 5;
    }
  }
  post();
}

self.onmessage = async (e) => {
  const m = e.data ?? {};
  if (!C) {
    C = await import('../../domain/crowdScenario.js');
    S = await import('../../domain/stationSummary.js');
  }
  if (m.type === 'start') {
    sim = C.createScenario({ ...C.PRESETS[m.level ?? 'moderate'] });
    paused = false;
    last = performance.now();
    clearInterval(timer);
    timer = setInterval(tick, 500);
    post();
  } else if (m.type === 'pause') {
    paused = !!m.paused;
  } else if (m.type === 'stop') {
    clearInterval(timer);
    sim = null;
    post();
  }
};

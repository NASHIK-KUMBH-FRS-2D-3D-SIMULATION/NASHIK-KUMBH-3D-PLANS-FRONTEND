/**
 * Background worker: the materials list of one tender station, for the all-stations summary in the
 * Details window. The station comes from the worker's name; it is set before the plan loads,
 * because the station data is chosen once when its modules load.
 *
 * Message out (once): { station, items } or { station, error }.
 */
self.NK_STATION = self.name;

(async () => {
  try {
    const { PLAN } = await import('../../domain/plan.js');
    const { buildBomItems } = await import('../../domain/bom.js');
    self.postMessage({ station: self.name, items: buildBomItems(PLAN, self.name) });
  } catch (err) {
    self.postMessage({ station: self.name, error: String(err?.message ?? err) });
  }
})();

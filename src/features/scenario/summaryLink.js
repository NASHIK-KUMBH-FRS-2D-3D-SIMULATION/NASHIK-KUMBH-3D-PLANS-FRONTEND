import { STATION } from '../../data/station.js';

/**
 * Decision-maker summary (tender Ch. IV item 7: dashboard extended view to remote decision makers):
 * a read-only page that follows the running simulation. With no server it follows the run in this
 * browser — another window or tab — through a BroadcastChannel (see scenarioRunner.js).
 */
export const SIM_CHANNEL = 'nk-sim';

/** Address of this station's summary page. */
export const summaryPath = () => `/${STATION.slug}/summary`;

/** Open the summary in its own window (one window, reused). */
export function openSummaryWindow() {
  window.open(summaryPath(), 'nk-summary', 'width=480,height=860');
}

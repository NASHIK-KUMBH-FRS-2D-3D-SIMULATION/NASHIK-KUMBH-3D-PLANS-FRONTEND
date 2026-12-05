/** Full screen for the whole app (with the older webkit names for Safari). */

const doc = () => globalThis.document;

export const fsElement = () => doc()?.fullscreenElement ?? doc()?.webkitFullscreenElement ?? null;
export const fsEnabled = () => !!(doc()?.fullscreenEnabled ?? doc()?.webkitFullscreenEnabled);

/** Full screen on; must run from a click. Does nothing where full screen is not available. */
export function enterFullscreen() {
  if (!fsEnabled() || fsElement()) return;
  const el = doc().documentElement;
  const req = el.requestFullscreen ?? el.webkitRequestFullscreen;
  Promise.resolve(req?.call(el)).catch(() => {
    // refused by the browser (e.g. not from a click): nothing to undo
  });
}

export function exitFullscreen() {
  const d = doc();
  if (!d || !fsElement()) return;
  Promise.resolve((d.exitFullscreen ?? d.webkitExitFullscreen)?.call(d)).catch(() => {});
}

/**
 * The dashboard takes the whole screen when it opens and gives it back when it closes — but only
 * if it was the dashboard that turned full screen on (not the user, beforehand).
 */
let byDashboard = false;
// Left full screen some other way (Esc, the browser): from then on it is the user's to choose
for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) {
  doc()?.addEventListener(ev, () => {
    if (!fsElement()) byDashboard = false;
  });
}
export function dashboardFullscreen(on) {
  if (on) {
    byDashboard = fsEnabled() && !fsElement();
    if (byDashboard) enterFullscreen();
  } else {
    if (byDashboard) exitFullscreen();
    byDashboard = false;
  }
}

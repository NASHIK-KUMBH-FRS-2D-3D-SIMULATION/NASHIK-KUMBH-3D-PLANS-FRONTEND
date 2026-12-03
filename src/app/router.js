import { useSyncExternalStore } from 'react';

/**
 * Minimal client-side router on the History API (no extra dependency).
 *
 * Route table:
 *   /        Login (always)
 *   /panel   Station panel (2D on entry)
 *   /2d      Station panel, 2D plan
 *   /3d      Station panel, 3D digital twin
 *   *        Back to /panel when signed in, otherwise /
 */
export const ROUTES = Object.freeze({
  login: '/',
  panel: '/panel',
  plan2d: '/2d',
  plan3d: '/3d',
});

/** View mode implied by a protected path: /3d → 3D, /panel and /2d → 2D. */
export const modeForPath = (path) => (path === ROUTES.plan3d ? '3d' : '2d');

/** Paths that need a signed-in session. */
export const PROTECTED = Object.freeze([ROUTES.panel, ROUTES.plan2d, ROUTES.plan3d]);

const listeners = new Set();
const notify = () => listeners.forEach((l) => l());

if (typeof window !== 'undefined') window.addEventListener('popstate', notify);

/** Normalise a pathname: lower-case, no trailing slash (except root). */
export function normalizePath(p) {
  const s = (p || '/').toLowerCase().replace(/\/+$/, '');
  return s === '' ? '/' : s;
}

/**
 * Go to `path`. Same-path calls are ignored.
 * @param {string} path
 * @param {{ replace?: boolean }} [opts]
 */
export function navigate(path, opts = {}) {
  if (normalizePath(window.location.pathname) === normalizePath(path)) return;
  if (opts.replace) window.history.replaceState(null, '', path);
  else window.history.pushState(null, '', path);
  notify();
}

/** Current pathname, re-rendering on navigation and back / forward. */
export function usePathname() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => normalizePath(window.location.pathname),
    () => '/'
  );
}

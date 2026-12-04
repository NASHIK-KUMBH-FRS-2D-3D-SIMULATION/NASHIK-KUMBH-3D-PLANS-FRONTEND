import { useSyncExternalStore } from 'react';
import { stationBySlug, stationPath } from '../data/station.js';

/**
 * Client-side router on the History API (no extra dependency). Every address is served the same
 * index.html (see vercel.json); the app reads the route from the path.
 *
 * Route table:
 *   /                     Login (signed in: straight on to the last station and view)
 *   /<station>/2d         Station panel, 2D plan        (e.g. /devlali/2d)
 *   /<station>/3d         Station panel, 3D digital twin (e.g. /nasik-road/3d)
 *   /<station>/summary    Decision-maker summary, read only (follows the simulation in this browser)
 *   /<station>            → /<station>/2d
 *   /panel /2d /3d        Old addresses (also with ?station=) → the station's new address
 *   anything else         → the last station when signed in, otherwise /
 */
export const ROUTES = Object.freeze({
  login: '/',
});

/** Normalise a pathname: lower-case, no trailing slash (except root). */
export function normalizePath(p) {
  const s = (p || '/').toLowerCase().replace(/\/+$/, '');
  return s === '' ? '/' : s;
}

/**
 * What an address is.
 * @param {string} path
 * @param {string} [search]
 * @returns {{ kind: 'login' } | { kind: 'station', station: string, view: '2d' | '3d' } | { kind: 'summary', station: string } | { kind: 'redirect', to: string } | { kind: 'unknown' }}
 */
export function parseRoute(path, search = '') {
  const p = normalizePath(path);
  if (p === '/') return { kind: 'login' };
  const parts = p.split('/').filter(Boolean);
  // Old addresses
  if (parts.length === 1 && ['panel', '2d', '3d'].includes(parts[0])) {
    const q = stationBySlug(new URLSearchParams(search).get('station'));
    return { kind: 'redirect', to: stationPath(q?.id ?? null, parts[0] === '3d' ? '3d' : '2d'), legacyStation: q?.id ?? null };
  }
  const st = stationBySlug(parts[0]);
  if (!st) return { kind: 'unknown' };
  if (parts.length === 1) return { kind: 'redirect', to: stationPath(st.id, '2d') };
  if (parts.length === 2 && (parts[1] === '2d' || parts[1] === '3d')) {
    // Canonical spelling of the slug (an id or other case becomes the slug)
    if (parts[0] !== st.slug) return { kind: 'redirect', to: stationPath(st.id, parts[1]) };
    return { kind: 'station', station: st.id, view: parts[1] };
  }
  if (parts.length === 2 && parts[1] === 'summary') {
    if (parts[0] !== st.slug) return { kind: 'redirect', to: `/${st.slug}/summary` };
    return { kind: 'summary', station: st.id };
  }
  return { kind: 'unknown' };
}

/** View mode for a path: /<station>/3d → 3D, otherwise 2D. */
export const modeForPath = (path) => {
  const r = parseRoute(path);
  return r.kind === 'station' ? r.view : '2d';
};

const listeners = new Set();
const notify = () => listeners.forEach((l) => l());

if (typeof window !== 'undefined') window.addEventListener('popstate', notify);

/**
 * Go to `path`. Same-path calls are ignored.
 * @param {string} path
 * @param {{ replace?: boolean }} [opts]
 */
export function navigate(path, opts = {}) {
  const here = normalizePath(window.location.pathname) + (window.location.search || '');
  if (here === normalizePath(path)) return;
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

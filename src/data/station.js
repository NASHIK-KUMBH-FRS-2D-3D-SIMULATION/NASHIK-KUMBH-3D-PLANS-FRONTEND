/**
 * Stations covered by the tender (BSL-N-SNT-20-2026-27), in line order Mumbai → Manmad, and the
 * station the app is showing.
 *
 * The station is part of the address — /<slug>/2d or /<slug>/3d (e.g. /devlali/3d) — so a refresh,
 * a bookmark or a shared link opens the same station and view. The last station and view are also
 * kept in this browser (localStorage) for the next visit. Every data module reads the station once,
 * when the app loads, so switching station loads the app again on the new address.
 */
export const STATIONS = Object.freeze([
  Object.freeze({ id: 'devlali', slug: 'devlali', en: 'Devlali', mr: 'देवळाली', hi: 'देवलाली', code: 'DVL' }),
  // Boards at Nashik Road read "NASIK ROAD" on the building and "NASHIK ROAD" on the platforms (photographed)
  Object.freeze({ id: 'nashik', slug: 'nasik-road', en: 'Nasik Road', enAlt: 'Nashik Road', mr: 'नाशिक रोड', hi: 'नासिक रोड', code: 'NK' }),
  Object.freeze({ id: 'odha', slug: 'odha', en: 'Odha', mr: 'ओढा', hi: 'ओढा', code: 'ODHA' }),
  Object.freeze({ id: 'kherwadi', slug: 'kherwadi', en: 'Kherwadi', mr: 'खेरवाडी', hi: 'खेरवाडी', code: 'KRWD' }),
  Object.freeze({ id: 'kasbe', slug: 'kasbe-sukene', en: 'Kasbe Sukene', mr: 'कसबे सुकेणे', hi: 'कसबे सुकेणे', code: 'KBSU' }),
]);

const KEY = 'nk-station';
const VIEW_KEY = 'nk-view';
const DEFAULT = 'nashik';

/** Station for a URL slug or id (case-insensitive), or null. */
export function stationBySlug(s) {
  const k = String(s || '').toLowerCase();
  return STATIONS.find((x) => x.slug === k || x.id === k) ?? null;
}

/** Address of a station's 2D or 3D view. */
export const stationPath = (id, view = '2d') => `/${(stationBySlug(id) ?? stationBySlug(DEFAULT)).slug}/${view === '3d' ? '3d' : '2d'}`;

const store = {
  get(k) {
    try {
      return globalThis.localStorage?.getItem(k) ?? null;
    } catch {
      return null;
    }
  },
  set(k, v) {
    try {
      globalThis.localStorage?.setItem(k, v);
    } catch {
      // storage blocked: the address still carries the station and view
    }
  },
};

function readStation() {
  // 0. Set by a background worker that runs another station's crowd model (all-stations overview)
  const forced = stationBySlug(globalThis.NK_STATION ?? null);
  if (forced) return forced.id;
  // 1. The address: /<slug>/…
  const first = (globalThis.location?.pathname ?? '/').split('/').filter(Boolean)[0];
  const fromPath = stationBySlug(first);
  // 2. Old links: ?station=<id>
  const q = new URLSearchParams(globalThis.location?.search ?? '').get('station');
  const fromQuery = stationBySlug(q);
  // 3. The last station used in this browser
  const fromStore = stationBySlug(store.get(KEY));
  const id = (fromPath ?? fromQuery ?? fromStore)?.id ?? DEFAULT;
  store.set(KEY, id);
  return id;
}

/** The station shown in this page load. */
export const STATION_ID = readStation();
export const STATION = STATIONS.find((s) => s.id === STATION_ID);

/** The last view (2d / 3d) used in this browser. */
export const lastView = () => (store.get(VIEW_KEY) === '3d' ? '3d' : '2d');
/** Remember the view (2d / 3d) for refreshes and the next visit. */
export const rememberView = (view) => store.set(VIEW_KEY, view === '3d' ? '3d' : '2d');

/**
 * Switch station: load the app on the new station's address in the given view (2d / 3d), or the
 * current one.
 */
export function switchStation(id, view) {
  const to = stationBySlug(id);
  if (!to || id === STATION_ID) return;
  store.set(KEY, id);
  const v = view ?? ((globalThis.location?.pathname ?? '').split('/').filter(Boolean)[1] === '3d' ? '3d' : lastView());
  rememberView(v);
  // Remembered for this tab: on the next page the train runs on the station line from here
  const card = (st) => ({ id: st.id, slug: st.slug, en: st.en, mr: st.mr, code: st.code });
  try {
    globalThis.sessionStorage?.setItem(SWITCH_KEY, JSON.stringify({ from: card(STATION), to: card(to), at: Date.now() }));
  } catch {
    // storage blocked: the station still opens, without the arrival animation
  }
  globalThis.location.assign(stationPath(id, v));
}

/** Last station change in this tab ({ from, to, at }), read by the station line. */
export const SWITCH_KEY = 'nk-switch';

/** The station change that opened this page (the previous station and this one), if it was just now. */
export function arrivedFrom() {
  try {
    const r = JSON.parse(globalThis.sessionStorage?.getItem(SWITCH_KEY) ?? 'null');
    if (!r || Date.now() - r.at > 20000 || r.to?.id !== STATION_ID || r.from?.id === STATION_ID) return null;
    return r;
  } catch {
    return null;
  }
}

/** Forget the station change once its arrival animation has played (a refresh does not replay it). */
export function clearArrival() {
  try {
    globalThis.sessionStorage?.removeItem(SWITCH_KEY);
  } catch {
    // nothing stored
  }
}

/** Lettering for the station's name boards: Marathi, Hindi, English (and its platform-board spelling). */
export const BOARD = Object.freeze({
  id: STATION.id,
  mr: STATION.mr,
  hi: STATION.hi,
  /** Marathi and Hindi side by side (once when they are spelt the same) */
  pair: STATION.mr === STATION.hi ? STATION.mr : `${STATION.mr}  ${STATION.hi}`,
  en: STATION.en.toUpperCase(),
  enAlt: (STATION.enAlt ?? STATION.en).toUpperCase(),
});

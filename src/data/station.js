/**
 * Stations covered by the tender (BSL-N-SNT-20-2026-27), in line order Mumbai → Manmad, and the
 * station the app is showing. The station is chosen in the header; the choice is kept in the URL
 * (`?station=odha`) and this browser session, and the app reloads on it so every plan, 2D and 3D
 * module reads that station's data.
 */
export const STATIONS = Object.freeze([
  Object.freeze({ id: 'devlali', en: 'Devlali', mr: 'देवळाली', hi: 'देवलाली', code: 'DVL' }),
  // Boards at Nashik Road read "NASIK ROAD" on the building and "NASHIK ROAD" on the platforms (photographed)
  Object.freeze({ id: 'nashik', en: 'Nasik Road', enAlt: 'Nashik Road', mr: 'नाशिक रोड', hi: 'नासिक रोड', code: 'NK' }),
  Object.freeze({ id: 'odha', en: 'Odha', mr: 'ओढा', hi: 'ओढा', code: 'ODHA' }),
  Object.freeze({ id: 'kherwadi', en: 'Kherwadi', mr: 'खेरवाडी', hi: 'खेरवाडी', code: 'KRWD' }),
  Object.freeze({ id: 'kasbe', en: 'Kasbe Sukene', mr: 'कसबे सुकेणे', hi: 'कसबे सुकेणे', code: 'KBSU' }),
]);

const KEY = 'nk-station';

function readStation() {
  try {
    const q = new URLSearchParams(globalThis.location?.search ?? '').get('station');
    if (q && STATIONS.some((s) => s.id === q)) {
      // Keep the choice for in-app navigation (the app drops the query string)
      globalThis.sessionStorage?.setItem(KEY, q);
      return q;
    }
    const s = globalThis.sessionStorage?.getItem(KEY);
    if (s && STATIONS.some((x) => x.id === s)) return s;
  } catch {
    // storage blocked: fall back to the default
  }
  return 'nashik';
}

/** The station shown in this page load. */
export const STATION_ID = readStation();
export const STATION = STATIONS.find((s) => s.id === STATION_ID);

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

/** Switch station: remember it and reload the app on it (keeps the current page, 2D or 3D). */
export function switchStation(id) {
  if (!STATIONS.some((s) => s.id === id) || id === STATION_ID) return;
  try {
    globalThis.sessionStorage?.setItem(KEY, id);
  } catch {
    // storage blocked: the URL still carries the choice
  }
  const url = new URL(globalThis.location.href);
  url.searchParams.set('station', id);
  globalThis.location.assign(url.toString());
}

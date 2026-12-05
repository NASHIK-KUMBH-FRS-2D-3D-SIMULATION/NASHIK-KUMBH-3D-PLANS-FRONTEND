import { useMemo } from 'react';
import { STATION_ID, STATIONS } from '../../data/station.js';
import { summarize } from '../../domain/stationSummary.js';
import { useAppStore } from '../../store/useAppStore.js';

const NONE = Object.freeze({});

/** The five stations in line order, Manmad end → Mumbai end (as on the station line). */
export const LINE_ORDER = [...STATIONS].reverse();

/**
 * All five stations' crowd figures while a simulation runs: this station from its own run, the
 * others from their background runs (null until their first figures arrive). Empty when no
 * simulation runs.
 * @param {{ snap?: any, network?: Record<string, any> }} [from] figures from elsewhere (the summary page)
 * @returns {Array<{ station: typeof STATIONS[number], current: boolean, s: ReturnType<typeof summarize> }>}
 */
export function useStations(from) {
  const running = useAppStore((st) => st.scenario.running);
  const ownSnap = useAppStore((st) => st.scenarioSnap);
  const ownNet = useAppStore((st) => st.network);
  const snap = from ? from.snap : running ? ownSnap : null;
  const network = from ? (from.network ?? NONE) : ownNet;
  return useMemo(() => {
    if (!snap) return [];
    return LINE_ORDER.map((station) => ({
      station,
      current: station.id === STATION_ID,
      s: station.id === STATION_ID ? summarize(snap) : (network[station.id] ?? null),
    }));
  }, [snap, network]);
}

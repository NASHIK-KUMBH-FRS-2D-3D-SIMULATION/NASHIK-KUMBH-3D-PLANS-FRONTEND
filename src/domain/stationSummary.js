import { levelOf } from './crowdScenario.js';

/**
 * One station's crowd situation in a few figures (tender Ch. IV item 2: "all Kumbh railway
 * stations at a glance — platform, station, inbound and outbound crowd"): from a crowd-simulation
 * snapshot, what the all-stations overview, the station line and the command-centre dashboard
 * show. SIMULATED.
 * @param {any} v snapshot() of a running crowd simulation
 */
export function summarize(v) {
  if (!v) return null;
  const warnings = v.alerts.filter((a) => a.level !== 'info');
  const edge = Math.max(0, ...v.areas.map((a) => a.edge ?? 0));
  return {
    clock: v.clock,
    inside: v.inside,
    capacity: v.capacity,
    pct: v.pct,
    // The station as a whole, and its worst spot (which can be over capacity in a half-full station)
    stationLevel: levelOf(v.pct),
    level: v.level,
    hotspot: v.hotspot ? { name: v.hotspot.name, pct: v.hotspot.pct, level: v.hotspot.level } : null,
    platforms: v.areas.filter((a) => /^PF/.test(a.id)).map((a) => ({ name: a.name, pct: a.pct, level: a.level })),
    inPerMin: v.flow.inPerMin,
    outPerMin: v.flow.outPerMin,
    next: v.next ? { name: v.next.name, inMin: v.next.inMin, projectedPct: v.next.projectedPct, level: v.next.level } : null,
    edge,
    critical: warnings.filter((a) => a.level === 'critical').length,
    warnings: warnings.length,
    latest: warnings.slice(0, 3).map((a) => ({ clock: a.clock, type: a.type, location: a.location, level: a.level })),
    incidents: v.incidents.filter((i) => i.open).length,
    evac: v.evac?.active ? { name: v.evac.name, cleared: v.evac.cleared, people: v.evac.people, etaMin: v.evac.etaMin } : null,
    ai: v.ai.open,
    advice: v.advice[0] ?? '',
    // For the station window: the station end to end
    areas: v.areas.map((a) => ({ name: a.name, people: a.people, cap: a.cap, pct: a.pct, level: a.level, avgMin: a.avgMin, longestMin: a.longestMin, edge: a.edge ?? 0 })),
    holding: v.holding ? { mode: v.holding.mode, people: v.holding.people, cap: v.holding.cap, pct: v.holding.pct, level: v.holding.level } : null,
    bridges: { name: v.flow.bridges.name, toPlatforms: v.flow.bridges.toPlatforms, toExits: v.flow.bridges.toExits, pct: v.flow.bridges.pct, twoWay: v.flow.bridges.twoWay },
    entered: v.entered,
    exited: v.exited,
    trainsArrived: v.trainsArrived,
    alerts: warnings.slice(0, 6).map((a) => ({ clock: a.clock, type: a.type, location: a.location, level: a.level, action: a.action })),
    faults: v.incidents.filter((i) => i.open).map((i) => `${i.typeLabel}: ${i.name}`),
    aiOpen: v.ai.events.filter((e) => e.status === 'open').map((e) => `${e.label}: ${e.place}`),
    todo: v.advice.slice(0, 4),
  };
}

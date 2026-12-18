import { describe, expect, it } from 'vitest';
import { FORECOURT, layoutTown, STATION_ROAD_Z, TOWN_EDGE } from './city.js';
import { ROADS } from './site.js';
import { ZONES } from './zones.js';

const KY = 0.4;
const overlap = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1;

describe('Nashik Road town round the station (3D)', () => {
  const T = layoutTown();

  it('is laid out the same every time, as a built-up town', () => {
    expect(layoutTown()).toEqual(T);
    expect(T.buildings.length).toBeGreaterThan(1200);
    expect(T.parks.length).toBeGreaterThan(4);
  });

  it('never comes onto railway land, the station areas or its roads', () => {
    const station = [
      ...ZONES.map((z) => ({ x0: z.box[0], x1: z.box[2], z0: z.box[1] * KY, z1: z.box[3] * KY, id: z.id })),
      ...ROADS.map(([x0, y0, x1, y1, n]) => ({ x0, x1, z0: y0 * KY, z1: y1 * KY, id: n || 'LC road' })),
    ];
    for (const b of T.buildings) {
      // Beyond Station Road on the station side, beyond the PF-4 side areas on the other
      expect(b.z0 >= TOWN_EDGE.station || b.z1 <= TOWN_EDGE.pf4).toBe(true);
      for (const s of station) expect(overlap(b, s), `building at x ${b.x0.toFixed(0)} z ${b.z0.toFixed(0)} on ${s.id}`).toBe(false);
    }
  });

  it('keeps the forecourt facing the main entrance open, and every building off the town roads and the others', () => {
    const fore = { x0: FORECOURT.x0, x1: FORECOURT.x1, z0: STATION_ROAD_Z[1], z1: TOWN_EDGE.station + 18 };
    for (const b of T.buildings) expect(overlap(b, fore)).toBe(false);
    for (const b of T.buildings) for (const r of T.roads) expect(overlap(b, r), `${r.name}`).toBe(false);
    for (const b of T.buildings) for (const p of T.parks) expect(overlap(b, p)).toBe(false);
    // No two buildings overlap (sorted sweep along the tracks)
    const s = [...T.buildings].sort((a, b) => a.x0 - b.x0);
    for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length && s[j].x0 < s[i].x1; j++) expect(overlap(s[i], s[j])).toBe(false);
  });

  it('keeps the shop rows low and the town between 1 and 8 storeys', () => {
    for (const b of T.buildings) {
      expect(b.floors).toBeGreaterThanOrEqual(1);
      expect(b.floors).toBeLessThanOrEqual(8);
      expect(b.h).toBeCloseTo(b.floors * 3.2 + 0.6, 6);
      expect(b.x1 - b.x0).toBeGreaterThan(5);
      expect(b.z1 - b.z0).toBeGreaterThan(5);
      if (b.kind === 'front') expect(b.floors).toBeLessThanOrEqual(4);
    }
  });
});

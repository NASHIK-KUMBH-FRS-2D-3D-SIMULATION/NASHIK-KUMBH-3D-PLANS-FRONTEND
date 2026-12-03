import { describe, expect, it } from 'vitest';
import { FOBS } from '../../../data/fobs.js';
import { BLDS, PLATS } from '../../../data/site.js';
import { DT, PH } from '../builders/helpers3d.js';
import { buildWalkZones } from './StreetViewMode.js';

describe('Street View walkable zones', () => {
  const zones = buildWalkZones();

  it('covers every platform, FOB deck and building in the plan', () => {
    expect(zones.filter((z) => z.kind === 'platform')).toHaveLength(PLATS.length);
    expect(zones.filter((z) => z.kind === 'fob')).toHaveLength(FOBS.length);
    expect(zones.filter((z) => z.kind === 'building')).toHaveLength(BLDS.length);
    expect(zones.some((z) => z.kind === 'area')).toBe(true);
    expect(zones.some((z) => z.kind === 'walk')).toBe(true);
  });

  it('puts platforms at platform level and decks at deck level', () => {
    for (const z of zones.filter((q) => q.kind === 'platform')) expect(z.h).toBe(PH);
    for (const z of zones.filter((q) => q.kind === 'fob')) expect(z.h).toBe(DT);
  });

  it('gives every zone a name and an entry point inside its own floor', () => {
    for (const z of zones) {
      expect(z.name).toBeTruthy();
      expect(z.entry[0]).toBeGreaterThanOrEqual(z.x0);
      expect(z.entry[0]).toBeLessThanOrEqual(z.x1);
      expect(z.entry[1]).toBeGreaterThanOrEqual(z.z0);
      expect(z.entry[1]).toBeLessThanOrEqual(z.z1);
    }
  });

  it('uses unique zone ids', () => {
    expect(new Set(zones.map((z) => z.id)).size).toBe(zones.length);
  });
});

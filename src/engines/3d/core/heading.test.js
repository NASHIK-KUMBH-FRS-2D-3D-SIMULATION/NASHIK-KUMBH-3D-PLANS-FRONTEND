import { describe, expect, it } from 'vitest';
import { bearingDeg, needleDeg } from './heading.js';

describe('compass heading (north = Manmad = −X, east = PF-4 side = −Z)', () => {
  it('reads east at the standard view (camera looking towards the PF-4 side)', () => {
    expect(bearingDeg(0, -1)).toBe(90);
    expect(needleDeg(0, -1)).toBeCloseTo(-90); // north is to the left (Manmad left)
  });

  it('reads the four cardinal directions', () => {
    expect(bearingDeg(-1, 0)).toBe(0); // towards Manmad
    expect(bearingDeg(1, 0)).toBe(180); // towards Devlali
    expect(bearingDeg(0, 1)).toBe(270); // towards the station building
    expect(needleDeg(-1, 0)).toBeCloseTo(0); // facing north: needle straight up
  });
});

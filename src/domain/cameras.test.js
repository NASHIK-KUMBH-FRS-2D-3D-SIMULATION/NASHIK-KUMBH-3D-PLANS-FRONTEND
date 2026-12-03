import { describe, expect, it } from 'vitest';
import { buildPoints } from '../data/points.js';
import { assignCameras, camSummary, dirName } from './cameras.js';

describe('cameras domain', () => {
  it('assigns 224 points and 348 deterministic, unique camera IDs', () => {
    const first = assignCameras(buildPoints());
    const second = assignCameras(buildPoints());

    expect(first.points).toHaveLength(224);
    expect(first.cameras).toHaveLength(348);

    const ids = first.cameras.map((c) => c.id);
    expect(new Set(ids).size).toBe(348);
    expect(ids).toEqual(second.cameras.map((c) => c.id));
    for (const id of ids) {
      expect(id).toMatch(/^NK-[A-Z0-9]+-\d{2}[BDP]$/);
    }
  });

  it('formats direction labels and point camera summaries', () => {
    expect(dirName(0)).toBe('towards Devlali');
    expect(dirName(180)).toBe('towards Manmad');
    expect(dirName(90)).toBe('towards station side');
    expect(dirName(270)).toBe('towards PF-4 side');
    expect(camSummary({ bullets: [0, 180], domes: 0, ptz: 1 })).toBe('2 bullet + 1 PTZ');
  });
});

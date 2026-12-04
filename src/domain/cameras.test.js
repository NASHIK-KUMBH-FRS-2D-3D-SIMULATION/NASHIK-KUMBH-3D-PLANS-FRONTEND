import { describe, expect, it } from 'vitest';
import { buildPoints } from '../data/points.js';
import { assignCameras, camSummary, dirName } from './cameras.js';

describe('cameras domain', () => {
  it('assigns 246 points and 391 deterministic, unique camera IDs', () => {
    const first = assignCameras(buildPoints());
    const second = assignCameras(buildPoints());

    expect(first.points).toHaveLength(246);
    expect(first.cameras).toHaveLength(391);

    const ids = first.cameras.map((c) => c.id);
    expect(new Set(ids).size).toBe(391);
    expect(ids).toEqual(second.cameras.map((c) => c.id));
    for (const id of ids) {
      expect(id).toMatch(/^NK-[A-Z0-9]+-\d{2}[BDPF]$/);
    }
  });

  it('appends the 4K analytics points after the 205 surveyed points (Full HD IDs unchanged)', () => {
    const { points, cameras } = assignCameras(buildPoints());
    expect(points.slice(0, 205).every((p) => p.src !== 'F')).toBe(true);
    expect(points.slice(205).every((p) => p.src === 'F' && p.frs.length > 0)).toBe(true);
    const fr = cameras.filter((c) => c.type === 'F');
    expect(fr).toHaveLength(55);
    for (const c of fr) expect([0, 90, 180, 270]).toContain(c.dir);
  });

  it('formats direction labels and point camera summaries', () => {
    expect(dirName(0)).toBe('towards Devlali');
    expect(dirName(180)).toBe('towards Manmad');
    expect(dirName(90)).toBe('towards station side');
    expect(dirName(270)).toBe('towards PF-4 side');
    expect(camSummary({ bullets: [0, 180], domes: 0, ptz: 1 })).toBe('2 bullet + 1 PTZ');
    expect(camSummary({ bullets: [], domes: 0, ptz: 0, frs: [90, 270] })).toBe('2 4K analytics');
  });
});

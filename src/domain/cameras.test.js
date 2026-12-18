import { describe, expect, it } from 'vitest';
import { buildPoints } from '../data/points.js';
import { assignCameras, camSummary, dirName } from './cameras.js';

describe('cameras domain', () => {
  it('assigns 201 points and 313 deterministic, unique camera IDs', () => {
    const first = assignCameras(buildPoints());
    const second = assignCameras(buildPoints());

    expect(first.points).toHaveLength(201);
    expect(first.cameras).toHaveLength(313);

    const ids = first.cameras.map((c) => c.id);
    expect(new Set(ids).size).toBe(313);
    expect(ids).toEqual(second.cameras.map((c) => c.id));
    for (const id of ids) {
      expect(id).toMatch(/^NK-[A-Z0-9]+-\d{2}[BDPF]$/);
    }
  });

  it('keeps the 4K cameras on their own points (lines F01–F03), 24 of them as on the department sheet', () => {
    const { points, cameras } = assignCameras(buildPoints());
    for (const p of points) expect(p.src === 'F', p.label).toBe(p.frs.length > 0);
    for (const p of points.filter((q) => q.src === 'F')) expect(p.bullets.length + p.domes + p.ptz, p.label).toBe(0);
    const fr = cameras.filter((c) => c.type === 'F');
    expect(fr).toHaveLength(24);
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

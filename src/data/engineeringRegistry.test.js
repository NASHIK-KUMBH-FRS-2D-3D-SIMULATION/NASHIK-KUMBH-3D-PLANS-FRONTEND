import { describe, expect, it } from 'vitest';
import { ERR, FIELDS, REGISTRY } from './engineeringRegistry.js';

describe('engineering component registry', () => {
  it('gives every component all 21 required fields', () => {
    expect(FIELDS).toHaveLength(21);
    for (const r of REGISTRY) for (const f of FIELDS) expect(r[f], `${r.id}.${f}`).toBeTruthy();
  });

  it('uses unique component IDs and covers all 15 engineering groups', () => {
    expect(new Set(REGISTRY.map((r) => r.id)).size).toBe(REGISTRY.length);
    const groups = new Set(REGISTRY.map((r) => r.category.slice(0, 2)));
    expect(groups.size).toBe(15);
  });

  it('never cites an RDSO drawing number (register not obtained)', () => {
    for (const r of REGISTRY) {
      expect(r.drawingNo).toBe(ERR);
      expect(r.drawingRev).toBe(ERR);
    }
  });

  it('names a source page for every record that states a verified IRSOD / IRWM value', () => {
    for (const r of REGISTRY) {
      if (/^IRSOD|^IRWM/.test(r.reference)) expect(r.sourcePage, r.id).not.toBe(ERR);
    }
  });
});

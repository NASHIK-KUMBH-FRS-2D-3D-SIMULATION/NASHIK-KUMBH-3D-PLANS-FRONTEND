import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { MaterialManager } from '../visualization/MaterialManager.js';
import { BIM_FLOORS, BIM_NOTE, buildBim } from './BimBuilder.js';
import { LabelBuilder } from './LabelBuilder.js';

describe('BimBuilder', () => {
  const scene = new THREE.Scene();
  const groups = { bim: new THREE.Group() };
  const materials = new MaterialManager();
  const bim = buildBim({ groups, materials, labels: new LabelBuilder(scene) });

  it('builds ground, first, second floor and roof on the surveyed NBLD footprint', () => {
    expect(BIM_FLOORS).toHaveLength(4);
    expect(bim.extent.X0).toBe(40);
    expect(bim.extent.X1).toBe(110);
    expect(bim.root.children).toHaveLength(4);
    expect(BIM_NOTE).toMatch(/SIMULATED/);
  });

  it('isolates a floor, hides architecture in infra-only and removes facades in cutaway', () => {
    const [gf, f1] = bim.root.children;
    bim.setOptions({ isolate: 1 });
    expect(gf.visible).toBe(false);
    expect(f1.visible).toBe(true);

    bim.setOptions({ isolate: null, infraOnly: true });
    expect(f1.children[0].visible).toBe(false); // architecture
    expect(f1.children[2].visible).toBe(true); // MEP

    bim.setOptions({ infraOnly: false, cutaway: false });
    expect(f1.children[1].visible).toBe(true); // facade + slab strip
    bim.setOptions({ cutaway: true });
    expect(f1.children[1].visible).toBe(false);
  });

  it('explodes floors smoothly', () => {
    bim.setOptions({ exploded: true });
    for (let i = 0; i < 120; i++) bim.update(1 / 30);
    const ys = bim.root.children.map((g) => g.position.y);
    expect(ys[3] - ys[2]).toBeGreaterThan(3.6 + 4);
  });
});

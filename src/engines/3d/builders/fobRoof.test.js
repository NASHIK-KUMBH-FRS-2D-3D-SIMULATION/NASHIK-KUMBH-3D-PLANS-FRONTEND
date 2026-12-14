import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * Every FOB roof is the V butterfly of the platform shelters: the deck roof and the covers over
 * its stairs and escalators fall from their high outer edges to a valley along the middle, about
 * 1 in 10; every sheet is a closed slab facing outward (top up, underside down); the deck roof's
 * flat bottom tie stays at 3.3 m above the deck, where the cameras, JBs and signs hang from it.
 */
afterEach(() => {
  delete globalThis.NK_STATION;
  vi.resetModules();
});

for (const id of ['nashik', 'devlali', 'odha', 'kherwadi', 'kasbe']) {
  describe(`FOB roofs at ${id}`, () => {
    it('are V butterfly roofs over the decks, stairs and escalators', async () => {
      vi.resetModules();
      globalThis.NK_STATION = id;
      const THREE = await import('three');
      const { SceneManager } = await import('../core/SceneManager.js');
      const { MaterialManager } = await import('../visualization/MaterialManager.js');
      const { LabelBuilder } = await import('./LabelBuilder.js');
      const { buildFobs } = await import('./FobBuilder.js');
      const { FOBS } = await import('../../../data/fobs.js');
      const { DT, ZS } = await import('./helpers3d.js');
      const sm = new SceneManager();
      buildFobs({ groups: sm.groups, materials: new MaterialManager(), labels: new LabelBuilder(sm.scene) });
      sm.scene.updateMatrixWorld(true);
      const slabs = [];
      sm.groups.fob.traverse((o) => {
        if (o.isMesh && Array.isArray(o.material) && o.geometry.groups.length === 3) slabs.push(o);
      });
      expect(slabs.length).toBeGreaterThan(FOBS.length * 2);
      const v = new THREE.Vector3();
      const n = new THREE.Vector3();
      for (const o of slabs) {
        const p = o.geometry.attributes.position;
        const nn = o.geometry.attributes.normal;
        const c = new THREE.Vector3();
        for (let i = 0; i < p.count; i++) c.add(v.fromBufferAttribute(p, i));
        c.divideScalar(p.count);
        // Closed slab, every face outward; top faces up, underside down
        for (let t = 0; t < p.count; t += 3) {
          const fc = new THREE.Vector3();
          for (let k = 0; k < 3; k++) fc.add(v.fromBufferAttribute(p, t + k));
          fc.divideScalar(3);
          expect(n.fromBufferAttribute(nn, t).dot(fc.sub(c))).toBeGreaterThan(-1e-6);
        }
        const [gt, gu] = o.geometry.groups;
        expect(n.fromBufferAttribute(nn, gt.start).y).toBeGreaterThan(0.5);
        expect(n.fromBufferAttribute(nn, gu.start).y).toBeLessThan(-0.5);
      }
      for (const f of FOBS) {
        // The two deck wings: valley on the centre line at least 0.4 m below the outer edges
        const len = (f.bot - f.top) * ZS;
        const deck = slabs.filter((o) => {
          const b = new THREE.Box3().setFromObject(o);
          return b.max.z - b.min.z > len - 0.5 && Math.abs((b.min.x + b.max.x) / 2 - f.x) < 4;
        });
        expect(deck.length, f.id).toBe(2);
        for (const o of deck) {
          const b = new THREE.Box3().setFromObject(o);
          const p = o.geometry.attributes.position;
          let atValley = -Infinity;
          let atEdge = -Infinity;
          for (let i = 0; i < p.count; i++) {
            v.fromBufferAttribute(p, i);
            if (Math.abs(v.x - f.x) < 0.01) atValley = Math.max(atValley, v.y);
            if (Math.abs(v.x - f.x) > 4.3) atEdge = Math.max(atEdge, v.y);
          }
          expect(atEdge - atValley, f.id).toBeGreaterThan(0.4);
          // About 1 in 10, as the platform shelters
          expect((atEdge - atValley) / 4.4).toBeGreaterThan(0.08);
          expect((atEdge - atValley) / 4.4).toBeLessThan(0.12);
          // Clear of the flat bottom tie at DT + 3.3 … 3.42 (cameras, JBs and signs hang from it)
          expect(b.min.y).toBeGreaterThan(DT + 3.5);
        }
      }
    }, 60_000);
  });
}

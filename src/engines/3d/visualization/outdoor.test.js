import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { MaterialTuning, surfaceKind } from './materialTuning.js';
import { outdoorSunDir, SUN_ELEVATION_DEG } from './OutdoorEnvironment.js';
import { ShadowCascades } from './ShadowCascades.js';

describe('outdoor sun', () => {
  it('stands 45° up in the south-east (plan north = −X, east = −Z)', () => {
    const d = outdoorSunDir();
    expect(d.length()).toBeCloseTo(1, 6);
    expect(THREE.MathUtils.radToDeg(Math.asin(d.y))).toBeCloseTo(SUN_ELEVATION_DEG, 6);
    expect(d.x).toBeGreaterThan(0); // south (Devlali end)
    expect(d.z).toBeLessThan(0); // east (PF-4 side)
  });
});

describe('material tuning', () => {
  const tex = (set) => {
    const t = new THREE.Texture();
    t.userData.set = set;
    return t;
  };
  const reliefOf = (m) => m.map?.userData.set ?? null;
  const roof = new THREE.MeshStandardMaterial({ color: 0x2563eb, map: tex('box_profile_metal_sheet'), metalness: 0.22, roughness: 0.42 });
  const concrete = new THREE.MeshStandardMaterial({ map: tex('concrete_floor_02'), metalness: 0.05, roughness: 0.6 });
  const rail = new THREE.MeshStandardMaterial({ color: 0x8a8f96, metalness: 0.85, roughness: 0.36 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.45, roughness: 0.1, metalness: 0.1 });
  const paint = new THREE.MeshStandardMaterial({ color: 0x8a3b2e, metalness: 0.2, roughness: 0.65 });
  const earth = new THREE.MeshStandardMaterial({ name: 'outdoor-earth' });

  it('recognises each kind from what the material is, and leaves the rest alone', () => {
    expect(surfaceKind(roof, reliefOf)).toBe('roof');
    expect(surfaceKind(concrete, reliefOf)).toBe('mineral');
    expect(surfaceKind(rail, reliefOf)).toBe('steel');
    expect(surfaceKind(glass, reliefOf)).toBe('glass');
    expect(surfaceKind(paint, reliefOf)).toBe(null);
    expect(surfaceKind(earth, reliefOf)).toBe(null);
    expect(surfaceKind(new THREE.MeshBasicMaterial(), reliefOf)).toBe(null);
  });

  it('calibrates, keeps the same material objects, and restores every value exactly', () => {
    const root = new THREE.Group();
    const meshes = [roof, concrete, rail, glass, paint].map((m) => new THREE.Mesh(new THREE.BoxGeometry(), m));
    root.add(...meshes);
    const before = [roof, concrete, rail, glass, paint].map((m) => [m.metalness, m.roughness, m.envMapIntensity, m.color.getHex()]);
    const t = new MaterialTuning(reliefOf);
    t.apply(root);
    t.apply(root); // twice is harmless
    expect(meshes.map((x) => x.material)).toEqual([roof, concrete, rail, glass, paint]);
    expect([roof.metalness, roof.roughness, roof.envMapIntensity]).toEqual([0.3, 0.42, 1.1]);
    expect(roof.color.getHex()).not.toBe(0x2563eb); // toned very slightly
    expect([concrete.metalness, concrete.roughness]).toEqual([0, 0.85]);
    expect([rail.metalness, rail.roughness]).toEqual([0.85, 0.3]);
    expect([glass.metalness, glass.roughness, glass.envMapIntensity]).toEqual([0.1, 0.08, 1.5]);
    expect(paint.metalness).toBe(0.2);
    expect(t.counts).toEqual({ roof: 1, mineral: 1, steel: 1, glass: 1 });
    t.restore();
    expect([roof, concrete, rail, glass, paint].map((m) => [m.metalness, m.roughness, m.envMapIntensity, m.color.getHex()])).toEqual(before);
  });
});

describe('shadow cascades', () => {
  const setup = () => {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 2, 0.3, 9000);
    const sun = new THREE.DirectionalLight(0xfff4e0, 2.5);
    scene.add(sun);
    const own = (shader) => {
      shader.fragmentShader += '\n// weathering';
    };
    const weathered = new THREE.MeshStandardMaterial();
    weathered.onBeforeCompile = own;
    const plain = new THREE.MeshStandardMaterial();
    const basic = new THREE.MeshBasicMaterial();
    scene.add(new THREE.Mesh(new THREE.BoxGeometry(), weathered), new THREE.Mesh(new THREE.BoxGeometry(), [plain, basic]));
    return { scene, camera, sun, own, weathered, plain, basic };
  };

  it('replaces the studio sun with three cascades and prepares every lit material, keeping its own shader hook', () => {
    const { scene, camera, sun, own, weathered, plain, basic } = setup();
    const c = new ShadowCascades({ scene, camera, sun });
    c.setEnabled(true, new THREE.Vector3(0.5, 0.7, -0.5).normalize());
    expect(c.enabled).toBe(true);
    expect(sun.visible).toBe(false);
    expect(scene.children.filter((o) => o.name === 'csm-sun')).toHaveLength(3);
    for (const l of c.csm.lights) expect(l.intensity).toBe(2.5);
    expect(weathered.defines.USE_CSM).toBe(1);
    expect(plain.defines.USE_CSM).toBe(1);
    expect(basic.defines?.USE_CSM).toBeUndefined();
    // Both the material's own hook and CSM's run
    const shader = { fragmentShader: '', uniforms: {} };
    weathered.onBeforeCompile(shader, null);
    expect(shader.fragmentShader).toContain('// weathering');
    expect(shader.uniforms.CSM_cascades).toBeDefined();
    // A material first drawn later is prepared just before it is drawn
    const late = new THREE.MeshStandardMaterial();
    late.onBeforeRender();
    expect(late.defines.USE_CSM).toBe(1);

    c.setEnabled(false);
    expect(c.enabled).toBe(false);
    expect(sun.visible).toBe(true);
    expect(scene.children.filter((o) => o.name === 'csm-sun')).toHaveLength(0);
    expect(weathered.onBeforeCompile).toBe(own);
    expect(weathered.defines.USE_CSM).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(plain, 'onBeforeCompile')).toBe(false);
    expect(late.defines.USE_CSM).toBeUndefined();
    // The prototype hook is gone: new materials are left alone
    const after = new THREE.MeshStandardMaterial();
    after.onBeforeRender();
    expect(after.defines?.USE_CSM).toBeUndefined();
  });
});

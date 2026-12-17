import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { SkyManager } from './SkyManager.js';

/**
 * The daylight sky photo: its sun is turned to where the scene's sunlight comes from (so shadows
 * fall the right way under it), and the haze over the far land takes its horizon colour.
 */
describe('sky photo', () => {
  /** A small equirectangular "photo": a blue sky, a sun at u (0…1), a grey horizon band. */
  const photo = (u, w = 64, h = 32) => {
    const data = new Float32Array(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const horizon = Math.abs(y - h / 2) <= 1;
        data.set(horizon ? [0.4, 0.45, 0.55, 1] : [0.2, 0.3, 0.6, 1], i);
      }
    }
    // The sun: a small bright disc (a few pixels, as in a real photo)
    for (const dy of [0, 1]) for (const dx of [0, 1]) data.set([500, 480, 450, 1], ((6 + dy) * w + Math.floor(u * w) + dx) * 4);
    const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.FloatType);
    return t;
  };

  it('turns the photo so its sun stands at the scene sun’s bearing', () => {
    for (const sunDir of [new THREE.Vector3(190, 800, 460).normalize(), new THREE.Vector3(-1, 1, 0.2).normalize()]) {
      const sky = { sunDir, horizon: new THREE.Color() };
      const u = 0.3;
      SkyManager.prototype._readPhoto.call(sky, photo(u));
      // Where three.js samples the turned photo in the sun's direction: azimuth − turn
      const az = Math.atan2(sunDir.z, sunDir.x) + sky.turn;
      const uAt = (((az / (Math.PI * 2) + 0.5) % 1) + 1) % 1;
      expect(Math.abs(uAt - (Math.floor(u * 64) + 0.5) / 64)).toBeLessThan(2 / 64);
    }
  });

  it('takes the haze colour from the photo’s horizon', () => {
    const sky = { sunDir: new THREE.Vector3(0, 1, 1).normalize(), horizon: new THREE.Color() };
    SkyManager.prototype._readPhoto.call(sky, photo(0.5));
    // Mostly the grey horizon band, a little of the sky either side; never the sun
    expect(sky.horizon.r).toBeGreaterThan(0.2);
    expect(sky.horizon.r).toBeLessThan(0.5);
    expect(sky.horizon.b).toBeGreaterThan(sky.horizon.r);
  });
});

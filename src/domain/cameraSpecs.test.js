import { describe, expect, it } from 'vitest';
import {
  CAMERA_SPECS,
  computeFovFromOptics,
  computePixelDensity,
  getCameraOpticalProfile,
  MISSING_SPEC,
} from './cameraSpecs.js';

describe('cameraSpecs domain', () => {
  it('computes optical FOV from sensor size and focal length', () => {
    const fov = computeFovFromOptics(5.37, 3.02, 6.0);
    expect(fov.hfovDeg).toBeCloseTo(48.2, 1);
    expect(fov.vfovDeg).toBeGreaterThan(25);
    expect(fov.dfovDeg).toBeGreaterThan(fov.hfovDeg);
  });

  it('distinguishes all 4 LOA camera categories and marks missing OEM datasheet fields explicitly', () => {
    expect(Object.keys(CAMERA_SPECS)).toEqual(['B', 'D', 'P', 'UHD4K']);
    expect(CAMERA_SPECS.B.manufacturer.value).toBeNull();
    expect(CAMERA_SPECS.B.manufacturer.basis).toMatch(/MISSING/);
    expect(MISSING_SPEC).toMatch(/OEM/);
    expect(CAMERA_SPECS.UHD4K.schAItem).toBe('31');
    expect(CAMERA_SPECS.UHD4K.resolution.value).toContain('3840 × 2160');

    const profile = getCameraOpticalProfile('B', 'PF1');
    expect(profile.rangeM).toBe(34);
    expect(computePixelDensity(1920, profile.instantHfovDeg, 20)).toBeGreaterThan(50);
  });
});

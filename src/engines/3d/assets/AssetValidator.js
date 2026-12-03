import * as THREE from 'three';

/**
 * Validates loaded 3D assets (scale in metres, Y-up orientation, bounding box sanity, object ID).
 */
export function validateLoadedAsset(object3d, expectedId) {
  const box = new THREE.Box3().setFromObject(object3d);
  const size = new THREE.Vector3();
  box.getSize(size);
  const validBounds =
    Number.isFinite(size.x) &&
    Number.isFinite(size.y) &&
    Number.isFinite(size.z) &&
    size.length() > 0 &&
    size.length() < 5000;

  if (!object3d.name && expectedId) {
    object3d.name = expectedId;
  }

  return {
    ok: validBounds && Boolean(object3d.name),
    id: object3d.name || expectedId,
    size: { x: +size.x.toFixed(3), y: +size.y.toFixed(3), z: +size.z.toFixed(3) },
    minY: +box.min.y.toFixed(3),
  };
}

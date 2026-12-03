import * as THREE from 'three';
import { EYE } from '../builders/helpers3d.js';

/**
 * 360° Street-View mode: eye height 1.7 m, drag to look around, double-click ground to walk there.
 */
export class PanoramaMode {
  /**
   * @param {THREE.PerspectiveCamera} camera
   * @param {import('../core/CameraManager.js').CameraManager} cameraManager
   * @param {(active: boolean) => void} onChange
   */
  constructor(camera, cameraManager, onChange) {
    this.camera = camera;
    this.cameraManager = cameraManager;
    this.onChange = onChange;
    this.active = false;
    this.position = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;
    this.savedFov = 40;
  }

  enter(x, z, groundH = 0) {
    const look = new THREE.Vector3();
    this.camera.getWorldDirection(look);
    if (!this.active) {
      this.savedFov = this.camera.fov;
    }
    this.active = true;
    this.position.set(x, groundH + EYE, z);
    this.yaw = Math.atan2(-look.x, -look.z);
    this.pitch = 0;
    this.cameraManager.controls.enabled = false;
    this.camera.fov = 70;
    this.camera.updateProjectionMatrix();
    this.onChange(true);
  }

  exit() {
    if (!this.active) return;
    this.active = false;
    this.camera.fov = this.savedFov;
    this.camera.updateProjectionMatrix();
    const d = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const tgt = this.position.clone().addScaledVector(d, 30);
    tgt.y = 0;
    const pos = this.position.clone().addScaledVector(d, -40);
    pos.y = this.position.y + 35;
    this.cameraManager.controls.enabled = true;
    this.cameraManager.controls.setLookAt(pos.x, pos.y, pos.z, tgt.x, tgt.y, tgt.z, false);
    this.onChange(false);
  }

  /** @param {number} dYaw @param {number} dPitch */
  lookDelta(dYaw, dPitch) {
    this.yaw += dYaw;
    this.pitch = Math.max(-1.2, Math.min(1.2, this.pitch + dPitch));
  }

  /** @param {THREE.Vector3} delta */
  moveDelta(delta) {
    this.position.add(delta);
  }

  /** @param {number} factor */
  zoom(factor) {
    this.camera.fov = Math.max(20, Math.min(90, this.camera.fov * factor));
    this.camera.updateProjectionMatrix();
  }

  apply() {
    if (!this.active) return;
    this.camera.position.copy(this.position);
    const dir = new THREE.Vector3(
      -Math.sin(this.yaw) * Math.cos(this.pitch),
      Math.sin(this.pitch),
      -Math.cos(this.yaw) * Math.cos(this.pitch)
    );
    this.camera.lookAt(this.position.clone().add(dir));
  }
}

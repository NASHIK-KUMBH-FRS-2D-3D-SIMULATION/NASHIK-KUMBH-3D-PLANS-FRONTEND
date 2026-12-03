import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutlinePass } from 'three/addons/postprocessing/OutlinePass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';

/**
 * Optional toggleable post-processing pipeline (RenderPass + OutlinePass on selected object + OutputPass).
 */
export class PostProcessing {
  /**
   * @param {THREE.WebGLRenderer} renderer
   * @param {THREE.Scene} scene
   * @param {THREE.Camera} camera
   */
  constructor(renderer, scene, camera) {
    this.renderer = renderer;
    this.enabled = false;
    this.composer = new EffectComposer(renderer);
    this.renderPass = new RenderPass(scene, camera);
    this.outlinePass = new OutlinePass(new THREE.Vector2(1, 1), scene, camera);
    this.outlinePass.edgeStrength = 2.6;
    this.outlinePass.edgeGlow = 0.25;
    this.outlinePass.visibleEdgeColor.set('#38bdf8');
    this.outputPass = new OutputPass();

    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.outlinePass);
    this.composer.addPass(this.outputPass);
  }

  /** @param {boolean} enabled */
  setEnabled(enabled) {
    this.enabled = enabled;
  }

  /** @param {THREE.Object3D[]} objects */
  setSelectedObjects(objects) {
    this.outlinePass.selectedObjects = objects;
  }

  /** @param {number} w @param {number} h */
  resize(w, h) {
    this.composer.setSize(w, h);
    this.outlinePass.resolution.set(w, h);
  }

  render() {
    this.composer.render();
  }

  dispose() {
    this.composer.dispose();
  }
}

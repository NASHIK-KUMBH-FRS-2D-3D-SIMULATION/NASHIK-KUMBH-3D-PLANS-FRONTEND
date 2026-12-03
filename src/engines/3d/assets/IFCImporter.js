import * as FRAGS from '@thatopen/fragments';

/**
 * Imports an IFC file via `@thatopen/fragments` (with local `/wasm/` web-ifc and local fragments worker)
 * and mounts the resulting BIM fragment object directly into our single Three.js scene.
 */
export class IFCImporter {
  /**
   * @param {import('three').Scene} scene
   * @param {import('three').Camera} camera
   * @param {import('three').Group} bimGroup
   */
  constructor(scene, camera, bimGroup) {
    this.scene = scene;
    this.camera = camera;
    this.bimGroup = bimGroup;
    this.fragments = null;
    this.importer = null;
  }

  async init() {
    if (this.fragments) return;
    this.importer = new FRAGS.IfcImporter();
    this.importer.wasm = {
      path: '/wasm/',
      absolute: true,
    };
    this.fragments = new FRAGS.FragmentsModels('/wasm/fragments/worker.min.mjs');
  }

  /**
   * Convert an IFC ArrayBuffer/Uint8Array into Fragments and attach into `this.bimGroup`.
   * @param {ArrayBuffer | Uint8Array} ifcBytes
   * @param {string} [modelId]
   */
  async loadBuffer(ifcBytes, modelId = `ifc-${Date.now()}`) {
    await this.init();
    const bytes = ifcBytes instanceof Uint8Array ? ifcBytes : new Uint8Array(ifcBytes);
    const fragBytes = await this.importer.process({ bytes });
    const model = await this.fragments.load(fragBytes, { modelId });
    model.useCamera(this.camera);
    this.bimGroup.add(model.object);
    await this.fragments.update(true);
    return model;
  }

  update() {
    this.fragments?.update();
  }

  dispose() {
    if (this.fragments) {
      this.fragments.dispose();
      this.fragments = null;
    }
    this.importer = null;
  }
}

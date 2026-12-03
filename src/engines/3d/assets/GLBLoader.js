import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { getAssetEntry } from './AssetRegistry.js';
import { validateLoadedAsset } from './AssetValidator.js';

/**
 * Offline-ready GLB loader configured with Meshopt, KTX2/Basis (`/wasm/basis/`),
 * and Draco (`/wasm/draco/`), falling back cleanly to procedural geometry when a model is absent.
 */
export class GLBLoader {
  /** @param {import('three').WebGLRenderer} renderer */
  constructor(renderer) {
    this.loader = new GLTFLoader();
    this.loader.setMeshoptDecoder(MeshoptDecoder);

    this.ktx2Loader = new KTX2Loader();
    this.ktx2Loader.setTranscoderPath('/wasm/basis/');
    if (renderer) {
      this.ktx2Loader.detectSupport(renderer);
    }
    this.loader.setKTX2Loader(this.ktx2Loader);

    this.dracoLoader = new DRACOLoader();
    this.dracoLoader.setDecoderPath('/wasm/draco/');
    this.loader.setDRACOLoader(this.dracoLoader);
  }

  /**
   * Load a registered GLB asset; returns `null` if unavailable so caller uses procedural fallback.
   * @param {string} assetId
   */
  async loadRegistered(assetId) {
    const entry = getAssetEntry(assetId);
    if (!entry) return null;
    try {
      const gltf = await this.loader.loadAsync(entry.url);
      gltf.scene.scale.setScalar(entry.scale);
      gltf.scene.position.set(...entry.pivot);
      const report = validateLoadedAsset(gltf.scene, entry.id);
      if (!report.ok) return null;
      return { scene: gltf.scene, entry, report };
    } catch {
      return null;
    }
  }

  dispose() {
    this.ktx2Loader.dispose();
    this.dracoLoader.dispose();
  }
}

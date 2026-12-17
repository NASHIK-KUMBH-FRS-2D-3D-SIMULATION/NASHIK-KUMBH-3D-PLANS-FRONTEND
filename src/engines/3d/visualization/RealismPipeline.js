import * as THREE from 'three';
import {
  BloomEffect,
  BrightnessContrastEffect,
  Effect,
  EffectAttribute,
  EffectComposer,
  EffectPass,
  HueSaturationEffect,
  RenderPass,
  SMAAEffect,
  SMAAPreset,
  ToneMappingEffect,
  ToneMappingMode,
} from 'postprocessing';
import { N8AOPostPass } from 'n8ao';

/**
 * Keeps a plain background its exact colour (navy at night) after tone mapping and grading, so only
 * the station itself is graded. By day the open sky shows instead and is left as it is.
 */
class BackdropEffect extends Effect {
  constructor() {
    super(
      'BackdropEffect',
      /* glsl */ `
        uniform vec3 backdrop;
        uniform float plain;
        void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
          outputColor = plain > 0.5 && depth >= 0.99999 ? vec4(backdrop, inputColor.a) : inputColor;
        }
      `,
      {
        attributes: EffectAttribute.DEPTH,
        uniforms: new Map([
          ['backdrop', new THREE.Uniform(new THREE.Color(1, 1, 1))],
          ['plain', new THREE.Uniform(1)],
        ]),
      }
    );
  }
}

/**
 * The "Realistic" look (in the spirit of NVIDIA Omniverse digital-twin renders), drawn after the
 * scene: soft ambient occlusion where surfaces meet (people on the floor, columns, sleepers in the
 * ballast, roof under-structure), a gentle bloom on the brightest highlights, Khronos PBR Neutral
 * tone mapping with a light contrast / colour grade, and SMAA edge smoothing. The scene, its
 * materials and its layout are untouched; the background is the sky by day, plain navy at night.
 */
export class RealismPipeline {
  /**
   * @param {THREE.WebGLRenderer} renderer
   * @param {THREE.Scene} scene
   * @param {THREE.Camera} camera
   */
  constructor(renderer, scene, camera) {
    this.scene = scene;
    this.camera = camera;
    // Stencil kept: the coverage layer tints each pixel once per camera type with stencil bits
    this.composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, stencilBuffer: true, depthBuffer: true });
    const render = new RenderPass(scene, camera);
    render.clearPass.setClearFlags(true, true, true);
    this.composer.addPass(render);

    this.ao = new N8AOPostPass(scene, camera, 1, 1);
    this.ao.setQualityMode('Medium');
    Object.assign(this.ao.configuration, {
      aoRadius: 1.6,
      distanceFalloff: 1.2,
      intensity: 2.4,
      color: new THREE.Color(0x0b0f14),
      halfRes: true,
      gammaCorrection: false,
    });
    this.composer.addPass(this.ao);

    this.backdrop = new BackdropEffect();
    this.composer.addPass(
      new EffectPass(
        camera,
        // Only true highlights (sun glints on rails, roof sheets, lit signs) bloom, never the white
        new BloomEffect({ intensity: 0.32, luminanceThreshold: 1.0, luminanceSmoothing: 0.12, mipmapBlur: true, radius: 0.55 }),
        new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
        new BrightnessContrastEffect({ brightness: 0.0, contrast: 0.07 }),
        new HueSaturationEffect({ saturation: 0.03 }),
        this.backdrop
      )
    );
    this.composer.addPass(new EffectPass(camera, new SMAAEffect({ preset: SMAAPreset.HIGH })));
  }

  /** @param {number | null} hex plain background colour (night), or null where the sky shows (day) */
  setBackdrop(hex) {
    this.backdrop.uniforms.get('plain').value = hex == null ? 0 : 1;
    if (hex != null) this.backdrop.uniforms.get('backdrop').value.setHex(hex).convertSRGBToLinear();
  }

  /**
   * Ambient occlusion reach follows the viewing scale: tight contact shading at eye level, broader
   * shading of whole structures from the air.
   * @param {number} viewDist camera distance to what it looks at (m)
   */
  update(viewDist) {
    const r = THREE.MathUtils.clamp(viewDist * 0.05, 0.9, 14);
    this.ao.configuration.aoRadius = r;
    this.ao.configuration.distanceFalloff = r * 0.6;
  }

  /** @param {number} w @param {number} h CSS pixels */
  setSize(w, h) {
    this.composer.setSize(w, h, false);
  }

  /** @param {number} dt seconds */
  render(dt) {
    this.composer.render(dt);
  }

  dispose() {
    this.composer.dispose();
  }
}

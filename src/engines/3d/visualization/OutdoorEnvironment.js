import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

/**
 * Outdoor setting for the "Realistic" look by day: a real sky (three.js Sky shader, late-morning
 * light), hazy exponential distance fog in the horizon's colour, dry central-India ground around
 * the station, and image-based light made from that same sky. Without it (Basic look, or the dark
 * night theme) the station stands on the plain studio background as before: `setEnabled(false)`
 * puts back exactly what was there.
 */

/** Sun height for the outdoor look: late morning. */
export const SUN_ELEVATION_DEG = 45;
/**
 * Sun's compass bearing: south-east, where the late-morning sun stands at Nashik (20° N). Shadows
 * then fall north-west, towards the station-building side the views look from, so they show.
 */
export const SUN_BEARING_DEG = 140;

/** Sky shader settings: clear, slightly hazy late-morning sky. */
const SKY = Object.freeze({
  turbidity: 2.5,
  rayleigh: 1.5,
  mieCoefficient: 0.004,
  mieDirectionalG: 0.78,
  cloudCoverage: 0.28,
  cloudDensity: 0.35,
});

/**
 * Sky brightness: the Sky shader is made for a tone-mapping exposure of about 0.5; the outdoor
 * look runs AgX at 1.0, so the sky is scaled here instead (otherwise it renders almost white).
 */
const SKY_EXPOSURE = 0.5;
/** Ground bounce seen in reflections and image light from below (linear): sunlit dry earth. */
const BOUNCE = Object.freeze({ r: 0.16, g: 0.12, b: 0.085 });
/** Distance haze: about 4 % at 1 km, 15 % at 2 km, 77 % at 6 km, so long track ends fade into the horizon. */
const FOG_DENSITY = 0.0002;
/** Haze colour until the sky's own horizon colour has been measured (linear). */
const HORIZON = 0xb8c8d8;
/** Ground beyond the paved station: dry earth with patches of dry grass (texture brightness, linear). */
const EARTH_TINT = 0.62;

/**
 * Direction towards the sun for the outdoor look, in the model's frame (plan north = Manmad = −X,
 * east = PF-4 side = −Z): bearing `SUN_BEARING_DEG`, height `SUN_ELEVATION_DEG`.
 */
export function outdoorSunDir() {
  const b = THREE.MathUtils.degToRad(SUN_BEARING_DEG);
  const e = THREE.MathUtils.degToRad(SUN_ELEVATION_DEG);
  // north (−X) · cos(bearing) + east (−Z) · sin(bearing)
  const flat = new THREE.Vector3(-Math.cos(b), 0, -Math.sin(b));
  return new THREE.Vector3(flat.x * Math.cos(e), Math.sin(e), flat.z * Math.cos(e)).normalize();
}

/**
 * Seamless dry-earth colour texture: soft patches of lighter soil, darker earth and dry grass.
 * Value noise on a wrapping lattice, so the tile repeats without seams.
 * @param {number} size
 */
function earthCanvas(size = 512) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  if (!g) return c;
  // Deterministic random numbers (same ground on every load)
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const layer = (cells) => {
    const v = Array.from({ length: cells * cells }, rnd);
    const at = (i, j) => v[((j + cells) % cells) * cells + ((i + cells) % cells)];
    const s = (t) => t * t * (3 - 2 * t);
    return (x, y) => {
      const fx = (x / size) * cells;
      const fy = (y / size) * cells;
      const i = Math.floor(fx);
      const j = Math.floor(fy);
      const tx = s(fx - i);
      const ty = s(fy - j);
      const a = at(i, j) + (at(i + 1, j) - at(i, j)) * tx;
      const b = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * tx;
      return a + (b - a) * ty;
    };
  };
  const big = layer(4);
  const mid = layer(11);
  const fine = layer(48);
  const img = g.createImageData(size, size);
  // Ochre soil, darker brown earth and dry olive grass, as around Nashik (warm enough to keep its
  // colour through AgX tone mapping, which greys out weak colours)
  const soil = [182, 136, 92];
  const dark = [118, 86, 60];
  const grass = [138, 132, 70];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = big(x, y) * 0.55 + mid(x, y) * 0.3 + fine(x, y) * 0.15;
      const gr = Math.max(0, Math.min(1, (mid(x + 97, y + 31) - 0.52) * 3.2));
      const k = Math.max(0, Math.min(1, (n - 0.3) * 1.8));
      const o = (y * size + x) * 4;
      for (let ch = 0; ch < 3; ch++) {
        const base = dark[ch] + (soil[ch] - dark[ch]) * k;
        img.data[o + ch] = base + (grass[ch] - base) * gr * 0.7 + (fine(x * 3, y * 3) - 0.5) * 10;
      }
      img.data[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

/**
 * A Sky with the outdoor settings and an exposure control (uniform `skyExposure`).
 * @param {THREE.Vector3} sunDir
 * @param {number} scale
 * @param {boolean} [clouds]
 */
function makeSky(sunDir, scale, clouds = true) {
  const sky = new Sky();
  sky.scale.setScalar(scale);
  const u = sky.material.uniforms;
  for (const [k, v] of Object.entries(SKY)) if (u[k]) u[k].value = v;
  if (!clouds && u.cloudCoverage) u.cloudCoverage.value = 0;
  u.sunPosition.value.copy(sunDir);
  u.skyExposure = { value: SKY_EXPOSURE };
  sky.material.fragmentShader = sky.material.fragmentShader
    .replace('void main() {', 'uniform float skyExposure;\nvoid main() {')
    .replace('gl_FragColor = vec4( texColor, 1.0 );', 'gl_FragColor = vec4( texColor * skyExposure, 1.0 );');
  return sky;
}

export class OutdoorEnvironment {
  /**
   * @param {{
   *   scene: THREE.Scene,
   *   renderer: THREE.WebGLRenderer,
   *   camera: THREE.Camera,
   *   sunDir: THREE.Vector3,
   *   ground: THREE.Mesh,
   *   shade: THREE.Mesh,
   * }} deps sunDir: normalised direction towards the sun; ground: the endless ground plane;
   *   shade: the shadow-catcher plane the studio look draws shadows on
   */
  constructor({ scene, renderer, camera, sunDir, ground, shade }) {
    this.scene = scene;
    this.renderer = renderer;
    this.camera = camera;
    this.ground = ground;
    this.shade = shade;
    this.sunDir = sunDir.clone().normalize();
    this.enabled = false;
    /** What the studio look had, put back on `setEnabled(false)`. */
    this.saved = null;

    // Visible sky: a box that follows the camera, drawn behind everything (no depth written)
    this.sky = makeSky(this.sunDir, 8000);
    this.sky.name = 'outdoor-sky';
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -1;

    this.fog = new THREE.FogExp2(HORIZON, FOG_DENSITY);
    this.horizonMeasured = false;

    // Ground: matte earth, lit by the sun and receiving its shadows
    const tex = typeof document === 'undefined' ? null : new THREE.CanvasTexture(earthCanvas());
    if (tex) {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      // One tile per 300 m: patches big enough to read from the air without visible repeats nearby
      tex.repeat.set(20000 / 300, 20000 / 300);
      tex.anisotropy = 8;
    }
    this.earthTex = tex;
    this.earthMat = new THREE.MeshStandardMaterial({ color: new THREE.Color().setScalar(EARTH_TINT), map: tex, roughness: 0.92, metalness: 0, envMapIntensity: 0.6 });
    this.earthMat.name = 'outdoor-earth';

    /** Image-based light from the same sky (made on first use). @type {THREE.WebGLRenderTarget | null} */
    this.envRT = null;
  }

  /** Environment map made from the sky (PMREM), for reflections on roofs, rails and glass. */
  _skyEnvironment() {
    if (this.envRT) return this.envRT.texture;
    const envScene = new THREE.Scene();
    // Reflections without clouds: an even sky reads cleaner on roof sheets and glass
    const sky = makeSky(this.sunDir, 1000, false);
    envScene.add(sky);
    // Lower half: sunlit earth, not sky. Light from below is ground bounce, much darker than the
    // sky, so roof undersides, deck soffits and shade stay shaded instead of glowing.
    const groundDisc = new THREE.Mesh(
      new THREE.CircleGeometry(900, 48),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(BOUNCE.r, BOUNCE.g, BOUNCE.b), side: THREE.DoubleSide })
    );
    groundDisc.rotation.x = -Math.PI / 2;
    groundDisc.position.y = -1;
    envScene.add(groundDisc);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(envScene, 0, 0.1, 2000);
    pmrem.dispose();
    sky.geometry.dispose();
    sky.material.dispose();
    groundDisc.geometry.dispose();
    groundDisc.material.dispose();
    return this.envRT.texture;
  }

  /**
   * Measure the sky's colour just above the horizon (linear, averaged round the compass) and use
   * it for the haze, so the far ground melts into the sky without a seam.
   */
  _measureHorizon() {
    if (this.horizonMeasured) return;
    this.horizonMeasured = true;
    const n = 4;
    const rt = new THREE.WebGLRenderTarget(n, n, { type: THREE.FloatType });
    const scene = new THREE.Scene();
    const sky = makeSky(this.sunDir, 1000);
    if (sky.material.uniforms.cloudCoverage) sky.material.uniforms.cloudCoverage.value = 0;
    scene.add(sky);
    const cam = new THREE.PerspectiveCamera(10, 1, 0.1, 5000);
    const px = new Float32Array(n * n * 4);
    const sum = new THREE.Vector3();
    let count = 0;
    const r = this.renderer;
    const prev = r.getRenderTarget();
    try {
      for (let a = 0; a < 8; a++) {
        const az = (a / 8) * Math.PI * 2;
        cam.position.set(0, 0, 0);
        cam.lookAt(Math.cos(az), Math.tan(THREE.MathUtils.degToRad(1.5)), Math.sin(az));
        r.setRenderTarget(rt);
        r.render(scene, cam);
        r.readRenderTargetPixels(rt, 0, 0, n, n, px);
        for (let i = 0; i < n * n; i++) {
          sum.x += px[i * 4];
          sum.y += px[i * 4 + 1];
          sum.z += px[i * 4 + 2];
          count++;
        }
      }
      if (count && Number.isFinite(sum.x) && sum.x + sum.y + sum.z > 0) this.fog.color.setRGB(sum.x / count, sum.y / count, sum.z / count, THREE.LinearSRGBColorSpace);
    } catch {
      // Reading float pixels unsupported: keep the preset haze colour
    } finally {
      r.setRenderTarget(prev);
      rt.dispose();
      sky.geometry.dispose();
      sky.material.dispose();
    }
  }

  /**
   * Switch the outdoor setting on or off.
   * @param {boolean} on
   * @param {THREE.Texture | null} studioEnv the environment the studio look uses (restored on off)
   */
  setEnabled(on, studioEnv) {
    if (on === this.enabled) return;
    const s = this.scene;
    if (on) {
      this.saved = {
        background: s.background,
        fog: s.fog,
        envIntensity: s.environmentIntensity,
        groundMat: this.ground.material,
        groundShadow: this.ground.receiveShadow,
        shadeVisible: this.shade.visible,
      };
      let env = null;
      try {
        env = this._skyEnvironment();
      } catch {
        // PMREM failed (very old GPU): keep the studio environment
      }
      this._measureHorizon();
      s.background = null;
      s.fog = this.fog;
      if (env) s.environment = env;
      s.add(this.sky);
      this.ground.material = this.earthMat;
      this.ground.receiveShadow = true;
      // The lit ground shows the shadows itself; the studio shadow catcher would double them
      this.shade.visible = false;
    } else if (this.saved) {
      s.remove(this.sky);
      s.background = this.saved.background;
      s.fog = this.saved.fog;
      s.environment = studioEnv ?? s.environment;
      s.environmentIntensity = this.saved.envIntensity;
      this.ground.material = this.saved.groundMat;
      this.ground.receiveShadow = this.saved.groundShadow;
      this.shade.visible = this.saved.shadeVisible;
      this.saved = null;
    }
    this.enabled = on;
  }

  /** Per frame: the sky box stays centred on the camera, so it is never cut by the far plane. */
  update() {
    if (this.enabled) this.sky.position.copy(this.camera.position);
  }

  dispose() {
    this.scene.remove(this.sky);
    this.sky.geometry.dispose();
    this.sky.material.dispose();
    this.earthMat.dispose();
    this.earthTex?.dispose();
    this.envRT?.dispose();
  }
}

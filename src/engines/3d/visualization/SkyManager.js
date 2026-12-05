import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

/** Real daylight sky for image-based light (Poly Haven, CC0), loaded after the scene opens. */
const HDRI_URL = '/hdri/kloofendal_48d_partly_cloudy_puresky_2k.hdr';

/** Daylight palette for a hazy central-India sky (sRGB). */
const SKY = {
  zenith: 0x3576cc,
  horizon: 0xd6e4ef,
  ground: 0xb9a888,
  sun: 0xfff1d6,
};

const vertexShader = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position = p.xyww; // always on the far plane
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 zenith;
  uniform vec3 horizon;
  uniform vec3 groundCol;
  uniform vec3 sunDir;
  uniform vec3 sunCol;
  varying vec3 vDir;

  void main() {
    vec3 d = normalize(vDir);
    float h = d.y;
    vec3 col = mix(horizon, zenith, pow(clamp(h, 0.0, 1.0), 0.5));
    if (h < 0.0) col = mix(horizon, groundCol, clamp(-h * 4.0, 0.0, 1.0));

    // Sun disc and glow
    float s = max(dot(d, sunDir), 0.0);
    col += sunCol * (pow(s, 900.0) * 3.0 + pow(s, 14.0) * 0.16);

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const makeDome = (radius, sunDir) =>
  new THREE.Mesh(
    new THREE.SphereGeometry(radius, 48, 24),
    new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        zenith: { value: new THREE.Color(SKY.zenith) },
        horizon: { value: new THREE.Color(SKY.horizon) },
        groundCol: { value: new THREE.Color(SKY.ground) },
        sunDir: { value: sunDir.clone() },
        sunCol: { value: new THREE.Color(SKY.sun) },
      },
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    })
  );

/** Studio background: the station stands on plain white (dark navy in the dark theme). */
const BACKGROUND = { light: 0xffffff, dark: 0x0f172a };

/**
 * Image-based light from a daylight sky, so materials pick up blue skylight from above and warm
 * ground bounce from below: a drawn sky at once, replaced by a photographed one (HDRI) when it
 * has loaded — real sky gradients and soft cloud light for reflections on rails, glass and roof
 * sheets. The sky itself is not drawn: the background is plain white.
 */
export class SkyManager {
  /**
   * @param {THREE.Scene} scene
   * @param {THREE.WebGLRenderer} renderer
   * @param {THREE.Vector3} sunDir normalised direction towards the sun
   */
  constructor(scene, renderer, sunDir) {
    this.scene = scene;
    const envScene = new THREE.Scene();
    envScene.add(makeDome(100, sunDir));
    const pmrem = new THREE.PMREMGenerator(renderer);
    this.envRT = pmrem.fromScene(envScene, 0);
    pmrem.dispose();
    envScene.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
    this.setTheme(false);
    this.disposed = false;
    if (typeof document !== 'undefined') this._loadHdri(renderer);
  }

  async _loadHdri(renderer) {
    try {
      const hdr = await new HDRLoader().loadAsync(HDRI_URL);
      if (this.disposed) return hdr.dispose();
      hdr.mapping = THREE.EquirectangularReflectionMapping;
      const pmrem = new THREE.PMREMGenerator(renderer);
      const rt = pmrem.fromEquirectangular(hdr);
      pmrem.dispose();
      hdr.dispose();
      const old = this.envRT;
      this.envRT = rt;
      if (this.scene.environment === old.texture) this.scene.environment = rt.texture;
      old.dispose();
    } catch {
      // Offline / missing file: the drawn sky keeps lighting the scene
    }
  }

  get environment() {
    return this.envRT.texture;
  }

  /** @param {boolean} dark */
  setTheme(dark) {
    const c = dark ? BACKGROUND.dark : BACKGROUND.light;
    this.scene.background = new THREE.Color(c);
    this.scene.fog.color.setHex(c);
  }

  dispose() {
    this.disposed = true;
    this.envRT.dispose();
  }
}

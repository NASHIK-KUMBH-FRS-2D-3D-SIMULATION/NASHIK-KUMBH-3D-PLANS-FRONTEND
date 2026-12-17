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

/** Night (dark theme) background: the station stands on plain navy. */
const NIGHT = 0x0f172a;
/** Night haze: the far track ends fade softly into the navy (as before). */
const NIGHT_FOG = [1400, 4200];
/**
 * Day haze over the open land (m): none near the station, the far ground melting into the sky's
 * own horizon colour well before the camera's far plane (9 km), so no ground edge ever shows.
 */
const DAY_FOG = [2200, 8200];
/** Sky photo brightness on screen (the photo's own light stays as it is for the lighting). */
const SKY_INTENSITY = 0.95;

/**
 * Daylight sky. By day (light theme) the station stands outdoors under a real photographed sky
 * (Poly Haven HDRI, CC0): it is the background, turned so its sun stands where the scene's sunlight
 * comes from (shadows fall the right way under it), and the same sky lights the materials
 * (image-based light: blue skylight above, reflections on rails, glass and roof sheets). The haze
 * over the far land takes the photo's horizon colour, so ground and sky meet without a seam.
 * Until the photo has loaded a drawn sky stands in. At night (dark theme) the background is
 * plain navy, as before.
 */
export class SkyManager {
  /**
   * @param {THREE.Scene} scene
   * @param {THREE.WebGLRenderer} renderer
   * @param {THREE.Vector3} sunDir normalised direction towards the sun
   */
  constructor(scene, renderer, sunDir) {
    this.scene = scene;
    this.sunDir = sunDir.clone().normalize();
    const envScene = new THREE.Scene();
    envScene.add(makeDome(100, sunDir));
    const pmrem = new THREE.PMREMGenerator(renderer);
    this.envRT = pmrem.fromScene(envScene, 0);
    pmrem.dispose();
    envScene.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
    /** The sky photo (equirectangular), once loaded. @type {THREE.Texture | null} */
    this.photo = null;
    /** Turn about the vertical (rad) that puts the photo's sun under the scene's sun. */
    this.turn = 0;
    /** Haze colour where land meets sky (linear); the drawn sky's horizon until the photo loads. */
    this.horizon = new THREE.Color(SKY.horizon);
    this.dark = false;
    this.disposed = false;
    this.setTheme(false);
    if (typeof document !== 'undefined') this._loadHdri(renderer);
  }

  async _loadHdri(renderer) {
    try {
      const hdr = await new HDRLoader().loadAsync(HDRI_URL);
      if (this.disposed) return hdr.dispose();
      hdr.mapping = THREE.EquirectangularReflectionMapping;
      this._readPhoto(hdr);
      const pmrem = new THREE.PMREMGenerator(renderer);
      const rt = pmrem.fromEquirectangular(hdr);
      pmrem.dispose();
      const old = this.envRT;
      this.envRT = rt;
      if (this.scene.environment === old.texture) this.scene.environment = rt.texture;
      old.dispose();
      this.photo = hdr;
      this.setTheme(this.dark);
    } catch {
      // Offline / missing file: the drawn sky keeps lighting the scene and stands in by day
    }
  }

  /**
   * Find the photo's sun (its brightest point) and horizon colour: the turn that puts its sun at
   * the scene sun's compass bearing, and the haze colour (the average just above the horizon).
   * @param {THREE.DataTexture} hdr
   */
  _readPhoto(hdr) {
    const { data, width: w, height: h } = hdr.image;
    if (!data || !w || !h) return;
    const half = hdr.type === THREE.HalfFloatType;
    const px = (i) => (half ? THREE.DataUtils.fromHalfFloat(data[i]) : data[i]);
    const ch = data.length / (w * h);
    let best = -1;
    let bx = 0;
    for (let y = 0; y < h; y += 2) {
      for (let x = 0; x < w; x += 2) {
        const i = (y * w + x) * ch;
        const l = px(i) + px(i + 1) + px(i + 2);
        if (l > best) [best, bx] = [l, x];
      }
    }
    // three.js reads an equirectangular sky at u = atan(z, x) / 2π + 0.5
    const photoAz = ((bx + 0.5) / w - 0.5) * Math.PI * 2;
    const sceneAz = Math.atan2(this.sunDir.z, this.sunDir.x);
    this.turn = photoAz - sceneAz;
    // Horizon: the rows within ~4° of it, all the way round
    const sum = [0, 0, 0];
    let n = 0;
    const band = Math.max(1, Math.round(h / 45));
    for (let y = Math.round(h / 2) - band; y <= Math.round(h / 2) + band; y++) {
      for (let x = 0; x < w; x += 4) {
        const i = (y * w + x) * ch;
        sum[0] += px(i);
        sum[1] += px(i + 1);
        sum[2] += px(i + 2);
        n++;
      }
    }
    if (n && sum.every(Number.isFinite)) this.horizon.setRGB((sum[0] / n) * SKY_INTENSITY, (sum[1] / n) * SKY_INTENSITY, (sum[2] / n) * SKY_INTENSITY, THREE.LinearSRGBColorSpace);
  }

  get environment() {
    return this.envRT.texture;
  }

  /** Whether the open sky is shown (by day). */
  get outdoors() {
    return !this.dark;
  }

  /** @param {boolean} dark */
  setTheme(dark) {
    this.dark = dark;
    const s = this.scene;
    if (dark) {
      s.background = new THREE.Color(NIGHT);
      s.fog.color.setHex(NIGHT);
      [s.fog.near, s.fog.far] = NIGHT_FOG;
      s.backgroundRotation.set(0, 0, 0);
      s.environmentRotation.set(0, 0, 0);
      return;
    }
    // By day: the sky photo (the drawn sky until it has loaded), turned to the scene's sun
    s.background = this.photo ?? this.envRT.texture;
    s.backgroundIntensity = SKY_INTENSITY;
    s.backgroundBlurriness = 0;
    const turn = this.photo ? this.turn : 0;
    s.backgroundRotation.set(0, turn, 0);
    s.environmentRotation.set(0, turn, 0);
    s.fog.color.copy(this.horizon);
    [s.fog.near, s.fog.far] = DAY_FOG;
  }

  dispose() {
    this.disposed = true;
    this.envRT.dispose();
    this.photo?.dispose();
  }
}

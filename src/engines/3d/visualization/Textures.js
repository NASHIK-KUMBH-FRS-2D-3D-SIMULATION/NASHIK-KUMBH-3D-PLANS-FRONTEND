import * as THREE from 'three';

/**
 * Procedural textures for the photoreal pass, drawn once on a canvas, tracked by MaterialManager
 * for disposal, and shared. Concrete, asphalt and corrugated steel keep their clean drawn colours
 * but take surface relief (normal + roughness) from photographed CC0 texture sets in
 * /public/textures/pbr (Poly Haven); railway-yard gravel is photographed outright.
 *
 * Indian Railways references used for colours: LHB coach red with grey roof and window band,
 * WAP-7 locomotive red / cream, blue-grey corrugated platform shelters, concrete PSC sleepers,
 * grey granite ballast.
 */

/** Small deterministic PRNG so textures look the same on every load. */
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * @param {import('./MaterialManager.js').MaterialManager} materials
 */
export function createTextures(materials) {
  const cache = new Map();
  const make = (key, w, h, draw, repeat = [1, 1]) => {
    if (cache.has(key)) return cache.get(key);
    const t = materials.canvasTexture(w, h, draw);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
    cache.set(key, t);
    return t;
  };

  /** Surface relief from a photographed texture set (see MaterialManager.registerPbr). */
  const relief = (t, dir, k, scale, weather = 0, sheets = 0) => materials.registerPbr(t, dir, k, scale, weather, sheets);

  /**
   * A photographed paving / surface photo re-coloured to a clean neutral `base` (sRGB 0–255),
   * keeping its joints and stone-to-stone light and dark.
   */
  const neutral = (base, contrast) => (img) => {
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext('2d', { willReadFrequently: true });
    if (!g) return c;
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height);
    const px = d.data;
    let mean = 0;
    for (let i = 0; i < px.length; i += 4) mean += 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
    mean /= px.length / 4;
    for (let i = 0; i < px.length; i += 4) {
      const l = (0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2] - mean) * contrast;
      px[i] = Math.max(0, Math.min(255, base[0] + l));
      px[i + 1] = Math.max(0, Math.min(255, base[1] + l));
      px[i + 2] = Math.max(0, Math.min(255, base[2] + l));
    }
    g.putImageData(d, 0, 0);
    return c;
  };

  /**
   * A photographed colour map re-coloured to a flat `base` (sRGB 0–255) keeping the photo's own
   * light and dark (wear, stains, chips, streaks) at `contrast`, darkened by the set's ambient
   * occlusion (strength `aoK`, when preloaded), then `draw` on top (e.g. expansion joints). Used
   * so the station keeps its own colours (platform grey, Indian Railways maroon) while the
   * surface reads as real weathered concrete or painted steel.
   */
  const photo = (base, contrast, aoUrl, aoK, draw) => (img) => {
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext('2d', { willReadFrequently: true });
    if (!g) return c;
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height);
    const px = d.data;
    let ao = null;
    const aoImg = aoUrl ? materials.loadedImage(aoUrl) : null;
    if (aoImg) {
      const a = document.createElement('canvas');
      a.width = c.width;
      a.height = c.height;
      const ag = a.getContext('2d', { willReadFrequently: true });
      if (ag) {
        ag.drawImage(aoImg, 0, 0, c.width, c.height);
        ao = ag.getImageData(0, 0, c.width, c.height).data;
      }
    }
    let mean = 0;
    for (let i = 0; i < px.length; i += 4) mean += 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
    mean /= px.length / 4;
    for (let i = 0; i < px.length; i += 4) {
      const l = (0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2] - mean) * contrast;
      const k = ao ? 1 - aoK * (1 - ao[i] / 255) : 1;
      px[i] = Math.max(0, Math.min(255, (base[0] + l) * k));
      px[i + 1] = Math.max(0, Math.min(255, (base[1] + l) * k));
      px[i + 2] = Math.max(0, Math.min(255, (base[2] + l) * k));
    }
    g.putImageData(d, 0, 0);
    draw?.(g, c.width, c.height);
    return c;
  };
  const PBR = (set, map) => `/textures/pbr/${set}/${map}.jpg`;

  /** Speckle noise helper. */
  const speckle = (g, w, h, n, colors, rMin, rMax, seed) => {
    const r = rng(seed);
    for (let i = 0; i < n; i++) {
      g.fillStyle = colors[Math.floor(r() * colors.length)];
      const rad = rMin + r() * (rMax - rMin);
      g.beginPath();
      g.ellipse(r() * w, r() * h, rad, rad * (0.6 + r() * 0.5), r() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
  };

  return {
    /** Grey granite ballast stones (crushed angular aggregate). */
    ballast: () =>
      make('ballast', 512, 512, (g, w, h) => {
        g.fillStyle = '#5e5b56';
        g.fillRect(0, 0, w, h);
        const r = rng(7);
        const cols = ['#7a7670', '#8c8881', '#9e9990', '#696560', '#b0aba2', '#4c4945', '#827b72', '#a8a298'];
        for (let i = 0; i < 8500; i++) {
          const cx = r() * w;
          const cy = r() * h;
          const rad = 2.2 + r() * 4.8;
          const sides = 4 + Math.floor(r() * 3);
          const rot = r() * Math.PI * 2;
          // Dark crevice shadow under each stone
          g.fillStyle = 'rgba(28, 26, 24, 0.45)';
          g.beginPath();
          for (let k = 0; k < sides; k++) {
            const a = rot + (k * Math.PI * 2) / sides;
            const rr = rad * (0.7 + r() * 0.45);
            const px = cx + 1 + Math.cos(a) * rr;
            const py = cy + 1.2 + Math.sin(a) * rr;
            if (k === 0) g.moveTo(px, py);
            else g.lineTo(px, py);
          }
          g.closePath();
          g.fill();
          // Angular stone facet
          g.fillStyle = cols[Math.floor(r() * cols.length)];
          g.beginPath();
          for (let k = 0; k < sides; k++) {
            const a = rot + (k * Math.PI * 2) / sides;
            const rr = rad * (0.65 + r() * 0.45);
            const px = cx + Math.cos(a) * rr;
            const py = cy + Math.sin(a) * rr;
            if (k === 0) g.moveTo(px, py);
            else g.lineTo(px, py);
          }
          g.closePath();
          g.fill();
        }
      }),

    /**
     * Platform / pavement concrete with expansion joints every 1 m × 2 m: the photographed worn
     * concrete floor (Poly Haven concrete_floor_worn_001: scuffs, stains, hairline cracks, its
     * ambient occlusion baked in) in the platforms' own light grey; one repeat ≈ 4 m.
     */
    concrete: () => {
      if (!cache.has('concrete')) {
        const set = 'concrete_floor_worn_001';
        const joints = (g, w, h) => {
          g.strokeStyle = 'rgba(90,86,80,0.38)';
          g.lineWidth = 4;
          for (let x = 0; x <= w; x += w / 4) {
            g.beginPath();
            g.moveTo(x, 0);
            g.lineTo(x, h);
            g.stroke();
          }
          for (let y = 0; y <= h; y += h / 2) {
            g.beginPath();
            g.moveTo(0, y);
            g.lineTo(w, y);
            g.stroke();
          }
        };
        const t = materials.imageTexture(PBR(set, 'diff'), photo([201, 198, 192], 1.25, PBR(set, 'ao'), 0.5, joints));
        cache.set('concrete', relief(t, set, 1, 0.55, 0.035));
      }
      return cache.get('concrete');
    },

    /**
     * Weathered cast concrete for copings and pedestals (Poly Haven concrete_wall_008: pores,
     * stains, form-panel joints, ambient occlusion baked in), a near-white detail map so the
     * material keeps its own light grey; one repeat ≈ 3 m.
     */
    castConcrete: () => {
      if (!cache.has('castConcrete')) {
        const set = 'concrete_wall_008';
        const t = materials.imageTexture(PBR(set, 'diff'), photo([238, 238, 238], 1.1, PBR(set, 'ao'), 0.45));
        cache.set('castConcrete', relief(t, set, 1, 0.6));
      }
      return cache.get('castConcrete');
    },

    /**
     * Worn painted steel (Poly Haven rusty_painted_metal: chipped paint, rain streaks, small rust
     * blisters, ambient occlusion baked in) as a near-white detail map, so girders and piers keep
     * their exact Indian Railways maroon and only darken where the paint has weathered; streaks run
     * down the texture's v axis (fit it to run down the member). One repeat ≈ 2 m.
     */
    paintedSteel: () => {
      if (!cache.has('paintedSteel')) {
        const set = 'rusty_painted_metal';
        const t = materials.imageTexture(PBR(set, 'diff'), photo([246, 246, 246], 0.6, PBR(set, 'ao'), 0.35));
        cache.set('paintedSteel', relief(t, set, 1, 0.45));
      }
      return cache.get('paintedSteel');
    },

    /** Road asphalt. */
    asphalt: () =>
      relief(make('asphalt', 256, 256, (g, w, h) => {
        g.fillStyle = '#5b5e63';
        g.fillRect(0, 0, w, h);
        speckle(g, w, h, 3000, ['#4c4f53', '#6a6d72', '#55585c', '#787b80'], 0.5, 1.6, 23);
      }), 'asphalt_02', 2, 0.7, 0.05),

    /** Compacted grey railway-yard gravel (photographed; one repeat ≈ 2 m). */
    gravel: () => {
      if (!cache.has('gravel')) cache.set('gravel', relief(materials.imageTexture('/textures/pbr/gravel_floor_02/diff.jpg'), 'gravel_floor_02', 1, 0.9, 0.05));
      return cache.get('gravel');
    },

    /**
     * Interlocking concrete paving for forecourts and pavements (photographed, re-coloured a clean
     * light grey; one repeat ≈ 1.8 m).
     */
    pavers: () => {
      if (!cache.has('pavers')) {
        const t = materials.imageTexture('/textures/pbr/interlocking_concrete_pavers/diff.jpg', neutral([180, 178, 174], 1.8));
        cache.set('pavers', relief(t, 'interlocking_concrete_pavers', 1, 1.2, 0.035));
      }
      return cache.get('pavers');
    },

    /**
     * Flat RCC roof slab of the station buildings, light grey waterproofing finish with faint
     * patching (relief from weathered plaster; rain-washed patches by large-scale weathering).
     */
    roofSlab: () =>
      relief(make('roofSlab', 256, 256, (g, w, h) => {
        g.fillStyle = '#d6d2ca';
        g.fillRect(0, 0, w, h);
        speckle(g, w, h, 900, ['#cbc6bd', '#dedad3', '#c4bfb6', '#e2ded8'], 0.8, 3.2, 31);
        const r = rng(37);
        g.fillStyle = 'rgba(150,144,134,0.10)';
        for (let i = 0; i < 9; i++) {
          g.beginPath();
          g.ellipse(r() * w, r() * h, 14 + r() * 30, 8 + r() * 18, r() * Math.PI, 0, Math.PI * 2);
          g.fill();
        }
      }), 'white_plaster_rough_02', 3, 0.75, 0.09),

    /** Corrugated steel roof sheet (neutral galvanized ribs running across the width). */
    corrugated: () =>
      relief(make('corrugated', 64, 64, (g, w, h) => {
        const grad = g.createLinearGradient(0, 0, w / 4, 0);
        grad.addColorStop(0, '#a6aeb6');
        grad.addColorStop(0.5, '#eef1f4');
        grad.addColorStop(1, '#a6aeb6');
        g.fillStyle = grad;
        for (let x = 0; x < w; x += w / 4) {
          g.save();
          g.translate(x, 0);
          g.fillRect(0, 0, w / 4, h);
          g.restore();
        }
        // Photographed sheet: 31 ribs per repeat, scaled to these 4
      }), 'corrugated_iron_02', 4 / 31, 0.8, 0.03, 0.06),

    /**
     * Indian Railways blue profiled roof sheet, in its own colour (the material stays white so the
     * blue is not dulled): per rib a lit crest, the blue face and a shaded trough, with faint
     * sheet laps. Ribs run down the slope; one texture repeat ≈ 0.9 m across.
     */
    blueSheet: () =>
      relief(make('blueSheet', 64, 64, (g, w, h) => {
        const rib = w / 4;
        for (let x = 0; x < w; x += rib) {
          const gr = g.createLinearGradient(x, 0, x + rib, 0);
          // Painted-steel blue, a little muted from pure sign blue as sheets weather in the sun
          gr.addColorStop(0, '#22609f');
          gr.addColorStop(0.14, '#3180c6');
          gr.addColorStop(0.42, '#3e8fd2');
          gr.addColorStop(0.5, '#a3c8e6');
          gr.addColorStop(0.58, '#3d8cd0');
          gr.addColorStop(0.86, '#307bc0');
          gr.addColorStop(1, '#22609f');
          g.fillStyle = gr;
          g.fillRect(x, 0, rib, h);
        }
        g.fillStyle = 'rgba(16,52,96,0.16)';
        g.fillRect(0, h - 2, w, 2);
        // Photographed trapezoidal sheet: 9 ribs per 2 m repeat, scaled to these 4
      }), 'box_profile_metal_sheet', 4 / 9, 0.7, 0.08, 0.09),

    /**
     * Sawtooth eave valance used on Indian platform shelters: a painted band with a row of
     * downward teeth, on a transparent background (alpha-tested). One tooth per texture repeat.
     */
    valance: () =>
      make('valance', 64, 64, (g, w, h) => {
        g.clearRect(0, 0, w, h);
        g.fillStyle = '#f4f4f1';
        g.fillRect(0, 0, w, h * 0.4);
        g.beginPath();
        g.moveTo(0, h * 0.4);
        g.lineTo(w / 2, h);
        g.lineTo(w, h * 0.4);
        g.closePath();
        g.fill();
        g.fillStyle = 'rgba(0,0,0,0.12)';
        g.fillRect(0, h * 0.36, w, 2);
      }),

    /**
     * Plastered facade with framed windows (white-washed, as on Indian station buildings), with the
     * surface relief of weathered plaster (Poly Haven plastered_wall_02: trowel marks, pores, hairline
     * cracks) at ≈ 2.25 m a repeat both ways (one facade repeat is 9 m × 3.6 m), and light grime.
     */
    /**
     * Nasik Road station building, as in Street View: pale mint-white plaster, small dark windows in
     * grey-green frames with a sill, an AC unit under some, rain staining from the parapet and
     * splash dirt at the foot.
     */
    facadeNk: () =>
      relief(make('facade-nk', 256, 128, (g, w, h) => {
        g.fillStyle = '#e3ece2';
        g.fillRect(0, 0, w, h);
        speckle(g, w, h, 500, ['#dbe5da', '#eef3ed', '#d5dfd4'], 1, 3, 43);
        for (let i = 0; i < 3; i++) {
          const x = 28 + i * 85;
          g.fillStyle = '#8f9a92';
          g.fillRect(x - 3, 38, 34, 46);
          g.fillStyle = '#2a3236';
          g.fillRect(x, 41, 28, 40);
          g.fillStyle = 'rgba(255,255,255,0.16)';
          g.fillRect(x + 2, 43, 10, 36);
          g.fillStyle = '#8f9a92';
          g.fillRect(x + 13, 41, 2, 40);
          g.fillStyle = '#f1f5f0';
          g.fillRect(x - 6, 84, 40, 4);
          if (i % 2 === 1) {
            // Split AC outdoor unit under the window
            g.fillStyle = '#d9dcdc';
            g.fillRect(x + 2, 92, 26, 16);
            g.strokeStyle = '#9aa0a2';
            g.lineWidth = 1;
            g.beginPath();
            g.arc(x + 11, 100, 5, 0, Math.PI * 2);
            g.stroke();
          }
        }
        for (let k = 0; k < 14; k++) {
          const x = (k * 37) % w;
          const st = g.createLinearGradient(0, 0, 0, 40);
          st.addColorStop(0, 'rgba(90,98,90,0.18)');
          st.addColorStop(1, 'rgba(90,98,90,0)');
          g.fillStyle = st;
          g.fillRect(x, 0, 4, 40);
        }
        const dirt = g.createLinearGradient(0, h * 0.8, 0, h);
        dirt.addColorStop(0, 'rgba(110,100,85,0)');
        dirt.addColorStop(1, 'rgba(110,100,85,0.3)');
        g.fillStyle = dirt;
        g.fillRect(0, 0, w, h);
      }), 'plastered_wall_02', [4, 1.6], 0.9, 0.07),

    facade: () =>
      relief(make('facade', 256, 128, (g, w, h) => {
        g.fillStyle = '#f2eee6';
        g.fillRect(0, 0, w, h);
        speckle(g, w, h, 500, ['#ebe6dc', '#f7f4ee', '#e5dfd3'], 1, 3, 41);
        for (let i = 0; i < 4; i++) {
          const x = 14 + i * 62;
          g.fillStyle = '#d9d3c7';
          g.fillRect(x - 3, 34, 42, 52);
          g.fillStyle = '#5c7a98';
          g.fillRect(x, 37, 36, 46);
          g.fillStyle = 'rgba(255,255,255,0.28)';
          g.fillRect(x, 37, 36, 14);
          g.fillStyle = '#e8e2d6';
          g.fillRect(x + 17, 37, 2, 46);
          g.fillRect(x - 5, 86, 46, 4);
        }
        const dirt = g.createLinearGradient(0, h * 0.75, 0, h);
        dirt.addColorStop(0, 'rgba(120,105,85,0)');
        dirt.addColorStop(1, 'rgba(120,105,85,0.25)');
        g.fillStyle = dirt;
        g.fillRect(0, 0, w, h);
      }), 'plastered_wall_02', [4, 1.6], 0.9, 0.07),

    /**
     * Indian Railways coach side (one texture spans a whole coach side, 23.5 m × 2.8 m; doors near
     * both ends as on LHB stock). Type sets the windows: sealed AC windows, barred sleeper /
     * general windows, a power car's louvres, a pantry car's vents, a MEMU car's wide windows.
     * @param {'red' | 'blue' | 'white'} livery
     * @param {'ac' | 'ac2' | 'chair' | 'seater' | 'sleeper' | 'general' | 'slrd' | 'power' | 'pantry' | 'memu' | 'parcel'} type
     */
    coachSide: (livery = 'red', type = 'ac') =>
      make(`coach-${livery}-${type}`, 2048, 256, (g, w, h) => {
        // One texture spans a coach side: 23.54 m × 2.8 m (body 1.10–3.90 m above rail), ≈ 87 px/m.
        // Indian Railways LHB livery: red body with a light grey window band (Mail / Express,
        // red-grey); MEMU: white with a violet band. Windows by type as on LHB stock.
        const PX = w / 23.54;
        const Y = (m) => Math.round((3.9 - m) * (h / 2.8)); // height above rail (m) → texture row
        const memu = livery === 'white';
        const body = memu ? '#eef1f4' : livery === 'blue' ? '#1f4fa3' : '#a3241d';
        const bandC = memu ? '#6d28d9' : livery === 'blue' ? '#cfd6de' : '#b9bec4';
        const glass = '#10151c';
        g.fillStyle = body;
        g.fillRect(0, 0, w, h);
        // Window band, with thin dark lines at its edges
        const b0 = Y(2.98);
        const b1 = Y(2.02);
        g.fillStyle = bandC;
        g.fillRect(0, b0, w, b1 - b0);
        g.fillStyle = 'rgba(0,0,0,0.35)';
        g.fillRect(0, b0 - 2, w, 2);
        g.fillRect(0, b1, w, 2);
        // Roof gutter (top) and sole bar edge (bottom); panel seams every ~2.4 m
        g.fillStyle = 'rgba(0,0,0,0.3)';
        g.fillRect(0, 0, w, 5);
        g.fillRect(0, h - 8, w, 8);
        g.fillStyle = 'rgba(0,0,0,0.08)';
        for (let x = 2.6; x < 21; x += 2.4) g.fillRect(Math.round(x * PX), 5, 2, b0 - 7);
        /** A window: dark tinted glass in a black rounded frame, reflection streak, optional bars. */
        const win = (xm, wm, y0m, y1m, opts = {}) => {
          const x = xm * PX;
          const ww = wm * PX;
          const y = Y(y1m);
          const hh = Y(y0m) - y;
          g.fillStyle = '#1d2026';
          g.beginPath();
          g.roundRect(x - 3, y - 3, ww + 6, hh + 6, 7);
          g.fill();
          g.fillStyle = glass;
          g.beginPath();
          g.roundRect(x, y, ww, hh, 5);
          g.fill();
          const sheen = g.createLinearGradient(x, y, x + ww, y + hh);
          sheen.addColorStop(0, 'rgba(255,255,255,0.22)');
          sheen.addColorStop(0.45, 'rgba(255,255,255,0.04)');
          sheen.addColorStop(1, 'rgba(255,255,255,0.12)');
          g.fillStyle = sheen;
          g.fillRect(x + 2, y + 2, ww - 4, hh - 4);
          if (opts.shutter) {
            // Non-AC: steel louvre shutter half raised in the upper part
            g.fillStyle = '#8d949c';
            g.fillRect(x, y, ww, hh * 0.38);
            g.fillStyle = '#6b727a';
            for (let k = 1; k < 4; k++) g.fillRect(x, y + (hh * 0.38 * k) / 4, ww, 1.5);
          }
          if (opts.bars) {
            g.fillStyle = 'rgba(210,214,220,0.9)';
            for (let k = 1; k <= opts.bars; k++) g.fillRect(x, y + (hh * k) / (opts.bars + 1) - 1, ww, 2.5);
          }
          if (opts.emergency) {
            g.strokeStyle = '#e11d48';
            g.lineWidth = 4;
            g.strokeRect(x - 5, y - 5, ww + 10, hh + 10);
          }
        };
        const evenly = (n, wm, from, to, y0m, y1m, opts = {}, emergencyAt = -1) => {
          const step = (to - from - wm) / (n - 1);
          for (let i = 0; i < n; i++) win(from + i * step, wm, y0m, y1m, { ...opts, emergency: i === emergencyAt });
        };
        if (type === 'ac') evenly(11, 1.18, 2.75, 20.8, 2.12, 2.88, {}, 5); // AC 3-tier: sealed, tinted
        else if (type === 'ac2') evenly(9, 1.45, 2.75, 20.8, 2.1, 2.9, {}, 4); // AC 2-tier: fewer, wider bays
        else if (type === 'chair') evenly(14, 1.0, 2.75, 20.8, 2.15, 2.9, {}, 7); // AC chair car: a window per seat row
        else if (type === 'seater') evenly(15, 0.86, 2.75, 20.8, 2.12, 2.88, { shutter: true, bars: 4 }, 7); // 2S second sitting
        else if (type === 'slrd') {
          // Luggage-cum-guard and Divyangjan coach: Divyangjan compartment windows, two wide
          // luggage doors, the guard's window and the wheelchair sign by the Divyangjan door
          evenly(4, 1.0, 2.75, 8.2, 2.12, 2.88, { bars: 3 });
          for (const xm of [10.2, 14.2]) {
            const x = xm * PX;
            g.fillStyle = 'rgba(0,0,0,0.4)';
            g.fillRect(x - 3, Y(3.4) - 3, 2.2 * PX + 6, Y(1.3) - Y(3.4) + 6);
            g.fillStyle = body;
            g.fillRect(x, Y(3.4), 2.2 * PX, Y(1.3) - Y(3.4));
            g.fillStyle = bandC;
            g.fillRect(x, Y(2.98), 2.2 * PX, Y(2.02) - Y(2.98));
            g.fillStyle = '#c0c6cc';
            g.fillRect(x + 1.1 * PX - 2, Y(3.4), 4, Y(1.3) - Y(3.4));
          }
          win(18.6, 0.8, 2.2, 2.85, { bars: 2 });
          // Wheelchair sign (white on blue) beside the Divyangjan door
          const sx = 2.1 * PX;
          g.fillStyle = '#1d4ed8';
          g.fillRect(sx, Y(3.6), 0.5 * PX, 0.5 * PX);
          g.strokeStyle = '#ffffff';
          g.lineWidth = 4;
          g.beginPath();
          g.arc(sx + 0.25 * PX, Y(3.6) + 0.3 * PX, 0.12 * PX, 0, Math.PI * 2);
          g.stroke();
          g.fillStyle = '#ffffff';
          g.beginPath();
          g.arc(sx + 0.23 * PX, Y(3.6) + 0.08 * PX, 4, 0, Math.PI * 2);
          g.fill();
        }
        else if (type === 'memu') evenly(9, 1.35, 2.75, 20.8, 2.0, 2.9);
        else if (type === 'sleeper') evenly(12, 1.02, 2.75, 20.8, 2.1, 2.88, { shutter: true, bars: 4 }, 6);
        else if (type === 'general') evenly(13, 0.95, 2.75, 20.8, 2.1, 2.88, { shutter: true, bars: 4 }, 6);
        else if (type === 'pantry') {
          evenly(4, 1.1, 2.75, 9.5, 2.12, 2.88);
          g.fillStyle = '#9aa1a9';
          for (let i = 0; i < 5; i++) {
            const x = (11 + i * 2.0) * PX;
            g.fillRect(x, Y(2.8), 1.3 * PX, Y(2.25) - Y(2.8));
            g.fillStyle = '#6b727a';
            for (let k = 1; k < 6; k++) g.fillRect(x, Y(2.8) + k * 9, 1.3 * PX, 2);
            g.fillStyle = '#9aa1a9';
          }
        } else if (type === 'power') {
          // Generator car: louvred radiator panels, two small windows
          for (const xm of [3.0, 6.4, 13.5, 16.9]) {
            const x = xm * PX;
            g.fillStyle = '#9aa1a9';
            g.fillRect(x, Y(3.4), 2.6 * PX, Y(1.75) - Y(3.4));
            g.fillStyle = '#6b727a';
            for (let k = 1; k < 16; k++) g.fillRect(x + 4, Y(3.4) + k * 9, 2.6 * PX - 8, 2.5);
          }
          win(10.3, 0.7, 2.2, 2.8, { bars: 2 });
          win(11.6, 0.7, 2.2, 2.8, { bars: 2 });
        } else if (type === 'parcel') {
          for (const xm of [7.2, 14.6]) {
            const x = xm * PX;
            g.fillStyle = 'rgba(0,0,0,0.35)';
            g.fillRect(x - 3, Y(3.5) - 3, 1.8 * PX + 6, Y(1.35) - Y(3.5) + 6);
            g.fillStyle = body;
            g.fillRect(x, Y(3.5), 1.8 * PX, Y(1.35) - Y(3.5));
            g.fillStyle = '#c0c6cc';
            g.fillRect(x + 8, Y(3.4), 4, Y(1.45) - Y(3.4));
          }
        }
        // Entrance doors near both ends (one per end each side, as LHB), with window, handles, step
        for (const xm of [0.75, 23.54 - 0.75 - 0.86]) {
          const x = xm * PX;
          const dw = 0.86 * PX;
          const y = Y(3.3);
          const dh = Y(1.15) - y;
          g.fillStyle = 'rgba(0,0,0,0.45)';
          g.fillRect(x - 3, y - 3, dw + 6, dh + 6);
          g.fillStyle = memu ? '#d8dde3' : body;
          g.fillRect(x, y, dw, dh);
          g.fillStyle = bandC;
          g.fillRect(x, Y(2.98), dw, Y(2.02) - Y(2.98));
          g.fillStyle = '#1d2026';
          g.beginPath();
          g.roundRect(x + dw * 0.2 - 2, Y(2.95) - 2, dw * 0.6 + 4, Y(2.45) - Y(2.95) + 4, 6);
          g.fill();
          g.fillStyle = glass;
          g.fillRect(x + dw * 0.2, Y(2.95), dw * 0.6, Y(2.45) - Y(2.95));
          // Grab handles either side of the door, and the door's own handle
          g.fillStyle = '#d9dde2';
          g.fillRect(x - 10, Y(2.6), 4, Y(1.3) - Y(2.6));
          g.fillRect(x + dw + 6, Y(2.6), 4, Y(1.3) - Y(2.6));
          g.fillRect(x + dw - 16, Y(2.2), 10, 4);
        }
        // Lettering below the window band: भारतीय रेल / INDIAN RAILWAYS, zone and coach code
        const ink = memu ? '#1e293b' : '#f6ead2';
        g.fillStyle = ink;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = 'bold 30px "Noto Sans Devanagari", "Mangal", sans-serif';
        g.fillText('भारतीय रेल', 7.2 * PX, Y(1.75));
        g.font = '800 24px "Plus Jakarta Sans", Arial, sans-serif';
        g.fillText('INDIAN RAILWAYS', 16.3 * PX, Y(1.75));
        const code = { ac: 'LWACCN  3A', ac2: 'LWACCW  2A', chair: 'LWSCZAC  CC', seater: 'LW2S  2S', sleeper: 'LWS  SL', general: 'LWS  GS', slrd: 'LWSLRD  SLRD', power: 'LWLRRM  EOG', pantry: 'LWCBAC  PC', memu: 'MEMU  DMC', parcel: 'LVPH  PARCEL' }[type];
        g.font = 'bold 15px "Plus Jakarta Sans", Arial, sans-serif';
        g.textAlign = 'left';
        g.fillText(`CR  ${code}`, 2.0 * PX, Y(1.42));
        g.textAlign = 'right';
        g.fillText(memu ? 'BSL' : 'LHB', 21.5 * PX, Y(1.42));
      }),

    /** WAP-7 electric locomotive side: crisp white body, continuous red stripe, black skirt, भारतीय रेल 30809 livery. */
    locoSide: () =>
      make('loco', 1024, 256, (g, w, h) => {
        // White body
        g.fillStyle = '#f3f5f7';
        g.fillRect(0, 0, w, h);
        // Subtle metallic upper roof brow strip
        g.fillStyle = '#d4d8de';
        g.fillRect(0, 0, w, 12);
        // Continuous bright red band across the side
        g.fillStyle = '#dc2626';
        g.fillRect(0, 148, w, 26);
        // Black solebar / skirt along bottom
        g.fillStyle = '#17191e';
        g.fillRect(0, 214, w, 42);

        // Trapezoidal angled cab side windows at both ends (like WAP-7)
        for (const [x0, x1, slope] of [
          [24, 56, 8],
          [w - 56, w - 24, -8],
        ]) {
          g.fillStyle = '#9aa3ad';
          g.beginPath();
          g.moveTo(x0 + (slope > 0 ? slope : 0) - 3, 44);
          g.lineTo(x1 + (slope < 0 ? slope : 0) + 3, 44);
          g.lineTo(x1 + 3, 98);
          g.lineTo(x0 - 3, 98);
          g.closePath();
          g.fill();
          g.fillStyle = '#141920';
          g.beginPath();
          g.moveTo(x0 + (slope > 0 ? slope : 0), 48);
          g.lineTo(x1 + (slope < 0 ? slope : 0), 48);
          g.lineTo(x1, 94);
          g.lineTo(x0, 94);
          g.closePath();
          g.fill();
        }

        // Cab doors at both ends with inset door window and grab-handle details
        for (const x of [72, w - 122]) {
          g.strokeStyle = '#9aa3ad';
          g.lineWidth = 3;
          g.strokeRect(x, 38, 50, 174);
          g.fillStyle = '#e7eaee';
          g.fillRect(x + 2, 40, 46, 170);
          g.fillStyle = '#8b95a0';
          g.fillRect(x + 8, 48, 34, 46);
          g.fillStyle = '#141920';
          g.fillRect(x + 11, 51, 28, 40);
          // Grab rail bracket marks beside door
          g.fillStyle = '#64748b';
          for (const gx of [x - 7, x + 53]) {
            g.fillRect(gx, 66, 4, 88);
          }
        }

        // Ribbed machine-room louver panels (left twin bays + right bay) & central small window
        const drawLouvers = (lx, ly, lw, lh, rows) => {
          g.fillStyle = '#dde1e6';
          g.fillRect(lx, ly, lw, lh);
          g.strokeStyle = '#9aa3ad';
          g.lineWidth = 2;
          g.strokeRect(lx, ly, lw, lh);
          g.fillStyle = '#949ba4';
          const step = lh / rows;
          for (let k = 1; k < rows; k++) g.fillRect(lx + 4, ly + k * step, lw - 8, 2.5);
        };
        drawLouvers(236, 44, 62, 92, 10);
        drawLouvers(308, 44, 62, 92, 10);
        drawLouvers(808, 48, 72, 68, 8);
        // Small central engine-room window with mullion
        g.fillStyle = '#9aa3ad';
        g.fillRect(476, 52, 40, 56);
        g.fillStyle = '#1b222c';
        g.fillRect(480, 56, 32, 48);
        g.fillStyle = '#9aa3ad';
        g.fillRect(480, 79, 32, 2);

        // "भारतीय रेल" on the white upper body above the red stripe
        g.fillStyle = '#1e242b';
        g.font = 'bold 42px "Noto Sans Devanagari", "Mangal", sans-serif';
        g.textAlign = 'center';
        g.fillText('भारतीय रेल', w * 0.63, 98);

        // Locomotive number "30809" below the red stripe & near rear cab
        g.fillStyle = '#1e242b';
        g.font = 'bold 26px sans-serif';
        g.fillText('30809', w * 0.63, 202);
        g.font = 'bold 18px sans-serif';
        g.fillText('30809', w * 0.87, 198);
        g.fillText('WAP7', w * 0.13, 198);

        // White stencils on black solebar skirt (CAB1, LIFT, CAB2)
        g.fillStyle = '#e5e7eb';
        g.font = 'bold 16px sans-serif';
        g.fillText('CAB1', 110, 238);
        g.fillText('LIFT', 240, 238);
        g.fillText('LIFT', 560, 238);
        g.fillText('LIFT', 780, 238);
        g.fillText('CAB2', w - 110, 238);
      }),

    /** WAP-7 cab nose front panel: white upper face, Indian flag, continuous red stripe, WAP7 / 30809, black skirt. */
    locoFront: (cab = 'CAB1') =>
      make(`loco-front-${cab}`, 256, 256, (g, w, h) => {
        g.fillStyle = '#f3f5f7';
        g.fillRect(0, 0, w, h);
        // Red stripe matching side band height
        g.fillStyle = '#dc2626';
        g.fillRect(0, 148, w, 26);
        // Black lower skirt
        g.fillStyle = '#17191e';
        g.fillRect(0, 214, w, 42);
        // Indian National Flag decal on left-center of nose above the red band
        const fx = 52;
        const fy = 104;
        const fw = 54;
        const fh = 34;
        g.fillStyle = '#ff9933';
        g.fillRect(fx, fy, fw, fh / 3);
        g.fillStyle = '#ffffff';
        g.fillRect(fx, fy + fh / 3, fw, fh / 3);
        g.fillStyle = '#138808';
        g.fillRect(fx, fy + (2 * fh) / 3, fw, fh / 3);
        g.strokeStyle = '#000080';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(fx + fw / 2, fy + fh / 2, 4.5, 0, Math.PI * 2);
        g.stroke();
        g.strokeStyle = '#9ca3af';
        g.lineWidth = 1.5;
        g.strokeRect(fx, fy, fw, fh);
        // Twin circular headlight pod housing outline at nose center
        g.fillStyle = '#d1d5db';
        g.fillRect(114, 108, 62, 26);
        g.strokeStyle = '#6b7280';
        g.strokeRect(114, 108, 62, 26);
        // "WAP7" and "30809" below red band
        g.fillStyle = '#1e242b';
        g.font = 'bold 24px sans-serif';
        g.textAlign = 'left';
        g.fillText('WAP7', 16, 202);
        g.textAlign = 'right';
        g.fillText('30809', w - 16, 202);
        g.fillStyle = '#e5e7eb';
        g.font = 'bold 14px sans-serif';
        g.textAlign = 'center';
        g.fillText(cab, w / 2, 238);
      }),
  };
}

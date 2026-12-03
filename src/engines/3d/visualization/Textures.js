import * as THREE from 'three';

/**
 * Procedural, offline textures for the photoreal pass (no downloads, no external assets).
 * Each texture is drawn once on a canvas, tracked by MaterialManager for disposal, and shared.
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
    /** Grey granite ballast stones. */
    ballast: () =>
      make('ballast', 256, 256, (g, w, h) => {
        g.fillStyle = '#7d7a75';
        g.fillRect(0, 0, w, h);
        speckle(g, w, h, 2600, ['#5f5c58', '#8f8b85', '#a19c95', '#6e6a65', '#b3aea6', '#4f4c49'], 1.5, 4.5, 7);
      }),

    /** Platform / pavement concrete with subtle wear and expansion joints. */
    concrete: () =>
      make('concrete', 256, 256, (g, w, h) => {
        g.fillStyle = '#c9c6c0';
        g.fillRect(0, 0, w, h);
        speckle(g, w, h, 1800, ['#bdb9b2', '#d3d0ca', '#b4b0a9', '#cfccc6'], 0.6, 2.2, 11);
        g.strokeStyle = 'rgba(90,86,80,0.35)';
        g.lineWidth = 1.5;
        for (let x = 0; x <= w; x += 64) {
          g.beginPath();
          g.moveTo(x, 0);
          g.lineTo(x, h);
          g.stroke();
        }
        for (let y = 0; y <= h; y += 128) {
          g.beginPath();
          g.moveTo(0, y);
          g.lineTo(w, y);
          g.stroke();
        }
      }),

    /** Road asphalt. */
    asphalt: () =>
      make('asphalt', 256, 256, (g, w, h) => {
        g.fillStyle = '#5b5e63';
        g.fillRect(0, 0, w, h);
        speckle(g, w, h, 3000, ['#4c4f53', '#6a6d72', '#55585c', '#787b80'], 0.5, 1.6, 23);
      }),

    /** Corrugated steel roof sheet (ribs run across the width). */
    corrugated: () =>
      make('corrugated', 64, 64, (g, w, h) => {
        const grad = g.createLinearGradient(0, 0, w / 4, 0);
        grad.addColorStop(0, '#9fb3c8');
        grad.addColorStop(0.5, '#e6edf4');
        grad.addColorStop(1, '#9fb3c8');
        g.fillStyle = grad;
        for (let x = 0; x < w; x += w / 4) {
          g.save();
          g.translate(x, 0);
          g.fillRect(0, 0, w / 4, h);
          g.restore();
        }
      }),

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

    /** Plastered facade with framed windows (white-washed, as on Indian station buildings). */
    facade: () =>
      make('facade', 256, 128, (g, w, h) => {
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
      }),

    /**
     * Indian Railways coach side (one texture spans a whole coach side, 23.5 m × 2.8 m; doors near
     * both ends as on LHB stock). Type sets the windows: sealed AC windows, barred sleeper /
     * general windows, a power car's louvres, a pantry car's vents, a MEMU car's wide windows.
     * @param {'red' | 'blue' | 'white'} livery
     * @param {'ac' | 'sleeper' | 'general' | 'power' | 'pantry' | 'memu' | 'parcel'} type
     */
    coachSide: (livery = 'red', type = 'ac') =>
      make(`coach-${livery}-${type}`, 1024, 128, (g, w, h) => {
        const body = { red: '#b3261e', blue: '#1f4fa3', white: '#eef1f4' }[livery];
        const band = { red: '#8f1d17', blue: '#d9dde2', white: '#6d28d9' }[livery];
        const line = { red: '#d9b44a', blue: '#e5e7eb', white: '#1e293b' }[livery];
        const glass = '#14181f';
        g.fillStyle = body;
        g.fillRect(0, 0, w, h);
        // Window band and a thin line below it, end to end
        g.fillStyle = band;
        g.fillRect(0, 32, w, 38);
        g.fillStyle = line;
        g.fillRect(0, 76, w, 3);
        // Roof gutter line and the underframe edge
        g.fillStyle = 'rgba(0,0,0,0.25)';
        g.fillRect(0, 0, w, 4);
        g.fillRect(0, h - 6, w, 6);
        const win = (x, y, ww, hh, bars) => {
          g.fillStyle = glass;
          g.fillRect(x, y, ww, hh);
          g.fillStyle = 'rgba(255,255,255,0.14)';
          g.fillRect(x + 2, y + 2, Math.max(4, ww * 0.35), hh - 4);
          if (bars) {
            g.fillStyle = 'rgba(205,210,216,0.85)';
            for (let k = 1; k <= bars; k++) g.fillRect(x, y + (hh * k) / (bars + 1) - 1, ww, 2);
          }
        };
        if (type === 'ac' || type === 'memu') {
          const n = type === 'memu' ? 9 : 11;
          const pitch = type === 'memu' ? 84 : 72;
          for (let i = 0; i < n; i++) win(120 + i * pitch, 36, type === 'memu' ? 60 : 50, 30, 0);
        } else if (type === 'sleeper' || type === 'general') {
          // Small openable windows with bars and a shutter frame above, as on non-AC coaches
          for (let i = 0; i < 18; i++) {
            const x = 112 + i * 44;
            g.fillStyle = 'rgba(0,0,0,0.25)';
            g.fillRect(x - 2, 33, 32, 4);
            win(x, 38, 28, 28, 3);
          }
        } else if (type === 'power') {
          // Generator room louvres and two small windows (LHB end-on-generation power car)
          g.fillStyle = '#9aa0a8';
          for (const x of [150, 330, 560, 740]) {
            g.fillRect(x, 26, 130, 60);
            g.fillStyle = '#6b7178';
            for (let k = 0; k < 8; k++) g.fillRect(x + 4, 30 + k * 7, 122, 3);
            g.fillStyle = '#9aa0a8';
          }
          win(470, 38, 40, 26, 2);
          win(880, 38, 34, 26, 2);
        } else if (type === 'parcel') {
          // Parcel van: no passenger windows, two wide sliding cargo doors each side
          for (const x of [300, 640]) {
            g.fillStyle = 'rgba(0,0,0,0.3)';
            g.fillRect(x - 3, 18, 96, 104);
            g.fillStyle = body;
            g.fillRect(x, 20, 90, 100);
            g.fillStyle = '#c0c6cc';
            g.fillRect(x + 4, 20, 3, 100);
            g.fillRect(x + 83, 20, 3, 100);
          }
          g.fillStyle = band;
          g.fillRect(0, 32, 280, 38);
        } else if (type === 'pantry') {
          for (let i = 0; i < 5; i++) win(140 + i * 88, 38, 44, 26, 0);
          g.fillStyle = '#9aa0a8';
          for (let i = 0; i < 4; i++) g.fillRect(600 + i * 80, 40, 56, 24);
        }
        // Sliding entrance doors near both ends, each with its window and grab handle
        for (const x of [30, w - 82]) {
          g.fillStyle = 'rgba(0,0,0,0.28)';
          g.fillRect(x - 2, 16, 56, 108);
          g.fillStyle = body;
          g.fillRect(x, 18, 52, 104);
          g.fillStyle = glass;
          g.fillRect(x + 10, 30, 32, 30);
          g.fillStyle = '#c0c6cc';
          g.fillRect(x + 44, 64, 3, 30);
        }
        // Lettering: Indian Railways in Hindi and English, and the coach type
        g.fillStyle = livery === 'white' ? '#1e293b' : '#f5e6c8';
        g.textAlign = 'center';
        g.font = 'bold 11px "Noto Sans Devanagari", sans-serif';
        g.fillText('भारतीय रेल', w * 0.4, 96);
        g.font = 'bold 10px sans-serif';
        g.fillText('INDIAN RAILWAYS', w * 0.6, 96);
        const label = { ac: 'AC 3 TIER', sleeper: 'SLEEPER', general: 'GENERAL', power: 'POWER CAR', pantry: 'PANTRY CAR', memu: 'MEMU', parcel: 'PARCEL VAN' }[type];
        g.font = 'bold 9px sans-serif';
        g.fillText(label, w * 0.5, 112);
      }),

    /** WAP-7 electric locomotive side: light grey body, twin red stripes, "INDIAN RAILWAYS" lettering. */
    locoSide: () =>
      make('loco', 1024, 256, (g, w, h) => {
        g.fillStyle = '#e8eaed';
        g.fillRect(0, 0, w, h);
        // Single red band above a dark lower body, as on the common WAP-7 livery
        g.fillStyle = '#c62828';
        g.fillRect(0, 156, w, 22);
        g.fillStyle = '#2b2f36';
        g.fillRect(0, 196, w, 60);
        // Cab doors and windows at both ends
        for (const x of [70, w - 130]) {
          g.fillStyle = '#c9ccd1';
          g.fillRect(x, 40, 60, 160);
          g.fillStyle = '#1b1f26';
          g.fillRect(x + 12, 52, 36, 48);
        }
        for (const x of [24, w - 54]) {
          g.fillStyle = '#1b1f26';
          g.fillRect(x, 56, 30, 40);
        }
        // Machine-room louvres
        g.fillStyle = '#9aa0a8';
        for (const x of [330, 420, 600, 690]) {
          g.fillRect(x, 50, 66, 70);
          g.fillStyle = '#7d838c';
          for (let k = 0; k < 7; k++) g.fillRect(x + 4, 56 + k * 9, 58, 3);
          g.fillStyle = '#9aa0a8';
        }
        g.fillStyle = '#2b2f36';
        g.font = 'bold 44px sans-serif';
        g.textAlign = 'center';
        g.fillText('INDIAN RAILWAYS', w / 2, 144);
        // Class and number plates by both cabs
        g.font = 'bold 22px sans-serif';
        g.fillStyle = '#f2c230';
        for (const x of [190, w - 190]) {
          g.fillRect(x - 58, 206, 116, 30);
          g.fillStyle = '#1b1f26';
          g.fillText('WAP-7 30478', x, 229);
          g.fillStyle = '#f2c230';
        }
      }),
  };
}

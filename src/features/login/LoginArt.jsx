import { STATION } from '../../data/station.js';
import { BRAND } from '../../resources/brand.js';
import { snrSMlogo } from '../../resources/images.js';

/** Concentric guide arcs radiating from the lower right, very faint (like a drafting sheet). */
const ARCS = Array.from({ length: 14 }, (_, i) => 180 + i * 58);

const YEAR = new Date().getFullYear();

/**
 * Left half of the login screen: soft pastel panel in tints of the SNR logo colours,
 * with the SNR mark, a welcome line, a short description and the copyright.
 */
export function LoginArt() {
  return (
    <section className="login-art" aria-label={`${STATION.en} Railway Station`}>
      <svg className="login-scene" viewBox="0 0 800 1000" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
        <defs>
          <linearGradient id="la-bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#eef1ff" />
            <stop offset="0.6" stopColor="#f3f1fb" />
            <stop offset="1" stopColor="#fdeee6" />
          </linearGradient>
          <radialGradient id="la-peach" cx="0.95" cy="0.95" r="0.55">
            <stop offset="0" stopColor="#f9c8a8" stopOpacity="0.55" />
            <stop offset="1" stopColor="#f9c8a8" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="la-lilac" cx="0.05" cy="0.05" r="0.6">
            <stop offset="0" stopColor="#c7cdf5" stopOpacity="0.7" />
            <stop offset="1" stopColor="#c7cdf5" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="800" height="1000" fill="url(#la-bg)" />
        <rect width="800" height="1000" fill="url(#la-lilac)" />
        <rect width="800" height="1000" fill="url(#la-peach)" />
        <g fill="none" stroke="#2A3A92" strokeOpacity="0.07" strokeWidth="1.2">
          {ARCS.map((r) => (
            <circle key={r} cx="860" cy="1060" r={r} />
          ))}
        </g>
      </svg>

      <div className="login-art-inner">
        <img className="login-mark" src={snrSMlogo} alt="" aria-hidden="true" height={52} />

        <div className="login-art-text">
          <h2>
            Welcome to
            <br />
            {STATION.en} Railway Station
          </h2>
          <p>
            CCTV surveillance and network plan for the station: every camera, junction box and fibre
            route in one place, in 2D and 3D.
          </p>
          <span className="login-kicker">Central Railway · Bhusawal Division</span>
        </div>

        <small className="login-copy">
          © {YEAR} {BRAND.company}. All rights reserved.
        </small>
      </div>
    </section>
  );
}

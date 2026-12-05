# Kumbh Railway Stations — CCTV Plans

2D plans and a 3D digital twin of the CCTV system at the five stations of tender
**BSL-N-SNT-20-2026-27** (Bhusawal Division, Central Railway) for the **Nashik Simhastha Kumbh
Mela 2027**: Kasbe Sukene, Kherwadi, Odha, Nasik Road and Devlali. Every camera, junction box and
cable route, region-wise quantities, and a simulated Kumbh crowd.

By SNR EDatas Private Limited.

## How to use the app

Read the **[User Guide](docs/USER_GUIDE.md)**: a plain-language, step-by-step guide with a
picture of every screen. A printable copy is in [docs/guide/User_Guide.pdf](docs/guide/User_Guide.pdf).

## For developers

React 19 + Vite + Three.js. Node 22 or newer (the guide scripts use Node's built-in WebSocket).

| Command | What it does |
|---|---|
| `npm install` | Install the packages |
| `npm run dev` | Start the app at http://localhost:5173 |
| `npm run build` | Build for publishing (`dist/`) |
| `npm test` | Run the tests (Vitest) |
| `npm run lint` | Check the code (Oxlint) |
| `npm run report` | Nasik Road survey-update report → `reports/*.pdf` |
| `npm run guide:shots` | Retake the user-guide screenshots (needs `npm run dev` running and Google Chrome) |
| `npm run guide` | Build the user guide → `docs/guide/User_Guide.html` and `.pdf` |

Where things are:

- `src/data/stations/` — station data (Nasik Road surveyed; the other four generated from `specs.js`)
- `src/domain/` — the plan model: cameras, junction boxes, cabling, quantities, LOA comparison
- `src/features/` — the screens (2D plan, 3D viewer, details, crowd simulation, navigation)
- `src/engines/3d/` — the 3D engine (builders, crowd, camera, modes)
- `CHANGELOG.md` — what changed, newest at the bottom

Sign-in is a front-end gate only (see `src/app/auth.js`); replace it with a server-side login before
the app is made public.

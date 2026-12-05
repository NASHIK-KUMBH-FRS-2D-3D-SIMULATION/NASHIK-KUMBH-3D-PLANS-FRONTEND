/**
 * Takes the screenshots for the user guide (docs/guide/img) from the running dev server.
 *
 *   npm run dev            (in another terminal)
 *   npm run guide:shots    (or: node scripts/guide/shots.mjs <name> … to retake some)
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch } from './cdp.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = join(ROOT, 'docs/guide/img');
const BASE = process.env.GUIDE_URL ?? 'http://localhost:5173';
mkdirSync(OUT, { recursive: true });

// The local sign-in used by the app (read from the source, never printed)
const auth = readFileSync(join(ROOT, 'src/app/auth.js'), 'utf8');
const EMAIL = auth.match(/email:\s*'([^']+)'/)?.[1];
const PASSWORD = auth.match(/password:\s*'([^']+)'/)?.[1];

const only = new Set(process.argv.slice(2));
const want = (...names) => !only.size || names.some((n) => only.has(n));
const file = (name) => join(OUT, `${name}.png`);

const W = 1600;
const H = 900;
const page = await launch({ width: W, height: H });
await page.viewport(W, H);

/** Run code against the app's store: `s` is the state with its actions. */
const store = (js) => page.eval(`import('/src/store/useAppStore.js').then((m) => { const s = m.useAppStore.getState(); ${js}; return true; })`);
const engine = (js) => page.eval(`(async () => { const e = window.__nkEngine; ${js}; return true; })()`);
/** Run code against the crowd simulation: `r` is the scenario runner (report a fault, evacuate…). */
const runner = (js) => page.eval(`import('/src/features/scenario/scenarioRunner.js').then((m) => { const r = m.scenarioRunner; ${js}; return true; })`);
/** The snapshot of the running simulation, read in the page. */
const snap = (expr) => page.eval(`import('/src/store/useAppStore.js').then((m) => { const v = m.useAppStore.getState().scenarioSnap; return ${expr}; })`);

async function signIn() {
  await page.goto(`${BASE}/`);
  await page.eval(`import('/src/app/auth.js').then((m) => m.signIn(${JSON.stringify(EMAIL)}, ${JSON.stringify(PASSWORD)}))`);
}
/** Open a station view and wait until it has drawn (3D: scene built and loader gone). */
async function open(path, is3d) {
  await page.goto(`${BASE}${path}`);
  await page.waitFor(`!!document.querySelector('.app-shell')`);
  if (is3d) {
    await page.waitFor(`!!window.__nkEngine && !document.querySelector('.skel')`, 180000);
    await page.sleep(3000);
  } else {
    await page.sleep(900);
  }
}
/** Full-width strip of the screen from the top of `sel` to its bottom (plus padding). */
const band = async (sel, pad = 6) => {
  const r = await page.rect(sel, pad);
  return { x: 0, y: r.y, width: W, height: r.height };
};
const shot = (name, clip) => page.shot(file(name), clip);

try {
  // ================= Sign-in =================
  if (want('login')) {
    await page.goto(`${BASE}/`);
    await page.eval(`import('/src/app/auth.js').then((m) => m.signOut())`);
    await page.goto(`${BASE}/`);
    await page.waitFor(`!!document.querySelector('.login-card')`);
    await page.sleep(600);
    await shot('login');
    await page.type('input[name=email]', 'wrong@example.com');
    await page.type('input[name=password]', 'x');
    await page.click('.login-submit');
    await shot('login-error', await page.rect('.login-card', 16));
  }

  await signIn();

  // ================= 2D plan =================
  if (want('header-2d', 'station-line')) {
    // Thin strips are taken at 1200 px wide so their text reads larger in the guide
    await page.viewport(1200, 800);
    await open('/nasik-road/2d', false);
    if (want('header-2d')) {
      await page.callouts([
        { sel: '.menu-btn', n: 1, pos: 'bottom' },
        { sel: '.stn-head', n: 2, pos: 'bottom' },
        { sel: { label: '3D view' }, n: 3, pos: 'bottom' },
        { sel: { label: 'Dark theme' }, n: 4, pos: 'bottom' },
        { sel: '.fs-btn', n: 5, pos: 'bottom' },
        { sel: '.profile-btn', n: 6, pos: 'bottom' },
      ]);
      await shot('header-2d', { x: 0, y: 0, width: 1200, height: 100 });
      await page.clearCallouts();
    }
    if (want('station-line')) {
      const r = await page.rect('.stn-line', 2);
      await shot('station-line', { x: 0, y: r.y, width: 1200, height: r.height });
    }
    await page.viewport(W, H);
  }
  if (want('2d-overview', '2d-callouts', 'footer')) {
    await open('/nasik-road/2d', false);
    if (want('2d-overview')) await shot('2d-overview');
    if (want('2d-callouts')) {
      await page.callouts([
        { sel: '#zoomc', n: 1, pos: 'right' },
        { sel: '.stn-line', n: 2, at: [W / 2 - 13, 782] },
        { sel: '.app-footer', n: 3, at: [880, 865] },
      ]);
      await shot('2d-callouts');
      await page.clearCallouts();
    }
    if (want('footer')) {
      // The station line is hidden for this close-up so the numbers sit clear above the bar
      await page.eval(`document.querySelector('.stn-line').style.display = 'none'`);
      await page.sleep(300);
      await page.callouts([
        { sel: '.ft-legend', n: 1, pos: 'top' },
        { sel: '.ft-reset', n: 2, pos: 'top' },
        { sel: '.ft-layers', n: 3, pos: 'top' },
      ]);
      const r = await band('.app-footer', 44);
      await shot('footer', { ...r, y: r.y + 2, height: r.height - 2 });
      await page.clearCallouts();
      await page.eval(`document.querySelector('.stn-line').style.display = ''`);
    }
  }

  if (want('2d-region')) {
    await open('/nasik-road/2d', false);
    await store(`s.setCurrentRegion('FOB1')`);
    await page.sleep(1500);
    await shot('2d-region');
  }
  if (want('2d-camera-card')) {
    // As a user would: search for a place, pick it; the plan zooms onto the camera
    await open('/nasik-road/2d', false);
    await store(`s.setMenuOpen(true)`);
    await page.sleep(600);
    await page.type('.sm-search input', 'forecourt, pole 2');
    await page.sleep(700);
    await page.click('.search-hit');
    await page.sleep(2200);
    // Two steps back out, so the camera is seen with its surroundings
    await page.click('#zoomc button:last-child');
    await page.sleep(500);
    await page.click('#zoomc button:last-child');
    await page.sleep(1200);
    await shot('2d-camera-card');
  }
  if (want('2d-highlight')) {
    await open('/nasik-road/2d', false);
    await store(`s.setLegendFocus('jb'); s.setLegendFocus('ofc')`);
    await page.sleep(1200);
    await shot('2d-highlight');
    await store(`s.resetView()`);
  }
  if (want('2d-coverage')) {
    await open('/nasik-road/2d', false);
    await store(`s.setCurrentRegion('PF4'); if (!s.layers.fov) s.toggleLayer('fov')`);
    await page.sleep(1500);
    await shot('2d-coverage');
    await store(`s.toggleLayer('fov'); s.resetView()`);
  }

  // ================= Side menu, search, details, account =================
  if (want('side-menu', 'search')) {
    await open('/nasik-road/2d', false);
    await store(`s.setMenuOpen(true)`);
    await page.sleep(700);
    if (want('side-menu')) await shot('side-menu', { x: 0, y: 0, width: 520, height: H });
    if (want('search')) {
      await page.type('.sm-search input', 'FOB-2 deck');
      await page.sleep(700);
      await shot('search', { x: 0, y: 0, width: 520, height: 520 });
    }
    await store(`s.setMenuOpen(false)`);
  }
  if (want('details-materials', 'details-region', 'details-ofc', 'details-list')) {
    await open('/nasik-road/2d', false);
    for (const [tab, name] of [
      ['bom', 'details-materials'],
      ['region', 'details-region'],
      ['ofc', 'details-ofc'],
      ['list', 'details-list'],
    ]) {
      if (!want(name)) continue;
      await store(`s.openDetails(true, '${tab}')`);
      await page.sleep(900);
      await shot(name);
    }
    await store(`s.openDetails(false)`);
  }
  if (want('profile')) {
    await open('/nasik-road/2d', false);
    await page.click('.profile-btn');
    await page.sleep(500);
    // The sign-in name is not shown in the guide
    await page.eval(`document.querySelectorAll('.profile-pop *').forEach((e) => { if (!e.children.length && e.textContent.includes('@')) e.textContent = 'name@company.com'; })`);
    await shot('profile', { x: W - 420, y: 0, width: 420, height: 420 });
  }

  // ================= 3D =================
  if (want('header-3d')) {
    await page.viewport(1200, 800);
    await open('/nasik-road/3d', true);
    await page.callouts([
      { sel: '.sim-open', n: 1, pos: 'bottom' },
      { sel: '.sim-stats', n: 2, pos: 'bottom', ring: false },
      { sel: '.seg-follow', n: 3, pos: 'bottom' },
      { sel: { label: '3D view' }, n: 4, pos: 'bottom' },
      { sel: '.ibtn.bell', n: 5, pos: 'bottom' },
    ]);
    await shot('header-3d', { x: 0, y: 0, width: 1200, height: 100 });
    await page.clearCallouts();
    await page.viewport(W, H);
  }
  if (want('3d-overview', '3d-callouts')) {
    await open('/nasik-road/3d', true);
    if (want('3d-overview')) await shot('3d-overview');
    if (want('3d-callouts')) {
      await page.callouts([
        { sel: '.compass3', n: 1, pos: 'right' },
        { sel: '#pad3', n: 2, pos: 'right' },
        { sel: '.sv-dock', n: 3, pos: 'left' },
      ]);
      await shot('3d-callouts');
      await page.clearCallouts();
    }
  }
  if (want('3d-help')) {
    await open('/nasik-road/3d', true);
    await page.click({ label: 'All 3D controls' });
    await page.sleep(600);
    await shot('3d-help');
    await page.click({ label: 'All 3D controls' });
  }
  if (want('3d-region')) {
    await open('/nasik-road/3d', true);
    await store(`s.setCurrentRegion('FOB1')`);
    await engine(`e.focusRegion('FOB1', true)`);
    await page.sleep(4000);
    await shot('3d-region');
  }
  if (want('3d-closeup')) {
    // On Platform 1, beside a camera, looking along the platform
    await open('/nasik-road/3d', true);
    await engine(`
      const { PLAN } = await import('/src/domain/plan.js');
      const p = PLAN.points.find((q) => q.zone === 'PF1' && q.bullets.length);
      const [X, h, Z, base] = e.cams.ptPos.get(p.id);
      await e.cameraMgr.controls.setLookAt(X - 16, base + 6.5, Z + 9, X + 10, base + 2.5, Z - 1, false);`);
    await page.sleep(4000);
    await shot('3d-closeup');
  }
  if (want('3d-camera')) {
    await open('/nasik-road/3d', true);
    await store(`s.setSelectedPointId('P206')`);
    await page.sleep(2500);
    await engine(`const [X, h, Z, base] = e.cams.ptPos.get('P206'); await e.cameraMgr.controls.setLookAt(X + 14, base + 9, Z + 16, X, base + 2, Z, false);`);
    await page.sleep(3500);
    await shot('3d-camera');
    await store(`s.setSelectedPointId(null)`);
  }
  if (want('3d-highlight')) {
    await open('/nasik-road/3d', true);
    await store(`s.setLegendFocus('B'); s.setLegendFocus('jb')`);
    await page.sleep(2500);
    await shot('3d-highlight');
    await store(`s.resetView()`);
  }
  if (want('3d-sim')) {
    await open('/nasik-road/3d', true);
    await page.click('.sim-open');
    await page.sleep(800);
    await shot('3d-sim');
  }
  if (want('3d-follow')) {
    await open('/nasik-road/3d', true);
    await store(`s.setFollow('inside')`);
    await page.sleep(3000);
    // The software renderer draws only a few frames a second, so the tour is moved part-way along
    // its first stretch (eye level) for the picture, then the camera settles there
    await engine(`const st = e.follow.state; st.u = 0.55; st.blend = 1; st.smoothed = false;`);
    await page.sleep(9000);
    await shot('3d-follow');
    await store(`s.setFollow('off')`);
  }
  // A Heavy crowd simulation, then its panel, the heat map and the flow arrows
  if (want('3d-alerts', '3d-heatmap', '3d-running', '3d-flow')) {
    await page.viewport(1200, 800);
    await open('/nasik-road/3d', true);
    await page.click('.sim-open');
    await page.sleep(600);
    await page.click({ text: 'Heavy' });
    await page.click({ text: 'Start simulation' });
    await page.sleep(45000);
    if (want('3d-running')) await shot('3d-running', { x: 0, y: 0, width: 1200, height: 100 });
    if (want('3d-alerts')) {
      await page.click('.ibtn.bell');
      await page.sleep(1200);
      await shot('3d-alerts');
      await page.click('.ibtn.bell');
    }
    if (want('3d-heatmap')) {
      await store(`if (!s.layers.heat) s.toggleLayer('heat')`);
      await engine(`e.focusRegion('PF23', true)`);
      await page.sleep(4000);
      await page.click('.heat-key');
      await page.sleep(700);
      await shot('3d-heatmap');
      await page.click('.heat-key');
      await store(`s.toggleLayer('heat')`);
    }
    if (want('3d-flow')) {
      await store(`if (!s.layers.flow) s.toggleLayer('flow')`);
      await engine(`e.focusRegion(null, true)`);
      await page.sleep(4000);
      await shot('3d-flow');
      await store(`s.toggleLayer('flow')`);
    }
    await page.viewport(W, H);
  }

  // ================= Command centre: yellow line, faults, evacuation, camera view, AI, stations, dashboard =================
  const CC = ['3d-yellow-line', '3d-fault', '3d-evac', '3d-camera-view', '3d-ai', 'stations-tab', 'dashboard', 'station-window'];
  if (want(...CC)) {
    await page.viewport(1400, 860);
    await open('/nasik-road/3d', true);
    await page.click('.sim-open');
    await page.sleep(600);
    await page.click({ text: 'Heavy' });
    await page.click({ text: 'Start simulation' });
    // The start flies the camera to the whole station; let it settle (software rendering is slow)
    await page.sleep(30000);
    // Until a train has filled a platform beyond its yellow line (or three minutes at most)
    for (let k = 0; k < 36 && !(await snap(`!!v && v.areas.some((a) => a.edge >= 50)`)); k++) await page.sleep(5000);
    const shut = async () => {
      await store(`s.setScenario({ drawer: null, pinned: false }); s.setDashboard(false); s.openCctv(null); s.setCurrentRegion(null)`);
      await page.sleep(600);
    };
    if (want('3d-yellow-line')) {
      const pf = await snap(`(v.areas.filter((a) => a.edge >= 50).sort((a, b) => b.edge - a.edge)[0] ?? v.areas.find((a) => a.id === 'PF1')).id`);
      // Close to the platform edge, looking along it, so the red strip and its tag read clearly
      await engine(`const { PLATS } = await import('/src/data/site.js'); const p = PLATS.find((q) => q.z === ${JSON.stringify(pf)}); const cx = (p.x0 + p.x1) / 2; const cz = ((p.y0 + p.y1) / 2) * 0.4; await e.cameraMgr.controls.setLookAt(cx - 70, 38, cz + 45, cx + 30, 1, cz, false)`);
      await page.sleep(5000);
      await shot('3d-yellow-line');
      await engine(`e.focusRegion(null, true)`);
    }
    if (want('3d-fault')) {
      await runner(`r.reportIncident('FOB2', 'blockage')`);
      const id = await snap(`v.incidents.find((i) => i.open)?.id`);
      await runner(`r.divertIncident(${id})`);
      await store(`s.setScenario({ drawer: 'alerts' })`);
      await engine(`e.focusRegion('FOB2', true)`);
      await page.sleep(4500);
      await shot('3d-fault');
      await runner(`r.fixIncident(${id})`);
      await shut();
    }
    if (want('3d-evac')) {
      await runner(`r.startEvacuation('PF23')`);
      await store(`s.setScenario({ drawer: 'inside' })`);
      await engine(`e.focusRegion(null, true)`);
      await page.sleep(6000);
      await shot('3d-evac');
      await runner(`r.endEvacuation()`);
      await shut();
    }
    if (want('3d-camera-view')) {
      await store(`s.openCctv('P032', 'NK-PF1-03B')`);
      await page.sleep(3500);
      await shot('3d-camera-view', await page.rect('.cctv', 10));
      await shut();
    }
    if (want('3d-ai')) {
      await runner(`r.sendAiEvent('abandoned')`);
      await store(`s.setScenario({ drawer: 'alerts' })`);
      await page.sleep(2500);
      await shot('3d-ai');
      await shut();
    }
    if (want('stations-tab')) {
      // The other four stations run in background workers; give them time to report
      await store(`s.setScenario({ drawer: 'stations' })`);
      await page.sleep(4000);
      await shot('stations-tab', await page.rect('.drawer', 0));
      await shut();
    }
    if (want('dashboard')) {
      await store(`s.setDashboard(true)`);
      await page.sleep(2500);
      await shot('dashboard');
      await shut();
    }
    if (want('station-window')) {
      await store(`s.setDashboard(true); s.setStationDetail('kherwadi')`);
      await page.sleep(2500);
      await shot('station-window');
      await store(`s.setStationDetail(null)`);
      await shut();
    }
    await runner(`r.stop()`);
    await page.viewport(W, H);
  }

  // ================= Station change: the train on the line =================
  if (want('train')) {
    await page.viewport(1200, 800);
    await open('/nasik-road/2d', false);
    await page.eval(`sessionStorage.setItem('nk-switch', JSON.stringify({ from: { id: 'kasbe' }, to: { id: 'nashik' }, at: Date.now() }))`);
    await open('/nasik-road/2d', false);
    await page.sleep(1700);
    const r = await page.rect('.stn-line', 2);
    await shot('train', { x: 0, y: r.y, width: 1200, height: r.height });
    await page.viewport(W, H);
  }

  // ================= Dark theme, phone =================
  if (want('dark')) {
    await open('/nasik-road/2d', false);
    await store(`s.setTheme('dark')`);
    await page.sleep(800);
    await shot('dark');
    await store(`s.setTheme('light')`);
  }
  if (want('phone', 'phone-3d')) {
    await page.viewport(390, 844, true);
    if (want('phone')) {
      await open('/nasik-road/2d', false);
      await shot('phone');
    }
    if (want('phone-3d')) {
      await open('/nasik-road/3d', true);
      await shot('phone-3d');
    }
    await page.viewport(W, H);
  }
} finally {
  await page.close();
}

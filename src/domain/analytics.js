import { PLAN } from './plan.js';

/**
 * VMS / AI video-analytics alerts on the model (tender Ch. IV items 6, 8 and 9; analytics of
 * RDSO clause 3.07): a SIMULATED, scripted stream of the analytics the tender asks for, each from a
 * camera that would really raise it. In the real system these come from the VMS and AI analytics
 * servers through their API; here they are demo events so the command-centre screens can be shown.
 * The face match uses generated demo profiles only — no real person.
 *
 * `zones`: plan regions where the analytic is typical (any region when no camera of the station
 * fits); `types`: camera types that run it (B bullet, D dome, P PTZ, F 4K analytics).
 */
export const AI_KINDS = Object.freeze({
  intrusion: {
    label: 'Intrusion',
    level: 'critical',
    zones: /^(PF|STB|YD|LCR)/,
    types: ['P', 'B'],
    text: 'Person crossing the tracks / entering the railway operation area',
    action: 'RPF to the spot, PA warning',
  },
  fallen: {
    label: 'Fallen person',
    level: 'critical',
    zones: /^(FOB|PF|STN|NBLD)/,
    types: ['D', 'B', 'F'],
    text: 'A person has fallen and is not getting up',
    action: 'Send first aid, keep people moving round',
  },
  abandoned: {
    label: 'Abandoned object',
    level: 'crowded',
    zones: /^(STN|NBLD|ENT|FOB|PF)/,
    types: ['F', 'D', 'B'],
    text: 'Bag left unattended for more than 5 minutes',
    action: 'RPF / BDDS to check, keep people back',
  },
  face: {
    label: 'Watchlist match',
    level: 'crowded',
    zones: /./,
    types: ['F'],
    text: 'Face matched a watchlist profile (demo profile, generated — not a real person)',
    action: 'RPF to verify discreetly',
  },
  density: {
    label: 'Crowd density',
    level: 'crowded',
    zones: /^(PF|FOB|ENT|STN|HA)/,
    types: ['F'],
    text: 'Crowd density above 4 persons per m² in view',
    action: 'Slow the flow towards it',
  },
  loitering: {
    label: 'Loitering',
    level: 'busy',
    zones: /^(ENT|STN|NBLD|HA|HOP|PCL)/,
    types: ['B', 'D'],
    text: 'Person staying in a marked area beyond the set time',
    action: 'Staff to check',
  },
  vehicle: {
    label: 'Vehicle in pedestrian area',
    level: 'busy',
    zones: /^(EXPK|HOP|PF4B|PCL|LCR|ENT)/,
    types: ['B', 'P'],
    text: 'Vehicle detected where only people should be',
    action: 'Traffic staff to move it',
  },
  tampering: {
    label: 'Camera tampering',
    level: 'busy',
    zones: /./,
    types: ['B', 'D', 'P', 'F'],
    text: 'Camera view blocked, blurred or turned away',
    action: 'Technician to check the camera',
  },
});

/** Every camera with its point (plan position, region). */
const CAMS = PLAN.points.flatMap((p) => p.cameras.map((c) => ({ camId: c.id, type: c.type, pointId: p.id, zone: p.zone, label: p.label, x: p.x, y: p.y })));

/** Cameras that would raise this analytic (its regions; any region if none fits at this station). */
export function camerasFor(kind) {
  const k = AI_KINDS[kind];
  const typed = CAMS.filter((c) => k.types.includes(c.type));
  const there = typed.filter((c) => k.zones.test(c.zone));
  return there.length ? there : typed.length ? typed : CAMS;
}

/**
 * One analytics event: what, which camera, how sure. `r` is a number in [0, 1) that picks the
 * camera and the details (so a seeded stream repeats).
 */
export function makeAiEvent(kind, r) {
  const k = AI_KINDS[kind];
  const pool = camerasFor(kind);
  const cam = pool[Math.floor(r * pool.length) % pool.length];
  const conf = 82 + Math.floor((r * 997) % 17);
  const extra = kind === 'face' ? ` — profile W-${String(1000 + Math.floor((r * 7919) % 9000)).padStart(4, '0')}, ${conf}% match` : '';
  return { kind, label: k.label, level: k.level, camId: cam.camId, pointId: cam.pointId, zone: cam.zone, place: cam.label, x: cam.x, y: cam.y, conf, text: `${k.text}${extra}`, action: k.action };
}

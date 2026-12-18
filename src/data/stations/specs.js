/**
 * Station specs for Devlali, Odha, Kherwadi and Kasbe Sukene (expanded by generate.js).
 *
 * Frame (all four): x = chainage (m) from the station building, + towards Devlali / Mumbai; v = metres
 * across the line, + towards the station building.
 *
 * All four follow their CCTV site surveys of 09-12-2026: the layout is drawn from each survey sketch
 * over the OpenStreetMap / Esri World Imagery frame (rail ways, station nodes, level crossings,
 * station buildings; 2026-12-03), and every bullet / dome / PTZ camera is one the survey lists (see
 * the note above each station). Positions are VISUAL PLACEMENT — confirm at site.
 */

const ZC = {
  STN: '#0d9488',
  ENT1: '#65a30d',
  PRK: '#65a30d',
  PF1: '#2563eb',
  PF23: '#ea580c',
  PF4: '#e11d48',
  FOB1: '#7c3aed',
  FOB2: '#9333ea',
  FOB3: '#6d28d9',
  EAST: '#0369a1',
  ROAD: '#78716c',
  SVC: '#64748b',
  HA1: '#a16207',
  HA2: '#b45309',
  PFB: '#1d4ed8',
  CLY: '#854d0e',
  APM: '#4d7c0f',
  APD: '#4d7c0f',
  GDS: '#57534e',
  LCR: '#0f766e',
};
/**
 * LOA quantities (Letter of Acceptance BSL-N-SNT-20-2026-27, 02-11-2026, Schedule A) are for all five
 * stations together, with no station-wise split: Sch-A 1 Full HD bullet 550, Sch-A 2 Full HD dome 46,
 * Sch-A 3 Full HD P/T/Z 177, Sch-A 31 4K UHD 88, Sch-A 13 decorative octagonal GI pole 5 m 161. Nasik
 * Road follows the department's camera particulars (313 with the SNR additional cameras); these four
 * stations share exactly what is left — 327 bullet, 14 dome, 143 PTZ, 64 4K — in proportion to their
 * surveyed plans, and the five together stay within the 161 poles. A survey line drawn with fewer
 * cameras than the survey lists says so in its `reason`; its `count` stays the survey's figure.
 */
const LOA_CUT = (what) => `Drawn as per the LOA quantities (Sch-A, all five stations): ${what}.`;

const zone = (id, name, sub, box) => ({ id, name, sub, col: ZC[id], ...(box ? { box } : {}) });
const PF_HI = (n) => `प्लेटफार्म ${n}`;

/** Station-side groups shared by all four (zones a station lacks are dropped). */
const GROUPS = [
  { id: 'stn', name: 'Station building & entries', zones: ['STN', 'ENT1', 'ROAD', 'PRK', 'SVC', 'EAST'] },
  { id: 'pf', name: 'Platforms', zones: ['PF1', 'PFB', 'PF23', 'PF4'] },
  { id: 'fob', name: 'Foot over bridges', zones: ['FOB1', 'FOB2', 'FOB3'] },
  { id: 'ha', name: 'Holding areas', zones: ['HA1', 'HA2'] },
  { id: 'yd', name: 'Yards, goods & approaches', zones: ['APM', 'CLY', 'GDS', 'LCR', 'APD'] },
];
const SIM = { STN: 'HALL', ENT1: 'HALL', PRK: 'HALL', EAST: 'HALL', PF1: 'PF1', PF23: 'PF23', PF4: 'PF4', FOB1: 'FOB', FOB2: 'FOB', FOB3: 'FOB' };

/**
 * Devlali, as the CCTV site survey of 09-12-2026 found it (hand sketch + camera list, SNR team):
 * four platforms (PF-1 on the station-building side, PF-2 / PF-3 island, PF-4 on the far side),
 * three FOBs (FOB-2 with lifts to every platform), a pilgrim holding area of six blocks, the train
 * holding / cleaning yard beyond PF-4, parking on both sides, and the four track approaches.
 *
 * Lengths from the survey list: PF-1 750 m, PF-2 / 3 island 650 m, PF-4 750 m; approaches
 * PF-4 → Nashik 1000 m, PF-1 → Nashik 840 m, PF-1 → LTT 840 m, PF-4 → LTT 940 m; cleaning yard
 * 650 + 950 m. Where things stand along and across the line follows the sketch over the existing
 * OSM / imagery frame (heritage building, Up / Down mains, military siding kept): VISUAL PLACEMENT,
 * confirm at site. Every bullet, dome and PTZ camera is a surveyed one (DEVLALI_SURVEY below).
 */
const DV_SRC = 'Site survey 09-12-2026 (sketch + camera list) over OSM rail ways + Esri World Imagery (2026-12-03); positions: visual placement';
const DV_NOTE = 'Site survey 09-12-2026.';

/** Platform extents (m chainage) and FOB deck lines. */
const DV = { pf1: [-230, 520], isl: [-200, 450], pf4: [-230, 520], fob1: -150, fob2: 52, fob3: 262 };

/**
 * Approach poles: the survey lists n poles evenly to the station limit, 2 PTZ on each (one each way).
 * `fit` (LOA): the poles drawn and the PTZ on each, nearest the station first.
 */
const approach = (z, label, v, from, len, n, fit = null) => {
  const ptz = fit?.ptz ?? Array.from({ length: n }, () => 2);
  const m = ptz.length;
  return {
    item: `${label} (${Math.abs(len)} m): ${n} pole, ${2 * n} PTZ`,
    count: { P: 2 * n },
    ...(fit ? { reason: LOA_CUT(`${m} pole, ${ptz.reduce((a, q) => a + q, 0)} PTZ`) } : {}),
    z,
    label,
    v,
    pole: true,
    mount: 'GI pole, 8 m',
    points: ptz.map((p, i) => {
      const x = Math.round(from + (Math.sign(len) * Math.abs(len) * (i + 1)) / m);
      return { x, p, label: `${label} pole ${i + 1}${i === m - 1 ? ' (station limit)' : ''}${p === 2 ? ' (2 PTZ, one each way)' : ''}` };
    }),
  };
};

/** Holding area: 6 blocks (columns) × 4 rows. */
const HA = { x0: 150, x1: 390, v0: 74, v1: 134 };

const DEVLALI_SURVEY = {
  date: '2026-12-09',
  note: DV_NOTE,
  groups: [
    // ---- platforms: 14 bullets each (7 back-to-back points), PTZ at both ends where listed ----
    { item: 'Platform 1 (750 m): 14 bullet', count: { B: 14 }, z: 'PF1', lane: 'cam1', label: 'Platform 1 column', b: [0, 180], run: { x0: -205, x1: 447, n: 7 }, mount: 'Platform shelter column' },
    {
      item: 'Platform 1: 4 more bullet ("+4 do" on the list)',
      count: { B: 4 },
      z: 'PF1',
      lane: 'cam1',
      b: [0, 180],
      mount: 'Verandah / shelter column',
      note: 'Site survey 09-12-2026: 4 more bullets on Platform 1 (main entry and ticket centre frontage).',
      reason: LOA_CUT('2 bullet, at the main entry'),
      points: [{ x: -60, label: 'Platform 1 at the main entry' }],
    },
    {
      item: 'Platform 1: 2 PTZ (both ends)',
      count: { P: 2 },
      z: 'PF1',
      lane: 'cam1',
      p: 1,
      mount: 'Platform-end structure',
      points: [
        { x: DV.pf1[0] + 6, label: 'Platform 1 Nashik end (PTZ)' },
        { x: DV.pf1[1] - 6, label: 'Platform 1 LTT end (PTZ)' },
      ],
    },
    { item: 'Platform 2 (650 m): 14 bullet', count: { B: 14 }, z: 'PF23', lane: 'cam2', label: 'Platform 2 column', b: [0, 180], run: { x0: DV.isl[0] + 25, x1: DV.isl[1] - 25, n: 7 }, mount: 'Platform shelter column' },
    { item: 'Platform 3 (650 m): 14 bullet', count: { B: 14 }, z: 'PF23', lane: 'cam3', label: 'Platform 3 column', b: [0, 180], run: { x0: DV.isl[0] + 25, x1: DV.isl[1] - 25, n: 7 }, mount: 'Platform shelter column' },
    {
      item: 'Platform 2 / 3 island: 2 PTZ (both ends; listed with PF-3, the PF-2 PTZ is struck out)',
      count: { P: 2 },
      z: 'PF23',
      lane: 'cam3',
      p: 1,
      mount: 'Platform-end structure',
      points: [
        { x: DV.isl[0] + 6, label: 'Platform 2 / 3 Nashik end (PTZ)' },
        { x: DV.isl[1] - 6, label: 'Platform 2 / 3 LTT end (PTZ)' },
      ],
    },
    { item: 'Platform 4 (750 m): 14 bullet', count: { B: 14 }, z: 'PF4', lane: 'cam4', label: 'Platform 4 column', b: [0, 180], run: { x0: -205, x1: 447, n: 7 }, mount: 'Platform shelter column' },
    {
      item: 'Platform 4: 2 PTZ (both ends)',
      count: { P: 2 },
      z: 'PF4',
      lane: 'cam4',
      p: 1,
      mount: 'Platform-end structure',
      points: [
        { x: DV.pf4[0] + 6, label: 'Platform 4 Nashik end (PTZ)' },
        { x: DV.pf4[1] - 6, label: 'Platform 4 LTT end (PTZ)' },
      ],
    },
    // ---- foot over bridges: FOB-1 10 bullets, FOB-2 3 domes + 5 bullets (3 lifts), FOB-3 12 bullets ----
    {
      item: 'FOB-1: 10 bullet',
      count: { B: 10 },
      reason: LOA_CUT('6 bullet, one pair over each platform'),
      z: 'FOB1',
      b: [90, 270],
      mount: 'FOB roof truss',
      points: [
        { x: DV.fob1, v: -4, label: 'FOB-1 deck over Platform 1' },
        { x: DV.fob1, v: -25, label: 'FOB-1 deck over Platform 2 / 3' },
        { x: DV.fob1, v: -44, label: 'FOB-1 deck over Platform 4' },
      ],
    },
    {
      item: 'FOB-2: 3 dome (with the 3 lifts)',
      count: { D: 3 },
      z: 'FOB2',
      d: 1,
      mount: 'Lift tower, landing side',
      points: [
        { x: DV.fob2 + 8, band: 'PF1', label: 'FOB-2 lift landing (Platform 1)' },
        { x: DV.fob2 + 8, band: 'ISL', label: 'FOB-2 lift landing (Platform 2 / 3)' },
        { x: DV.fob2 + 8, band: 'PF4', label: 'FOB-2 lift landing (Platform 4)' },
      ],
    },
    {
      item: 'FOB-2: 5 bullet',
      count: { B: 5 },
      reason: LOA_CUT('4 bullet (the station-side end is seen by the FOB-1 / FOB-3 and Platform 1 cameras)'),
      z: 'FOB2',
      mount: 'FOB roof truss',
      points: [
        { x: DV.fob2, v: -14, b: [90, 270], label: 'FOB-2 deck over the main lines' },
        { x: DV.fob2, v: -66.5, b: [90, 270], label: 'FOB-2 deck over the cleaning yard' },
      ],
    },
    {
      item: 'FOB-3: 12 bullet',
      count: { B: 12 },
      reason: LOA_CUT('6 bullet, one pair over each platform'),
      z: 'FOB3',
      b: [90, 270],
      mount: 'FOB roof truss',
      points: [
        { x: DV.fob3, v: -4, label: 'FOB-3 deck over Platform 1' },
        { x: DV.fob3, v: -25, label: 'FOB-3 deck over Platform 2 / 3' },
        { x: DV.fob3, v: -44, label: 'FOB-3 deck over Platform 4' },
      ],
    },
    // ---- station building side: waiting hall, ticket centre, entry road, parking ----
    {
      item: 'Waiting hall inside: 2 dome; ticket centre: 2 dome',
      count: { D: 4 },
      reason: LOA_CUT('2 dome, one in the waiting hall and one at the ticket centre'),
      z: 'STN',
      d: 1,
      mount: 'Ceiling (indoor)',
      points: [
        { x: -75, v: 5, label: 'Waiting hall' },
        { x: -33, v: 4.6, label: 'Ticket centre counters and queue' },
      ],
    },
    { item: 'Ticket centre: 1 PTZ', count: { P: 1 }, z: 'ENT1', p: 1, mount: 'Ticket centre facade', points: [{ x: -33, v: 13, label: 'Ticket centre forecourt (PTZ)' }] },
    {
      item: 'Entry road, 200 m from the entry: 2 pole, 4 bullet, 1 PTZ',
      count: { B: 4, P: 1 },
      reason: LOA_CUT('1 pole, 1 bullet + 1 PTZ (the PTZ also watches the junction)'),
      z: 'ROAD',
      pole: true,
      points: [{ x: -200, v: 20, p: 1, b: [180], label: 'Station approach road, entry side (PTZ + bullet)' }],
    },
    {
      item: 'Parking: 4 pole, 8 bullet',
      count: { B: 8 },
      reason: LOA_CUT('2 pole, 4 bullet (one pole in each parking)'),
      z: 'PRK',
      b: [0, 180],
      pole: true,
      points: [
        { x: -126, v: 19, label: 'Parking A pole' },
        { x: -52, v: 44, label: 'Parking B pole' },
      ],
    },
    // ---- far side: east entry & parking (2 poles, PTZ + bullet each), cleaning yard ----
    {
      item: 'Parking, PF-4 side: 2 pole, 2 bullet + 2 PTZ',
      count: { B: 2, P: 2 },
      z: 'EAST',
      p: 1,
      pole: true,
      points: [
        { x: 130, v: -83, b: [0], label: 'East side parking pole 1 (PTZ + bullet)' },
        { x: 170, v: -83, b: [180], label: 'East side parking pole 2 (PTZ + bullet)' },
      ],
    },
    {
      item: 'Cleaning yards (train holding area, 650 + 950 m): 10 PTZ',
      count: { P: 10 },
      z: 'CLY',
      v: -60,
      p: 2,
      pole: true,
      mount: 'GI pole, 8 m (2 PTZ)',
      reason: LOA_CUT('4 pole, 8 PTZ'),
      points: [-129, 300, 730, 1159].map((x, i) => ({ x, label: `Cleaning yard pole ${i + 1}` })),
    },
    // ---- holding area: 24 domes (6 blocks × 4), 2 PTZ, 4 bullets at the gates ----
    // LOA: 46 domes for all five stations; the holding area is watched by its 2 PTZ, 4 bullets and the 4K cameras at its gates
    { item: 'Holding area: 24 dome (6 blocks × 4)', count: { D: 24 }, reason: LOA_CUT('no dome; the 2 PTZ, 4 bullet and the 4K cameras at the gates watch the holding area'), z: 'HA1', d: 1, mount: 'Holding-area shed column', points: [] },
    {
      item: 'Holding area: 2 PTZ',
      count: { P: 2 },
      z: 'HA1',
      p: 1,
      mount: 'Holding-area shed column',
      points: [
        { x: HA.x0 + 6, v: HA.v1 - 5, label: 'Holding area, far corner (PTZ)' },
        { x: HA.x1 - 6, v: HA.v0 + 5, label: 'Holding area, gate corner (PTZ)' },
      ],
    },
    {
      item: 'Holding area: 4 bullet',
      count: { B: 4 },
      z: 'HA1',
      b: [90, 270],
      mount: 'Gate frame',
      points: [
        { x: 240, v: 76, label: 'Holding area entry gate (Lam Road)' },
        { x: 290, v: 76, label: 'Holding area exit to the covered walkway' },
      ],
    },
    // ---- track approaches (station limits) ----
    approach('APM', 'PF-4 line towards Nashik', -43.5, DV.pf4[0], -1000, 5, { ptz: [1, 1, 2] }),
    approach('APM', 'PF-1 line towards Nashik', 4, DV.pf1[0], -840, 5, { ptz: [1, 1, 2] }),
    approach('APD', 'PF-1 line towards LTT', 4, DV.pf1[1], 840, 4, { ptz: [1, 1, 2] }),
    approach('APD', 'PF-4 line towards LTT', -43.5, DV.pf4[1], 940, 5, { ptz: [1, 1, 2] }),
  ],
};

export const DEVLALI = {
  id: 'devlali',
  ends: ['← NASHIK ROAD / MANMAD (north)', 'IGATPURI / MUMBAI (LTT) (south) →'],
  sources: DV_SRC,
  world: [-1300, 1500],
  survey: DEVLALI_SURVEY,
  tracks: [
    { v: -11.3, main: true, name: 'Up main (PF-1 line)' },
    { v: -17.4, main: true, name: 'Down main (PF-2 line)' },
    { v: -37.5, main: true, name: 'PF-4 line' },
  ],
  yard: [
    { z: 'PF23', v: -32, x0: -260, x1: 510 }, // PF-3 loop
    // Train holding / cleaning yard beyond PF-4 (survey: 650 m + 950 m)
    { z: 'CLY', v: -64, x0: -290, x1: 1320 },
    { z: 'CLY', v: -69, x0: -220, x1: 1290 },
  ],
  links: [
    { z: 'APM', from: [-320, -17.4], to: [-260, -32] },
    { z: 'APD', from: [510, -32], to: [570, -17.4] },
    { z: 'APM', from: [-370, -37.5], to: [-290, -64] },
    { z: 'CLY', from: [-270, -64], to: [-220, -69] },
    { z: 'CLY', from: [1290, -69], to: [1340, -64] },
    { z: 'APD', from: [1320, -64], to: [1400, -37.5] },
    // Military siding leaving the north end towards the cantonment (OSM spur 659832590)
    { z: 'APM', from: [-560, -11.3], to: [-300, -5.4] },
    { z: 'APM', pts: [[-300, -5.4], [-250, 0.5], [-200, 9.4], [-170, 19], [-140, 32], [-111, 51], [-85, 72], [-60, 95]] },
  ],
  platforms: [
    // PF-1 shelters either side of the station building, whose verandah covers the platform between
    { slot: 'PF1', name: 'Platform 1', nameHi: PF_HI(1), x0: DV.pf1[0], x1: DV.pf1[1], v0: -9.5, v1: 1, shelter: [[-210, -108], [-42, 500]] },
    { slot: 'PF23', name: 'Platform 2 & 3 (island)', nameHi: PF_HI('2 / 3'), faceNames: ['Platform 3', 'Platform 2'], x0: DV.isl[0], x1: DV.isl[1], v0: -30.5, v1: -19, shelter: [-180, 430] },
    { slot: 'PF4', name: 'Platform 4', nameHi: PF_HI(4), x0: DV.pf4[0], x1: DV.pf4[1], v0: -49, v1: -39 },
  ],
  fobs: [
    {
      id: 'FOB1',
      x: DV.fob1,
      vTop: -50,
      vBot: 0.5,
      ends: ['Platform 4', 'Platform 1'],
      connectors: [['stair', 'PF1', -1], ['stair', 'ISL', -1], ['stair', 'PF4', -1]],
      kind: 'Stair bridge across all four platforms (Nashik end)',
      ofc: 'OF-03',
    },
    {
      id: 'FOB2',
      x: DV.fob2,
      vTop: -80,
      vBot: 8,
      ends: ['East side, stairs down to the east entry & parking', 'Platform 1 / station building'],
      connectors: [
        ['stair', 'PF1', -1],
        ['lift', 'PF1', 1],
        ['stair', 'ISL', -1],
        ['lift', 'ISL', 1],
        ['stair', 'PF4', -1],
        ['lift', 'PF4', 1],
        ['stair', 'END', 1, -80, -75],
      ],
      kind: 'Stair bridge with lifts to every platform, over the cleaning yard to the east side',
      ofc: 'OF-02',
    },
    {
      id: 'FOB3',
      x: DV.fob3,
      vTop: -50,
      vBot: 10,
      ends: ['Platform 4', 'Shed on the station side'],
      connectors: [['stair', 'PF1', -1], ['stair', 'ISL', -1], ['stair', 'PF4', -1], ['stair', 'END', 1, 4, 9]],
      kind: 'Stair bridge across all four platforms, down into the shed (LTT end)',
      ofc: 'OF-03',
    },
  ],
  buildings: [
    // Heritage station building (1900; Railway Board heritage list): long single-storey block with a
    // red Mangalore-tile roof right behind PF-1 (imagery x −105…−45); survey: the waiting hall
    { z: 'STN', n: 'Station building · waiting hall', x0: -105, x1: -45, v0: 1.2, v1: 8.5, h: 5, indoor: true, roof: 'tile' },
    { z: 'STN', n: 'Ticket centre (booking counters)', x0: -42, x1: -24, v0: 1.2, v1: 8, h: 4.5, indoor: true, roof: 'tile' },
    { z: 'STN', n: 'Parcel office', x0: -20, x1: 8, v0: 1.2, v1: 7, h: 4, roof: 'tile' },
    // Survey sketch: the shed FOB-3 comes down into, and the office block beside it
    { z: 'SVC', n: 'Shed (FOB-3 landing)', x0: 290, x1: 332, v0: 2, v1: 14, h: 5, roof: 'sheet' },
    { z: 'SVC', n: 'Office block', x0: 342, x1: 400, v0: 4, v1: 16, h: 6 },
  ],
  // Main entry: the porch on the circulating area (Cantonment side, from Nashik Road)
  entrance: { style: 'heritage', x: -75, verandah: -4.8 },
  areas: [
    { id: 'ENT1', x0: -112, x1: -30, v0: 8.5, v1: 22, kind: 'pave', label: 'CIRCULATING AREA' },
    { id: 'PRK', x0: -140, x1: -112, v0: 8.5, v1: 30, kind: 'park', label: 'PARKING A' },
    { id: 'PRK', x0: -95, x1: -10, v0: 30, v1: 58, kind: 'park', label: 'PARKING B' },
    { id: 'EAST', x0: 30, x1: 110, v0: -92, v1: -74, kind: 'pave', label: 'EAST SIDE ENTRY' },
    { id: 'EAST', x0: 110, x1: 190, v0: -92, v1: -74, kind: 'park', label: 'EAST SIDE PARKING' },
    { id: 'HA1', x0: HA.x0, x1: HA.x1, v0: HA.v0, v1: HA.v1, kind: 'pave', label: 'HOLDING AREA (6 BLOCKS)' },
  ],
  walks: [{ z: ['HA1', 'SVC'], k: 'two', pts: [[280, 74], [280, 11]], lab: 'COVERED WALKWAY (SHED COVER) → STATION' }],
  roads: [
    { x0: -300, x1: -30, v0: 22, v1: 28, name: 'STATION ROAD' },
    { x0: -306, x1: -300, v0: 22, v1: 62, name: 'LINK ROAD' },
    { x0: -1300, x1: 1500, v0: 62, v1: 68, name: 'LAM ROAD' },
    { x0: -1300, x1: 1500, v0: -100, v1: -94, name: 'EAST SIDE ROAD' },
  ],
  entries: [
    { z: 'STN', name: 'Main entrance porch', x: -73, v: 13 },
    { z: 'STN', name: 'Booking hall doorway onto Platform 1', x: -73, v: 0.4 },
    { z: 'STN', name: 'Ticket centre doorway', x: -33, v: 9 },
    { z: 'FOB2', name: 'FOB-2 east side stairs', x: 66, v: -77 },
    { z: 'HA1', name: 'Holding area entry gate', x: 262, v: 75 },
    // LOA (Sch-A 31): 4K cameras at the other ways in and out
    // Open parking entry, no frame to fix to: its own GI pole (LOA Sch-A 13)
    { z: 'PRK', name: 'Parking side entry (Station Road)', x: -112, v: 17, pole: true },
    { z: 'HA1', name: 'Holding area exit to the covered walkway', x: 290, v: 78 },
    { z: 'FOB1', name: 'FOB-1 landing, station side', x: DV.fob1 + 2.5, v: 2 },
    { z: 'FOB3', name: 'FOB-3 landing, shed end', x: DV.fob3 + 2.5, v: 4 },
  ],
  gates: [
    { id: 'G1', widthM: 8, name: 'Main entry · porch (Cantonment side)', side: 'Station side', zone: 'ENT1', x: -75, v: 15, use: 'both', inShare: 0.45, outShare: 0.5 },
    { id: 'G2', widthM: 6, name: 'Parking side (Station Road)', side: 'Station side', zone: 'PRK', x: -112, v: 15, use: 'both', inShare: 0.15, outShare: 0.2 },
    { id: 'G3', widthM: 4, name: 'East side entry (FOB-2 stairs)', side: 'Far side', zone: 'EAST', x: 66, v: -78, use: 'both', inShare: 0.25, outShare: 0.3 },
    { id: 'G4', widthM: 10, name: 'Holding area entry (Lam Road)', side: 'Station side', zone: 'HA1', x: 262, v: 75, use: 'in', inShare: 0.15, outShare: 0 },
  ],
  trains: [
    { v: -11.3, dir: 1, coaches: 22, stopX: 145, kind: 'mail', phase: 0, pf: 'PF1' },
    { v: -17.4, dir: -1, coaches: 18, stopX: 125, kind: 'express', phase: 55, pf: 'PF2' },
    { v: -37.5, dir: -1, coaches: 22, stopX: 145, kind: 'mail', phase: 85, pf: 'PF4' },
    { v: -32, dir: 1, coaches: 12, stopX: 125, kind: 'emu', phase: 105, pf: 'PF3', scenarioOnly: true },
  ],
  zones: [
    zone('APM', 'Nashik-side approaches & military siding', 'PF-4 line 1000 m · PF-1 line 840 m · PTZ pairs on poles', [-1300, -58, -235, 20]),
    zone('ROAD', 'Station approach road', 'Station Road, 200 m to the junction', [-320, 14, -150, 36]),
    zone('PRK', 'Parking', 'Parking A (Station Road end) & Parking B (across Station Road)'),
    zone('STN', 'Station building', 'Heritage block (1900): waiting hall; ticket centre, parcel office'),
    zone('ENT1', 'Circulating area', 'Main entry porch, Cantonment side'),
    zone('PF1', 'Platform 1', '750 m · PTZ at both ends'),
    zone('PF23', 'Platform 2 & 3 (island)', '650 m · PF-3 on the loop · PTZ at both ends'),
    zone('PF4', 'Platform 4', '750 m · PTZ at both ends'),
    zone('FOB1', 'FOB-1', 'Stair bridge, Nashik end'),
    zone('FOB2', 'FOB-2', 'Stairs + 3 lifts, to the east side'),
    zone('FOB3', 'FOB-3', 'Stair bridge, LTT end, into the shed'),
    zone('SVC', 'Shed & office block', 'FOB-3 landing shed, office rooms'),
    zone('HA1', 'Holding area', '6 blocks · domes over every bay'),
    zone('EAST', 'East side entry & parking', 'FOB-2 stairs to the east road'),
    zone('CLY', 'Train holding / cleaning yard', '2 lines beyond PF-4 (650 + 950 m)', [-300, -75, 1330, -57]),
    zone('APD', 'LTT-side approaches', 'PF-1 line 840 m · PF-4 line 940 m · PTZ pairs on poles', [525, -58, 1500, 20]),
  ],
  groups: GROUPS,
  simAreas: { ...SIM, HA1: 'HALL' },
  ofc: (LANE, CR, yv) => [
    { id: 'OF-01', name: 'Platform 1 trench, circulating area, parking & approach road', z: ['PF1', 'STN', 'ENT1', 'PRK', 'ROAD'], segs: [[[CR.x, CR.y], [CR.x, LANE.ofc1]], [[DV.pf1[0], LANE.ofc1], [DV.pf1[1], LANE.ofc1]], [[CR.x, CR.y], [CR.x, yv(18)], [-300, yv(18)], [-300, yv(31)]], [[-60, yv(18)], [-60, yv(44)]]] },
    { id: 'OF-02', name: 'FOB-2 riser, island & PF-4 trenches, east side', z: ['FOB2', 'PF23', 'PF4', 'EAST'], segs: [[[50, LANE.ofc1], [50, yv(-84)], [170, yv(-84)]], [[DV.isl[0], LANE.ofc23], [DV.isl[1], LANE.ofc23]], [[DV.pf4[0], LANE.ofc4], [DV.pf4[1], LANE.ofc4]]] },
    { id: 'OF-03', name: 'FOB-1 & FOB-3 risers', z: ['FOB1', 'FOB3'], segs: [[[DV.fob1 + 2, LANE.ofc1], [DV.fob1 + 2, LANE.ofc4]], [[DV.fob3 + 2, LANE.ofc1], [DV.fob3 + 2, LANE.ofc4]]] },
    { id: 'OF-04', name: 'Cleaning yard', z: ['CLY'], segs: [[[50, yv(-84)], [50, yv(-60.5)]], [[-300, yv(-60.5)], [1330, yv(-60.5)]]] },
    { id: 'OF-05', name: 'Shed, covered walkway & holding area', z: ['SVC', 'HA1'], segs: [[[DV.fob3 + 2, LANE.ofc1], [DV.fob3 + 2, yv(16)], [276, yv(16)], [276, yv(104)]], [[HA.x0 + 5, yv(104)], [HA.x1 - 5, yv(104)]]] },
    { id: 'OF-06', name: 'Nashik-side approaches', z: ['APM'], segs: [[[DV.pf1[0], LANE.ofc1], [-1240, LANE.ofc1]], [[DV.pf4[0], LANE.ofc4], [-1240, LANE.ofc4]]] },
    { id: 'OF-07', name: 'LTT-side approaches', z: ['APD'], segs: [[[DV.pf1[1], LANE.ofc1], [1370, LANE.ofc1]], [[DV.pf4[1], LANE.ofc4], [1470, LANE.ofc4]]] },
  ],
};

/**
 * Odha, as the CCTV site survey (sketch + camera list, SNR team, received 09-12-2026) found it:
 * Platform 1 on the station-building side, the PF-2 / PF-3 island on the far side, two FOBs (FOB-1
 * at the Manmad end, FOB-2 beside the station building), the waiting hall, the entry / exit
 * forecourt at the Mumbai end of the building, a holding area behind the station, and the long
 * track approaches (yards towards Manmad).
 *
 * Lengths from the survey list: PF-1 650 m, PF-2 / PF-3 island 650 m, holding area 200 m;
 * approaches PF-1 and PF-3 → Manmad 4300 m (4100 m on the sketch), PF-1 → Nashik 1000 m, PF-3 →
 * Nashik 1050 m, poles every ≈200 m. The station building, forecourt, Station Road and the siding
 * south of the Down main stay where OSM / imagery put them; the island replaces the old
 * Platform 2, on a new PF-3 line. VISUAL PLACEMENT, confirm at site; every bullet, dome and PTZ
 * camera is a surveyed one (ODHA_SURVEY below).
 */
const OD_SRC = 'Site survey 09-12-2026 (sketch + camera list) over OSM rail ways + Esri World Imagery (2026-12-03); positions: visual placement';
const OD = { pf1: [-620, 30], isl: [-620, 30], fob1: -560, fob2: -25 };
const OHA = { x0: -170, x1: 30, v0: 36, v1: 84 };

/**
 * Approach poles every ≈200 m to the station limit. `bulletPoles`: the poles nearest the station
 * that carry 2 bullets (back-to-back); every other pole carries 2 PTZ (one each way). `ptzAll`: PTZ
 * on every pole (the bullets ride on the first ones).
 */
const odApproach = (z, label, v, from, len, n, { bulletPoles, ptzAll }, item, count) => ({
  item,
  count,
  z,
  label,
  v,
  pole: true,
  mount: 'GI pole, 8 m',
  points: Array.from({ length: n }, (_, i) => {
    const withB = i < bulletPoles;
    const ptz = ptzAll || !withB;
    return {
      x: Math.round(from + (len * (i + 1)) / n),
      label: `${label} pole ${i + 1}${i === n - 1 ? ' (station limit)' : ''}`,
      ...(withB ? { b: [0, 180] } : {}),
      ...(ptz ? { p: 2 } : {}),
    };
  }),
});

/** FOB deck bullet pairs (LOA: 5 of the survey's 7 places — both ends, over each platform, mid-lines). */
const odDeck = (fob, x, vEnd) => [
  { x, v: vEnd, label: `${fob} deck: station-side end` },
  { x, v: -1, label: `${fob} deck over Platform 1` },
  { x, v: -21, label: `${fob} deck over the Down main` },
  { x, v: -32, label: `${fob} deck over Platform 2 / 3` },
  { x, v: -50, label: `${fob} deck: far-side end` },
];

const ODHA_SURVEY = {
  date: '2026-12-09',
  note: 'Site survey 09-12-2026.',
  groups: [
    // ---- platforms ----
    {
      item: 'Platform 1 (650 m): 16 bullet',
      count: { B: 16 },
      z: 'PF1',
      lane: 'cam1',
      b: [0, 180],
      mount: 'Platform shelter column',
      points: [-605, -515, -430, -345, -260, -175, -90, 15].map((x, i) => ({ x, label: `Platform 1 column ${i + 1}` })),
    },
    {
      item: 'Platform 2 & 3 (650 m): 24 bullet — Platform 2 face, 12',
      count: { B: 12 },
      z: 'PF23',
      lane: 'cam2',
      b: [0, 180],
      mount: 'Platform shelter column',
      points: [-600, -480, -360, -240, -120, 0].map((x, i) => ({ x, label: `Platform 2 column ${i + 1}` })),
    },
    {
      item: 'Platform 2 & 3 (650 m): 24 bullet — Platform 3 face, 12',
      count: { B: 12 },
      z: 'PF23',
      lane: 'cam3',
      b: [0, 180],
      mount: 'Platform shelter column',
      points: [-600, -480, -360, -240, -120, 0].map((x, i) => ({ x, label: `Platform 3 column ${i + 1}` })),
    },
    // ---- foot over bridges: 14 bullets each ----
    { item: 'FOB-1: 14 bullet (10 + 4 on the sketch)', count: { B: 14 }, reason: LOA_CUT('10 bullet'), z: 'FOB1', b: [90, 270], mount: 'FOB roof truss', points: odDeck('FOB-1', OD.fob1, 8) },
    { item: 'FOB-2: 14 bullet', count: { B: 14 }, reason: LOA_CUT('10 bullet'), z: 'FOB2', b: [90, 270], mount: 'FOB roof truss', points: odDeck('FOB-2', OD.fob2, 5) },
    // ---- station building, entry & exit ----
    {
      item: 'Waiting hall: 2 dome',
      count: { D: 2 },
      reason: LOA_CUT('1 dome'),
      z: 'STN',
      d: 1,
      mount: 'Ceiling (indoor)',
      points: [{ x: 11, v: 8, label: 'Waiting hall' }],
    },
    {
      item: 'Entry & exit: 10 camera (entry 4 bullet + 1 PTZ, exit 4 bullet + 1 PTZ)',
      count: { B: 8, P: 2 },
      reason: LOA_CUT('entry 2 bullet + 1 PTZ, exit 2 bullet + 1 PTZ'),
      z: 'ENT1',
      pole: true,
      mount: 'GI pole, 5 m',
      points: [
        { x: 30, v: 18, b: [0, 180], p: 1, label: 'Entry (2 bullet + PTZ)' },
        { x: 55, v: 18, b: [0, 180], p: 1, label: 'Exit (2 bullet + PTZ)' },
      ],
    },
    { item: 'Entry: 1 dome (on the sketch)', count: { D: 1 }, z: 'ENT1', d: 1, mount: 'Entry arch, inside', points: [{ x: 30, v: 6, label: 'Entry gate, inside the arch' }] },
    // ---- holding area: 20 domes (10 × 2) ----
    {
      item: 'Holding area (200 m): 20 camera (dome)',
      count: { D: 20 },
      reason: LOA_CUT('2 dome, one in each half; the 4K cameras at the entry gate and the exit watch it too'),
      z: 'HA1',
      d: 1,
      mount: 'Holding-area shed column',
      points: [
        { x: OHA.x0 + 50, v: (OHA.v0 + OHA.v1) / 2, label: 'Holding area, Manmad half' },
        { x: OHA.x1 - 50, v: (OHA.v0 + OHA.v1) / 2, label: 'Holding area, Mumbai half' },
      ],
    },
    // ---- track approaches (station limits) ----
    // LOA: 12 poles (1 with 2 bullet, 11 with 2 PTZ) on each Manmad approach, 5 (1 bullet + 4 PTZ poles) towards Nashik
    { ...odApproach('APM', 'PF-1 line towards Manmad', -2.5, OD.pf1[0], -4300, 12, { bulletPoles: 1 }, 'PF-1 towards Manmad (4300 m; 4100 m on the sketch): 22 pole, 40 PTZ + 4 bullet', { B: 4, P: 40 }), reason: LOA_CUT('12 pole, 22 PTZ + 2 bullet') },
    { ...odApproach('APM', 'PF-3 line towards Manmad', -45, OD.isl[0], -4300, 12, { bulletPoles: 1 }, 'PF-3 towards Manmad (4300 m): 22 pole, 40 PTZ + 4 bullet', { B: 4, P: 40 }), reason: LOA_CUT('12 pole, 22 PTZ + 2 bullet') },
    { ...odApproach('APD', 'PF-1 line towards Nashik', -2.5, OD.pf1[1], 1000, 5, { bulletPoles: 1 }, 'PF-1 towards Nashik (1000 m): 5 pole, 10 PTZ + 2 bullet', { B: 2, P: 10 }), reason: LOA_CUT('5 pole, 8 PTZ + 2 bullet') },
    // Between the Down main and the PF-3 line, clear of the siding that leaves the Down main at 370 m
    { ...odApproach('APD', 'PF-3 line towards Nashik', -32, OD.isl[1], 1050, 5, { bulletPoles: 1 }, 'PF-3 towards Nashik (1050 m): 5 pole, 10 PTZ + 2 bullet', { B: 2, P: 10 }), reason: LOA_CUT('5 pole, 8 PTZ + 2 bullet') },
  ],
};

export const ODHA = {
  halls: 1,
  id: 'odha',
  ends: ['← KHERWADI / MANMAD (north-east)', 'NASHIK ROAD / MUMBAI (south-west) →'],
  sources: OD_SRC,
  world: [-5000, 1150],
  survey: ODHA_SURVEY,
  tracks: [
    { v: -8, main: true, name: 'PF-1 line' },
    { v: -16, main: true, name: 'Up main' },
    { v: -25, main: true, name: 'Down main (PF-2 line)' },
    { v: -39, main: true, name: 'PF-3 line' },
  ],
  links: [
    // Siding leaving south from the Down main (OSM 677322804)
    { z: 'APD', from: [370, -25], to: [450, -40] },
    { z: 'APD', pts: [[450, -40], [500, -58], [545, -85], [580, -115]] },
  ],
  platforms: [
    { slot: 'PF1', name: 'Platform 1', nameHi: PF_HI(1), x0: OD.pf1[0], x1: OD.pf1[1], v0: -6.5, v1: 3, shelter: [-600, 10] },
    { slot: 'PF23', name: 'Platform 2 & 3 (island)', nameHi: PF_HI('2 / 3'), faceNames: ['Platform 3', 'Platform 2'], x0: OD.isl[0], x1: OD.isl[1], v0: -37.5, v1: -26.5, shelter: [-600, 10] },
  ],
  fobs: [
    {
      id: 'FOB1',
      x: OD.fob1,
      vTop: -52,
      vBot: 11,
      ends: ['Far side (PF-3), stairs down', 'Station side, stairs down by the PP board'],
      connectors: [['stair', 'PF1', 1], ['stair', 'ISL', 1], ['stair', 'END', 1, 6, 11], ['stair', 'END', 1, -52, -47]],
      kind: 'Stair bridge across all lines (Manmad end)',
      ofc: 'OF-03',
    },
    {
      id: 'FOB2',
      x: OD.fob2,
      vTop: -52,
      vBot: 5,
      ends: ['Far side (PF-3), stairs down', 'Platform 1 / station building'],
      connectors: [['stair', 'PF1', -1], ['stair', 'ISL', -1], ['stair', 'END', 1, -52, -47]],
      kind: 'Stair bridge beside the station building',
      ofc: 'OF-02',
    },
  ],
  // Small flat-roofed booking office behind PF-1 (imagery x 0…22); the forecourt opens beside it at
  // the Mumbai end, where Station Road comes in from the north (survey: entry & exit there)
  buildings: [{ z: 'STN', n: 'Station building · booking office & waiting hall', x0: 0, x1: 22, v0: 4, v1: 11.5, h: 4.5, indoor: true }],
  entrance: { style: 'gateway', gate: [27, 33], from: 26 },
  areas: [
    { id: 'ENT1', x0: 22, x1: 62, v0: 4, v1: 26, kind: 'pave', label: 'ENTRY / EXIT FORECOURT' },
    { id: 'PRK', x0: 62, x1: 100, v0: 6, v1: 26, kind: 'park', label: 'PARKING' },
    { id: 'EAST', x0: -60, x1: 10, v0: -60, v1: -46, kind: 'pave', label: 'PF-3 SIDE ENTRY' },
    { id: 'HA1', x0: OHA.x0, x1: OHA.x1, v0: OHA.v0, v1: OHA.v1, kind: 'pave', label: 'HOLDING AREA' },
  ],
  walks: [{ z: ['HA1', 'ENT1'], k: 'two', pts: [[26, 36], [26, 26]], lab: 'HOLDING AREA → ENTRY' }],
  roads: [
    { x0: 41, x1: 47, v0: 26, v1: 92, name: 'STATION ROAD' },
    { x0: -5000, x1: 1150, v0: 92, v1: 98, name: 'SH 30' },
    { x0: -5000, x1: 1150, v0: -72, v1: -66, name: 'SOUTH ROAD' },
  ],
  entries: [
    { z: 'ENT1', name: 'Entry gate onto Platform 1', x: 30, v: 5 },
    { z: 'FOB2', name: 'FOB-2 far-side stairs', x: -11, v: -49.5 },
    { z: 'HA1', name: 'Holding area entry gate', x: -70, v: 83 },
    // LOA (Sch-A 31): 4K cameras at the other ways in and out
    { z: 'ENT1', name: 'Exit to the forecourt (Station Road)', x: 55, v: 12 },
    { z: 'FOB1', name: 'FOB-1 far-side stairs', x: OD.fob1, v: -49.5 },
    { z: 'HA1', name: 'Holding area exit to the platform', x: -70, v: 38, dirs: [270] },
  ],
  gates: [
    { id: 'G1', widthM: 6, name: 'Main entry · gate from the forecourt (Station Road)', side: 'Station side', zone: 'ENT1', x: 30, v: 8, use: 'both', inShare: 0.55, outShare: 0.5 },
    { id: 'G2', widthM: 4, name: 'Far side entry · FOB-2 stairs (PF-3 side)', side: 'Far side', zone: 'EAST', x: -11, v: -50, use: 'both', inShare: 0.3, outShare: 0.35 },
    { id: 'G3', widthM: 8, name: 'Holding area entry (SH 30)', side: 'Station side', zone: 'HA1', x: -70, v: 84, use: 'in', inShare: 0.15, outShare: 0 },
    { id: 'G4', widthM: 5, name: 'Exit · forecourt (Station Road)', side: 'Station side', zone: 'ENT1', x: 55, v: 22, use: 'out', inShare: 0, outShare: 0.15 },
  ],
  trains: [
    { v: -8, dir: 1, coaches: 22, stopX: -295, kind: 'mail', phase: 0, pf: 'PF1' },
    { v: -25, dir: -1, coaches: 22, stopX: -295, kind: 'express', phase: 55, pf: 'PF2' },
    { v: -39, dir: 1, coaches: 18, stopX: -295, kind: 'emu', phase: 100, pf: 'PF3' },
    { v: -16, dir: 1, coaches: 40, stopX: null, kind: 'freight', phase: 30 },
  ],
  zones: [
    zone('APM', 'Manmad-side approaches & yards', 'PF-1 and PF-3 lines, 4300 m · 22 poles each', [-5000, -55, -625, 20]),
    zone('FOB1', 'FOB-1', 'Stair bridge, Manmad end'),
    zone('PF1', 'Platform 1', '650 m · PF-1 line'),
    zone('PF23', 'Platform 2 & 3 (island)', '650 m · Down main / PF-3 line'),
    zone('FOB2', 'FOB-2', 'Stair bridge beside the station building'),
    zone('EAST', 'PF-3 side entry', 'From the south road, FOB-2 stairs', [-66, -66, 16, -53]),
    zone('HA1', 'Holding area', 'Behind the station, 200 m'),
    zone('STN', 'Station building', 'Booking office & waiting hall'),
    zone('ENT1', 'Entry / exit forecourt', 'Entry gate onto Platform 1, exit to Station Road'),
    zone('PRK', 'Parking', 'Beside the forecourt'),
    zone('APD', 'Nashik-side approaches & siding', 'PF-1 line 1000 m · PF-3 line 1050 m', [105, -55, 1150, 20]),
  ],
  groups: GROUPS,
  simAreas: { ...SIM, HA1: 'HALL', FOB2: 'FOB' },
  ofc: (LANE, CR, yv) => [
    { id: 'OF-01', name: 'Platform 1 trench & forecourt', z: ['PF1', 'STN', 'ENT1', 'PRK'], segs: [[[CR.x, CR.y], [CR.x, LANE.ofc1]], [[OD.pf1[0], LANE.ofc1], [OD.pf1[1], LANE.ofc1]], [[CR.x, CR.y], [CR.x, yv(16)], [60, yv(16)]]] },
    { id: 'OF-02', name: 'FOB-2 riser, island trench, PF-3 side entry', z: ['FOB2', 'PF23', 'EAST'], segs: [[[OD.fob2 + 2, LANE.ofc1], [OD.fob2 + 2, yv(-56)]], [[OD.isl[0], LANE.ofc23], [OD.isl[1], LANE.ofc23]]] },
    { id: 'OF-03', name: 'FOB-1 riser', z: ['FOB1'], segs: [[[OD.fob1 + 2, LANE.ofc1], [OD.fob1 + 2, LANE.ofc23]]] },
    { id: 'OF-04', name: 'Holding area', z: ['HA1'], segs: [[[CR.x, yv(16)], [24, yv(16)], [24, yv(60)], [OHA.x0 + 5, yv(60)]]] },
    { id: 'OF-05', name: 'Manmad-side approaches', z: ['APM'], segs: [[[OD.pf1[0], LANE.ofc1], [-4930, LANE.ofc1]], [[OD.isl[0], LANE.ofc23], [-4930, LANE.ofc23]]] },
    { id: 'OF-06', name: 'Nashik-side approaches', z: ['APD'], segs: [[[OD.pf1[1], LANE.ofc1], [1040, LANE.ofc1]], [[OD.isl[1], LANE.ofc23], [1090, LANE.ofc23]]] },
  ],
};

/**
 * Kherwadi, as the CCTV site survey (sketch + camera list, SNR team, received 09-12-2026) found it:
 * four platforms (PF-1 on the station-building side, PF-2 / PF-3 island, PF-4 on the far side), two
 * FOBs, the entry beside the station building (waiting hall and ticket counter inside), parking on
 * both sides, a pilgrim holding area and the four track approaches.
 *
 * Lengths from the survey list: PF-1 550 m, PF-2 550 m / PF-3 570 m (one island, drawn 570 m),
 * PF-4 590 m; approaches PF-1 → Nashik 450 m, PF-4 → Nashik 650 m, PF-1 → Manmad 1500 m, PF-4 →
 * Manmad 1500 m (1400 m on the sketch). The sketch is drawn with Nashik on the left; here +x is
 * towards Odha / Nashik Road as before. The station building, village lane and the level crossing
 * stay where OSM / imagery put them; the goods sheds and siding are not on the survey (PF-4 and its
 * parking take that side) and are left out. Holding-area position: not on the sketch — beyond the
 * village road, confirm at site. VISUAL PLACEMENT throughout; every bullet, dome and PTZ camera is a
 * surveyed one (KHERWADI_SURVEY below).
 */
const KW_SRC = 'Site survey 09-12-2026 (sketch + camera list) over OSM rail ways + Esri World Imagery (2026-12-03); positions: visual placement';
const KW = { pf1: [-320, 230], isl: [-340, 230], pf4: [-360, 230], fob1: 150, fob2: -200 };
const KHA = { x0: -150, x1: -40, v0: 52, v1: 92 };

/** Approach poles: n poles evenly to the station limit; bullets / PTZ as the survey lists them. */
const kwApproach = (z, label, v, from, len, n, cams, item) => ({
  item,
  count: cams.count,
  z,
  label,
  v,
  pole: true,
  mount: cams.mount,
  points: Array.from({ length: n }, (_, i) => {
    const last = i === n - 1;
    return { x: Math.round(from + (len * (i + 1)) / n), label: `${label} pole ${i + 1}${last ? ' (station limit)' : ''}`, ...cams.at(last) };
  }),
});

/** FOB deck bullet pairs (LOA: 3 of the survey's 5 places — both ends and over the island). */
const kwDeck = (fob, x) => [
  { x, v: 15, label: `${fob} deck: station-side end` },
  { x, v: -19.5, label: `${fob} deck over Platform 2 / 3` },
  { x, v: -48, label: `${fob} deck: far-side end` },
];

const KHERWADI_SURVEY = {
  date: '2026-12-09',
  note: 'Site survey 09-12-2026.',
  groups: [
    // ---- platforms: 12 bullets each (6 back-to-back points); PF-1 3 more ----
    {
      item: 'Platform 1 (550 m): 12 bullet',
      count: { B: 12 },
      z: 'PF1',
      lane: 'cam1',
      b: [0, 180],
      mount: 'Platform shelter column',
      points: [-300, -175, -75, 25, 110, 200].map((x, i) => ({ x, label: `Platform 1 column ${i + 1}` })),
    },
    {
      item: 'Platform 1: 3 more bullet (entry and station building)',
      count: { B: 3 },
      z: 'PF1',
      lane: 'cam1',
      mount: 'Platform shelter column',
      points: [
        { x: -9, b: [0, 180], label: 'Platform 1 at the entry gate' },
        { x: 65, b: [180], label: 'Platform 1 beyond the station building' },
      ],
    },
    {
      item: 'Platform 2 (550 m): 12 bullet',
      count: { B: 12 },
      z: 'PF23',
      lane: 'cam2',
      b: [0, 180],
      mount: 'Platform shelter column',
      points: [-325, -219, -113, -7, 99, 205].map((x, i) => ({ x, label: `Platform 2 column ${i + 1}` })),
    },
    {
      item: 'Platform 3 (570 m): 12 bullet',
      count: { B: 12 },
      z: 'PF23',
      lane: 'cam3',
      b: [0, 180],
      mount: 'Platform shelter column',
      points: [-325, -219, -113, -7, 99, 205].map((x, i) => ({ x, label: `Platform 3 column ${i + 1}` })),
    },
    {
      item: 'Platform 2 / 3 island: 2 PTZ (both ends)',
      count: { P: 2 },
      z: 'PF23',
      lane: 'cam3',
      p: 1,
      mount: 'Platform-end structure',
      points: [
        { x: KW.isl[0] + 6, label: 'Platform 2 / 3 Manmad end (PTZ)' },
        { x: KW.isl[1] - 6, label: 'Platform 2 / 3 Nashik end (PTZ)' },
      ],
    },
    {
      item: 'Platform 4 (590 m): 12 bullet',
      count: { B: 12 },
      z: 'PF4',
      lane: 'cam4',
      b: [0, 180],
      mount: 'Platform shelter column',
      points: [-340, -230, -120, -10, 100, 205].map((x, i) => ({ x, label: `Platform 4 column ${i + 1}` })),
    },
    // ---- foot over bridges: 10 bullets each ----
    { item: 'FOB-1: 10 bullet', count: { B: 10 }, reason: LOA_CUT('6 bullet'), z: 'FOB1', b: [90, 270], mount: 'FOB roof truss', points: kwDeck('FOB-1', KW.fob1) },
    { item: 'FOB-2: 10 bullet', count: { B: 10 }, reason: LOA_CUT('6 bullet'), z: 'FOB2', b: [90, 270], mount: 'FOB roof truss', points: kwDeck('FOB-2', KW.fob2) },
    // ---- station side: waiting hall + ticket counter, parking ----
    {
      item: 'Waiting hall + ticket counter: 4 dome',
      count: { D: 4 },
      reason: LOA_CUT('2 dome, one in the waiting hall and one at the ticket counter'),
      z: 'STN',
      d: 1,
      mount: 'Ceiling (indoor)',
      points: [
        { x: 9, v: 13.5, label: 'Waiting hall' },
        { x: 22, v: 13.5, label: 'Ticket counter and queue' },
      ],
    },
    {
      item: 'Parking, PF-1 side: 4 camera (3 bullet + 1 PTZ)',
      count: { B: 3, P: 1 },
      z: 'PRK',
      pole: true,
      points: [{ x: 57, v: 25, b: [0, 90, 180], p: 1, label: 'Parking pole (3 bullet + PTZ)' }],
    },
    // ---- far side: PF-4 parking ----
    {
      item: 'Parking, PF-4 side: 5 camera (4 bullet + 1 PTZ)',
      count: { B: 4, P: 1 },
      z: 'EAST',
      b: [0, 180],
      pole: true,
      points: [
        { x: -235, v: -56, p: 1, label: 'PF-4 side parking pole 1 (PTZ + 2 bullet)' },
        { x: -150, v: -56, label: 'PF-4 side parking pole 2' },
      ],
    },
    // ---- holding area: 10 domes (5 × 2) ----
    {
      item: 'Holding area: 10 camera (dome)',
      count: { D: 10 },
      reason: LOA_CUT('no dome; the 4K cameras at the holding-area gate and the PF-1 side parking PTZ watch it'),
      z: 'HA1',
      d: 1,
      mount: 'Holding-area shed column',
      points: [],
    },
    // ---- track approaches (station limits) ----
    // LOA: half the survey's approach poles (bullets towards Nashik, 2 PTZ each towards Manmad)
    { ...kwApproach('APD', 'PF-1 line towards Nashik', 3, KW.pf1[1], 450, 2, { count: { B: 8, P: 1 }, mount: 'GI pole, 8 m', at: (last) => ({ b: [0, 180], ...(last ? { p: 1 } : {}) }) }, 'PF-1 towards Nashik (450 m): 4 pole, 8 bullet + 1 PTZ'), reason: LOA_CUT('2 pole, 4 bullet + 1 PTZ') },
    { ...kwApproach('APD', 'PF-4 line towards Nashik', -40, KW.pf4[1], 650, 3, { count: { B: 12, P: 1 }, mount: 'GI pole, 8 m', at: (last) => ({ b: [0, 180], ...(last ? { p: 1 } : {}) }) }, 'PF-4 towards Nashik (650 m): 6 pole, 12 bullet + 1 PTZ'), reason: LOA_CUT('3 pole, 6 bullet + 1 PTZ') },
    { ...kwApproach('APM', 'PF-1 line towards Manmad', 3, KW.pf1[0], -1500, 4, { count: { P: 16 }, mount: 'GI pole, 8 m (2 PTZ, one each way)', at: () => ({ p: 2 }) }, 'PF-1 towards Manmad (1500 m): 8 pole, 16 PTZ'), reason: LOA_CUT('4 pole, 8 PTZ') },
    { ...kwApproach('APM', 'PF-4 line towards Manmad', -40, KW.pf4[0], -1500, 4, { count: { P: 14 }, mount: 'GI pole, 8 m (2 PTZ, one each way)', at: () => ({ p: 2 }) }, 'PF-4 towards Manmad (1500 m; 1400 m on the sketch): 7 pole, 14 PTZ'), reason: LOA_CUT('4 pole, 8 PTZ') },
  ],
};

export const KHERWADI = {
  halls: 1,
  id: 'kherwadi',
  ends: ['← KASBE SUKENE / MANMAD (north-east)', 'ODHA / NASHIK ROAD (south-west) →'],
  sources: KW_SRC,
  world: [-1900, 920],
  survey: KHERWADI_SURVEY,
  tracks: [
    { v: -2, main: true, name: 'PF-1 line' },
    { v: -10.7, main: true, name: 'Up main (Platform 2)' },
    { v: -28.2, main: true, name: 'Down main (Platform 3)' },
    { v: -34, main: true, name: 'PF-4 line' },
  ],
  platforms: [
    { slot: 'PF1', name: 'Platform 1', nameHi: PF_HI(1), x0: KW.pf1[0], x1: KW.pf1[1], v0: -0.5, v1: 9, shelter: [-280, 190] },
    { slot: 'PF23', name: 'Platform 2 & 3 (island)', nameHi: PF_HI('2 / 3'), faceNames: ['Platform 3', 'Platform 2'], x0: KW.isl[0], x1: KW.isl[1], v0: -26.5, v1: -12.5, shelter: [-300, 190] },
    { slot: 'PF4', name: 'Platform 4', nameHi: PF_HI(4), x0: KW.pf4[0], x1: KW.pf4[1], v0: -44, v1: -35.7, shelter: [-310, 190] },
  ],
  fobs: [
    {
      id: 'FOB1',
      x: KW.fob1,
      vTop: -50,
      vBot: 17,
      ends: ['Far side (PF-4), stairs down', 'Station side, stairs down'],
      connectors: [['stair', 'PF1', -1], ['stair', 'ISL', -1], ['stair', 'PF4', -1], ['stair', 'END', 1, 12, 17], ['stair', 'END', 1, -50, -45]],
      kind: 'Stair bridge across all four platforms (Nashik end)',
      ofc: 'OF-03',
    },
    {
      id: 'FOB2',
      x: KW.fob2,
      vTop: -50,
      vBot: 17,
      ends: ['Far side (PF-4), stairs down to the PF-4 parking', 'Station side, stairs down to the village road'],
      connectors: [['stair', 'PF1', 1], ['stair', 'ISL', 1], ['stair', 'PF4', 1], ['stair', 'END', -1, 12, 17], ['stair', 'END', -1, -50, -45]],
      kind: 'Stair bridge across all four platforms (Manmad end)',
      ofc: 'OF-02',
    },
  ],
  buildings: [
    // Small flat-roofed office on the village (north) side (imagery x 0…30), now behind Platform 1;
    // survey: waiting hall and ticket counter inside
    { z: 'STN', n: 'Station building · waiting hall & ticket counter', x0: 0, x1: 30, v0: 10, v1: 17, h: 4.5, indoor: true },
  ],
  // Survey sketch: the entry beside the station building, from the village lane onto Platform 1
  entrance: { style: 'gateway', gate: [-12, -6], from: 30 },
  areas: [
    { id: 'ENT1', x0: -32, x1: 0, v0: 9, v1: 30, kind: 'pave', label: 'ENTRY FORECOURT' },
    { id: 'PRK', x0: 35, x1: 80, v0: 17, v1: 34, kind: 'park', label: 'PARKING' },
    { id: 'EAST', x0: -260, x1: -120, v0: -62, v1: -46, kind: 'park', label: 'PF-4 SIDE PARKING' },
    { id: 'HA1', x0: KHA.x0, x1: KHA.x1, v0: KHA.v0, v1: KHA.v1, kind: 'pave', label: 'HOLDING AREA' },
  ],
  walks: [{ z: ['HA1', 'ENT1'], k: 'two', pts: [[-28, 52], [-28, 30]], lab: 'HOLDING AREA → ENTRY' }],
  roads: [
    { x0: 239, x1: 251, v0: -110, v1: 110, name: 'ROAD (LC)' },
    { x0: -900, x1: 239, v0: 40, v1: 46, name: 'VILLAGE ROAD' },
    { x0: -22, x1: -16, v0: 30, v1: 40, name: 'LANE' },
    { x0: -900, x1: 239, v0: -100, v1: -94, name: 'SOUTH ROAD' },
  ],
  lcs: [{ x: 245, name: 'Level crossing (Kherwadi)', z: ['LCR'], camV: 8 }],
  entries: [
    { z: 'ENT1', name: 'Entry gate onto Platform 1', x: -9, v: 12 },
    { z: 'FOB1', name: 'FOB-1 far-side stairs', x: 164, v: -47.5 },
    { z: 'FOB2', name: 'FOB-2 far-side stairs', x: -214, v: -47.5 },
    { z: 'HA1', name: 'Holding area entry gate', x: -95, v: 53 },
    // LOA (Sch-A 31): 4K cameras at the other ways in and out
    { z: 'FOB1', name: 'FOB-1 landing, station side', x: KW.fob1 + 2.5, v: 13 },
    { z: 'FOB2', name: 'FOB-2 landing, station side', x: KW.fob2 + 2.5, v: 13 },
    // Open parking entry, no frame to fix to: its own GI pole (LOA Sch-A 13)
    { z: 'PRK', name: 'Parking entry, PF-1 side', x: 57, v: 30, pole: true },
  ],
  gates: [
    { id: 'G1', widthM: 6, name: 'Main entry · village lane, entry beside the station building', side: 'Station side', zone: 'ENT1', x: -19, v: 30, use: 'both', inShare: 0.5, outShare: 0.6 },
    { id: 'G2', widthM: 4, name: 'From the LC road', side: 'Far side', zone: 'LCR', x: 245, v: 10, use: 'both', inShare: 0.1, outShare: 0.1 },
    { id: 'G3', widthM: 4, name: 'PF-4 side · FOB-2 stairs from the parking', side: 'Far side', zone: 'EAST', x: -214, v: -50, use: 'both', inShare: 0.25, outShare: 0.3 },
    { id: 'G4', widthM: 8, name: 'Holding area entry (village road)', side: 'Station side', zone: 'HA1', x: -95, v: 52, use: 'in', inShare: 0.15, outShare: 0 },
  ],
  trains: [
    { v: -2, dir: 1, coaches: 18, stopX: -45, kind: 'mail', phase: 0, pf: 'PF1' },
    { v: -10.7, dir: -1, coaches: 16, stopX: -55, kind: 'express', phase: 40, pf: 'PF2' },
    { v: -28.2, dir: 1, coaches: 12, stopX: -55, kind: 'emu', phase: 80, pf: 'PF3' },
    { v: -34, dir: -1, coaches: 18, stopX: -65, kind: 'mail', phase: 120, pf: 'PF4' },
  ],
  zones: [
    zone('APM', 'Manmad-side approaches', 'PF-1 line 1500 m · PF-4 line 1500 m · PTZ pairs on poles', [-1900, -50, -345, 20]),
    zone('FOB2', 'FOB-2', 'Stair bridge, Manmad end'),
    zone('EAST', 'PF-4 side parking', 'Far side, FOB-2 stairs'),
    zone('HA1', 'Holding area', 'Beyond the village road (position to confirm)'),
    zone('ENT1', 'Entry forecourt', 'Entry gate beside the station building, from the village lane'),
    zone('STN', 'Station building', 'Waiting hall & ticket counter'),
    zone('PRK', 'Parking', 'PF-1 side, beside the station building'),
    zone('PF1', 'Platform 1', '550 m · PF-1 line'),
    zone('PF23', 'Platform 2 & 3 (island)', '550 / 570 m · PTZ at both ends'),
    zone('PF4', 'Platform 4', '590 m · PF-4 line'),
    zone('FOB1', 'FOB-1', 'Stair bridge, Nashik end'),
    zone('LCR', 'Level crossing', 'Road crossing at the Nashik end', [225, -45, 265, 25]),
    zone('APD', 'Nashik-side approaches', 'PF-1 line 450 m · PF-4 line 650 m · bullets on poles', [255, -50, 920, 20]),
  ],
  groups: GROUPS,
  simAreas: { ...SIM, HA1: 'HALL' },
  ofc: (LANE, CR, yv) => [
    { id: 'OF-01', name: 'Platform 1 trench, forecourt & parking', z: ['PF1', 'STN', 'ENT1', 'PRK'], segs: [[[CR.x, CR.y], [CR.x, LANE.ofc1]], [[KW.pf1[0], LANE.ofc1], [KW.pf1[1], LANE.ofc1]], [[CR.x, CR.y], [CR.x, yv(20)], [60, yv(20)], [60, yv(25)]]] },
    { id: 'OF-02', name: 'FOB-2 riser, island & PF-4 trenches, PF-4 side parking', z: ['FOB2', 'PF23', 'PF4', 'EAST'], segs: [[[KW.fob2 + 2, LANE.ofc1], [KW.fob2 + 2, yv(-55)], [-150, yv(-55)]], [[KW.isl[0], LANE.ofc23], [KW.isl[1], LANE.ofc23]], [[KW.pf4[0], LANE.ofc4], [KW.pf4[1], LANE.ofc4]]] },
    { id: 'OF-03', name: 'FOB-1 riser', z: ['FOB1'], segs: [[[KW.fob1 + 2, LANE.ofc1], [KW.fob1 + 2, LANE.ofc4]]] },
    { id: 'OF-04', name: 'Holding area', z: ['HA1'], segs: [[[CR.x, yv(20)], [-30, yv(20)], [-30, yv(72)], [KHA.x0 + 5, yv(72)]]] },
    { id: 'OF-05', name: 'Manmad-side approaches', z: ['APM'], segs: [[[KW.pf1[0], LANE.ofc1], [-1830, LANE.ofc1]], [[KW.pf4[0], LANE.ofc4], [-1870, LANE.ofc4]]] },
    { id: 'OF-06', name: 'Nashik-side approaches & level crossing', z: ['APD', 'LCR'], segs: [[[KW.pf1[1], LANE.ofc1], [690, LANE.ofc1]], [[KW.pf4[1], LANE.ofc4], [890, LANE.ofc4]]] },
  ],
};

/**
 * Kasbe Sukene, as the CCTV site survey (sketch + camera list, SNR team, received 09-12-2026) found
 * it: Platform 1 (650 m) on the station-building side with cameras on its back boundary as well, the
 * PF-2 / PF-3 island (600 m) on a new PF-3 line, two FOBs (FOB-1 at the Nashik end, FOB-2 at the
 * Manmad end beyond the entry), the entry / exit forecourt and parking, two pilgrim holding areas
 * beyond Station Road, and the four track approaches.
 *
 * Lengths from the survey: PF-1 650 m, island 600 m; approaches PF-1 → Nashik 600 m, PF-3 → Nashik
 * 800 m, PF-1 → Manmad 1100 m (500 + 600), PF-3 → Manmad 1450 m (800 + 650), poles every ≈200 m.
 * The sketch is drawn with Nashik on the left; here +x is towards Kherwadi / Nashik Road as before.
 * The station building, its porch, Station Road and the MDR 42 level crossing stay where OSM /
 * imagery put them (so the platforms end short of the crossing); the foot crossing is replaced by
 * the FOBs. Holding-area positions follow the sketch loosely — confirm at site. VISUAL PLACEMENT;
 * every bullet, dome and PTZ camera is a surveyed one (KASBE_SURVEY below).
 */
const KB_SRC = 'Site survey 09-12-2026 (sketch + camera list) over OSM rail ways + Esri World Imagery (2026-12-03); positions: visual placement';
const KB = { pf1: [-470, 180], isl: [-420, 180], fob1: 140, fob2: -40 };
const KHA1 = { x0: 90, x1: 170, v0: 46, v1: 72 };
const KHA2 = { x0: -270, x1: -80, v0: 46, v1: 88 };

/** Approach poles every ≈200 m: `bullets` on every pole with one PTZ on the last, or 2 PTZ on every pole with 2 bullets on the first. */
const kbApproach = (z, label, v, from, len, n, mode, item, count) => ({
  item,
  count,
  z,
  label,
  v,
  pole: true,
  mount: 'GI pole, 8 m',
  points: Array.from({ length: n }, (_, i) => {
    const last = i === n - 1;
    const cams = mode === 'bullets' ? { b: [0, 180], ...(last ? { p: 1 } : {}) } : { p: 2, ...(i === 0 ? { b: [0, 180] } : {}) };
    return { x: Math.round(from + (len * (i + 1)) / n), label: `${label} pole ${i + 1}${last ? ' (station limit)' : ''}`, ...cams };
  }),
});

/** FOB deck bullet pairs (LOA: 4 of the survey's 6 places — both ends and over each platform). */
const kbDeck = (fob, x) => [
  { x, v: 13, label: `${fob} deck: station-side end` },
  { x, v: -4, label: `${fob} deck over Platform 1` },
  { x, v: -28, label: `${fob} deck over Platform 2 / 3` },
  { x, v: -45, label: `${fob} deck: far-side end` },
];

const KASBE_SURVEY = {
  date: '2026-12-09',
  note: 'Site survey 09-12-2026.',
  groups: [
    // ---- Platform 1 and the line beside it ----
    {
      item: 'Platform 1 (650 m): 14 bullet',
      count: { B: 14 },
      z: 'PF1',
      lane: 'cam1',
      b: [0, 180],
      mount: 'Platform shelter column',
      points: [-445, -340, -235, -130, -15, 85, 165].map((x, i) => ({ x, label: `Platform 1 column ${i + 1}` })),
    },
    {
      item: 'Platform 1: 2 PTZ (both ends)',
      count: { P: 2 },
      z: 'PF1',
      lane: 'cam1',
      p: 1,
      mount: 'Platform-end structure',
      points: [
        { x: KB.pf1[0] + 6, label: 'Platform 1 Manmad end (PTZ)' },
        { x: KB.pf1[1] - 6, label: 'Platform 1 Nashik end (PTZ)' },
      ],
    },
    {
      item: 'Beside Platform 1 (station-side boundary): 8 bullet, and 1 PTZ + 1 bullet',
      count: { B: 9, P: 1 },
      reason: LOA_CUT('8 bullet + 1 PTZ (the Nashik-end pole carries the PTZ only)'),
      z: 'PFB',
      v: 3,
      mount: 'Boundary wall / fence post',
      points: [
        ...[-430, -290, -150, -10].map((x, i) => ({ x, b: [0, 180], label: `Beside Platform 1, post ${i + 1}` })),
        { x: 110, p: 1, pole: true, mount: 'GI pole, 5 m', label: 'Beside Platform 1, Nashik end (PTZ)' },
      ],
    },
    // ---- island: 12 bullets on each face ----
    {
      item: 'Platform 2 (600 m): 12 bullet',
      count: { B: 12 },
      z: 'PF23',
      lane: 'cam2',
      b: [0, 180],
      mount: 'Platform shelter column',
      points: [-400, -290, -180, -75, 30, 165].map((x, i) => ({ x, label: `Platform 2 column ${i + 1}` })),
    },
    {
      item: 'Platform 3 (600 m): 12 bullet',
      count: { B: 12 },
      z: 'PF23',
      lane: 'cam3',
      b: [0, 180],
      mount: 'Platform shelter column',
      points: [-400, -290, -180, -75, 30, 165].map((x, i) => ({ x, label: `Platform 3 column ${i + 1}` })),
    },
    // ---- foot over bridges: 12 bullets each ----
    { item: 'FOB-1: 12 bullet', count: { B: 12 }, reason: LOA_CUT('8 bullet'), z: 'FOB1', b: [90, 270], mount: 'FOB roof truss', points: kbDeck('FOB-1', KB.fob1) },
    { item: 'FOB-2: 12 bullet', count: { B: 12 }, reason: LOA_CUT('8 bullet'), z: 'FOB2', b: [90, 270], mount: 'FOB roof truss', points: kbDeck('FOB-2', KB.fob2) },
    // ---- entry / exit and parking ----
    {
      item: 'Entry & exit: 6 camera (4 bullet + 2 PTZ)',
      count: { B: 4, P: 2 },
      z: 'ENT1',
      b: [0, 180],
      p: 1,
      pole: true,
      mount: 'GI pole, 5 m',
      points: [
        { x: 30, v: 24, label: 'Entry (2 bullet + PTZ)' },
        { x: 75, v: 24, label: 'Exit (2 bullet + PTZ)' },
      ],
    },
    {
      item: 'Parking, PF-1 side: 6 camera (4 bullet + 2 PTZ)',
      count: { B: 4, P: 2 },
      z: 'PRK',
      b: [0, 180],
      p: 1,
      pole: true,
      mount: 'GI pole, 5 m',
      points: [
        { x: -25, v: 28, label: 'Parking pole 1 (2 bullet + PTZ)' },
        { x: 5, v: 28, label: 'Parking pole 2 (2 bullet + PTZ)' },
      ],
    },
    // ---- holding areas (domes) ----
    {
      item: 'Holding area 1: 8 camera (dome)',
      count: { D: 8 },
      reason: LOA_CUT('1 dome, in the middle'),
      z: 'HA1',
      d: 1,
      mount: 'Holding-area shed column',
      points: [{ x: (KHA1.x0 + KHA1.x1) / 2, v: (KHA1.v0 + KHA1.v1) / 2, label: 'Holding area 1, middle' }],
    },
    {
      item: 'Holding area 2: 14 camera (dome)',
      count: { D: 14 },
      reason: LOA_CUT('2 dome, one in each half'),
      z: 'HA2',
      d: 1,
      mount: 'Holding-area shed column',
      points: [
        { x: KHA2.x0 + (KHA2.x1 - KHA2.x0) * 0.28, v: (KHA2.v0 + KHA2.v1) / 2, label: 'Holding area 2, Manmad half' },
        { x: KHA2.x0 + (KHA2.x1 - KHA2.x0) * 0.72, v: (KHA2.v0 + KHA2.v1) / 2, label: 'Holding area 2, Nashik half' },
      ],
    },
    // ---- track approaches (station limits) ----
    // LOA: about half the survey's approach poles
    { ...kbApproach('APD', 'PF-1 line towards Nashik', -5.5, KB.pf1[1], 600, 3, 'bullets', 'PF-1 towards Nashik (600 m): 6 pole, 12 bullet + 1 PTZ', { B: 12, P: 1 }), reason: LOA_CUT('3 pole, 6 bullet + 1 PTZ') },
    { ...kbApproach('APD', 'PF-3 line towards Nashik', -41.5, KB.isl[1], 800, 5, 'bullets', 'PF-3 towards Nashik (800 m): 8 pole, 16 bullet + 1 PTZ', { B: 16, P: 1 }), reason: LOA_CUT('5 pole, 10 bullet + 1 PTZ') },
    { ...kbApproach('APM', 'PF-1 line towards Manmad', -5.5, KB.pf1[0], -1100, 3, 'ptz', 'PF-1 towards Manmad (500 + 600 m): 6 pole, 12 PTZ + 2 bullet', { B: 2, P: 12 }), reason: LOA_CUT('3 pole, 6 PTZ + 2 bullet') },
    { ...kbApproach('APM', 'PF-3 line towards Manmad', -41.5, KB.isl[0], -1450, 4, 'ptz', 'PF-3 towards Manmad (800 + 650 m): 8 pole, 16 PTZ + 2 bullet', { B: 2, P: 16 }), reason: LOA_CUT('4 pole, 8 PTZ + 2 bullet') },
  ],
};

export const KASBE = {
  halls: 1,
  id: 'kasbe',
  ends: ['← NIPHAD / MANMAD (north-east)', 'KHERWADI / NASHIK ROAD (south-west) →'],
  sources: KB_SRC,
  world: [-1950, 1050],
  survey: KASBE_SURVEY,
  tracks: [
    { v: -11.3, main: true, name: 'Up main (Platform 1)' },
    { v: -20.3, main: true, name: 'Down main (Platform 2)' },
    { v: -36, main: true, name: 'PF-3 line' },
  ],
  platforms: [
    { slot: 'PF1', name: 'Platform 1', nameHi: PF_HI(1), x0: KB.pf1[0], x1: KB.pf1[1], v0: -7, v1: 2, shelter: [-440, 150] },
    { slot: 'PF23', name: 'Platform 2 & 3 (island)', nameHi: PF_HI('2 / 3'), faceNames: ['Platform 3', 'Platform 2'], x0: KB.isl[0], x1: KB.isl[1], v0: -34.5, v1: -22, shelter: [-390, 150] },
  ],
  fobs: [
    {
      id: 'FOB1',
      x: KB.fob1,
      vTop: -47,
      vBot: 16,
      ends: ['Far side, stairs down', 'Station side, stairs down'],
      connectors: [['stair', 'PF1', -1], ['stair', 'ISL', -1], ['stair', 'END', 1, 11, 16], ['stair', 'END', 1, -47, -42]],
      kind: 'Stair bridge across all lines (Nashik end)',
      ofc: 'OF-03',
    },
    {
      id: 'FOB2',
      x: KB.fob2,
      vTop: -47,
      vBot: 16,
      ends: ['Far side, stairs down', 'Station side, stairs down by the parking'],
      connectors: [['stair', 'PF1', 1], ['stair', 'ISL', 1], ['stair', 'END', -1, 11, 16], ['stair', 'END', -1, -47, -42]],
      kind: 'Stair bridge across all lines (Manmad end, beyond the entry)',
      ofc: 'OF-02',
    },
  ],
  // Single-storey building with a sheet gable roof right behind PF-1 (imagery x 40…72); the gable
  // porch faces the open forecourt where Station Road comes in from the village (north-east)
  buildings: [{ z: 'STN', n: 'Station building · booking & waiting hall', x0: 40, x1: 72, v0: 3, v1: 11, h: 5, indoor: true, roof: 'sheet' }],
  entrance: { style: 'porch', x: 56 },
  areas: [
    { id: 'ENT1', x0: 10, x1: 80, v0: 11, v1: 34, kind: 'pave', label: 'ENTRY / EXIT FORECOURT' },
    { id: 'PRK', x0: -30, x1: 10, v0: 11, v1: 30, kind: 'park', label: 'PARKING' },
    { id: 'HA1', x0: KHA1.x0, x1: KHA1.x1, v0: KHA1.v0, v1: KHA1.v1, kind: 'pave', label: 'HOLDING AREA 1' },
    { id: 'HA2', x0: KHA2.x0, x1: KHA2.x1, v0: KHA2.v0, v1: KHA2.v1, kind: 'pave', label: 'HOLDING AREA 2' },
  ],
  walks: [
    { z: ['HA1', 'ENT1'], k: 'two', pts: [[95, 46], [95, 30]], lab: 'HOLDING AREA 1 → ENTRY' },
    { z: ['HA2', 'PRK'], k: 'two', pts: [[-85, 46], [-85, 26]], lab: 'HOLDING AREA 2 → STATION' },
  ],
  roads: [
    { x0: 184, x1: 196, v0: -110, v1: 110, name: 'MDR 42 (LC)' },
    { x0: -1950, x1: 184, v0: 36, v1: 42, name: 'STATION ROAD' },
  ],
  lcs: [{ x: 190, name: 'Level crossing (Kasbe Sukene)', z: ['LCR'], camV: 6 }],
  entries: [
    { z: 'STN', name: 'Main entrance porch', x: 58, v: 13, dirs: [90] },
    // LOA (Sch-A 31): the far-side way in over FOB-2
    { z: 'FOB2', name: 'FOB-2 far-side stairs', x: KB.fob2 + 2.5, v: -44 },
  ],
  gates: [
    { id: 'G1', widthM: 6, name: 'Main entry · porch (Station Road)', side: 'Station side', zone: 'ENT1', x: 56, v: 15, use: 'both', inShare: 0.45, outShare: 0.5 },
    { id: 'G2', widthM: 5, name: 'Parking side', side: 'Station side', zone: 'PRK', x: -10, v: 14, use: 'both', inShare: 0.15, outShare: 0.2 },
    { id: 'G3', widthM: 4, name: 'From the MDR 42 level crossing', side: 'Far side', zone: 'LCR', x: 190, v: 8, use: 'both', inShare: 0.1, outShare: 0.15 },
    { id: 'G4', widthM: 3, name: 'Far side · FOB-2 stairs', side: 'Far side', zone: 'FOB2', x: -76, v: -45, use: 'both', inShare: 0.1, outShare: 0.15 },
    { id: 'G5', widthM: 6, name: 'Holding area 2 entry (Station Road)', side: 'Station side', zone: 'HA2', x: -175, v: 46, use: 'in', inShare: 0.12, outShare: 0 },
    { id: 'G6', widthM: 5, name: 'Holding area 1 entry (Station Road)', side: 'Station side', zone: 'HA1', x: 130, v: 46, use: 'in', inShare: 0.08, outShare: 0 },
  ],
  trains: [
    { v: -11.3, dir: 1, coaches: 22, stopX: -145, kind: 'mail', phase: 0, pf: 'PF1' },
    { v: -20.3, dir: -1, coaches: 18, stopX: -120, kind: 'express', phase: 50, pf: 'PF2' },
    { v: -36, dir: 1, coaches: 18, stopX: -120, kind: 'emu', phase: 100, pf: 'PF3' },
  ],
  zones: [
    zone('APM', 'Manmad-side approaches', 'PF-1 line 1100 m · PF-3 line 1450 m · PTZ pairs on poles', [-1950, -48, -475, 20]),
    zone('HA2', 'Holding area 2', 'Beyond Station Road, Manmad side (position to confirm)'),
    zone('FOB2', 'FOB-2', 'Stair bridge, Manmad end'),
    zone('PRK', 'Parking', 'Beside the forecourt'),
    zone('PFB', 'Beside Platform 1', 'Station-side boundary behind Platform 1', [-475, 1, 185, 6]),
    zone('STN', 'Station building', 'Booking & waiting hall'),
    zone('ENT1', 'Entry / exit forecourt', 'Gable porch entrance from Station Road'),
    zone('PF1', 'Platform 1', '650 m · Up main · PTZ at both ends'),
    zone('PF23', 'Platform 2 & 3 (island)', '600 m · Down main / PF-3 line'),
    zone('HA1', 'Holding area 1', 'Beyond Station Road, Nashik side (position to confirm)'),
    zone('FOB1', 'FOB-1', 'Stair bridge, Nashik end'),
    zone('LCR', 'Level crossing', 'MDR 42 crossing at the Nashik end', [181, -45, 210, 25]),
    zone('APD', 'Nashik-side approaches', 'PF-1 line 600 m · PF-3 line 800 m · bullets on poles', [200, -48, 1050, 20]),
  ],
  groups: GROUPS,
  simAreas: { ...SIM, HA1: 'HALL', HA2: 'HALL' },
  ofc: (LANE, CR, yv) => [
    { id: 'OF-01', name: 'Platform 1 trench, boundary beside it, forecourt & parking', z: ['PF1', 'PFB', 'STN', 'ENT1', 'PRK'], segs: [[[CR.x, CR.y], [CR.x, LANE.ofc1]], [[KB.pf1[0], LANE.ofc1], [KB.pf1[1], LANE.ofc1]], [[CR.x, CR.y], [CR.x, yv(20)], [-25, yv(20)]], [[-440, yv(4)], [120, yv(4)]]] },
    { id: 'OF-02', name: 'FOB-2 riser & island trench', z: ['FOB2', 'PF23'], segs: [[[KB.fob2 + 2, LANE.ofc1], [KB.fob2 + 2, LANE.ofc23]], [[KB.isl[0], LANE.ofc23], [KB.isl[1], LANE.ofc23]]] },
    { id: 'OF-03', name: 'FOB-1 riser', z: ['FOB1'], segs: [[[KB.fob1 + 2, LANE.ofc1], [KB.fob1 + 2, LANE.ofc23]]] },
    { id: 'OF-04', name: 'Holding areas', z: ['HA1', 'HA2'], segs: [[[-25, yv(20)], [-25, yv(66)], [KHA2.x0 + 5, yv(66)]], [[CR.x, yv(20)], [86, yv(20)], [86, yv(59)], [KHA1.x1 - 5, yv(59)]]] },
    { id: 'OF-05', name: 'Manmad-side approaches', z: ['APM'], segs: [[[KB.pf1[0], LANE.ofc1], [-1580, LANE.ofc1]], [[KB.isl[0], LANE.ofc23], [-1880, LANE.ofc23]]] },
    { id: 'OF-06', name: 'Nashik-side approaches & level crossing', z: ['APD', 'LCR'], segs: [[[KB.pf1[1], LANE.ofc1], [790, LANE.ofc1]], [[KB.isl[1], LANE.ofc23], [990, LANE.ofc23]]] },
  ],
};

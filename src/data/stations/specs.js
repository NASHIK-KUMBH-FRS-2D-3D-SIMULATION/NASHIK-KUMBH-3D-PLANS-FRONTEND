/**
 * Station specs for Devlali, Odha, Kherwadi and Kasbe Sukene (expanded by generate.js).
 *
 * Measured from OpenStreetMap (rail ways, station nodes, level crossings; 2026-12-03) and Esri
 * World Imagery: x = chainage (m) from the station building, + towards Devlali / Mumbai; v = metres
 * across the line, + towards the station building. Track positions along and across the line follow
 * OSM; platforms, footbridges, buildings and forecourts are read off the imagery (OSM has none mapped
 * at these stations) — VISUAL PLACEMENT, confirm at site. Cameras are a planned design.
 */

const ZC = {
  STN: '#0d9488',
  ENT1: '#65a30d',
  PRK: '#65a30d',
  PF1: '#2563eb',
  PF23: '#ea580c',
  PF4: '#e11d48',
  FOB1: '#7c3aed',
  EAST: '#0369a1',
  APM: '#4d7c0f',
  APD: '#4d7c0f',
  GDS: '#57534e',
  LCR: '#0f766e',
};
const zone = (id, name, sub, box) => ({ id, name, sub, col: ZC[id], ...(box ? { box } : {}) });
const SRC = 'OSM rail ways + Esri World Imagery (2026-12-03); platforms / buildings: visual placement';
const PF_HI = (n) => `प्लेटफार्म ${n}`;

/** Station-side groups shared by all four (zones a station lacks are dropped). */
const GROUPS = [
  { id: 'stn', name: 'Station building & entries', zones: ['STN', 'ENT1', 'PRK', 'EAST'] },
  { id: 'pf', name: 'Platforms', zones: ['PF1', 'PF23', 'PF4'] },
  { id: 'fob', name: 'Foot over bridges', zones: ['FOB1'] },
  { id: 'yd', name: 'Yards, goods & approaches', zones: ['APM', 'GDS', 'LCR', 'APD'] },
];
const SIM = { STN: 'HALL', ENT1: 'HALL', PRK: 'HALL', EAST: 'HALL', PF1: 'PF1', PF23: 'PF23', PF4: 'PF4', FOB1: 'FOB' };

export const DEVLALI = {
  id: 'devlali',
  ends: ['← NASHIK ROAD / MANMAD (north)', 'IGATPURI / MUMBAI (LTT) (south) →'],
  sources: SRC,
  world: [-620, 620],
  tracks: [
    { v: -11.3, main: true, name: 'Up main (PF-1 line)' },
    { v: -17.4, main: true, name: 'Down main (PF-2 line)' },
  ],
  yard: [
    { z: 'PF23', v: -32, x0: -330, x1: 300 }, // PF-3 loop
    { z: 'APD', v: -37, x0: -250, x1: 230, stop1: true }, // yard line
  ],
  links: [
    { z: 'APM', from: [-390, -17.4], to: [-330, -32] },
    { z: 'APD', from: [300, -32], to: [360, -17.4] },
    { z: 'APM', from: [-300, -32], to: [-250, -37] },
    // Military siding leaving the north end towards the cantonment (OSM spur 659832590)
    { z: 'APM', from: [-560, -11.3], to: [-300, -5.4] },
    { z: 'APM', pts: [[-300, -5.4], [-250, 0.5], [-200, 9.4], [-170, 19], [-140, 32], [-111, 51], [-85, 72], [-60, 95]] },
  ],
  platforms: [
    // PF-1 shelters either side of the station building, whose verandah covers the platform between
    { slot: 'PF1', name: 'Platform 1', nameHi: PF_HI(1), x0: -210, x1: 205, v0: -9.5, v1: 1, shelter: [[-160, -108], [-42, 140]] },
    { slot: 'PF23', name: 'Platform 2 & 3 (island)', nameHi: PF_HI('2 / 3'), faceNames: ['Platform 3', 'Platform 2'], x0: -230, x1: 170, v0: -30.5, v1: -19, shelter: [-170, 120] },
  ],
  fobs: [
    {
      id: 'FOB1',
      x: 52,
      vTop: -52,
      vBot: 8,
      ends: ['East side, stairs down to the east road', 'Platform 1 / station building'],
      connectors: [['stair', 'PF1', -1], ['stair', 'ISL', -1], ['stair', 'END', 1, -52, -47]],
      kind: 'Stair bridge across all lines, open to the east side',
      ofc: 'OF-02',
    },
  ],
  buildings: [
    // Heritage station building (1900; Railway Board heritage list): long single-storey block with a
    // red Mangalore-tile roof right behind PF-1 (imagery x −105…−45), parcel office at the Mumbai end
    { z: 'STN', n: 'Station building · booking & waiting hall', x0: -105, x1: -45, v0: 1.2, v1: 8.5, h: 5, indoor: true, roof: 'tile' },
    { z: 'STN', n: 'Parcel office', x0: -20, x1: 8, v0: 1.2, v1: 7, h: 4, roof: 'tile' },
  ],
  // Main entry: the porch on the circulating area (Cantonment side, from Nashik Road)
  entrance: { style: 'heritage', x: -75, verandah: -4.8 },
  areas: [
    { id: 'ENT1', x0: -112, x1: -30, v0: 8.5, v1: 22, kind: 'pave', label: 'CIRCULATING AREA', cams: 'ptz' },
    { id: 'PRK', x0: -140, x1: -112, v0: 8.5, v1: 30, kind: 'park', label: 'PARKING', cams: 'pole' },
    { id: 'EAST', x0: 34, x1: 74, v0: -64, v1: -52, kind: 'pave', label: 'EAST EXIT', cams: 'pole' },
  ],
  roads: [
    { x0: -300, x1: -30, v0: 22, v1: 28, name: 'STATION ROAD' },
    { x0: -620, x1: 620, v0: 62, v1: 68, name: 'LAM ROAD' },
    { x0: -620, x1: 620, v0: -86, v1: -80, name: 'EAST SIDE ROAD' },
  ],
  approaches: [
    { z: 'APM', label: 'Manmad-side approach', v: 4, x0: -265, x1: -565 },
    { z: 'APD', label: 'Mumbai-side approach', v: 4, x0: 255, x1: 555 },
  ],
  entries: [
    { z: 'STN', name: 'Main entrance porch', x: -73, v: 13 },
    { z: 'STN', name: 'Booking hall doorway onto Platform 1', x: -73, v: 0.4 },
    { z: 'FOB1', name: 'FOB-1 east exit stairs', x: 55, v: -48 },
  ],
  gates: [
    { id: 'G1', widthM: 8, name: 'Main entry · porch (Cantonment side)', side: 'Station side', zone: 'ENT1', x: -75, v: 15, use: 'both', inShare: 0.55, outShare: 0.5 },
    { id: 'G2', widthM: 6, name: 'Parking side (Station Road)', side: 'Station side', zone: 'PRK', x: -112, v: 15, use: 'both', inShare: 0.2, outShare: 0.2 },
    { id: 'G3', widthM: 3, name: 'Second entry · east side (FOB-1 stairs)', side: 'Far side', zone: 'EAST', x: 52, v: -50, use: 'both', inShare: 0.25, outShare: 0.3 },
  ],
  trains: [
    { v: -11.3, dir: 1, coaches: 16, stopX: -2, kind: 'mail', phase: 0, pf: 'PF1' },
    { v: -17.4, dir: -1, coaches: 14, stopX: -30, kind: 'express', phase: 55, pf: 'PF2' },
    { v: -32, dir: 1, coaches: 12, stopX: -30, kind: 'emu', phase: 105, pf: 'PF3', scenarioOnly: true },
  ],
  zones: [
    zone('APM', 'Manmad-side approach & military siding', 'Station limit, PTZ at the far pole', [-620, -45, -215, 100]),
    zone('PRK', 'Parking', 'Station Road end of the circulating area'),
    zone('STN', 'Station building', 'Heritage block (1900): booking & waiting hall, parcel office'),
    zone('ENT1', 'Circulating area', 'Main entry porch, Cantonment side'),
    zone('PF1', 'Platform 1', '415 m · PTZ at both ends'),
    zone('PF23', 'Platform 2 & 3 (island)', '400 m · PF-3 on the loop'),
    zone('FOB1', 'FOB-1', 'Stair bridge across all lines, east exit'),
    zone('EAST', 'East exit', 'FOB-1 stairs to the east road'),
    zone('APD', 'Mumbai-side approach & yard line', 'Station limit, PTZ at the far pole', [210, -45, 620, 20]),
  ],
  groups: GROUPS,
  simAreas: SIM,
  ofc: (LANE, CR, yv) => [
    { id: 'OF-01', name: 'Platform 1 trench & circulating area', z: ['PF1', 'STN', 'ENT1', 'PRK'], segs: [[[CR.x, CR.y], [CR.x, LANE.ofc1]], [[-210, LANE.ofc1], [205, LANE.ofc1]], [[CR.x, CR.y], [CR.x, yv(18)], [-130, yv(18)]]] },
    { id: 'OF-02', name: 'FOB-1 riser, island trench, east exit', z: ['FOB1', 'PF23', 'EAST'], segs: [[[50, LANE.ofc1], [50, yv(-56)], [60, yv(-56)]], [[-230, LANE.ofc23], [170, LANE.ofc23]]] },
    { id: 'OF-03', name: 'Manmad-side approach', z: ['APM'], segs: [[[-210, LANE.ofc1], [-570, LANE.ofc1]]] },
    { id: 'OF-04', name: 'Mumbai-side approach', z: ['APD'], segs: [[[205, LANE.ofc1], [565, LANE.ofc1]]] },
  ],
};

export const ODHA = {
  halls: 1,
  id: 'odha',
  ends: ['← KHERWADI / MANMAD (north-east)', 'NASHIK ROAD / MUMBAI (south-west) →'],
  sources: SRC,
  world: [-620, 620],
  tracks: [
    { v: -8, main: true, name: 'PF-1 loop', x0: -430, x1: 230 },
    { v: -16, main: true, name: 'Up main' },
    { v: -25, main: true, name: 'Down main (PF-2 line)' },
  ],
  links: [
    { z: 'APM', from: [-480, -16], to: [-430, -8] },
    { z: 'APD', from: [230, -8], to: [280, -16] },
    // Siding leaving south from the Down main (OSM 677322804)
    { z: 'APD', from: [370, -25], to: [450, -40] },
    { z: 'APD', pts: [[450, -40], [500, -58], [545, -85], [580, -115]] },
  ],
  platforms: [
    { slot: 'PF1', name: 'Platform 1', nameHi: PF_HI(1), x0: -250, x1: 90, v0: -5, v1: 3, shelter: [-130, -5] },
    { slot: 'PF4', name: 'Platform 2', nameHi: PF_HI(2), x0: -250, x1: 80, v0: -34, v1: -28, shelter: [-120, 40] },
  ],
  fobs: [
    {
      id: 'FOB1',
      x: -25,
      vTop: -38,
      vBot: 5,
      ends: ['Platform 2 side, stairs down', 'Platform 1 / station building'],
      connectors: [['stair', 'PF1', -1], ['stair', 'PF4', -1], ['stair', 'END', 1, -38, -35]],
      kind: 'Stair bridge between the platforms',
      ofc: 'OF-02',
    },
  ],
  // Small flat-roofed booking office behind PF-1 (imagery x 0…22); the forecourt opens beside it at
  // the Mumbai end, where Station Road comes in from the north, and people walk through an entry gate
  // straight onto the platform (no concourse)
  buildings: [{ z: 'STN', n: 'Station building · booking office & waiting room', x0: 0, x1: 22, v0: 4, v1: 11.5, h: 4.5, indoor: true }],
  entrance: { style: 'gateway', gate: [27, 33], from: 26 },
  areas: [
    { id: 'ENT1', x0: 22, x1: 62, v0: 4, v1: 26, kind: 'pave', label: 'STATION FORECOURT', cams: 'ptz' },
    { id: 'PRK', x0: 62, x1: 100, v0: 6, v1: 26, kind: 'park', label: 'PARKING', cams: 'pole' },
    { id: 'EAST', x0: -60, x1: 10, v0: -48, v1: -38, kind: 'pave', label: 'PF-2 SIDE ENTRY', cams: 'pole' },
  ],
  roads: [
    { x0: 41, x1: 47, v0: 26, v1: 92, name: 'STATION ROAD' },
    { x0: -620, x1: 620, v0: 92, v1: 98, name: 'SH 30' },
    { x0: -620, x1: 620, v0: -72, v1: -66, name: 'SOUTH ROAD' },
  ],
  approaches: [
    { z: 'APM', label: 'Manmad-side approach', v: 6, x0: -275, x1: -575 },
    { z: 'APD', label: 'Mumbai-side approach', v: 6, x0: 110, x1: 510 },
  ],
  entries: [
    { z: 'ENT1', name: 'Entry gate onto Platform 1', x: 30, v: 5 },
    { z: 'STN', name: 'Booking office window', x: 23, v: 8 },
    { z: 'FOB1', name: 'FOB-1 stairs, Platform 2 side', x: -22, v: -37 },
  ],
  gates: [
    { id: 'G1', widthM: 6, name: 'Main entry · gate from the forecourt (Station Road)', side: 'Station side', zone: 'ENT1', x: 30, v: 8, use: 'both', inShare: 0.7, outShare: 0.65 },
    { id: 'G2', widthM: 4, name: 'South side entry · FOB-1 stairs (Platform 2)', side: 'Far side', zone: 'EAST', x: -25, v: -38, use: 'both', inShare: 0.3, outShare: 0.35 },
  ],
  trains: [
    { v: -8, via: -16, dir: 1, coaches: 12, stopX: -95, kind: 'mail', phase: 0, pf: 'PF1' },
    { v: -25, dir: -1, coaches: 14, stopX: -85, kind: 'express', phase: 55, pf: 'PF4' },
    { v: -16, dir: 1, coaches: 40, stopX: null, kind: 'freight', phase: 30 },
  ],
  zones: [
    zone('APM', 'Manmad-side approach', 'Station limit, PTZ at the far pole', [-620, -45, -255, 30]),
    zone('STN', 'Station building', 'Booking office & waiting room'),
    zone('ENT1', 'Station forecourt', 'Entry gate onto Platform 1, from Station Road'),
    zone('PRK', 'Parking', 'Beside the forecourt'),
    zone('PF1', 'Platform 1', '340 m · on the loop'),
    zone('PF4', 'Platform 2', '330 m · Down main'),
    zone('FOB1', 'FOB-1', 'Stair bridge between the platforms'),
    zone('EAST', 'Platform 2 side entry', 'From the south road'),
    zone('APD', 'Mumbai-side approach & siding', 'Station limit, PTZ at the far pole', [100, -45, 620, 30]),
  ],
  groups: GROUPS,
  simAreas: SIM,
  ofc: (LANE, CR, yv) => [
    { id: 'OF-01', name: 'Platform 1 trench & forecourt', z: ['PF1', 'STN', 'ENT1', 'PRK'], segs: [[[CR.x, CR.y], [CR.x, LANE.ofc1]], [[-250, LANE.ofc1], [90, LANE.ofc1]], [[CR.x, CR.y], [CR.x, yv(16)], [100, yv(16)]]] },
    { id: 'OF-02', name: 'FOB-1 riser, Platform 2 trench, south entry', z: ['FOB1', 'PF4', 'EAST'], segs: [[[-27, LANE.ofc1], [-27, yv(-43)]], [[-250, LANE.ofc4], [80, LANE.ofc4]]] },
    { id: 'OF-03', name: 'Manmad-side approach', z: ['APM'], segs: [[[-250, LANE.ofc1], [-580, LANE.ofc1]]] },
    { id: 'OF-04', name: 'Mumbai-side approach', z: ['APD'], segs: [[[90, LANE.ofc1], [520, LANE.ofc1]]] },
  ],
};

export const KHERWADI = {
  halls: 1,
  id: 'kherwadi',
  ends: ['← KASBE SUKENE / MANMAD (north-east)', 'ODHA / NASHIK ROAD (south-west) →'],
  sources: SRC,
  world: [-620, 620],
  tracks: [
    { v: -10.7, main: true, name: 'Up main (Platform 1)' },
    { v: -28.2, main: true, name: 'Down main (Platform 2)' },
  ],
  yard: [
    { z: 'APM', v: -2, x0: -360, x1: 190 }, // north loop (rakes stabled)
    { z: 'GDS', v: -45, x0: -200, x1: -30, stop1: true }, // goods siding beside the goods sheds
  ],
  links: [
    { z: 'APM', from: [-410, -10.7], to: [-360, -2] },
    { z: 'APD', from: [190, -2], to: [232, -10.7] },
    { z: 'GDS', from: [-275, -28.2], to: [-200, -45] },
  ],
  platforms: [
    { slot: 'PF23', name: 'Platform 1 & 2 (island)', nameHi: PF_HI('1 / 2'), faceNames: ['Platform 2', 'Platform 1'], x0: -170, x1: 170, v0: -25, v1: -13.5, shelter: [-110, 110] },
  ],
  fobs: [],
  buildings: [
    // Small flat-roofed office on the village (north) side, behind the north loop (imagery x 0…30)
    { z: 'STN', n: 'Station building · booking office & waiting room', x0: 0, x1: 30, v0: 3.5, v1: 10, h: 4.5, indoor: true },
  ],
  // Entry at the building's Manmad end: the village lane opens into a small forecourt, a lean-to
  // canopy shelters the booking window, and people cross to the island at the foot crossing
  entrance: {
    style: 'halt',
    end: 'x0',
    path: [
      [-19, 36, 'g'],
      [-19, 20, 'g'],
      [-9, 11, 'g'],
      [-6, 4.5, 'g'],
    ],
  },
  // Two roofed goods sheds (imagery) over a goods platform beside the siding
  goods: {
    platforms: [{ z: 'GDS', x0: -125, x1: -40, v0: -62, v1: -46.675 }],
    sheds: [
      { z: 'GDS', x0: -114, x1: -82, v0: -66, v1: -41, vc: -54 },
      { z: 'GDS', x0: -78, x1: -50, v0: -66, v1: -41, vc: -54 },
    ],
  },
  areas: [
    { id: 'ENT1', x0: -32, x1: 0, v0: 4, v1: 22, kind: 'pave', label: 'STATION FORECOURT', cams: 'ptz' },
    { id: 'GDS', x0: -140, x1: -2, v0: -78, v1: -40, kind: 'yard', label: 'GOODS AREA', cams: 'ptz' },
  ],
  walks: [
    { z: ['STN', 'ENT1', 'PF23'], k: 'two', pts: [[-6, 4], [-6, -12.375]], lab: 'FOOT CROSSING → PLATFORMS' },
    { z: ['GDS', 'PF23'], k: 'two', pts: [[-8, -42], [-8, -26.525]], lab: 'SOUTH SIDE FOOT CROSSING' },
  ],
  roads: [
    { x0: 239, x1: 251, v0: -110, v1: 110, name: 'ROAD (LC)' },
    { x0: -400, x1: 239, v0: 40, v1: 46, name: 'VILLAGE ROAD' },
    { x0: -22, x1: -16, v0: 22, v1: 40, name: 'LANE' },
    { x0: -300, x1: 239, v0: -100, v1: -94, name: 'SOUTH ROAD' },
  ],
  lcs: [{ x: 245, name: 'Level crossing (Kherwadi)', z: ['LCR'], camV: 8 }],
  approaches: [
    { z: 'APM', label: 'Manmad-side approach', v: 6, x0: -215, x1: -515 },
    { z: 'APD', label: 'Mumbai-side approach', v: 6, x0: 290, x1: 560 },
  ],
  entries: [
    { z: 'ENT1', name: 'Village lane entry into the forecourt', x: -17, v: 20 },
    { z: 'PF23', name: 'Foot crossing onto the island', x: -4, v: -11.5 },
  ],
  gates: [
    { id: 'G1', widthM: 5, name: 'Main entry · village lane (north side)', side: 'Station side', zone: 'ENT1', x: -19, v: 22, use: 'both', inShare: 0.65, outShare: 0.6 },
    { id: 'G2', widthM: 4, name: 'From the LC road', side: 'Far side', zone: 'LCR', x: 245, v: 10, use: 'both', inShare: 0.2, outShare: 0.25 },
    { id: 'G3', widthM: 3, name: 'South side · goods yard road (foot crossing)', side: 'Far side', zone: 'GDS', x: -8, v: -42, use: 'both', inShare: 0.15, outShare: 0.15 },
  ],
  trains: [
    { v: -10.7, dir: 1, coaches: 14, stopX: 0, kind: 'mail', phase: 0, pf: 'PF2' },
    { v: -28.2, dir: -1, coaches: 12, stopX: 0, kind: 'emu', phase: 55, pf: 'PF3' },
  ],
  zones: [
    zone('APM', 'Manmad-side approach & north loop', 'Station limit, PTZ at the far pole', [-620, -45, -175, 30]),
    zone('GDS', 'Goods area', 'Goods sheds & siding'),
    zone('STN', 'Station building', 'Booking office & waiting room'),
    zone('ENT1', 'Station forecourt', 'Village lane entry, booking window canopy'),
    zone('PF23', 'Platform 1 & 2 (island)', '340 m · reached by the foot crossing'),
    zone('LCR', 'Level crossing', 'Road crossing at the Mumbai end', [225, -45, 265, 25]),
    zone('APD', 'Mumbai-side approach', 'Station limit, PTZ at the far pole', [270, -45, 620, 30]),
  ],
  groups: GROUPS,
  simAreas: SIM,
  ofc: (LANE, CR, yv) => [
    { id: 'OF-01', name: 'Island trench via the foot crossing, forecourt', z: ['PF23', 'STN', 'ENT1'], segs: [[[CR.x, CR.y], [CR.x, LANE.ofc23]], [[-170, LANE.ofc23], [170, LANE.ofc23]], [[CR.x, CR.y], [CR.x, yv(15)], [-30, yv(15)]]] },
    { id: 'OF-02', name: 'Goods area', z: ['GDS'], segs: [[[-60, LANE.ofc23], [-60, yv(-45)], [-135, yv(-45)]]] },
    { id: 'OF-03', name: 'Manmad-side approach', z: ['APM'], segs: [[[-170, LANE.ofc23], [-520, LANE.ofc23]]] },
    { id: 'OF-04', name: 'Mumbai-side approach & level crossing', z: ['APD', 'LCR'], segs: [[[170, LANE.ofc23], [565, LANE.ofc23]]] },
  ],
};

export const KASBE = {
  halls: 1,
  id: 'kasbe',
  ends: ['← NIPHAD / MANMAD (north-east)', 'KHERWADI / NASHIK ROAD (south-west) →'],
  sources: SRC,
  world: [-620, 620],
  tracks: [
    { v: -11.3, main: true, name: 'Up main (Platform 1)' },
    { v: -20.3, main: true, name: 'Down main (Platform 2)' },
  ],
  yard: [{ z: 'APD', v: -36, x0: -260, x1: 110 }], // south loop
  links: [
    { z: 'APM', from: [-310, -20.3], to: [-260, -36] },
    { z: 'APD', from: [110, -36], to: [160, -20.3] },
  ],
  platforms: [
    { slot: 'PF1', name: 'Platform 1', nameHi: PF_HI(1), x0: -150, x1: 170, v0: -7, v1: 2, shelter: [-90, 110] },
    { slot: 'PF4', name: 'Platform 2', nameHi: PF_HI(2), x0: -140, x1: 160, v0: -30, v1: -23.5, shelter: [-80, 100] },
  ],
  fobs: [],
  // Single-storey building with a sheet gable roof right behind PF-1 (imagery x 40…72); the gable
  // porch faces the open forecourt where Station Road comes in from the village (north-east)
  buildings: [{ z: 'STN', n: 'Station building · booking & waiting hall', x0: 40, x1: 72, v0: 3, v1: 11, h: 5, indoor: true, roof: 'sheet' }],
  entrance: { style: 'porch', x: 56 },
  areas: [
    { id: 'ENT1', x0: 10, x1: 80, v0: 11, v1: 34, kind: 'pave', label: 'STATION FORECOURT', cams: 'ptz' },
    { id: 'PRK', x0: -30, x1: 10, v0: 11, v1: 30, kind: 'park', label: 'PARKING', cams: 'pole' },
  ],
  walks: [{ z: ['PF1', 'PF4'], k: 'two', pts: [[30, -9.6], [30, -21.975]], lab: 'FOOT CROSSING → PLATFORM 2' }],
  roads: [
    { x0: 184, x1: 196, v0: -110, v1: 110, name: 'MDR 42 (LC)' },
    { x0: -400, x1: 184, v0: 36, v1: 42, name: 'STATION ROAD' },
  ],
  lcs: [{ x: 190, name: 'Level crossing (Kasbe Sukene)', z: ['LCR'], camV: 6 }],
  approaches: [
    { z: 'APM', label: 'Manmad-side approach', v: 6, x0: -200, x1: -520 },
    { z: 'APD', label: 'Mumbai-side approach', v: 6, x0: 235, x1: 555 },
  ],
  entries: [
    { z: 'STN', name: 'Main entrance porch', x: 58, v: 13 },
    { z: 'PF4', name: 'Foot crossing onto Platform 2', x: 32, v: -21 },
  ],
  gates: [
    { id: 'G1', widthM: 6, name: 'Main entry · porch (Station Road)', side: 'Station side', zone: 'ENT1', x: 56, v: 15, use: 'both', inShare: 0.6, outShare: 0.55 },
    { id: 'G2', widthM: 5, name: 'Parking side', side: 'Station side', zone: 'PRK', x: -10, v: 14, use: 'both', inShare: 0.2, outShare: 0.2 },
    { id: 'G3', widthM: 4, name: 'Far side · from the MDR 42 level crossing', side: 'Far side', zone: 'LCR', x: 190, v: 8, use: 'both', inShare: 0.2, outShare: 0.25 },
  ],
  trains: [
    // The two call together (the express 5 s behind the mail), so the foot crossing between the
    // platforms has a clear spell each cycle; 55 s apart, one line or the other always had a train
    { v: -11.3, dir: 1, coaches: 12, stopX: 10, kind: 'mail', phase: 0, pf: 'PF1' },
    { v: -20.3, dir: -1, coaches: 12, stopX: 10, kind: 'express', phase: 5, pf: 'PF4' },
  ],
  zones: [
    zone('APM', 'Manmad-side approach', 'Station limit, PTZ at the far pole', [-620, -45, -155, 30]),
    zone('PRK', 'Parking', 'Beside the forecourt'),
    zone('STN', 'Station building', 'Booking & waiting hall'),
    zone('ENT1', 'Station forecourt', 'Gable porch entrance from Station Road'),
    zone('PF1', 'Platform 1', '320 m · Up main'),
    zone('PF4', 'Platform 2', '300 m · reached by the foot crossing'),
    zone('LCR', 'Level crossing', 'MDR 42 crossing at the Mumbai end', [172, -45, 210, 25]),
    zone('APD', 'Mumbai-side approach & south loop', 'Station limit, PTZ at the far pole', [210, -45, 620, 30]),
  ],
  groups: GROUPS,
  simAreas: SIM,
  ofc: (LANE, CR, yv) => [
    { id: 'OF-01', name: 'Platform 1 trench, forecourt & parking', z: ['PF1', 'STN', 'ENT1', 'PRK'], segs: [[[CR.x, CR.y], [CR.x, LANE.ofc1]], [[-150, LANE.ofc1], [170, LANE.ofc1]], [[CR.x, CR.y], [CR.x, yv(20)], [-25, yv(20)]]] },
    { id: 'OF-02', name: 'Crossing to the Platform 2 trench', z: ['PF4'], segs: [[[28, LANE.ofc1], [28, LANE.ofc4]], [[-140, LANE.ofc4], [160, LANE.ofc4]]] },
    { id: 'OF-03', name: 'Manmad-side approach', z: ['APM'], segs: [[[-150, LANE.ofc1], [-525, LANE.ofc1]]] },
    { id: 'OF-04', name: 'Mumbai-side approach & level crossing', z: ['APD', 'LCR'], segs: [[[170, LANE.ofc1], [560, LANE.ofc1]]] },
  ],
};

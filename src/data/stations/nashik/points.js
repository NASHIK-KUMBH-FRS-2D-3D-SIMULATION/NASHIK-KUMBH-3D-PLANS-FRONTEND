import { cy, LANE } from './frame.js';
import { clear, FB, rampGeo } from './fobs.js';
import { HAX } from './site.js';
import { ZM } from './zones.js';

/**
 * Nasik Road camera points, laid out from the department's "Location Wise Camera Particulars"
 * (17-12-2026): 197 bullet + 30 PTZ + 18 dome + 24 4K = 269 cameras, every line of the sheet drawn
 * at its place (lines S01–S29 and F01–F03 in survey.js, in the sheet's order), then the SNR additional
 * cameras (lines A01–A11, marked as additions on the plan) up to the agreed maximum of 313 in all.
 *
 * Camera IDs follow the order of the P(...) calls below.
 * @returns {Array<{zone: import('./types.js').ZoneId, line: string, typeLine?: Record<string, string>, x: number, y: number, label: string, bullets: number[], domes: number, ptz: number, frs: number[], pole: boolean, mount: string, note: string}>}
 */
export function buildPoints() {
  const pts = [];

  /**
   * @param {import('./types.js').ZoneId} z
   * @param {string} sv  department / SNR line of the point's cameras
   * @param {number} x
   * @param {number} y
   * @param {string} label
   * @param {{b?: number[], d?: number, p?: number, f?: number[]}} c
   * @param {{pole?: number|boolean, mount?: string, note?: string, tl?: Record<string, string>}} [o]
   *   `tl`: a different line for one camera type on the same pole (e.g. the PTZ of a pole whose
   *   bullets belong to another line of the sheet)
   */
  const P = (z, sv, x, y, label, c, o = {}) => {
    const pole = !!o.pole;
    pts.push({
      zone: z,
      line: sv,
      ...(o.tl ? { typeLine: { ...o.tl } } : {}),
      x,
      y,
      label,
      bullets: c.b ? [...c.b] : [],
      domes: c.d || 0,
      ptz: c.p || 0,
      frs: c.f ? [...c.f] : [],
      pole,
      mount: o.mount || (pole ? 'GI pole, 5 m' : 'Column / wall bracket'),
      note: o.note || '',
    });
  };

  // Directions: 0 towards Devlali / CSMT, 180 towards Manmad / BSL, 90 towards the station side,
  // 270 towards the PF-4 side; 45 / 135 / 225 / 315 between them.
  const FACING = 'Facing the coaches: the two bullets look along the platform edge at the train, one each way.';

  /* === Platforms: facing coaches (14 each) and covering the passage (12 each) === */

  // S01 PF No.1 – Bullet Cam facing coaches 14 No. (7 columns × 2, PF-1 line on the PF-4 side)
  for (let i = 0; i < 7; i++) {
    const x = Math.round(clear(-318 + (i * 510) / 6));
    P('PF1', 'S01', x, 242, 'PF-1 facing coaches, column ' + (i + 1), { b: [225, 315] }, { note: FACING });
  }
  // S02 + S07 PF No.1 – Bullet Cam covering passage 12 No. (twice on the sheet: 24 in all), alternating along PF-1
  for (let i = 0; i < 12; i++) {
    const x = Math.round(clear(-322 + (i * 516) / 11));
    const sv = i % 2 === 0 ? 'S02' : 'S07';
    P('PF1', sv, x, LANE.cam1, 'PF-1 passage, column ' + (i + 1) + (sv === 'S07' ? ' (second set)' : ''), { b: [0, 180] }, { note: 'Covers the PF-1 passage both ways.' });
  }
  // S03 PF No.2 – facing coaches 14 · S05 PF No.3 – facing coaches 14 (island faces, same chainage)
  for (let i = 0; i < 7; i++) {
    const x = Math.round(clear(-240 + (i * 600) / 6));
    P('PF23', 'S03', x, LANE.cam2, 'PF-2 facing coaches, column ' + (i + 1), { b: [45, 135] }, { note: FACING });
    P('PF23', 'S05', x, LANE.cam3, 'PF-3 facing coaches, column ' + (i + 1), { b: [225, 315] }, { note: FACING });
  }
  // S04 PF No.2 & 3 – covering passage 12 No. (6 centre columns × 2)
  for (let i = 0; i < 6; i++) {
    const x = Math.round(clear(-215 + (i * 550) / 5));
    P('PF23', 'S04', x, 172, 'PF-2 / 3 passage, centre column ' + (i + 1), { b: [0, 180] }, { note: 'Covers the island passage both ways.' });
  }
  // S06 PF No.4 – facing coaches 14 No.
  for (let i = 0; i < 7; i++) {
    const x = Math.round(clear(-112 + (i * 575) / 6));
    P('PF4', 'S06', x, 98, 'PF-4 facing coaches, column ' + (i + 1), { b: [45, 135] }, { note: FACING });
  }

  /* === FOBs === */
  // S08 FOBs – Bullet Cam – 4 Nos on each FOB 3 × 4 = 12
  [
    ['FOB1', -116, [[46, 90], [130, 90], [210, 270], [278, 270]]],
    ['FOB2', 73, [[76, 90], [132, 270], [208, 90], [294, 270]]],
    ['FOB3', 185, [[28, 90], [122, 90], [206, 270], [290, 270]]],
  ].forEach(([z, x, rows]) =>
    rows.forEach(([y, d], i) => P(z, 'S08', x, y, z.replace('FOB', 'FOB-') + ' deck camera ' + (i + 1), { b: [d] }, { mount: 'FOB roof truss' }))
  );
  // S09 FOBs – Bullet Cam – facing ramp / stairs 3 × 3 = 9
  [
    ['PF-4', 96],
    ['PF-2/3', 179],
    ['PF-1', 251],
  ].forEach(([n, y]) => P('FOB1', 'S09', -88, y, 'FOB-1 staircase (' + n + ')', { b: [180] }, { mount: 'Column at stair foot', note: 'Looks up the staircase.' }));
  [
    ['PF-4', 'PF4'],
    ['PF-2/3', 'ISL'],
    ['PF-1', 'PF1'],
  ].forEach(([n, b]) => P('FOB2', 'S09', 40, cy(b), 'FOB-2 staircase (' + n + ')', { b: [0] }, { mount: 'Platform canopy column at the stair foot', note: 'Looks up the staircase.' }));
  [
    ['PF-4', 'PF4'],
    ['PF-2/3', 'PF3'],
    ['PF-1', 'PF1'],
  ].forEach(([n, b]) => {
    const r = rampGeo(FB.FOB3, b, -1);
    P('FOB3', 'S09', r.xs - 3, r.c1, 'FOB-3 ramp (' + n + ')', { b: [180] }, { mount: 'Ramp roof column', note: 'Looks along the ramp.' });
  });

  /* === Lifts and escalators === */
  // S11 Lifts Ground Floor All PF Bullet Cam = 6 (FOB-1 lifts, 2 each)
  [
    ['PF-4', 'PF4'],
    ['PF-2/3', 'ISL'],
    ['PF-1', 'PF1'],
  ].forEach(([n, b]) =>
    P('FOB1', 'S11', -128.4, cy(b), 'FOB-1 lift (' + n + '): ground floor', { b: [0, 180] }, { mount: 'Lift wall, outer face', note: 'Lift doors and the waiting space in front of them.' })
  );
  // S12 Escalators Bullet Cam – 05 Nos (FOB-1: the foot of all 3 + the top of the PF-1 and PF-2/3 escalators)
  [
    ['PF-4', 87],
    ['PF-2/3', 163],
    ['PF-1', 243],
  ].forEach(([n, y]) => P('FOB1', 'S12', -80, y, 'FOB-1 escalator foot (' + n + ')', { b: [180] }, { mount: 'Column at escalator foot', note: 'Looks up the escalator.' }));
  [
    ['PF-2/3', 163],
    ['PF-1', 243],
  ].forEach(([n, y]) => P('FOB1', 'S12', -106, y, 'FOB-1 escalator top (' + n + ')', { b: [0] }, { mount: 'FOB landing at the escalator head', note: 'Looks down the escalator.' }));

  /* === Holding areas === */
  // S13 Holding Areas Bullet Cam 4 × 2 = 8 · S14 Holding Area – Dome Cam 4 × 2 = 8
  ['HA1', 'HA2'].forEach((z) => {
    const [x0, x1] = HAX[z];
    [
      [x0 + 8, 356, 45],
      [x1 - 8, 356, 135],
      [x0 + 8, 436, 315],
      [x1 - 8, 436, 225],
    ].forEach(([x, y, d], i) => P(z, 'S13', x, y, ZM[z].name + ', corner pole ' + (i + 1), { b: [d] }, { pole: 1, note: 'Corner pole: looks in across the holding area.' }));
    [
      [x0 + 26, 380],
      [x1 - 26, 380],
      [x0 + 26, 412],
      [x1 - 26, 412],
    ].forEach(([x, y], i) => P(z, 'S14', x, y, ZM[z].name + ', dome ' + (i + 1), { d: 1 }, { mount: 'Holding-area shed column', note: 'Crowd inside the holding area, all round.' }));
  });

  /* === Circulating areas === */
  // S15 All Circulating Areas – PTZ Cam – 07 Nos.
  P('ENT1', 'S15', -28, 394, 'Main circulating area (first entry), PTZ 1', { p: 1 }, { pole: 1 });
  P('ENT1', 'S15', 16, 394, 'Main circulating area (first entry), PTZ 2', { p: 1 }, { pole: 1 });
  P('ENT2', 'S15', -78, 398, 'Second entry circulating area (PTZ)', { p: 1 }, { pole: 1 });
  P('EXPK', 'S15', 142, 398, 'PF-1 exit / back-side parking circulating area (PTZ)', { p: 1 }, { pole: 1 });
  P('PF4B', 'S15', -244, 26, 'PF-4 side circulating area, reservation counter (PTZ)', { p: 1 }, { pole: 1 });
  P('PF4B', 'S15', -134, 20, 'PF-4 side circulating area, FOB parking (PTZ)', { p: 1 }, { pole: 1 });
  P('PCL', 'S15', -350, 418, 'Parcel-side circulating area (PTZ)', { p: 1 }, { pole: 1 });
  // S16 All Circulating Area Bullet Cam – 10 Nos.
  P('ENT1', 'S16', -44, 368, 'Main circulating area, pole 1', { b: [0, 90] }, { pole: 1 });
  P('ENT1', 'S16', 32, 368, 'Main circulating area, pole 2', { b: [180, 90] }, { pole: 1 });
  P('ENT2', 'S16', -118, 368, 'Second entry circulating area, pole', { b: [90, 0] }, { pole: 1 });
  P('EXPK', 'S16', 102, 368, 'Back-side parking circulating area, pole', { b: [0, 90] }, { pole: 1 });
  P('PF4B', 'S16', -200, 48, 'PF-4 side circulating area, pole', { b: [0, 180] }, { pole: 1 });

  /* === Offices and buildings === */
  // S17 PF No.1 UTS, Parcel, CSCI Office Passage Bullet Cam – 04 Nos
  P('STN', 'S17', -90, 276, 'PF-1 UTS (booking) office passage', { b: [0, 180] }, { note: 'Both ways along the passage in front of the UTS counters.' });
  P('STN', 'S17', -160, 276, 'PF-1 CSCI office passage', { b: [180] });
  P('PCL', 'S17', -311, 276, 'PF-1 parcel office passage', { b: [0] });
  // S18 PF No.1 & 4 Both ends PTZ – 04 Nos
  P('PF1', 'S18', 200, 250, 'PF-1 CSMT (Devlali) end (PTZ)', { p: 1 }, { mount: 'Platform-end pole' });
  P('PF1', 'S18', -436, 250, 'PF-1 BSL (Manmad) end, Nashik Road board (PTZ)', { p: 1 }, { mount: 'Board / signal-shutter pole' });
  P('PF4', 'S18', 472, 92, 'PF-4 CSMT (Devlali) end (PTZ)', { p: 1 }, { mount: 'Platform-end pole' });
  P('PF4', 'S18', -130, 75, 'PF-4 BSL (Manmad) end (PTZ)', { p: 1 }, { mount: 'Platform-end pole' });
  // S19 ORH – Bullet Cam – 03 Nos
  P('EXPK', 'S19', 158, 300, 'ORH (rest house), front', { b: [0, 180] }, { pole: 1, note: 'Position to be confirmed at site.' });
  P('EXPK', 'S19', 158, 318, 'ORH (rest house), approach', { b: [90] }, { pole: 1, note: 'Position to be confirmed at site.' });
  // S20 PF No.1 CSMT End IOW / PWI / Off / GS area Bullet Cam – 08 Nos
  [222, 252, 282, 312].forEach((x, i) =>
    P('PF1', 'S20', x, 262, 'PF-1 CSMT end, IOW / PWI / office / GS area, pole ' + (i + 1), { b: [0, 180] }, { pole: 1 })
  );
  // S21 HU / Kumbh Office / G+3 Bldg area Bullet Cam – 06 Nos
  P('PF4B', 'S21', -96, 48, 'Kumbh office', { b: [0, 180] }, { pole: 1 });
  P('PF4B', 'S21', -58, 48, 'G+3 building', { b: [0, 180] }, { pole: 1 });
  P('PF4B', 'S21', -25, 48, 'HU (health unit)', { b: [0, 180] }, { pole: 1 });

  /* === Yards and stabling lines === */
  // S22 UP & DN Entire Yard Area PTZ – 04 Nos · S23 UP & DN Entire Yard Area Bullet Cam – 8 Nos (one pole per yard)
  [
    ['YD1', 520, 255],
    ['YD2', 565, 396],
    ['YD3', 775, 396],
    ['YD4', 830, 81],
  ].forEach(([z, x, y]) => P(z, 'S23', x, y, ZM[z].name + ' (PTZ + 2 bullet)', { b: [0, 180], p: 1 }, { pole: 1, tl: { P: 'S22' } }));
  // S24 Stabling Lines (4 Lines) PTZ – 10 Nos · S25 Stabling Lines (4 Lines) – Bullet Cam – 16 Nos
  for (let i = 0; i < 10; i++) {
    const x = -525 + i * 40;
    const withB = i >= 1 && i <= 8;
    P(
      'STB',
      withB ? 'S25' : 'S24',
      x,
      50,
      'Stabling lines pole ' + (i + 1) + (i === 0 ? ' (Manmad end)' : i === 9 ? ' (buffer-stop end)' : ''),
      withB ? { b: [0, 180], p: 1 } : { p: 1 },
      { pole: 1, ...(withB ? { tl: { P: 'S24' } } : {}), note: 'Looks along the 4 stabling lines; position to be confirmed with the stabling layout at site.' }
    );
  }

  /* === As per site situation / Miscellaneous === */
  // S27 Miscellaneous Bullet Cam – 10 Nos.
  P('PCL', 'S27', -350, 304, 'Parcel track pole 1', { b: [0, 180] }, { pole: 1 });
  P('PCL', 'S27', -392, 304, 'Parcel track pole 2', { b: [0, 180] }, { pole: 1 });
  P('NBLD', 'S27', 50, LANE.cam1, 'New station building, PF-1 pole 1', { b: [0, 180] }, { pole: 1 });
  P('NBLD', 'S27', 100, LANE.cam1, 'New station building, PF-1 pole 2', { b: [0, 180] }, { pole: 1 });
  P('GDS', 'S27', 900, 338, 'Goods office (Yard 1 end)', { b: [0, 180] }, { pole: 1 });
  // S28 Miscellaneous PTZ Cam – 5 Nos
  P('PCL', 'S28', -462, 304, 'Parcel track end (PTZ)', { p: 1 }, { pole: 1 });
  P('GDS', 'S28', 1236, 338, 'After the level crossing (PTZ)', { p: 1 }, { pole: 1, note: 'Covers both LC gates and the road crossing.' });
  P('GDS', 'S28', 1270, 256, 'Near the end shunt (PTZ)', { p: 1 }, { pole: 1 });
  P('LCR', 'S28', 1190, 48, 'LC → PF-4 road, at the LC (PTZ)', { p: 1 }, { pole: 1 });
  P('LCR', 'S28', 500, 48, 'PF-4 signal shutter, PF-4 end (PTZ)', { p: 1 }, { pole: 1 });
  // S29 Miscellaneous Dome Cam – 10 Nos
  [0, 2, 4].forEach((i) => P('STN', 'S29', -277.5 + i * 15, 306, 'Godavari waiting hall, room ' + (i + 1), { d: 1 }, { mount: 'Ceiling (indoor)' }));
  P('STN', 'S29', -200.5, 306, 'Lobby', { d: 1 }, { mount: 'Ceiling (indoor)' });
  for (let h = 0; h < 4; h++) P('STN', 'S29', -183 + h * 16, 306, 'Waiting hall ' + (h + 1) + ', centre', { d: 1 }, { mount: 'Ceiling (indoor)' });
  P('ENT2', 'S29', -71, 306, 'Second entry hall (centre)', { d: 1 }, { mount: 'Ceiling (indoor)' });
  P('STN', 'S29', -96, 284, 'Ticket booking / medical hall', { d: 1 }, { mount: 'Canopy ceiling' });

  /* === 4K cameras (face recognition, left object, crowd) === */
  const FR = (z, sv, x, y, label, f, mount, note = '') => P(z, sv, x, y, label, { f }, { mount, note });
  const BOTH = 'Faces both ways: one camera looks at people coming in, the other at people going out.';

  // F01 FOBs – 4K Cam – facing Ramp / Stairs 4 × 1 = 4
  FR('FOB1', 'F01', -76, 246.5, 'FOB-1 escalator & staircase foot, PF-1 (4K)', [180], 'Column between the escalator and stair feet', 'Looks up the escalator and the staircase at the faces of people coming down.');
  FR('FOB1', 'F01', -76, 170, 'FOB-1 escalator & staircase foot, PF-2/3 (4K)', [180], 'Column between the escalator and stair feet', 'Looks up the escalator and the staircase at the faces of people coming down.');
  FR('FOB2', 'F01', 36, cy('PF1'), 'FOB-2 staircase foot, PF-1 (4K)', [0], 'Platform canopy column at the stair foot', 'Looks up the staircase at the faces of people coming down.');
  {
    const r = rampGeo(FB.FOB3, 'PF1', -1);
    FR('FOB3', 'F01', r.xs - 1, r.c2, 'FOB-3 ramp foot, PF-1 (4K)', [180], 'Ramp roof column at the ramp foot', 'Looks along the ramp at the faces of people coming down.');
  }
  // F02 Entrance Locations 4K Cam – 10 Nos
  FR('ENT1', 'F02', -26, 334, 'First entry doorway, Manmad half (4K)', [90, 270], 'Entry portal frame over the doorway', BOTH);
  FR('ENT1', 'F02', 0, 334, 'First entry doorway, Devlali half (4K)', [90, 270], 'Entry portal frame over the doorway', BOTH);
  FR('ENT2', 'F02', -71, 334, 'Second entry doorway (4K)', [90, 270], 'Entry portal frame over the doorway', BOTH);
  FR('EXPK', 'F02', 127, 350, 'PF-1 exit gate (4K)', [270], 'Exit gate frame', 'Looks back along the exit passage at people leaving.');
  FR('HA1', 'F02', 281, 448, 'Holding area 1 entry gate (4K)', [90], 'Entry gate frame', 'Looks out at people coming in from Station Road.');
  FR('HA2', 'F02', 381, 448, 'Holding area 2 entry gate (4K)', [90], 'Entry gate frame', 'Looks out at people coming in from Station Road.');
  P('HOP', 'F02', 186, 444, 'Holding-area parking entry from Station Road (4K)', { f: [90] }, { pole: 1, note: 'Open parking entry: its own GI pole. Looks out at people and vehicles coming in.' });
  // F03 Miscellaneous 4K Cam – 10 Nos
  [
    ['FOB1', -113.5, 121],
    ['FOB2', 75.5, 118],
    ['FOB3', 187.5, 112],
  ].forEach(([z, x, y]) => FR(z, 'F03', x, y, z.replace('FOB', 'FOB-') + ' mid-deck, over the main lines (4K)', [90, 270], 'FOB roof truss', 'Everyone crossing between the platforms passes here. ' + BOTH));
  FR('STN', 'F03', -13, 284, 'Main concourse doorway onto PF-1 (4K)', [90, 270], 'Doorway frame on the PF-1 side', BOTH);
  FR('PF4B', 'F03', -215, 40, 'PF-4 reservation counter (4K)', [90], 'Reservation counter canopy', 'Looks at the faces of people at the counter queue.');
  FR('PCL', 'F03', -304, 279, 'Parcel office passage onto PF-1 (4K)', [90], 'Parcel office canopy', 'Porters between the office and the parcel platform / PF-1.');

  /*
   * === SNR additional cameras (not on the department sheet; marked as additions on the plan) ===
   * 44 cameras from SNR's own site survey at places the sheet leaves uncovered, so the station
   * stays within the agreed maximum of 313 cameras.
   */
  const ADD = 'SNR additional (own site survey): not on the department sheet.';
  // A01 Waiting halls 1–4: 2 corner domes each
  for (let h = 0; h < 4; h++) {
    const cx = -183 + h * 16;
    [
      [cx - 7.4, 283.5],
      [cx + 7.4, 328.5],
    ].forEach(([x, y], k) => P('STN', 'A01', x, y, 'Waiting hall ' + (h + 1) + ', corner dome ' + (k + 1), { d: 1 }, { mount: 'Ceiling (indoor)', note: ADD }));
  }
  // A02 Godavari waiting hall rooms 2 and 4
  [1, 3].forEach((i) => P('STN', 'A02', -277.5 + i * 15, 306, 'Godavari waiting hall, room ' + (i + 1), { d: 1 }, { mount: 'Ceiling (indoor)', note: ADD }));
  // A03 FOB-1 lifts, first floor
  [
    ['PF-4', 'PF4'],
    ['PF-2/3', 'ISL'],
    ['PF-1', 'PF1'],
  ].forEach(([n, b]) => P('FOB1', 'A03', -119.6, cy(b), 'FOB-1 lift (' + n + '): first floor', { d: 1 }, { mount: 'Lift wall at the FOB landing (dome on short bracket)', note: ADD }));
  // A04 PF-2 / 3 platform ends (PTZ)
  P('PF23', 'A04', -254, 159, 'PF-3 Manmad end (PTZ)', { p: 1 }, { mount: 'Platform-end pole', note: ADD });
  P('PF23', 'A04', -254, 181, 'PF-2 Manmad end (PTZ)', { p: 1 }, { mount: 'Platform-end pole', note: ADD });
  P('PF23', 'A04', 376, 159, 'PF-3 Devlali end (PTZ)', { p: 1 }, { mount: 'Platform-end pole', note: ADD });
  P('PF23', 'A04', 376, 181, 'PF-2 Devlali end (PTZ)', { p: 1 }, { mount: 'Platform-end pole', note: ADD });
  // A05 Parcel office outside area
  P('PCL', 'A05', -428, 372, 'Parcel office outside, pole 1', { b: [0, 180] }, { pole: 1, note: ADD });
  P('PCL', 'A05', -350, 372, 'Parcel office outside, pole 2', { b: [0, 180] }, { pole: 1, note: ADD });
  // A06 Holding-area outside parking: one 4-way pole
  P('HOP', 'A06', 186, 394, 'Holding-area outside parking pole (4-way)', { b: [0, 90, 180, 270] }, { pole: 1, note: ADD });
  // A07 LC → outside PF-4 road
  [1075, 900, 730, 615].forEach((x, i) => P('LCR', 'A07', x, 48, 'LC → PF-4 road, pole ' + (i + 1), { b: [0, 180] }, { pole: 1, note: ADD }));
  // A08 Goods line poles
  P('GDS', 'A08', 1000, 338, 'Goods line pole, +100 m', { b: [0, 180] }, { pole: 1, note: ADD });
  P('GDS', 'A08', 1100, 338, 'Goods line pole, +200 m', { b: [0, 180] }, { pole: 1, note: ADD });
  // A09 PF-4 back side: reservation counter and health centre poles
  P('PF4B', 'A09', -232, 48, 'PF-4 reservation counter, pole', { b: [0, 180] }, { pole: 1, note: ADD });
  P('PF4B', 'A09', 16, 48, 'PF-4 back side, health centre pole', { b: [180, 0] }, { pole: 1, note: ADD });
  // A10 Station frontage near the Godavari waiting hall
  P('STN', 'A10', -276, 276, 'Near Godavari waiting hall (dome)', { d: 1 }, { mount: 'Canopy ceiling', note: ADD });
  P('STN', 'A10', -226, 276, 'Near Godavari waiting hall (bullet)', { b: [180] }, { note: ADD });
  // A11 Between holding area 2 and holding area 1
  P('HA2', 'A11', 349.5, 396, 'Between holding area 2 and holding area 1', { b: [180] }, { pole: 1, note: ADD });

  return pts;
}

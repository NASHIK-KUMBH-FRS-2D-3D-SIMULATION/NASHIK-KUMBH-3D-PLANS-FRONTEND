import { cy, LANE } from './frame.js';
import { clear, FB, rampGeo } from './fobs.js';
import { HAX } from './site.js';
import { ZM } from './zones.js';

/**
 * 224 surveyed camera points in the exact order of P(...) calls in Nashik_Road_CCTV_Plan_Survey_01-12-2026.html,
 * then the 4K UHD analytics points (appended last).
 * Camera IDs depend on this exact order.
 * @returns {Array<{zone: import('./types.js').ZoneId, line: string, x: number, y: number, label: string, bullets: number[], domes: number, ptz: number, frs: number[], pole: boolean, mount: string, note: string}>}
 */
export function buildPoints() {
  const pts = [];

  /**
   * @param {import('./types.js').ZoneId} z
   * @param {string} sv
   * @param {number} x
   * @param {number} y
   * @param {string} label
   * @param {{b?: number[], d?: number, p?: number, f?: number[]}} c
   * @param {{pole?: number|boolean, mount?: string, note?: string}} [o]
   */
  const P = (z, sv, x, y, label, c, o = {}) => {
    const pole = !!o.pole;
    pts.push({
      zone: z,
      line: sv,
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

  /* --- Platform 2 & 3 (island): 8 columns × 2 bullet on each face, both faces on the same chainage (synced) --- */
  for (let i = 0; i < 8; i++) {
    const x = Math.round(clear(-246 + (i * 614) / 7));
    P('PF23', 'S02', x, LANE.cam3, 'PF-3 column ' + (i + 1), { b: [0, 180] }, { note: 'Back-to-back along the PF-3 face; same chainage as the PF-2 column.' });
    P('PF23', 'S01', x, LANE.cam2, 'PF-2 column ' + (i + 1), { b: [0, 180] }, { note: 'Back-to-back along the PF-2 face; same chainage as the PF-3 column.' });
  }
  P('PF23', 'S02', -254, 159, 'PF-3 Manmad end', { p: 1 }, { mount: 'Platform-end pole' });
  P('PF23', 'S01', -254, 181, 'PF-2 Manmad end', { p: 1 }, { mount: 'Platform-end pole' });
  P('PF23', 'S02', 376, 159, 'PF-3 Devlali end', { p: 1 }, { mount: 'Platform-end pole' });
  P('PF23', 'S01', 376, 181, 'PF-2 Devlali end', { p: 1 }, { mount: 'Platform-end pole' });

  /* --- Platform 4 (−132 → +479) --- */
  for (let i = 0; i < 8; i++) {
    const x = Math.round(clear(-102 + (i * 568) / 7));
    P('PF4', 'S16', x, LANE.cam4, 'PF-4 column ' + (i + 1), { b: [0, 180] }, { note: 'Back-to-back along the platform.' });
  }
  P('PF4', 'S16', 472, 92, 'PF-4 Devlali / Mumbai (LTT) end', { p: 1 }, { mount: 'Platform-end pole' });

  /* --- Platform 1 (−331 → +204) --- */
  P('PF1', 'S17', 200, 250, 'PF-1 Devlali end (towards SSE office)', { p: 1 }, { mount: 'Platform-end pole' });
  P('PF1', 'S17', -436, 250, 'PF-1 end: Nashik Road board / signal shutter', { p: 1 }, { mount: 'Board / signal-shutter pole', note: 'Watches the platform end, the signal and the track approach on the Manmad side.' });
  [
    [128, 'Junction 1'],
    [150, 'Junction 2'],
    [170, 'Junction 3'],
  ].forEach(([x, n]) => P('PF1', 'S18', x, LANE.cam1, 'PF-1 ' + n + ' (towards SSE office)', { b: [0, 180] }, { note: 'Back-to-back along PF-1 at the junction box.' }));

  /* --- Station building, waiting halls --- */
  P('STN', 'S19', -170, LANE.cam1, 'Waiting hall, beside the junction box', { b: [0, 180] });
  P('STN', 'S22', -136, LANE.cam1, 'Near waiting hall no. 4', { b: [0, 180] });
  P('STN', 'S20', -10, LANE.cam1, 'From the main entry (PF-1 side)', { b: [0, 180] }, { note: 'Watches people coming from the main building onto PF-1, both ways.' });
  P('STN', 'S21', -72, LANE.cam1, 'In between, the second entry (PF-1 side)', { b: [0, 180] });
  P('STN', 'S27', -224, LANE.cam1, 'PF-1, Godavari hall end (where the old FOB-1 stood)', { b: [0, 180] });
  for (let i = 0; i < 5; i++) P('STN', 'S24', -277.5 + i * 15, 306, 'Godavari waiting hall, room ' + (i + 1), { d: 1 }, { mount: 'Ceiling (indoor)' });
  P('STN', 'S25', -200.5, 306, 'Lobby', { d: 1 }, { mount: 'Ceiling (indoor)' });
  // Waiting halls 1–4 (16 m × 19.2 m): one ceiling dome in each corner, 0.6 m in from both walls
  // (client layout, 03 Dec 2026; full floor coverage either way: 99.9 % corners vs 100 % grid)
  for (let h = 0; h < 4; h++) {
    const cx = -183 + h * 16;
    [
      [cx - 7.4, 283.5],
      [cx + 7.4, 283.5],
      [cx - 7.4, 328.5],
      [cx + 7.4, 328.5],
    ].forEach(([x, y], k) => P('STN', 'S23', x, y, 'Waiting hall ' + (h + 1) + ', corner dome ' + (k + 1), { d: 1 }, { mount: 'Ceiling (indoor)' }));
  }
  P('STN', 'S26', -276, 276, 'Near Godavari waiting hall (dome)', { d: 1 }, { mount: 'Canopy ceiling' });
  P('STN', 'S26', -226, 276, 'Near Godavari waiting hall (bullet)', { b: [180] }, { note: 'Looks along the frontage towards the Godavari hall doors.' });
  P('STN', 'S33', -96, 276, 'Near ticket booking / medical hall (dome)', { d: 1 }, { mount: 'Canopy ceiling' });
  P('STN', 'S33', -84, 276, 'Near ticket booking / medical hall (bullet)', { b: [180] });

  /* --- FOB cameras --- */
  // The old FOB-1 and FOB-2 are out of the plan (survey comment 04-12-2026: 3 passenger FOBs only)

  // FOB-1: lifts on the Manmad side of the deck; escalator + stair on the Devlali side; slope at the PF-4 end towards Manmad
  [
    ['PF-4', 'PF4'],
    ['PF-2/3', 'ISL'],
    ['PF-1', 'PF1'],
  ].forEach(([n, b]) => {
    P('FOB1', 'S09', -128.4, cy(b), 'FOB-1 lift (' + n + '): ground level', { d: 1 }, { mount: 'Lift wall, outer face (dome on short bracket, ≈2.9 m)' });
    P('FOB1', 'S09', -119.6, cy(b), 'FOB-1 lift (' + n + '): first floor', { d: 1 }, { mount: 'Lift wall at the FOB landing (dome on short bracket)' });
  });
  [
    ['PF-4', 87],
    ['PF-2/3', 163],
    ['PF-1', 243],
  ].forEach(([n, y]) => P('FOB1', 'S10', -80, y, 'FOB-1 escalator (' + n + ')', { b: [180] }, { mount: 'Column at escalator foot', note: 'Looks up the escalator.' }));
  [
    ['PF-4', 96],
    ['PF-2/3', 179],
    ['PF-1', 251],
  ].forEach(([n, y]) => P('FOB1', 'S11', -88, y, 'FOB-1 staircase (' + n + ')', { b: [180] }, { mount: 'Column at stair foot', note: 'Looks up the staircase.' }));
  P('FOB1', 'S12', -124, 32, 'FOB-1 slope at PF-4 end: top', { b: [180] }, { mount: 'Slope canopy' });
  P('FOB1', 'S12', -164, 32, 'FOB-1 slope at PF-4 end: foot (exit)', { b: [0] }, { mount: 'Slope-foot pole', pole: 1 });
  [
    [46, 90],
    [112, 270],
    [130, 90],
    [210, 270],
    [278, 270],
  ].forEach(([y, d], i) => P('FOB1', 'S13', -116, y, 'FOB-1 first-floor walkway ' + (i + 1), { b: [d] }, { mount: 'FOB roof truss' }));

  // FOB-2 (stairs towards Manmad, lands in the new building)
  [
    [76, 90, 'PF-4 end'],
    [132, 270, 'over PF-4 / PF-3 lines'],
    [208, 90, 'over PF-2 / PF-1 lines'],
    [294, 270, 'new building landing'],
  ].forEach(([y, d, n]) => P('FOB2', 'S03', 73, y, 'FOB-2 deck: ' + n, { b: [d] }, { mount: 'FOB roof truss' }));

  // FOB-3 (folded ramps towards Manmad, stairs down at both deck ends)
  [
    ['PF-4', 'PF4'],
    ['PF-2/3', 'PF3'],
    ['PF-1', 'PF1'],
  ].forEach(([n, b]) => {
    const r = rampGeo(FB.FOB3, b, -1);
    P('FOB3', 'S14', r.xs - 3, r.c1, 'FOB-3 ramp to ' + n + ': top run', { b: [180] }, { mount: 'Ramp roof column' });
    P('FOB3', 'S14', r.xe + 3, r.c2, 'FOB-3 ramp to ' + n + ': landing, lower run', { b: [0] }, { mount: 'Ramp landing column' });
  });
  [
    [28, 90, 'PF-4 side end'],
    [64, 270, 'over PF-4'],
    [122, 90, 'over PF-4 / PF-3 lines'],
    [206, 270, 'over PF-2 / PF-1 lines'],
    [228, 90, 'over PF-1 line'],
    [290, 270, 'station side end (SSE office)'],
  ].forEach(([y, d, n]) => P('FOB3', 'S15', 185, y, 'FOB-3 deck: ' + n, { b: [d] }, { mount: 'FOB roof truss' }));

  /* --- New building, parcel, PF-1 end board (Manmad end) --- */
  P('NBLD', 'S31', 50, LANE.cam1, 'New building area, PF-1 pole 1', { b: [0, 180] }, { pole: 1 });
  P('NBLD', 'S31', 100, LANE.cam1, 'New building area, PF-1 pole 2', { b: [0, 180] }, { pole: 1 });
  P('PCL', 'S28', -311, 276, 'Near the parcel office', { b: [0, 180] });
  [-360, -390, -420].forEach((x, i) => P('PCL', 'S30', x, LANE.cam1, 'PF-1 towards the end board, pole ' + (i + 1), { b: [0, 180] }, { pole: 1 }));
  [
    [-350, [0, 180]],
    [-392, [0, 180]],
    [-434, [0]],
  ].forEach(([x, d], i) => P('PCL', 'S29', x, 304, 'Parcel track pole ' + (i + 1), { b: d }, { pole: 1 }));
  P('PCL', 'S29', -462, 304, 'Parcel track end (PTZ)', { p: 1 }, { pole: 1 });
  [
    [-428, 372],
    [-350, 372],
    [-428, 418],
  ].forEach(([x, y], i) => P('PCL', 'S32', x, y, 'Parcel office outside, pole ' + (i + 1), { b: [0, 180] }, { pole: 1 }));
  P('PCL', 'S32', -350, 418, 'Parcel office outside (PTZ)', { p: 1 }, { pole: 1 });

  /* --- First entry (main forecourt) --- */
  [
    [-44, 368, [0, 90]],
    [32, 368, [180, 90]],
    [-44, 430, [0, 270]],
    [32, 430, [180, 270]],
  ].forEach(([x, y, d], i) => P('ENT1', 'S36', x, y, 'First entry forecourt, pole ' + (i + 1), { b: d }, { pole: 1 }));
  P('ENT1', 'S36', -28, 394, 'First entry forecourt (PTZ 1)', { p: 1 }, { pole: 1 });
  P('ENT1', 'S36', 16, 394, 'First entry forecourt (PTZ 2)', { p: 1 }, { pole: 1 });

  /* --- Second entry --- */
  P('ENT2', 'S34', -118, 368, 'Second entry, pole 1', { b: [90, 0] }, { pole: 1 });
  P('ENT2', 'S34', -66, 368, 'Second entry, pole 2', { b: [90, 180] }, { pole: 1 });
  P('ENT2', 'S34', -71, 306, 'Second entry hall (centre)', { d: 1 }, { mount: 'Ceiling (indoor)' });
  P('ENT2', 'S34', -78, 398, 'Second entry (PTZ)', { p: 1 }, { pole: 1 });
  P('ENT2', 'S35', -112, 432, 'Entry board, gate (Manmad side)', { b: [270] }, { mount: 'Entry-board frame' });
  P('ENT2', 'S35', -70, 432, 'Entry board, gate (Devlali side)', { b: [270] }, { mount: 'Entry-board frame' });

  /* --- PF-1 exit & back-side parking --- */
  P('EXPK', 'S37', 110, 276, 'PF-1 exit point (platform side)', { b: [180, 0] });
  P('EXPK', 'S37', 133, 312, 'PF-1 exit passage', { b: [270, 90] });
  [
    [102, 368, [0, 90]],
    [152, 368, [180]],
    [102, 430, [0, 270]],
    [152, 430, [180]],
  ].forEach(([x, y, d], i) => P('EXPK', 'S38', x, y, 'Back-side parking, pole ' + (i + 1), { b: d }, { pole: 1 }));
  P('EXPK', 'S38', 142, 398, 'Back-side parking (PTZ)', { p: 1 }, { pole: 1 });

  /* --- PF-4 back side --- */
  P('PF4B', 'S39', -232, 48, 'PF-4 reservation counter, pole 1', { b: [0, 180] }, { pole: 1 });
  P('PF4B', 'S39', -200, 48, 'Reservation counter / FOB parking, pole 2', { b: [0, 180] }, { pole: 1 });
  P('PF4B', 'S39', -146, 48, 'FOB parking, pole 3', { b: [180, 270] }, { pole: 1 });
  P('PF4B', 'S39', -244, 26, 'Reservation counter (PTZ)', { p: 1 }, { pole: 1 });
  P('PF4B', 'S39', -134, 20, 'FOB parking (PTZ)', { p: 1 }, { pole: 1 });
  [
    [-96, [0, 180], 'Kumbh office'],
    [-58, [0, 180], 'warehouse'],
    [-25, [0, 180], 'health centre approach'],
    [16, [180, 0], 'health centre'],
  ].forEach(([x, d, n], i) => P('PF4B', 'S40', x, 48, 'PF-4 back side pole ' + (i + 1) + ' (' + n + ')', { b: d }, { pole: 1 }));

  /* --- Holding areas --- */
  [
    ['HA1', 'S41'],
    ['HA2', 'S42'],
  ].forEach(([z, sv]) => {
    const [x0, x1] = HAX[z];
    const xs = [x0 + 8, (x0 + x1) / 2, x1 - 8];
    const HD = [
      [
        [0, 90, 45],
        [45, 135],
        [180, 90, 135],
      ],
      [
        [0, 270, 315],
        [225, 315],
        [180, 270, 225],
      ],
    ];
    [356, 436].forEach((y, r) =>
      xs.forEach((x, i) =>
        P(
          z,
          sv,
          x,
          y,
          ZM[z].name + ', ' + (i === 1 ? 'middle' : 'corner') + ' pole ' + (r * 3 + i + 1),
          { b: HD[r][i] },
          {
            pole: 1,
            note:
              i === 1
                ? 'Middle pole: 2 bullets looking inward along both diagonals.'
                : 'Corner pole: one bullet along each fence line + one looking inward.',
          }
        )
      )
    );
    [
      [x0 + 30, 90],
      [x1 - 30, 270],
    ].forEach(([x, d], i) =>
      P(
        z,
        'S43',
        x,
        396,
        ZM[z].name + ', inside pole ' + (i + 1) + ' (PTZ + bullet)',
        { b: [d], p: 1 },
        {
          pole: 1,
          note: 'Inside the holding area: PTZ for crowd density / zoom on any spot + 1 bullet.',
        }
      )
    );
  });
  P('HOP', 'S44', 186, 394, 'Holding-area outside parking pole (8-way)', { b: [0, 90, 180, 270] }, { pole: 1, note: 'One tall 4-way pole: a bullet each way covers the whole parking.' });
  P('HA2', 'S45', 452, 396, 'Holding area 2 towards the yard (PTZ + bullet)', { b: [0], p: 1 }, { pole: 1 });
  P('HA2', 'S46', 349.5, 396, 'Between holding area 2 and holding area 1', { b: [180] }, { pole: 1, note: 'On the fence line between the two holding areas, looking into HA-1.' });

  /* --- Yards 1–4 (PTZ at both ends of each yard) --- */
  [
    [400, 255],
    [520, 255],
    [640, 255],
    [760, 255],
    [460, 311],
    [700, 311],
  ].forEach(([x, y], i) => P('YD1', 'S47', x, y, 'Yard 1, pole ' + (i + 1), { b: [0, 180] }, { pole: 1 }));
  P('YD1', 'S47', 338, 283, 'Yard 1, Manmad end (PTZ)', { p: 1 }, { pole: 1 });
  P('YD1', 'S47', 872, 283, 'Yard 1, Devlali end (PTZ)', { p: 1 }, { pole: 1 });

  [
    ['YD2', 470, 660],
    ['YD3', 680, 870],
  ].forEach(([z, x0, x1]) => {
    const sv = z === 'YD2' ? 'S48' : 'S49';
    [
      [x0 + 40, 372],
      [x1 - 40, 372],
      [x0 + 40, 420],
      [x1 - 40, 420],
    ].forEach(([x, y], i) => P(z, sv, x, y, ZM[z].name + ', pole ' + (i + 1), { b: [0, 180] }, { pole: 1 }));
    P(z, sv, x0 + 8, 396, ZM[z].name + ', Manmad end (PTZ)', { p: 1 }, { pole: 1 });
    P(z, sv, x1 - 8, 396, ZM[z].name + ', Devlali end (PTZ)', { p: 1 }, { pole: 1 });
  });

  [740, 800, 860, 920].forEach((x, i) => P('YD4', 'S50', x, 81, 'Yard 4, pole ' + (i + 1), { b: [0, 180] }, { pole: 1 }));
  P('YD4', 'S50', 708, 92, 'Yard 4, Manmad end (PTZ)', { p: 1 }, { pole: 1 });
  P('YD4', 'S50', 952, 92, 'Yard 4, Devlali end (PTZ)', { p: 1 }, { pole: 1 });

  /* --- Goods office → LC → end shunt (beyond Yard 1) --- */
  P('GDS', 'S51', 900, 338, 'Goods office (Yard 1 end)', { b: [0, 180], p: 1 }, { pole: 1 });
  P('GDS', 'S52', 1000, 338, 'Goods line pole, +100 m', { b: [0, 180], p: 1 }, { pole: 1 });
  P('GDS', 'S53', 1100, 338, 'Goods line pole, +200 m', { b: [0, 180] }, { pole: 1 });
  P('GDS', 'S54', 1180, 338, 'Goods line pole, +300 m (LC approach)', { b: [0, 180] }, { pole: 1 });
  P('GDS', 'S55', 1236, 338, 'After the level crossing', { b: [0, 180], p: 1 }, { pole: 1, note: 'Covers both LC gates and the road crossing.' });
  P('GDS', 'S56', 1270, 256, 'Near the end shunt (buffer stop)', { b: [180], p: 1 }, { pole: 1 });

  /* --- LC → outside PF-4 → PF-4 signal shutter (7 poles ≈ 115 m apart) --- */
  [1190, 1075, 960, 845, 730, 615, 500].forEach((x, i) =>
    P(
      'LCR',
      'S57',
      x,
      48,
      'LC → PF-4 pole ' + (i + 1) + (i === 0 ? ' (at the LC)' : i === 6 ? ' (PF-4 signal shutter, PF-4 end)' : ''),
      { b: [0, 180], p: i === 0 || i === 6 ? 1 : 0 },
      { pole: 1 }
    )
  );

  /* --- Bhusawal-side stabling lines (survey comment 04-12-2026): 5 poles beyond the PF-4 back road --- */
  [-500, -420, -340, -260, -180].forEach((x, i) =>
    P(
      'STB',
      'S58',
      x,
      50,
      'Stabling lines pole ' + (i + 1) + (i === 0 ? ' (Manmad end)' : i === 4 ? ' (buffer-stop end)' : ''),
      { b: [0, 180], p: i === 0 || i === 4 ? 1 : 0 },
      { pole: 1, note: 'Looks along the 4 stabling lines; position to be confirmed with the stabling layout at site.' }
    )
  );

  /*
   * --- 4K UHD analytics cameras: face recognition, left object, crowd (LOA Sch-A 31, licence Sch-A 32, server Sch-A 33) ---
   * PROPOSED DESIGN: the LOA gives 88 for all five stations with no station-wise split. Nashik Road
   * gets one at every place people pass in single file or a narrow stream, facing the people walking
   * towards it: each entry and exit (one per ≈6 m of clear width, each way it is used), both ends
   * of every FOB plus mid-deck, the holding-area gates and the parcel office passages. Points are
   * appended last so the Full HD camera IDs above do not change. Line 'F…' marks these points.
   * Directions: 0 towards Devlali, 180 towards Manmad, 90 towards the station / Station Road side,
   * 270 towards the PF-4 side (each camera looks at the faces coming towards it).
   */
  const FR = (z, n, x, y, label, f, mount, note) => P(z, 'F' + String(n).padStart(2, '0'), x, y, label, { f }, { mount, note });
  const BOTH = 'Faces both ways: one camera looks at people coming in, the other at people going out.';

  // Station Road entries and exits
  FR('ENT1', 1, -26, 334, 'First entry doorway, Manmad half (4K analytics)', [90, 270], 'Entry portal frame over the doorway', '12 m wide doorway: two pairs. ' + BOTH);
  FR('ENT1', 1, 0, 334, 'First entry doorway, Devlali half (4K analytics)', [90, 270], 'Entry portal frame over the doorway', '12 m wide doorway: two pairs. ' + BOTH);
  FR('ENT2', 2, -71, 334, 'Second entry doorway (4K analytics)', [90, 270], 'Entry portal frame over the doorway', BOTH);
  FR('EXPK', 3, 127, 350, 'PF-1 exit gate (4K analytics)', [270], 'Exit gate frame', 'Exit only: looks back along the exit passage at people leaving.');
  FR('HA1', 4, 276, 448, 'Holding area 1 entry gate, lane 1 (4K analytics)', [90], 'Entry gate frame', 'Entry only, 10 m wide: two cameras look out at people coming in from Station Road.');
  FR('HA1', 4, 286, 448, 'Holding area 1 entry gate, lane 2 (4K analytics)', [90], 'Entry gate frame', 'Entry only, 10 m wide: two cameras look out at people coming in from Station Road.');
  FR('HA2', 5, 376, 448, 'Holding area 2 entry gate, lane 1 (4K analytics)', [90], 'Entry gate frame', 'Entry only: two cameras look out at people coming in from Station Road.');
  FR('HA2', 5, 386, 448, 'Holding area 2 entry gate, lane 2 (4K analytics)', [90], 'Entry gate frame', 'Entry only: two cameras look out at people coming in from Station Road.');
  FR('HA1', 6, 325, 342, 'Holding area 1 exit to PF-1 (4K analytics)', [90], 'Exit gate frame', 'Looks back at people leaving the holding area for PF-1.');
  FR('HA2', 6, 420, 342, 'Holding area 2 exit to PF-1 (4K analytics)', [90], 'Exit gate frame', 'Looks back at people leaving the holding area for PF-1.');
  FR('PF1', 6, 211, 258, 'Exit walkway onto PF-1, Devlali end (4K analytics)', [90], 'Walkway canopy column', 'Last point before the holding-area crowd reaches PF-1.');

  // Foot over bridges: the stairs / skywalk / slope at each end that lead outside, then mid-deck
  FR('FOB1', 9, -150, 32, 'FOB-1 slope from the PF-4 back road (4K analytics)', [0, 180], 'Slope canopy', BOTH);
  FR('FOB1', 9, -113.5, 272, 'FOB-1 landing at the booking / reservation hall (4K analytics)', [90, 270], 'FOB roof over the landing', BOTH);
  FR('FOB2', 10, 75.5, 286, 'FOB-2 landing at the new station building (4K analytics)', [90, 270], 'FOB roof over the landing', BOTH);
  FR('FOB3', 11, 187.5, 20, 'FOB-3 stairs, PF-4 side (4K analytics)', [90, 270], 'FOB roof over the stair head', BOTH);
  FR('FOB3', 11, 187.5, 299, 'FOB-3 stairs, SSE office side (4K analytics)', [90, 270], 'FOB roof over the stair head', BOTH);
  // Mid-deck, 2.5 m off the deck centre line so it never sits on a surveyed deck camera
  [
    ['FOB1', -113.5, 121],
    ['FOB2', 75.5, 118],
    ['FOB3', 187.5, 112],
  ].forEach(([z, x, y]) =>
    FR(z, 12, x, y, z.replace('FOB', 'FOB-') + ' mid-deck, over the main lines (4K analytics)', [90, 270], 'FOB roof truss', 'Everyone crossing between the platforms passes here. ' + BOTH)
  );

  /*
   * Survey team comment 04-12-2026: 4K cameras (face recognition, left object, crowd density) at all
   * important entry / exit places, stairs, FOBs and holding areas. Added to the points above: the foot
   * of every FOB staircase, escalator, lift and ramp on each platform, inside both holding areas, the
   * holding-area parking entry, the main concourse doorway onto PF-1 and the PF-4 reservation counter.
   */
  const SV = 'Survey comment 04-12-2026: ';
  [
    ['PF-4', 'PF4', 91],
    ['PF-2/3', 'ISL', 170],
    ['PF-1', 'PF1', 246.5],
  ].forEach(([n, b, y]) => {
    FR('FOB1', 14, -76, y, 'FOB-1 escalator & staircase foot, ' + n + ' (4K analytics)', [180], 'Column between the escalator and stair feet', SV + 'looks up the escalator and the staircase at the faces of people coming down.');
    FR('FOB1', 14, -136, cy(b), 'FOB-1 lift doors, ' + n + ' (4K analytics)', [0], 'Platform canopy column facing the lift', SV + 'looks at the faces of people leaving the lift.');
  });
  [
    ['PF-4', 'PF4'],
    ['PF-2/3', 'ISL'],
    ['PF-1', 'PF1'],
  ].forEach(([n, b]) =>
    FR('FOB2', 15, 40, cy(b), 'FOB-2 staircase foot, ' + n + ' (4K analytics)', [0], 'Platform canopy column at the stair foot', SV + 'looks up the staircase at the faces of people coming down.')
  );
  [
    ['PF-4', 'PF4'],
    ['PF-2/3', 'PF3'],
    ['PF-1', 'PF1'],
  ].forEach(([n, b]) => {
    const r = rampGeo(FB.FOB3, b, -1);
    FR('FOB3', 16, r.xs - 1, r.c2, 'FOB-3 ramp foot, ' + n + ' (4K analytics)', [180], 'Ramp roof column at the ramp foot', SV + 'looks along the lower ramp run at the faces of people coming down.');
  });
  [
    ['HA1', 'Holding area 1'],
    ['HA2', 'Holding area 2'],
  ].forEach(([z, n]) => {
    const [x0, x1] = HAX[z];
    const m = (x0 + x1) / 2;
    FR(z, 17, m - 22, 396, n + ', inside, Manmad half (4K analytics)', [0], 'Holding-area shed column', SV + 'crowd density and left-object watch inside the holding area.');
    FR(z, 17, m + 22, 396, n + ', inside, Devlali half (4K analytics)', [180], 'Holding-area shed column', SV + 'crowd density and left-object watch inside the holding area.');
  });
  FR('HOP', 18, 186, 444, 'Holding-area parking entry from Station Road (4K analytics)', [90], 'Entry gate pillar', SV + 'looks out at people and vehicles coming in.');
  FR('STN', 19, -13, 284, 'Main concourse doorway onto PF-1 (4K analytics)', [90, 270], 'Doorway frame on the PF-1 side', SV + BOTH);
  FR('PF4B', 20, -215, 40, 'PF-4 reservation counter (4K analytics)', [90], 'Reservation counter canopy', SV + 'looks at the faces of people at the counter queue.');

  // Parcel end: the parcel office passages
  FR('PCL', 13, -311, 332, 'Parcel office door, outside-area side (4K analytics)', [90, 270], 'Parcel office door frame', 'Porters and senders between the parcel outside area and the office. ' + BOTH);
  FR('PCL', 13, -304, 279, 'Parcel office passage onto PF-1 (4K analytics)', [90, 270], 'Parcel office canopy', 'Porters between the office and the parcel platform / PF-1. ' + BOTH);
  FR('PCL', 13, -389, 438, 'Parcel outside area gate from Station Road (4K analytics)', [90], 'Gate pillar', 'Looks out at people coming into the parcel area from Station Road.');

  return pts;
}

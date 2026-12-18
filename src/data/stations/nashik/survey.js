/**
 * Nasik Road camera lines. S01–S29 and F01–F03: the department's "Location Wise Camera Particulars"
 * (17-12-2026), word for word and in the sheet's order (`sl`); summary 197 bullet + 30 PTZ + 18 dome
 * + 24 4K = 269 cameras. A01–A11: SNR additional cameras from SNR's own site survey, at places the
 * sheet leaves uncovered (44), keeping the station within the agreed maximum of 313.
 *
 * Each line's counts are what the plan draws for it (checked camera by camera in domain/budget.js).
 */

/** Source of the department lines. */
export const DEPT_SHEET = Object.freeze({
  title: 'Location Wise Camera Particulars',
  source: 'Department (17-12-2026)',
  summary: Object.freeze({ B: 197, P: 30, D: 18, F: 24, n: 269 }),
  /** Most cameras at Nasik Road, department lines and SNR additional together. */
  max: 313,
});

// [id, sheet order, zone, text as on the sheet, counts]
const RAW_SV = [
  ['S01', 1, 'PF1', 'PF No.1 – Bullet Cam facing Coaches 14 No.', { B: 14 }],
  ['S02', 2, 'PF1', 'PF No.1 – Bullet Cam covering Passage 12 No.', { B: 12 }],
  ['S03', 3, 'PF23', 'PF No.2 – Bullet Cam facing Coaches 14 No.', { B: 14 }],
  ['S04', 4, 'PF23', 'PF No.2 & 3 – Bullet Cam covering Passage 12 No.', { B: 12 }],
  ['S05', 5, 'PF23', 'PF No.3 – Bullet Cam facing Coaches 14 No.', { B: 14 }],
  ['S06', 6, 'PF4', 'PF No.4 – Bullet Cam facing Coaches 14 No.', { B: 14 }],
  ['S07', 7, 'PF1', 'PF No.1 – Bullet Cam covering Passage 12 No.', { B: 12 }],
  ['S08', 8, 'FOB1', 'FOBs – Bullet Cam – 4 Nos on each FOB 3 × 4 = 12 Nos', { B: 12 }],
  ['S09', 9, 'FOB1', 'FOBs – Bullet Cam – facing Ramp / Stairs 3 × 3 = 9 Nos', { B: 9 }],
  ['F01', 10, 'FOB1', 'FOBs – 4K Cam – Facing Ramp / Stairs 4 × 1 = 4 Nos', { F: 4 }],
  ['S11', 11, 'FOB1', 'Lifts Ground Floor All PF Bullet Cam = 6 Nos', { B: 6 }],
  ['S12', 12, 'FOB1', 'Escalators Bullet Cam – 05 Nos', { B: 5 }],
  ['S13', 13, 'HA1', 'Holding Areas Bullet Cam 4 × 2 = 8 Nos', { B: 8 }],
  ['S14', 14, 'HA1', 'Holding Area – Dome Cam 4 × 2 = 8 Nos', { D: 8 }],
  ['S15', 15, 'ENT1', 'All Circulating Areas – PTZ Cam – 07 Nos.', { P: 7 }],
  ['S16', 16, 'ENT1', 'All Circulating Area Bullet Cam – 10 Nos.', { B: 10 }],
  ['S17', 17, 'STN', 'PF No.1 UTS, Parcel, CSCI Office Passage Bullet Cam – 04 Nos', { B: 4 }],
  ['S18', 18, 'PF1', 'PF No.1 & 4 Both ends PTZ – 04 Nos', { P: 4 }],
  ['S19', 19, 'EXPK', 'ORH – Bullet Cam – 03 Nos', { B: 3 }],
  ['S20', 20, 'PF1', 'PF No.1 CSMT End IOW / PWI / Off / GS area Bullet Cam – 08 Nos', { B: 8 }],
  ['S21', 21, 'PF4B', 'HU / Kumbh Office / G+3 Bldg area Bullet Cam – 06 Nos', { B: 6 }],
  ['S22', 22, 'YD1', 'UP & DN Entire Yard Area PTZ – 04 Nos', { P: 4 }],
  ['S23', 23, 'YD1', 'UP & DN Entire Yard Area Bullet Cam – 8 Nos', { B: 8 }],
  ['S24', 24, 'STB', 'Stabling Lines (4 Lines) PTZ – 10 Nos', { P: 10 }],
  ['S25', 25, 'STB', 'Stabling Lines (4 Lines) – Bullet Cam – 16 Nos.', { B: 16 }],
  ['F02', 26, 'ENT1', 'Entrance Locations 4K Cam – 10 Nos', { F: 10 }],
  ['S27', 27, 'PCL', 'As per site situation / Miscellaneous Bullet Cam – 10 Nos.', { B: 10 }],
  ['S28', 28, 'GDS', 'As per site situation / Miscellaneous PTZ Cam – 5 Nos', { P: 5 }],
  ['S29', 29, 'STN', 'As per site situation / Miscellaneous Dome Cam – 10 Nos', { D: 10 }],
  ['F03', 30, 'FOB1', 'As per site situation / Miscellaneous 4K Cam – 10 Nos', { F: 10 }],
  // SNR additional (not on the department sheet)
  ['A01', 31, 'STN', 'SNR additional: waiting halls 1–4, 2 corner domes each – 8 Nos', { D: 8 }],
  ['A02', 32, 'STN', 'SNR additional: Godavari waiting hall, rooms 2 and 4, dome – 2 Nos', { D: 2 }],
  ['A03', 33, 'FOB1', 'SNR additional: FOB-1 lifts, first floor, dome – 3 Nos', { D: 3 }],
  ['A04', 34, 'PF23', 'SNR additional: PF No.2 & 3 both ends PTZ – 4 Nos', { P: 4 }],
  ['A05', 35, 'PCL', 'SNR additional: parcel office outside area, bullet – 4 Nos', { B: 4 }],
  ['A06', 36, 'HOP', 'SNR additional: holding-area outside parking, 4-way pole, bullet – 4 Nos', { B: 4 }],
  ['A07', 37, 'LCR', 'SNR additional: LC → outside PF-4 road, 4 poles, bullet – 8 Nos', { B: 8 }],
  ['A08', 38, 'GDS', 'SNR additional: goods line, 2 poles, bullet – 4 Nos', { B: 4 }],
  ['A09', 39, 'PF4B', 'SNR additional: PF-4 back side (reservation counter, health centre), bullet – 4 Nos', { B: 4 }],
  ['A10', 40, 'STN', 'SNR additional: frontage near the Godavari waiting hall, 1 dome + 1 bullet – 2 Nos', { B: 1, D: 1 }],
  ['A11', 41, 'HA2', 'SNR additional: fence between holding areas 2 and 1, bullet – 1 No', { B: 1 }],
];

/** @type {readonly import('./types.js').SurveyLine[]} */
export const SV = Object.freeze(
  RAW_SV.map(([id, sl, zone, text, counts]) =>
    Object.freeze({
      id,
      sl,
      zone,
      text,
      survey: Object.freeze({ ...counts }),
      plan: Object.freeze({ ...counts }),
      reason: '',
      src: id[0],
    })
  )
);

/** @type {Record<string, import('./types.js').SurveyLine>} */
export const SVM = Object.freeze(Object.fromEntries(SV.map((s) => [s.id, s])));

/**
 * Full HD camera range (bullet + dome + PTZ): the department's 245 (197 + 18 + 30) up to 289 with
 * the SNR additional cameras (+ 24 4K = 313 in all).
 */
export const BUDGET = Object.freeze([245, 289]);

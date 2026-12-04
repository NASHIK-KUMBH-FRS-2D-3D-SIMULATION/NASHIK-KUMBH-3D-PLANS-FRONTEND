/**
 * Survey lines (survey count, plan count, reason) and the camera budget. Lines S01–S57 ported
 * verbatim from Nashik_Road_CCTV_Plan_Survey_01-12-2026.html; S58 and the S04–S08 removals follow
 * the survey team's comments of 04-12-2026.
 */

/** Survey team comment (04-12-2026): passenger FOBs are 3 only. */
const FOB_REMOVED = 'Removed: survey team comment 04-12-2026 — passenger FOBs are 3 only; the old FOB-1 and FOB-2 are out of the plan (the 3 kept FOBs are renumbered FOB-1, FOB-2, FOB-3).';

const RAW_SV = [
  ['S01', 'PF23', 'Platform 2 (650 m): 16 bullet, one pair every ≈100 m + 2 PTZ (one at each end)', { B: 16, P: 2 }],
  ['S02', 'PF23', 'Platform 3 (650 m): 16 bullet, one pair every ≈100 m + 2 PTZ (one at each end)', { B: 16, P: 2 }],
  ['S03', 'FOB2', 'FOB-2 (just outside the new station building): 4 bullet', { B: 4 }],
  ['S04', 'OLD-FOB1', 'Old FOB-1 walk-over bridge: stair feet (ground / platform level), 3 dome', { D: 3 }, {}, FOB_REMOVED],
  ['S05', 'OLD-FOB1', 'Old FOB-1 walk-over bridge: stair heads on the deck, 3 dome', { D: 3 }, {}, FOB_REMOVED],
  ['S06', 'OLD-FOB1', 'Old FOB-1 first floor: 2 bullet', { B: 2 }, {}, FOB_REMOVED],
  ['S07', 'OLD-FOB2', 'Old FOB-2 ramps to PF-1, PF-2, PF-3, PF-4 (≈90 m each, sloped): 2 bullet per ramp', { B: 8 }, {}, FOB_REMOVED],
  ['S08', 'OLD-FOB2', 'Old FOB-2 floor / skywalk: 8 bullet', { B: 8 }, {}, FOB_REMOVED],
  ['S09', 'FOB1', 'FOB-1 lifts (3), ground + first floor: 3 + 3 dome', { D: 6 }],
  ['S10', 'FOB1', 'FOB-1 escalators (3, beside the lifts): 1 bullet each', { B: 3 }],
  ['S11', 'FOB1', 'FOB-1 staircases (3, beside the escalators): 1 bullet each', { B: 3 }],
  ['S12', 'FOB1', 'FOB-1 slope at the PF-4 end (leaving the platform through the FOB): 2 bullet', { B: 2 }],
  ['S13', 'FOB1', 'FOB-1 first-floor walking area: 5 bullet', { B: 5 }],
  ['S14', 'FOB3', 'FOB-3 ramps (3 × ≈90 m, PF-1, PF-2/3, PF-4): 2 bullet per ramp', { B: 6 }],
  ['S15', 'FOB3', 'FOB-3 floor: 6 bullet', { B: 6 }],
  ['S16', 'PF4', 'Platform 4 (610 m): 16 bullet, one pair every ≈100 m + 1 PTZ towards Devlali / Mumbai (LTT)', { B: 16, P: 1 }],
  ['S17', 'PF1', 'Platform 1: 1 PTZ at the Nashik Road board / signal shutter end + 1 PTZ at the other end', { P: 2 }],
  ['S18', 'PF1', 'Platform 1 junctions towards the SSE office: 6 bullet', { B: 6 }],
  ['S19', 'STN', 'Waiting hall beside the junction box: 2 bullet', { B: 2 }],
  ['S20', 'STN', 'From the main entry: 2 bullet', { B: 2 }],
  ['S21', 'STN', 'In between, the second entry: 2 bullet', { B: 2 }],
  ['S22', 'STN', 'Near waiting hall no. 4: 2 bullet', { B: 2 }],
  ['S23', 'STN', 'Waiting halls 1–4, inside: 4 dome each', { D: 16 }],
  ['S24', 'STN', 'Godavari waiting hall, 5 rooms: 5 dome', { D: 5 }],
  ['S25', 'STN', 'Lobby: 1 dome', { D: 1 }],
  ['S26', 'STN', 'Near the Godavari waiting hall: 1 dome + 1 bullet', { D: 1, B: 1 }],
  ['S27', 'STN', 'Near the old FOB-1 (Godavari hall end): 2 bullet', { B: 2 }],
  ['S28', 'PCL', 'Near the parcel office: 2 bullet', { B: 2 }],
  ['S29', 'PCL', 'Parcel track: 7 bullet + 1 PTZ', { B: 7, P: 1 }, { B: 5, P: 1 }, "Parcel track ≈120 m: 3 poles ≈40 m apart (5 bullet) + the PTZ at the track end cover it; the 4th pole repeated the next pole's view."],
  ['S30', 'PCL', 'Platform 1 up to the end board: 6 bullet', { B: 6 }],
  ['S31', 'NBLD', 'New building area, PF-1, near 2 poles: 4 bullet', { B: 4 }],
  ['S32', 'PCL', 'Parcel office outside area: 6 bullet + 1 PTZ', { B: 6, P: 1 }],
  ['S33', 'STN', 'Near ticket booking, next to the medical hall: 1 dome + 1 bullet', { D: 1, B: 1 }],
  ['S34', 'ENT2', 'Near the second entry: 4 bullet + 1 dome + 1 PTZ', { B: 4, D: 1, P: 1 }],
  ['S35', 'ENT2', 'Second entry, towards the entry point at the entry board: 2 bullet', { B: 2 }],
  ['S36', 'ENT1', 'Near the first entry: 10 bullet + 2 PTZ', { B: 10, P: 2 }, { B: 8, P: 2 }, '4 corner poles × 2 bullet + 2 PTZ in the middle cover the forecourt; the 5th pole duplicated the gate view.'],
  ['S37', 'EXPK', 'Near the exit point of Platform 1: 4 bullet', { B: 4 }],
  ['S38', 'EXPK', 'Platform exit, back-side parking, 4 poles: 6 bullet + 1 PTZ', { B: 6, P: 1 }],
  ['S39', 'PF4B', 'PF-4 reservation counter, near the FOB parking: 6 bullet + 2 PTZ', { B: 6, P: 2 }],
  ['S40', 'PF4B', 'PF-4 back side, 4 poles, Kumbh office → health centre: 10 bullet', { B: 10 }, { B: 8 }, '4 poles × 2 bullet along the road; the extra bullet on the two end poles looked onto the back road that the reservation-counter and LC → PF-4 poles already cover.'],
  ['S41', 'HA1', 'Holding area 1: 6 poles × 4 bullet', { B: 24 }, { B: 16 }, 'Corner poles 3 bullet (both fence lines + inward), middle poles 2 bullet (inward, both diagonals); with the 2 inside PTZ + 2 inside bullet every part of the ≈92 × 38 m area is still seen from two sides.'],
  ['S42', 'HA2', 'Holding area 2: 6 poles × 4 bullet', { B: 24 }, { B: 16 }, 'Same as holding area 1.'],
  ['S43', 'HA1', 'Holding areas, inside: 4 PTZ + 4 bullet (2 + 2 in each)', { B: 4, P: 4 }],
  ['S44', 'HOP', 'Holding-area outside parking: 1 pole, 8 bullet', { B: 8 }, { B: 4 }, 'The parking is ≈45 × 38 m: a 4-way pole (4 bullet) sees all of it; 8 on one pole overlapped in pairs.'],
  ['S45', 'HA2', 'Holding area 2 towards the yard: 1 pole, 1 bullet + 1 PTZ', { B: 1, P: 1 }],
  ['S46', 'HA2', 'Holding area 2 to holding area 1: 1 bullet', { B: 1 }],
  ['S47', 'YD1', 'Yard 1 (both-end access): 12 bullet + 2 PTZ (one at each end), OFC 600 m', { B: 12, P: 2 }],
  ['S48', 'YD2', 'Yard 2: 8 bullet + PTZ at both ends', { B: 8, P: 2 }],
  ['S49', 'YD3', 'Yard 3: 8 bullet + PTZ at both ends', { B: 8, P: 2 }],
  ['S50', 'YD4', 'Yard 4: 8 bullet + PTZ at both ends', { B: 8, P: 2 }],
  ['S51', 'GDS', 'Yard 1 end, goods office: 1 PTZ + 2 bullet', { B: 2, P: 1 }],
  ['S52', 'GDS', '100 m after the goods office: 1 pole, 1 PTZ + 2 bullet', { B: 2, P: 1 }],
  ['S53', 'GDS', 'Next 100 m: 1 pole, 2 bullet', { B: 2 }],
  ['S54', 'GDS', 'Next 100 m: 1 pole, 2 bullet', { B: 2 }],
  ['S55', 'GDS', 'After the level crossing: 1 pole, 2 bullet + 1 PTZ', { B: 2, P: 1 }],
  ['S56', 'GDS', 'Near the end shunt: 1 pole, 1 PTZ + 1 bullet', { B: 1, P: 1 }],
  ['S57', 'LCR', 'Level crossing → outside PF-4 up to the PF-4 signal shutter (PF-4 end): 7 poles, 14 bullet + 2 PTZ', { B: 14, P: 2 }],
  // Survey team comment (04-12-2026): consider the Bhusawal-side 4 stabling lines
  ['S58', 'STB', 'Bhusawal-side stabling lines (4 lines, PF-4 side, Manmad end): 5 poles × 2 bullet + 2 PTZ (one at each end) — survey comment 04-12-2026', { B: 10, P: 2 }],
];

/** @type {readonly import('./types.js').SurveyLine[]} */
export const SV = Object.freeze(
  RAW_SV.map(([id, zone, text, survey, plan, reason]) =>
    Object.freeze({
      id,
      zone,
      text,
      survey: Object.freeze({ ...survey }),
      plan: Object.freeze({ ...(plan ?? survey) }),
      reason: reason ?? '',
      src: id[0],
    })
  )
);

/** @type {Record<string, import('./types.js').SurveyLine>} */
export const SVM = Object.freeze(Object.fromEntries(SV.map((s) => [s.id, s])));

/**
 * Full HD camera budget: 347–350 in the survey of 01-12-2026, revised by the survey team's comments
 * of 04-12-2026 — the old FOB-1 and FOB-2 out (−24: 18 bullet, 6 dome; lines S04–S08) and the
 * Bhusawal-side stabling lines in (+12: 10 bullet, 2 PTZ; line S58).
 */
export const BUDGET = Object.freeze([335, 338]);

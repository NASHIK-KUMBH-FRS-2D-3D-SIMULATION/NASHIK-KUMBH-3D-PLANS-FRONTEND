import {
  CONTACT_WIRE_HEIGHT_M,
  FOB_DECK_HALF_WIDTH_M,
  FOB_DECK_LEVEL_M,
  FOB_DECK_SLAB_M,
  PLATFORM_LEVEL_M,
  SHELTER_ROOF_LEVEL_M,
} from './structures.js';

/**
 * Engineering component registry for the 3D model: one record per component type, with the 21
 * fields required by the engineering brief. Values are either quoted from a document that was
 * actually read (source given in `sourcePage`), PROJECT-SPECIFIC (from this project's data), a
 * MODEL ASSUMPTION used only for the visual, or flagged ERR (reference required, not verified).
 *
 * Documents read (03 Dec 2026):
 *   IRSOD — Indian Railways Schedule of Dimensions 1676 mm (BG), Revised 2022, RB letter
 *           2021/CEDO/SD/IRSOD2021 dt 27.07.2022 (ACS 1–5 listed, not yet reviewed)
 *   IRWM  — Indian Railways Works Manual, Jan 2026
 * Not obtained: RDSO standard drawings register, RDSO TI-IN-0042, RB Signage Guidelines
 * 2023/SD-II/22/07/02, RDSO/2013/EM/SPEC/0016, BIS codes. No RDSO drawing number is cited.
 */

export const ERR = 'ENGINEERING REFERENCE REQUIRED – NOT VERIFIED';
export const PROJECT = 'PROJECT-SPECIFIC';
export const ASSUMED = 'MODEL ASSUMPTION (visual only)';

/** The 21 fields every component record carries. */
export const FIELDS = [
  'name',
  'id',
  'category',
  'reference',
  'drawingNo',
  'drawingRev',
  'standard',
  'length',
  'width',
  'height',
  'thickness',
  'section',
  'spacing',
  'elevation',
  'material',
  'grade',
  'connection',
  'foundation',
  'clearances',
  'layers',
  'sourcePage',
];

const m = (v) => `${Math.round(v * 1000)} mm`;

/** Record with every field defaulting to ERR; `f` overrides with verified / project values. */
const rec = (id, name, category, f) => ({
  ...Object.fromEntries(FIELDS.map((k) => [k, ERR])),
  id,
  name,
  category,
  drawingNo: ERR,
  drawingRev: ERR,
  ...f,
});

export const REGISTRY = Object.freeze([
  rec('TRK-RAIL', 'Running rail (BG)', '01 Track', {
    reference: 'IRSOD',
    standard: 'IRSOD BG 2022 — gauge',
    width: '1676 mm gauge between running faces',
    section: `${ASSUMED}: flat-bottom profile, head 72 mm, height 160 mm`,
    clearances: 'Structure ≥ 2135 mm from track centre, 305–3355 mm above rail (existing works)',
    sourcePage: 'IRSOD title (1676 mm gauge); Ch II item 11(A)(ii)',
  }),
  rec('TRK-SLEEPER', 'PSC sleeper', '01 Track', {
    reference: 'IRPWM (not obtained)',
    length: `${ASSUMED}: 2750 mm`,
    spacing: `${ASSUMED}: 600 mm`,
    material: 'Pre-stressed concrete',
  }),
  rec('TRK-BALLAST', 'Ballast bed and formation', '01 Track', {
    reference: 'IRPWM (not obtained)',
    height: `${ASSUMED}: rail top 360 mm above cess datum`,
    clearances: 'Below rail to formation: structures ≥ 2575 mm from track centre (straight / R ≥ 875 m)',
    sourcePage: 'IRSOD Ch II item 11(A)(v)',
  }),
  rec('TRK-CENTRES', 'Track centres, main lines', '01 Track', {
    reference: 'IRSOD',
    standard: 'IRSOD BG 2022',
    spacing: `${PROJECT}: 4800 mm (master plan)`,
    clearances: '≥ 4265 mm existing works; ≥ 5300 mm new works',
    sourcePage: 'IRSOD Ch II, Spacing of tracks, item 1',
  }),
  rec('PF-DECK', 'Passenger platform (high level)', '02 Platforms', {
    reference: 'IRSOD; IRWM',
    standard: 'IRSOD BG 2022; IRWM Jan 2026',
    length: `${PROJECT}: per master plan (PF-1, PF-2/3 island, PF-4)`,
    elevation: `${m(PLATFORM_LEVEL_M)} above rail (high level 760–840 mm)`,
    clearances: `Coping 1670–1680 mm from track centre — ${PROJECT} plan gives 4800 mm (reported conflict)`,
    layers: 'Masonry wall face, coping, concrete deck (build-up not verified)',
    sourcePage: 'IRSOD Ch II items 3(i), 4; IRWM 413(3)(c)',
  }),
  rec('PF-RAMP', 'Platform end ramp', '02 Platforms', {
    reference: 'IRSOD; IRWM',
    standard: 'IRSOD BG 2022; IRWM Jan 2026',
    width: '1200 mm along each track face (≥ 1 m required); rest of end fenced',
    height: `0 → ${m(PLATFORM_LEVEL_M)} at 1 in 6`,
    sourcePage: 'IRSOD Ch II note (b) to items 4–6; IRWM 413(3)(d)(iv)',
  }),
  rec('PF-MARKING', 'Edge strip, trolley line, tactile path', '02 Platforms', {
    reference: 'IRWM',
    standard: 'IRWM Jan 2026',
    spacing: 'Trolley demarcation line 1.8 m from platform edge; tactile path offset ERR',
    material: 'High-contrast edge strip; tactile tiles (size ERR)',
    sourcePage: 'IRWM 413(3)(d)(v), 410(2)(a)',
  }),
  rec('SH-ROOF', 'Platform shelter (cover over platform)', '03 Shelters', {
    reference: 'IRSOD; IRWM; RDSO shelter drawings (not obtained)',
    elevation: `Eaves ${m(SHELTER_ROOF_LEVEL_M)} above rail (≥ 4610 mm); ridge rise ${ASSUMED}`,
    clearances: 'Shelter edge ≥ 1600 mm from track centre and ≥ 4610 mm above rail',
    section: `${ASSUMED}: tubular column Ø340, rafters 160 mm, purlins 100 mm`,
    spacing: `${ASSUMED}: columns 15 m, rafters 7.5 m`,
    material: 'Steel frame, corrugated sheets',
    sourcePage: 'IRSOD Ch II note (2) to item 1; IRWM 418(4)–(5)',
  }),
  rec('SH-COLUMN', 'Shelter column', '03 Shelters', {
    reference: 'IRSOD; IRWM',
    clearances: 'Isolated structure ≥ 4720 mm from track centre',
    material: 'Steel, painted; contrast band floor to 900 mm',
    foundation: ERR,
    sourcePage: 'IRSOD Ch II item 8(ii); IRWM 410(2)(a)',
  }),
  rec('FOB-DECK', 'Foot over bridge deck', '04 FOBs', {
    reference: 'IRSOD; IRWM',
    standard: 'IRSOD BG 2022; IRWM Jan 2026',
    width: `${m(2 * FOB_DECK_HALF_WIDTH_M)} (≥ 6 m for new FOBs, NSG 1–3 / SG 1–3)`,
    thickness: `${m(FOB_DECK_SLAB_M)} structural depth (${ASSUMED})`,
    elevation: `Walking surface ${m(FOB_DECK_LEVEL_M)} above rail; underside ${m(FOB_DECK_LEVEL_M - FOB_DECK_SLAB_M)}`,
    clearances: 'Underside ≥ 6250 mm above rail (25 kV AC light structure) + 275 mm track-raising allowance; walkway headroom ≥ 2.75 m',
    sourcePage: 'IRSOD Ch I item 10(c)(i) & note (e), Ch II item 10; IRWM 419(3), 419(8)',
  }),
  rec('FOB-STAIR', 'FOB staircase', '05 Stairs & ramps', {
    reference: 'IRWM; BIS (not read)',
    length: `${PROJECT}: connector length per FOB data`,
    section: `${ASSUMED}: tread 300 mm, riser ≈ 160 mm, landings between flights`,
    clearances: 'Overhead clearance ≥ 2.75 m; escalator-ready slope 30° at important suburban stations',
    sourcePage: 'IRWM 419(8), 419(9)',
  }),
  rec('FOB-RAMP', 'FOB ramp', '05 Stairs & ramps', {
    reference: 'IRWM',
    standard: 'IRWM Jan 2026',
    section: 'Gradient 1 in 12 or flatter',
    sourcePage: 'IRWM 419(5)',
  }),
  rec('BLD-STN', 'Station building', '06 Buildings', {
    reference: 'IRWM; project building drawings (not obtained)',
    length: `${PROJECT}: footprint per master plan`,
    elevation: 'Plinth to suit high-level platform',
    sourcePage: 'IRWM 426(1)(b)',
  }),
  rec('BLD-ROOF', 'Building roof', '07 Building roofs', {
    reference: 'Project building drawings (not obtained)',
    section: `${ASSUMED}: RCC slab with parapet`,
  }),
  rec('OHE-CW', 'Contact wire (25 kV AC)', '08 OHE', {
    reference: 'IRSOD',
    standard: 'IRSOD BG 2022 Ch V-A',
    elevation: `${m(CONTACT_WIRE_HEIGHT_M)} above rail (≥ 5.50 m in the open; 5.50 m standard under FOBs)`,
    clearances: 'Live parts to structures ≥ 250 mm long duration / 200 mm short duration; stagger ≤ 200 mm straight',
    sourcePage: 'IRSOD Ch V-A items 1, 2(ii), 3, 5',
  }),
  rec('OHE-MAST', 'OHE mast and cantilever', '08 OHE', {
    reference: 'RDSO TI-IN-0042 and OHE drawings (not obtained)',
    section: `${ASSUMED}: twin-channel lattice mast`,
    spacing: `${ASSUMED}: 54 m spans`,
    height: `${ASSUMED}: system height 850 mm`,
    clearances: 'Mast ≥ 2135 mm from track centre (existing works)',
    sourcePage: 'IRSOD Ch II item 11(A)(ii)',
  }),
  rec('PWR-TOWER', 'Transmission towers / substation', '09 Power', {
    reference: 'Not present in master plan — not modelled',
  }),
  rec('UTL-OFC', 'OFC route, JBs, Cat-6E drops', '10 Cables', {
    reference: `${PROJECT}: CCTV design data`,
    length: `${PROJECT}: per route data`,
    section: `${ASSUMED}: duct / tray sizes`,
  }),
  rec('LIFT', 'Passenger lift at FOB', '11 Lifts & escalators', {
    reference: 'RDSO/2013/EM/SPEC/0016 (Rev 1)-2019 (cited in IRWM 410(1)(f); not obtained)',
    standard: 'RDSO/2013/EM/SPEC/0016 (Rev 1)-2019 dt 26.12.2019',
    sourcePage: 'IRWM 410(1)(f)',
  }),
  rec('SIGN-NAME', 'Station nameboard', '12 Signage', {
    reference: 'RB Signage Guidelines 2023/SD-II/22/07/02 dt 15.05.2023 (cited in IRWM 423; not obtained)',
    material: `Text from ${PROJECT} station board`,
    sourcePage: 'IRWM 423',
  }),
  rec('SIGN-PF', 'Platform number board', '12 Signage', {
    reference: 'RB Signage Guidelines 2023 (not obtained); older IRWM Ch IV 425(b) used as fallback',
    width: '600 mm square, 300 mm figure, white on blue (older IRWM Ch IV 425(b) — superseded edition)',
    clearances: 'Protruding objects ≥ 2000 mm head clearance',
    sourcePage: 'IRWM 410(2)(a), 424; older Ch IV 425(b)',
  }),
  rec('AMEN-BENCH', 'Benches, stalls, lamp posts', '13 Amenities', {
    reference: `${ASSUMED}: locations simulated — not in project data`,
    clearances: 'Lamps / isolated structures ≥ 4720 mm from track centre',
    sourcePage: 'IRSOD Ch II item 8(ii)',
  }),
  rec('SITE-FENCE', 'Platform fencing', '14 Drainage & site', {
    reference: 'IRWM',
    height: '1.8 m fencing or hedging with ≥ 600 mm berm (single-face platforms)',
    sourcePage: 'IRWM 413(3)(e)',
  }),
  rec('LIGHT-PF', 'Platform lighting', '15 Lighting & details', {
    reference: 'RB letter 2008/Elect(G)/172/1/Pt.I dt 26.03.2024 (cited in IRWM 415; not obtained)',
    sourcePage: 'IRWM 415',
  }),
]);

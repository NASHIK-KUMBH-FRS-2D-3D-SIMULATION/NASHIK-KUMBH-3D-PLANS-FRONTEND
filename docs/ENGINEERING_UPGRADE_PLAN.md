# Nashik Road 3D — Indian Railways Engineering Upgrade: Inspection Report & Staged Plan

Status: **Stages 0–3 done:** inspection; datum, gauge and platform fixes; clearance validator (`src/domain/engineeringChecks.js`); component registry (`src/data/engineeringRegistry.js`). **Stages 4–7 partly done:** pitched shelter and FOB roofs on trusses; FOB plate girders and piers; stairs with flights and landings; OHE insulators, steady arms, stagger and earth wire; building plinths, parapets, chhajjas and downpipes. Member sizes stay ERR-NV until the RDSO and project drawings are supplied. Platform level set to 0.84 m on 03 Dec 2026.
Prepared 03 Dec 2026. The master plan is treated as fixed; nothing in this report moves an asset.

---

## 1. Sources actually read

| Ref | Document | Status | How used |
|---|---|---|---|
| **SOD** | *Indian Railways Schedule of Dimensions, 1676 mm Gauge (BG), Revised 2022*, Railway Board letter No. 2021/CEDO/SD/IRSOD2021 dt 27.07.2022 (`IRSOD (BG) 2022.pdf`) | **Read** (full text extracted) | Clearances, platform levels, track centres, FOB height, contact-wire height |
| SOD ACS | Advance Correction Slips 1–5 (18.10.2022, 27.02.2023, 29.12.2023, 15.01.2024, 24.03.2025) | Listed on the Railway Board page, **not read** | Must be checked before any SOD value is finalised (ACS-3 and ACS-5 amend Chapter II, *Station yard*) |
| **IRWM-26** | *Indian Railways Works Manual*, Jan 2026 (`IRWM 2026 PDF_Jan26.pdf`) | **Read** (Chapter 4, paras 408–426) | Platforms, covers, FOBs, accessibility, signage pointers |
| IRWM-Ch4 (web) | IRWM Chapter IV HTML (`worksmanualCh4_data.htm`), no edition date shown | Read | **Older text.** Where it differs from IRWM-26 it is treated as superseded and used only as a flagged fallback |
| RDSO drawings | `rdso.indianrailways.gov.in/works/uploads/File/Drawings.pdf` | **Not accessible — HTTP 403** | None. No RDSO drawing number is used anywhere |
| RDSO OHE | `rdso.indianrailways.gov.in/uploads/files/TI-IN-0042.pdf` | **Not accessible — HTTP 403** | None |
| BIS | IS codes for RCC, steel, loads, seismic, foundations | **Not read** | Not applied; see §6 |

Rule applied throughout: a value is marked **VERIFIED** only if it is quoted from a document above. Everything else is **ENGINEERING REFERENCE REQUIRED – NOT VERIFIED** (abbreviated **ERR-NV**) or **PROJECT-SPECIFIC**.

---

## 2. Existing architecture (what will be upgraded, not replaced)

- Stack: React 19 + Vite + three.js 0.187. 3D engine: `src/engines/3d/index.js`.
- **Master-plan data, fixed:**
  - `src/data/frame.js`: `PLAT` platform x-extents, `BAND` plan-y bands, `KY = 0.4` m per across-track plan unit, `WORLD`.
  - `src/data/site.js`: `PLATS`, `BLDS`, `AREAS`, `ROADS`, `YTRK`.
  - `src/data/fobs.js`: `FOBS` and their connectors.
  - `src/data/points.js` and `src/domain/plan.js`: cameras, junction boxes, OFC.
- **Shared levels** (`src/data/structures.js`): the 3D builders and the CCTV coverage engine both use these. All are labelled *MODEL ASSUMPTION* in the code.
  - `PLATFORM_LEVEL_M = 0.85`, described as "above rail level"
  - `FOB_DECK_LEVEL_M = 7.2`
  - `FOB_DECK_SLAB_M = 0.6`
  - `SHELTER_ROOF_LEVEL_M = 5.55`
  - `SHELTER_ROOF_DEPTH_M = 0.35`
- **Geometry builders** (`src/engines/3d/builders/`):
  - `TrackBuilder` (track and overhead equipment)
  - `PlatformBuilder`, `StationDetailBuilder` (shelter frames, benches, boards)
  - `FobBuilder` (FOBs, stairs, lifts, escalators)
  - `BuildingBuilder`, `SiteBuilder`
  - `NetworkBuilder` (OFC, Cat-6E, JBs), `CameraBuilder`
  - `TrainBuilder`, `BimBuilder`
- Materials and textures: `visualization/MaterialManager.js`, `visualization/Textures.js` (procedural, offline).
- People: `simulation/CrowdSimulation.js`.

---

## 3. Compliance check of the CURRENT model against verified clauses

| # | Item | Current model | Verified requirement (source) | Result |
|---|---|---|---|---|
| C1 | Gauge | Rail centres ±0.874 m, so running faces are 1676 mm apart | 1676 mm gauge (SOD, title) | **Fixed in Stage 1** |
| C2 | Track centres, main lines | 12 plan units = **4.80 m** | ≥ 4265 mm existing works; ≥ 5300 mm new works (SOD Ch II *Spacing of tracks* item 1) | Compliant as existing works |
| C3 | Platform coping from track centre | 12 plan units = **4.80 m** at every platform face | **1670–1680 mm** (SOD Ch II item 3(i)) | **CONFLICT — master plan.** Caused by the 0.4 m/unit across-track scale. Not fixed, see §4 |
| C4 | Platform height | **Resolved 03 Dec 2026:** `PLATFORM_LEVEL_M` = **0.84 m** above rail, drawn from the rail-level datum. Shelter roof follows at 5.54 m | High level **760 mm min, 840 mm max** (SOD Ch II item 4; IRWM-26 413(3)(c)) | **Compliant** |
| C5 | FOB clear height over track | Deck 7.2 m with a 0.7 m slab drawn, so the underside is 6.5 m above ground and **6.14 m above drawn rail** | ≥ **6250 mm** light overhead structure, 25 kV AC, over ±1600 mm (SOD Ch I item 10(c)(i); Ch II item 10), plus a **275 mm** track-raising allowance (SOD Ch I 10 note (e)) | **Non-compliant as drawn.** Compliant once the datum is fixed (C4a): 7.2 − 0.6 = 6.6 m ≥ 6.525 m |
| C6 | Contact wire height | 5.50 m above **ground**, i.e. 5.14 m above drawn rail | ≥ **5.50 m** in the open (SOD Ch V-A item 2(ii)); 5.50 m desirable under light structures such as FOBs (item 5) | Non-compliant as drawn. Compliant after the datum fix |
| C7 | OHE mast from track centre | 6 plan units = 2.40 m | ≥ 2135 mm, 305–3355 mm above rail, existing works (SOD Ch II item 11(A)(ii)) | Compliant |
| C8 | Platform shelter columns from track centre | ≥ 14.8 m | ≥ 4720 mm (SOD Ch II item 8) | Compliant |
| C9 | Shelter roof | 5.55 m (about 5.19 m above drawn rail) | Shelter edge ≥ 1600 mm from track centre and ≥ 4610 mm above rail (SOD Ch II note under item 1(2)) | Compliant |
| C10 | Platform ends | Vertical ends, no ramp | Ramped 1 in 6 for ≥ 1 m from the wall face (SOD Ch II note (b) to items 4–6; IRWM-26 413(3)(d)(iv)) | **Missing.** Can be added inside the existing footprint |
| C11 | Platform cross-fall | Flat | 1 in 60 away from the coping (single face) or from the centre (island) (IRWM-26 413(3)(d)(ii)–(iii)) | Missing. Visual slope possible |
| C12 | Trolley demarcation line | Yellow line at 0.36–0.64 m from the edge | Line **1.8 m** from the platform edge (IRWM-26 413(3)(d)(v)) | Non-compliant. Add the 1.8 m line; keep the high-contrast edge strip (IRWM-26 410(2)(a)) |
| C13 | Tactile guiding path / edge contrast | None | Guiding tactile path; high-contrast edge strip; columns painted in contrast 0–900 mm (IRWM-26 410(2)(a)) | Missing |
| C14 | Head clearance of hung objects | Boards ≈ 4.35 m clear | ≥ **2000 mm** (IRWM-26 410(2)(a)) | Compliant |
| C15 | FOB walkway | 8 m wide; about 3.3 m clear under the roof | New FOBs ≥ 6 m at NSG 1–3 / SG 1–3 (IRWM-26 419(3)); ≥ 2.75 m overhead clearance (419(8)); ramps 1 in 12 or flatter (419(5)); escalator-ready stair slope 30° at important suburban stations (419(9)) | Width and clearance compliant. Station category is **not in project data** |
| C16 | Platform number boards | Yellow "प्लेटफार्म N / PLATFORM N" boards, added in an earlier visual pass | IRWM-26 423/424 defer to **Railway Board Signage Guidelines, letter 2023/SD-II/22/07/02 dt 15.05.2023 (+ACS 1)**, not obtained. The older web Ch IV 425(b) says 600 mm square, white figure on blue, 300 mm figures | **Unverified.** Current yellow design has no source; must follow the 2023 guidelines |
| C17 | Station nameboard | 6 × 1.5 m, black on yellow, "NASHIK ROAD / नाशिक रोड · NK", lower edge ≈ 2.25 m | Same 2023 guidelines (IRWM-26 423). Older Ch IV 424: black on traffic yellow, lower edge 2 m, order Regional–Hindi–English | Colours plausible, layout unverified. Station name text comes from existing project data; no new text invented |
| C18 | Lifts | Generic glazed shaft | RDSO Spec **RDSO/2013/EM/SPEC/0016 (Rev 1)-2019 dt 26.12.2019** (cited in IRWM-26 410(1)(f)) | Spec not obtained, so ERR-NV |
| C19 | Platform lighting | No light fittings | Board letter **2008/Elect(G)/172/1/Pt.I dt 26.03.2024** (IRWM-26 410(2)(a), 415) | Not obtained, so ERR-NV |

---

## 4. Conflicts with the fixed master plan (reported, not silently fixed)

1. **C3 — Platform coping 4.80 m from track centre; the SOD requires 1.670–1.680 m.**
   - Every platform face is 12 plan units (× 0.4 m) from its adjacent track centre.
   - Fixing it requires either changing `KY` or moving the platform or track y-values. Both change the master plan and the CCTV coverage geometry.
   - **Not changed. Decision needed:** keep it as a known schematic offset (labelled on screen), or supply surveyed cross-section offsets.

2. **C4(b): platform level, resolved.** On the user's decision of 03 Dec 2026, `PLATFORM_LEVEL_M` changed from 0.85 m to 0.84 m (the high-level maximum). This also feeds the CCTV coverage engine; all coverage tests still pass. The shelter roof moves with it to 5.54 m (4.7 m above the platform).
3. **C4(a) / C5 / C6 — Datum inconsistency.**
   - The 3D model stacks ballast, sleepers and rail **on top of** ground level, so the rail top sits 0.36 m above the datum that every other level uses.
   - Proposed fix: make the ground datum equal rail level, setting ballast and sleepers into the formation below it.
   - This is visual only: no plan coordinate, data value or coverage result changes.
   - It makes the drawn platform height, FOB clearance and contact-wire height consistent with the data and compliant (C5, C6).
   - **Recommended for approval as Stage 1.**

4. **Station category (NSG/SG) is not in project data.** Several IRWM-26 provisions depend on it (FOB width, tactile paths, help booths, lifts).

5. **Amenity locations are not in project data:** toilets, drinking water, stalls, clocks, PIS boards, lighting poles, drains, utilities.
   - Under the fixed-plan rule these cannot be placed at real locations.
   - Options: (a) supply locations; (b) allow clearly labelled *SIMULATED* placement following IRWM-26 scales; (c) omit.
   - The existing benches are already simulated.

6. **No transmission towers, traction substation or HV structures exist in the plan.** Module 09 has nothing to model unless data is supplied. No towers will be invented.

---

## 5. Reference-to-component mapping (15 engineering groups)

Legend:
- **V** = verified value available.
- **ERR-NV** = reference required, not verified. It will be modelled with a neutral, labelled assumption, or not at all if you prefer.
- **P** = project-specific (needs project drawings).

| Group | Existing builder(s) | Verified values available | Missing / ERR-NV |
|---|---|---|---|
| 01 Track | `TrackBuilder` | Gauge 1676 mm (V). Track centres ≥ 4265 mm existing (V). Structure clearance below rail ≥ 2575 mm to formation (SOD II-11(A)(v), V) | Rail section and profile, sleeper type and spacing, fastenings, ballast cushion and shoulder, formation layers, track drainage: **IRPWM / RDSO drawings not obtained** |
| 02 Platforms | `PlatformBuilder` | Height 760–840 mm (V). Coping 1670–1680 mm (V, conflicts with plan). End ramp 1:6 (V). Cross-fall 1:60 (V). Trolley line 1.8 m (V). Edge contrast and tactile path required (V, no dimensions) | Platform wall / coping cross-section, flooring build-up, drain and chamber details, tactile tile size: **P / ERR-NV** |
| 03 Shelters | `PlatformBuilder`, `StationDetailBuilder` | Edge ≥ 1600 mm from track and ≥ 4610 mm above rail (V). Extend to FOB landings (IRWM-26 418(5), V). Standard bays (418(4)) | **All member sizes, truss and cantilever type, bay spacing, gutters: RDSO shelter drawings not accessible (403)** |
| 04 FOBs | `FobBuilder` | Clear height ≥ 6250 mm + 275 mm (V). Walkway ≥ 2.75 m clear (V). Width ≥ 6 m by category (V). Covering required (419(6), V). FOB column / bracing rules on platforms (SOD II-7 note 3(a)–(d), Mumbai-specific) | Girder / truss type, sections, stair riser / tread, foundations: **ERR-NV** |
| 05 Stairs, ramps, accessibility | `FobBuilder` | Ramp ≤ 1:12 (V). Escalator-ready 30° (V, suburban). Tactile blocks to stairs, lifts, escalators (V, NSG 1–2) | Riser / tread / landing dimensions: **ERR-NV** (BIS or RDSO not read) |
| 06 Buildings | `BuildingBuilder` | Plinth to suit high-level platform (IRWM-26 426(1)(b)). "Centre line of station" engraved marker (426(1)(d)) | Structural grid, openings, finishes: **P** (building drawings) |
| 07 Building roofs | `BuildingBuilder` | — | **P / ERR-NV** |
| 08 OHE | `TrackBuilder`, `TrainBuilder` | Contact wire ≥ 5.50 m open, 5.50 m under FOBs (V). Stagger ≤ 200 mm straight (SOD V-A item 3, V). Electrical clearance 250/200 mm (V). Mast clearance ≥ 2135 mm (V) | **Mast types, encumbrance, span, dropper spacing, cantilever, insulators, foundations: TI-IN-0042 not accessible (403)**. Current 0.85 m encumbrance and 54 m span are ERR-NV |
| 09 Transmission / power | none | — | None in plan; nothing modelled (§4.6) |
| 10 Cables / utilities | `NetworkBuilder` | OFC / Cat-6E routes from project data (P, already modelled) | Cable trough sections, chambers: **ERR-NV** |
| 11 Lifts / escalators | `FobBuilder` | Lift required where no ramp (IRWM-26 410(1)(f), V) | **RDSO/2013/EM/SPEC/0016 not obtained**; escalator GA: ERR-NV |
| 12 Signage | `SiteBuilder`, `StationDetailBuilder`, `LabelBuilder` | Name and platform-number content from project data | **Signage Guidelines 2023/SD-II/22/07/02 not obtained**. Current platform-board styling unverified (C16) |
| 13 Amenities | `StationDetailBuilder` (simulated benches) | Scales only (IRWM-26 annexures) | Locations not in data (§4.5) |
| 14 Drainage / site | `SiteBuilder` | Platform slope (V); fencing 1.8 m + 600 mm berm (IRWM-26 413(3)(e), V) | Drain sections, road kerbs and markings: **ERR-NV / P** |
| 15 Lighting / small details | — | Illumination letter cited (not obtained) | **ERR-NV** |

---

## 6. BIS standards

Candidate BIS standards for the stated scopes are commonly IS 456, IS 800, IS 875 (parts), IS 1893, IS 13920 and IS 2911/IS 1904. They have **not been read, and their current editions and amendments have not been verified**, so none is cited as applied. Railway-specific requirements (SOD, IRWM, RDSO) take precedence where they apply.

---

## 7. Missing official documents (needed to go beyond ERR-NV)

1. **RDSO standard drawings register** and the relevant **platform shelter, FOB and steel-structure drawings.** The URL returns 403; a local copy is needed.
2. **RDSO TI-IN-0042** (OHE): URL returns 403. Also needed: the OHE mast/portal schedules and the SED for this section, if available.
3. **Railway Board Signage Guidelines**, letter 2023/SD-II/22/07/02 dt 15.05.2023 with ACS 1 (and the 20.06.2024 issue).
4. **RDSO/2013/EM/SPEC/0016 (Rev 1)-2019**: lifts.
5. **Board letter 2008/Elect(G)/172/1/Pt.I dt 26.03.2024**: station illumination.
6. **IRSOD ACS 1–5** (to confirm none alters the values used in §3).
7. **IRPWM** (track structure: rail, sleepers, fastenings, ballast).
8. **Project drawings:** station building GA, FOB GA, platform cross-sections, yard plan with surveyed offsets, utility drawings, station category.

---

## 8. Staged implementation (each stage is visual-only, plan-preserving, and tested before the next)

| Stage | Scope | Uses only | Needs approval of |
|---|---|---|---|
| **1** | **Datum and verified-geometry fixes:** rail level = datum (ballast and sleepers set into the formation); gauge-face correction (C1); platform end ramps 1:6 (C10); 1:60 cross-fall (C11); 1.8 m trolley line, high-contrast edge strip, guiding tactile path, column contrast bands (C12, C13) | V values | §4.3 datum change |
| **2** | **Clearance validator:** an automated test (`vitest`) asserting every SOD/IRWM check in §3 against the live constants and plan data, plus an on-screen "Engineering checks" list showing PASS / CONFLICT / ERR-NV | V values | — |
| **3** | **Component registry:** `src/data/engineeringRegistry.js` with the 21 required fields per component type. Every assumed dimension is marked ERR-NV; source page/clause recorded for every V value | — | — |
| **4** | Parametric components: steel I/H/channel/hollow profiles, truss generator, stair generator (stringers, treads, risers, landings), lattice mast generator, base plates and bolts. **Shapes only; sizes taken from the registry and flagged ERR-NV until drawings arrive** | Registry | Use of labelled assumptions |
| **5** | Shelters, FOBs, stairs and lifts rebuilt from those components. Positions are fixed by current plan data | Registry | — |
| **6** | OHE detailing: cantilever assemblies, insulators, registration arms, catenary sag curve, droppers, earth / return wires, foundations. Contact-wire height and stagger V; everything else ERR-NV | V + registry | Pending TI-IN-0042 |
| **7** | Buildings and roofs: RCC frame expression, openings, chhajjas, parapets, downpipes, within existing footprints | Registry (P) | Pending building drawings |
| **8** | Signage to the 2023 guidelines (once supplied); amenities per the §4.5 decision | Guidelines | §4.5 |
| **9** | Drainage, cable troughs, chambers, kerbs, road markings, boundary walls | Registry | — |

**Every stage ends with:**
- tests, lint and build
- a check that every existing interaction still works (2D/3D sync, pins, Follow, layers, coverage, BIM)
- a plan-overlay comparison confirming no asset has moved

---

## 9. What will not be done

- No RDSO drawing number, IS clause or dimension will be presented as official unless it was read from the source.
- No asset will be moved, and no track, platform, FOB or building geometry in `src/data/` will be changed without an explicit decision on §4.
- No transmission towers, amenities or signage text will be invented.

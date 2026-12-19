# Changelog

## Phase 1 — Set-up
- Verified pinned runtime and dev/test packages (`three@0.187.0` deduped, `camera-controls@3.1.2`, `yuka@0.7.8`, `@dimforge/rapier3d-compat@0.21.0`, `web-ifc@0.0.81`, `@thatopen/*` 3.6.x, `three-mesh-bvh@0.10.0`, `zustand@5.1.0`, `stats.js@0.17.0`, `@gltf-transform/*@4.5.1`, `meshoptimizer@1.3.0`, Vitest + Testing Library).
- Added `test`, `test:watch`, `e2e`, and `assets` scripts to `package.json`, and configured Vitest (`jsdom` + `./src/test/setup.js`) in `vite.config.js`.
- Set `index.html` title to `"Nashik Road CCTV Plan"`.
- Created the modular folder skeleton (`src/app`, `src/data`, `src/domain`, `src/store`, `src/features/*`, `src/engines/3d/*`, `src/ui`, `src/workers`, `src/test`, `public/wasm`, `assets`, `scripts`).
- Ported light/dark CSS theme tokens (`src/app/tokens.css`), app shell styles (`src/app/app.css`), and all 33 line icons (`src/ui/iconPaths.js`, `src/ui/icons.jsx`).
- Built shared UI primitives (`Button`, `Panel`, `Modal`, `Note`, `Chips`), Zustand state store (`src/store/useAppStore.js`), and the Phase 1 app shell (`src/app/App.jsx`, `src/app/Layout.jsx`) with unit tests.

## 3D BIM cutaway & LOA-based specs
- Restored the 3D mode: new `src/engines/3d/index.js` Engine and `src/features/viewer3d/Viewer3D.jsx` (the viewer file was missing, so 3D could not load).
- New `BimBuilder.js`: multi-storey cutaway of the New Station Building (GF / 1F / 2F / roof) with slabs, columns, glass curtain wall, partitions, furniture, blue HVAC ducts, yellow cable trays, red sprinkler mains, copper risers, service shaft, rooftop AHUs, and LOA kit in the equipment rooms (42U racks, UPS, video wall). Interior is labelled SIMULATED DEMO until approved floor plans exist.
- 3D toolbar: BIM building, Cutaway (stepped slabs + facade removal), Exploded, Infra only, Glass walls, Section, floor isolation.
- Camera spec library rebuilt from LOA Sch-A (items 1, 2, 3, 31; RDSO/SPN/TC/65/2021 v6.0 Amd 3). Make/model/sensor/lens are not in the LOA and are flagged MISSING / PLANNING BASELINE. Range now comes from a stated pixel-density criterion (IEC 62676-4 Observe, reference only).
- LOA tab lists all Schedule A items with Sch-A numbers (incl. accepted PoE switch make DIGISOL 1510PL).
- Platform shelter roofs and vertical datums moved to `src/data/structures.js`, shared by the 3D model and analysis.

## Company branding & typeface
- `src/resources/images.js` exports `snrXLlogo` and `snrSMlogo`; `src/resources/fonts.js` and `src/resources/brand.js` hold the font and company name.
- New `ui/Brand.jsx`: full SNR logo on a white plate in the header (symbol only below 1180 px), SNR mark in every dialog header, and a branded header on Print / PDF.
- Plus Jakarta Sans (bundled locally, weights 200–800) is now the app-wide font via `--font-sans`, including 3D labels, map pins and canvas name boards (3D waits for the font before painting).
- Favicon is now the SNR mark; page title reads "Nashik Road CCTV Plan · SNR EDatas".

## Cleaner header and side menu
- Header now follows the light / dark theme instead of a fixed navy bar; survey date removed from the title.
- 2D / 3D and light / dark are sliding switches (`ui/Switch.jsx`).
- Hamburger opens a left side menu (`features/navigation/SideMenu.jsx`) holding Overview, Tour, Details, the 24 regions, layer toggles, 3D view and BIM controls, and the legend.
- Footer and the 3D bottom toolbar removed so the 2D plan and 3D model use the full screen; only zoom +/− stays on the canvas.
- Removed the superseded `GoToRegion`, `LayersMenu` and `RegionChips` components.

## Layout refinements
- Header: compact on/off switches for 2D / 3D and light / dark (`SideSwitch`); logo has no shadow; app always opens in the light theme.
- Side menu: Tour removed; regions shown as a collapsible tree (Station & entries, Platforms, FOBs, Holding areas, Yards & approaches) with camera totals.
- New full-width footer (`MapFooter.jsx`): legend on the left, layer on/off chips on the right.
- 3D: Move / Turn drag mode, hold-to-repeat direction pad (move, turn, tilt, zoom, reset), draggable compass, keyboard (arrows, Q/E, R/F, + / −, 0, H) and a controls help card, ported from the survey HTML.
- 3D light theme is brighter (lighter ground, sky and lighting); dark theme unchanged.
- Removed the unused `TourController`.

## Minimal header
- Header now holds only menu, logo, title and two switches. Camera counts and the search box are removed from it; search moved to the top of the side menu.
- New `TextSwitch`: label inside the pill (2D / 3D, Light / Dark with sun / moon in the knob).
- Side menu: Overview and Details are plain menu rows.
- Removed the "Plan: along-track chainage…" note from the 2D view.

## Always see-through 3D
- Removed the "3D view" section (view presets, BIM building, floors, cutaway / exploded / services / glass / section toggles) from the side menu and the matching store state.
- 3D is now permanently see-through: building roofs open and walls transparent, BIM building in cutaway, platform and FOB roof sheets more transparent.
- Removed the now-unused `SegSwitch` / `Toggle` components and their CSS.

## Details window & heatmap
- Removed the coverage heatmap (footer chip, 2D layer, legend panel and store flag).
- Header title in consistent title case: "Nashik Road (NK) · CCTV End-to-End Plan".
- Details window is now full screen, titled "Materials & Quantities", with tabs Materials, Region-wise Quantities, OFC Cable, Camera List; tabs and table headers stay pinned while scrolling.
- Materials tab simplified to Sl. / Material / Quantity.
- Removed the "Coverage & blind spots" and "LOA 5-station vs NK" tabs (`CoverageReport.jsx`, `LoaAllocationTab.jsx`); the domain modules behind them (`coverageEngine.js`, `loaSchedule.js`) are kept.

## Heading fix, Added layer, note style
- Fixed the 3D heading: it now uses the real view direction in the plan convention (north = Manmad end, east = PF-4 side), as the survey HTML did. The default view correctly reads "Facing East · PF-4 side · 90°" and the compass needle points to Manmad. Maths in `engines/3d/core/heading.js` with tests.
- Heading label restyled as plain text beside the compass.
- Removed the "Added" layer and legend entry: all 348 cameras come from the survey, so it never showed anything.
- Survey note restyled as a quiet one-paragraph info line.

## Simple camera card
- Camera point card now shows only the location, the cameras (ID and type), the junction box and the Cat-6E cable length. Removed tags, point/chainage, FOV text, rotate buttons, mount, status, survey line, network detail, end-to-end trace and notes.

## Follow fly-through & region tree
- Region tree no longer shows camera counts.
- Follow restored from the survey HTML: a "Follow" switch in the header starts the six-part fly-through (switches to 3D if needed). A caption bar shows the part, current region, Pause / Resume, slower / faster speed and Stop. Space pauses, Esc or dragging the view stops, switching to 2D ends it.

## Follow controls in the footer
- Fly-through controls moved from the floating bar into the footer: while Follow runs, the legend is replaced by pause / resume, slower, speed, faster, stop, part "n/6", part name and current region. The legend returns when Follow stops. Removed `FollowBar.jsx`.

## Realistic, solid 3D station
- Buildings, platform shelters and FOB roofs are solid and enclosed again; the new station building shows as a closed glass-and-concrete block (interior kept for later use).
- FOBs use standard staircases everywhere (where the survey records a folded ramp at FOB-2 / FOB-5 or the FOB-3 slope, 3D now shows stairs; the 2D plan still shows the survey layout). Escalators have a dark truss, glass balustrades, yellow comb plates and moving steel treads, clearly different from stairs.
- New `TrainBuilder.js`: four moving trains (SIMULATED, not a timetable) — three passenger rakes that brake into the platform, dwell and depart, and a freight train passing on the PF-4 line. The parked coach rake was removed.
- Walking people are live (Yuka + SimulationBridge), about 100 people, hidden when far; toggled by the "People" layer.
- Camera coverage is off by default.
- Tilt is limited to 64° and distant ground fades into the background, so turning no longer shows an empty sky band.
- 3D names cleaned up: every building has a title-case name (e.g. SSE/Tele Office, Health Centre, Waiting Hall 1) shown whenever you are near it; platform and area names without counts; JB labels only close up; lift and escalator tags small and close up.

## Cabling, lift domes, Follow resume, loader
- End-to-end network is easy to read: thicker orange OFC trench and risers, teal Cat-6E cables (tubes) from every junction box to its cameras, larger 9U JB enclosures. The Cat-6E layer now shows all drops station-wide (2D and 3D); the selected camera's cable and OFC route turn cyan. Cat-6E added to the legend.
- FOB-3 lift-entry dome cameras (3 lifts × ground and deck level, per survey) are larger and mounted on a white wall plate so they read clearly.
- New station building shows only its name; BIM floor labels and panel removed.
- Less glare: lower light levels, slightly darker ground, hard-edged PCF shadows instead of blurred soft shadows.
- Follow keeps running until its switch (or footer Stop) turns it off — clicks, pins and Esc no longer stop it. Turning it back on resumes from the same part and position with a smooth glide onto the route.
- Skeleton loader (`ui/SceneSkeleton.jsx`) with shimmer while the 3D view loads, fading out on the first frames.

## One station building
- Godavari waiting hall, lobby, waiting halls 1–4, booking / reservation, medical hall, 2nd entry hall and the main station building are drawn as one continuous Station Building (the 2 m gaps are closed), labelled once as "Station Building"; each room name shows small, close up.
- The CCTV control room is a room inside the main station building: the separate dark block is removed and its name shows as a room label.

## White 3D background
- Light theme: sky, fog and ground are white (the ground gets a little self-light so shading does not turn it grey). Dark theme unchanged.

## Follow: marker drop
- When the fly-through reaches a region, its map marker drops in from above, bounces as it lands with a ground ripple, and its name fades in. FOB tags drop in the same way.

## Login and routes
- New login screen at `/` (`features/login/LoginScreen.jsx`): SNR logo, email, password with show / hide, error message. Credentials: admin@snredatas.com / admin@123 (client-side gate only — see `app/auth.js`).
- Routes (`app/router.js`, `app/Root.jsx`, History API, no new dependency): `/` login (always), `/panel` station panel (2D on entry), `/2d` 2D plan, `/3d` 3D digital twin; signed-out visits to the panel routes go to `/`; unknown paths go to `/panel` when signed in, otherwise `/`.
- The 2D / 3D switch and Follow update the URL; back / forward switch the view. Session lasts for the browser tab (sessionStorage). "Sign out" added to the side menu.

## Split login screen
- Login is now a full-screen split layout: left half is a drawn railway scene (station building with clock tower, footbridge, platforms, tracks, a red train easing along, a CCTV camera with a breathing view cone, flowing fibre line) with "Central Railway · Bhusawal Division", the station name and plan figures (cameras, junction boxes, optical fibre from the plan data); right half is the sign-in form. Stacks vertically on phones; motion respects reduced-motion settings.
- Login art switched to a quiet SVG pattern (dot grid, curved track bands with sleepers, and a fibre / camera network with a flowing fibre line and pulsing nodes); text block centred vertically.
- Login art redone as a flowing pattern in the SNR logo colours (navy, orange, red, sand, orange centre dot echoing the logo swirl) on an inset rounded panel; only the division tag and station name are shown over it.
- Login left panel redone in soft pastel tints of the logo colours (lilac to peach, faint concentric guide arcs), with the SNR mark, "Welcome to Nasik Road Railway Station", a short description, the division tag and the copyright line. Panel runs edge to edge; duplicate company line under the form removed.

## Profile menu
- Header profile button (initials) opens a popover with name, email, role, organisation, sign-in time and Sign out (`features/navigation/ProfileMenu.jsx`); closes on outside click or Esc.

## Photoreal pass (visual only — layout, positions, data and features unchanged)
- Rendering: Khronos PBR Neutral tone mapping (keeps the white background white), image-based environment light (RoomEnvironment) for realistic steel, glass and paint; shadows refreshed every 4th frame.
- Shared procedural textures (`visualization/Textures.js`, no downloads): granite ballast, concrete, asphalt, packed earth, corrugated roof sheet, plastered facades, city facades, Indian LHB coach and WAP-7 loco liveries. Material cache keys now use texture IDs.
- Tracks: sloped ballast beds, flat-bottom rails at broad gauge (1676 mm), PSC sleepers bedded in ballast; 25 kV overhead equipment on the four main lines (masts, cantilevers, sagging catenary, droppers), clear of FOBs and level crossings.
- Trains: LHB coaches (red / blue / white liveries, window band, doors, rounded roofs, bogies with wheelsets, gangways) and WAP-7 style locos with a pantograph on the contact wire; BOXN wagons for freight. Merged per material to keep draw calls low.
- Platforms: concrete deck, masonry face, light coping and yellow warning line; corrugated blue-grey shelter roofs with fascias.
- Station buildings use the plastered facade texture; ground areas get concrete, asphalt, earth and ballast surfaces.
- People: natural skin tones, hair, varied everyday clothing, varied heights; lighter meshes, only the body casts a shadow, hidden beyond 260 m.
- Context city (`builders/CityBuilder.js`, SIMULATED): irregular blocks of 1–7 storey plastered buildings with parapets and rooftop water tanks, street grid and neem-style trees, north of the PF-4 back road and south of Station Road only.
- 3D now starts building after a short timer instead of animation frames, so it also loads in a background tab.

## Realism pass 2: sky, terrain, vegetation
- `visualization/SkyManager.js`: daylight sky dome (blue zenith, hazy horizon, sun glow, drifting procedural cumulus) that also lights the scene through an image-based environment rendered from the same sky. Fog matched to the horizon haze. Dark theme unchanged. The 3D background is now sky, not white.
- `builders/terrain.js`: natural ground — flat dry grass and soil around the station (no height change inside the station), low hills rising beyond ~1.7 km and fading into the haze; vertex-colour patches plus a tiled detail texture.
- `builders/VegetationBuilder.js`: grass tufts, bushes and natural multi-lobed trees on open land only (kept out of every region box, platform, building, area, road, the track corridor and city blocks). Grass and bushes are tiled for culling and hidden beyond ~900 m. City trees use the same tree models.
- Station building roofs get a weathered concrete finish; sunlight and sky light rebalanced; exposure 1.12.
- Automatic quality step: after ~90 visible frames, slow GPUs get a lower render resolution, no grass cards and a 2048 shadow map; capable GPUs keep full quality.

## 3D realism pass 3 — Indian station detail, roof cabling, near-only names
- Names and labels appear only when the camera reaches them (buildings 140 m, platforms 170 m, FOBs 160 m, lifts 70 m, JB IDs 45 m). Region pins stay as the clickable navigation markers.
- Removed the surrounding city blocks (`CityBuilder.js` and the city facade texture). The whole-station view is now an angled view of the station core (−32° azimuth, 60° tilt) so the station runs corner to corner and fills the screen.
- New `StationDetailBuilder.js` (simulated furniture and crowds, not surveyed):
  - blue steel shelter rafters, knee braces and purlins
  - back-to-back benches between the columns, kept clear of camera points
  - yellow bilingual "प्लेटफार्म N / PLATFORM N" boards with the real platform numbers only
  - LED indicator boards with no invented train text
  - about 690 waiting passengers, standing and seated, in shirt-and-trousers, sari and salwar-kurta variants. Detailed figures near the ground; one light coloured stand-in mesh from overview heights.
- FOBs: the solid parapet walls are replaced by blue lattice railings (kick plate, top and mid rails, posts, diagonals), as on Indian Railways foot over bridges.
- Cabling:
  - FOB junction boxes hang from the FOB roof on rods; the OFC rises from the under-deck tray up the deck-edge post into each box.
  - Cat-6E runs under the roof to the cameras. Runs to off-bridge cameras go down the bridge's edge post, then along under the platform shelter roof (or at ground level), so no cable floats in the air.
  - The Cat-6E layer is now on by default.
- The platform OFC trench is now a slim, nearly flush duct (0.2 m × 0.05 m), not a raised kerb.

## 3D realism pass 4 — white studio background, video-matched structure, people, cameras, Follow
- Background is plain white end to end: the sky dome, hills and terrain (`terrain.js`) and all vegetation (`VegetationBuilder.js`) are removed. The station stands on a pure white ground that still catches soft shadows. Holding areas are light paving instead of bare earth. The daylight sky is still used for lighting only.
- The whole-station view shows the full station end to end (parcel area to the far yards) on a diagonal. It is fitted by projecting the station's corners, so it fills any window shape.
- Structure matched to the reference video:
  - **Platform roofs:** pale sky-blue corrugated sheets, blue steel rafters on top and underneath, blue fascia and columns.
  - **Platforms and bridge decks:** pale mint deck surface.
  - **FOBs:** maroon deck girders and piers, white lattice parapets, blue roof frame (edge beams and cross rafters) over light sheets.
  - **Lift towers:** maroon steel frame with floor bands, blue-green glazed shaft, solid machine room and capping roof.
  - **25 kV OHE masts:** lattice masts (twin channel uprights with zig-zag bracing) instead of solid boxes.
- People:
  - one shared, slightly muted clothing palette (`simulation/peoplePalette.js`) for walking and waiting passengers
  - slimmer, real proportions (about 0.4 m across the shoulders, smaller heads, thinner limbs)
  - about 45% of walkers are now women in saris (with pallu) or salwar-kurtas, with plaits or buns
- Cameras: 25 cameras under a platform shelter or the frontage canopy (column brackets, escalator feet, one GI pole) now hang from the roof on a drop rod. Previously the GI pole camera poked through the shelter roof and the brackets stood on loose poles mid-platform. Plan positions are unchanged, and Cat-6E routes follow the new heights.
- Follow is smoother:
  - each part eases in and out
  - the camera glides between parts instead of cutting (glide time scales with distance, also from the starting view)
  - light damping on position and view direction
  - stalled frames are capped

## Walking crowd — every passenger moves
- New `simulation/CrowdSimulation.js`: about 1,150 simulated passengers who all walk.
  - **Routes:**
    - two-way lanes under every platform shelter, clear of the bench and column line and the yellow edge, turning back at stairs and platform ends
    - FOB decks and stairs
    - the holding-area exit walkway to PF-1
    - pilgrim circuits in both holding areas
    - forecourt crossings
  - **Rendering:** one InstancedMesh per body part (torso, pelvis, head, hair, sari, kurta, thighs, shins with feet, upper arms, forearms with hands), so the whole crowd is about a dozen draw calls.
  - **Walk cycle:**
    - hip swing, knee bend through the swing
    - opposite arm swing with bent elbows, slight body bob and twist
    - stride locked to walking speed, so feet don't slide
    - smooth turning at corners and turnarounds
  - **Level of detail:** people more than 250 m away are posed every 4th frame. From overview height a light coloured stand-in per person moves along the same routes.
- Removed the old per-mesh walkers (`buildPedestrians`, `SimulationBridge.js`, `YukaAdapter.js`). The `yuka` package is no longer imported.
- The standing (static) crowd in `StationDetailBuilder.js` is removed, since those people now walk. Passengers seated on the benches remain.
- The holding-area exit route now ends inside the PF-1 walking lane, clear of the benches.

## Engineering upgrade — Stage 1 and the reference-image style (plan unchanged)
- **Datum (Stage 1):**
  - The 3D rail level is now the datum for platform, FOB deck, shelter roof and contact wire (`helpers3d.RL`), as the Schedule of Dimensions measures them.
  - Drawn values above rail: platform 0.85 m (was 0.49 m), FOB underside 6.60 m (was 6.14 m), contact wire 5.50 m (was 5.14 m).
  - The FOB girder depth uses the shared `FOB_DECK_SLAB_M` (0.6 m).
  - No plan coordinate or coverage value changed.
- **Gauge:** 1676 mm between rail running faces; rail centres moved out by half a head width. Train wheelsets follow.
- **Data:**
  - `MAIN_LINES_Y` added to `data/frame.js`.
  - `CONTACT_WIRE_HEIGHT_M` (5.5 m, IRSOD Ch V-A 2(ii)) added to `data/structures.js`.
- **Platforms:**
  - maroon wall face, light coping, yellow edge strip
  - white trolley line 1.8 m from the edge (IRWM 413(3)(d)(v))
  - tactile guiding strip (offset not verified)
  - 1 in 6 end ramps 1.2 m wide along each track face, with pipe railings across the rest of the end (IRSOD Ch II note (b) to items 4–6)
  - columns on base plates with a contrast band from floor to 900 mm (IRWM 410(2)(a))
- **Shelters:**
  - pitched corrugated roofs (ridge on the centreline, eaves at the existing roof level), ribs down the slope, ridge cap, eave gutters
  - white sawtooth valance
  - blue rafters following the pitch, knee braces, purlins and frame strips over the sheets
  - LED battens under the rafters
  - Roof-hung cameras, under-roof Cat-6E runs and hung boards follow the sloped underside.
- **Signage:**
  - Platform number boards are now 600 mm square, white figure on blue (older IRWM Ch IV 425(b); to be checked against the RB Signage Guidelines 2023, not yet obtained).
  - New diamond station nameboards on black poles, using the project's existing station-board text.
- **Amenities (SIMULATED locations):** modular stalls (blue body, yellow canopy) in some bench bays; twin-head lamp posts on uncovered platform stretches.
- **Trains:**
  - WAP-7 in light grey with twin red stripes and "INDIAN RAILWAYS", with roof equipment and a lowered front pantograph.
  - LHB red coaches with tinted windows, gold line, "भारतीय रेल", destination board, roof AC units and vents.
  - Reversed trains are now turned, not mirrored, so lettering reads correctly.
- **Checks:** new `domain/engineeringChecks.js` and test. Every verified IRSOD/IRWM clause is checked against plan data and levels; 7 pass, and the 2 known conflicts (coping distance, platform height) are pinned.

## Platform level set to the IRSOD maximum
- `PLATFORM_LEVEL_M` changed from 0.85 m to **0.84 m** above rail level (IRSOD BG 2022 Ch II item 4: 760–840 mm; IRWM Jan 2026 413(3)(c)), on the user's decision.
- The shelter roof follows at 5.54 m (still 4.7 m above the platform). `LEVEL_BASIS` text updated.
- The CCTV coverage engine uses the same value; all coverage tests still pass.
- Engineering checks: 8 pass. The only remaining conflict is the master-plan coping distance (4.8 m against 1670–1680 mm).

## Engineering upgrade — registry, FOBs, stairs, OHE, buildings (plan unchanged)
- **Component registry:** new `src/data/engineeringRegistry.js` covers 24 component types across all 15 engineering groups, each with the 21 required fields.
  - Each value is quoted from IRSOD BG 2022 / IRWM Jan 2026 with clause, or marked PROJECT-SPECIFIC, MODEL ASSUMPTION, or "ENGINEERING REFERENCE REQUIRED – NOT VERIFIED".
  - No RDSO drawing number is cited anywhere.
  - Test: `engineeringRegistry.test.js`.
- **FOBs:**
  - Pitched blue corrugated roofs on steel trusses. The horizontal bottom chord stays at the old roof level, so hung JBs and cable runs are unchanged.
  - Top chords, king posts, diagonals, ridge cap, eave gutters and sawtooth valance.
  - Plate girders with bottom and top flanges and web stiffeners, all within the shared 0.6 m structural depth (FOB clearance check still passes).
  - Piers on concrete pedestals with cap plates.
- **Stairs** (same footprints):
  - flights of at most 12 risers (about 160 mm) on 300 mm treads, with level landings between
  - waist slab and steel stringers per flight, posts under each landing
  - handrails following flights and landings
  - Walkers follow the landings. Proportions are flagged as not verified.
- **OHE:**
  - brown porcelain insulators where the bracket and register tubes meet each mast
  - steady arms holding the contact wire at a ±200 mm alternating stagger (IRSOD Ch V-A item 3(i) limit), with droppers following the stagger
  - messenger supports, and an earth wire along the mast tops
- **Buildings** (solid blocks, footprints unchanged): plinth band, 0.9 m parapet with coping, chhajja over each window row, and downpipes at the corners and about every 15 m.
- **Performance:** new `mergeStatic()` in `helpers3d.js` folds the static FOB structure into one mesh per material, taking FOB meshes from 1,688 to 57. Frame time is about 31 ms near ground and 36 ms in the overview (was 44 / 55 ms before the merge).

## Street View (pegman) — walk inside platforms, FOBs, buildings and areas
- **Pegman dock** (bottom-right of the 3D view):
  - Drag the figure. All walkable floors light up blue, drawn through roofs and walls: 4 platforms, 5 FOB decks, all 20 buildings, forecourts, holding areas and walkways.
  - The figure shows the place under it, or "Not walkable". Drop it to stand there at eye level (1.7 m).
  - Click the figure (without dragging) to show the blue areas and a short tip.
- **"Go inside" icons:** a pegman icon on each place (37), shown when near or while dragging. Click one to enter Street View at that place's entry point.
- **In Street View:**
  - Drag to look around (grab style); mouse wheel zooms the field of view.
  - Click the floor to walk there, or click the white floor arrows to step 8 m (two arrows along platforms, decks and walkways; four in open areas and buildings). Movement stays inside walkable areas and continues across adjoining ones.
  - Stair and escalator chips ("↑ FOB-3 · Stairs", "↓ Platform 2 / 3 · Escalator") jump between deck and platform. Only chips that start on your current level are shown.
  - Keyboard and pad: ↑ ↓ walk, ← → / Q E turn, R F tilt, + − zoom. Esc, Exit or the pad's reset button returns to the 3D map, above where you stood.
  - Top card shows the place and level; a hint line lists the controls.
  - Inside buildings, walls and roof are drawn from inside, with an interior floor slab.
  - Labels are limited to 45 m, so no far-away names show through walls; direction arrows and region pins are hidden.
- **Engine:**
  - new `modes/StreetViewMode.js`: walk zones from existing plan data only
  - FOB builder exports stair / escalator `links`; buildings gain `setInside()`
  - Engine API: `streetHighlight`, `streetHover`, `streetDrop`, `streetExit`, plus `onStreet` events
  - Follow, region focus and reset leave Street View
  - The unused `PanoramaMode.js` is removed.
- **UI:** new `features/viewer3d/StreetView3D.jsx` and `.sv-*` styles (light and dark, mobile, print).
- **Tests:** `StreetViewMode.test.js` checks the walkable zones cover every platform, FOB and building at the right levels, with entry points inside their floors.

## Nashik Road station identity (from the user's site photographs)
- New `builders/StationIdentityBuilder.js`. All texts are as photographed; positions of the new items are visual placements.
- **Main entrance** (Main Station Building, forecourt face):
  - stone-clad frontispiece with a grilled window row, CR emblem and two fins
  - rooftop white board "नाशिक रोड नासिक रोड NASIK ROAD" in blue
  - Indian Railways roundel and blue "मध्य रेल्वे / मध्य रेल / CENTRAL RAILWAY" board
  - segmental vaulted canopy with a navy fascia lettered "मध्य रेल · CENTRAL RAILWAY / नासिक रोड NASIK ROAD" in yellow, on maroon / black patterned columns, with a dark entrance opening
- **Platform-end principal boards:** yellow "नाशिक रोड / नासिक रोड NASIK ROAD / समुद्र सतह से उंचाई 560.61 M" on two posts, at both ends of PF-1, PF-2/3 and PF-4 (lower edge 2 m, older IRWM Ch IV 424(c)).
- **Diamond roundel boards** ("नाशिक रोड · मध्य रेल · नासिक रोड · CENTRAL RAILWAY · NASIK ROAD") on every fourth shelter column, on a plinth with a granite top. These replace the earlier black-pole boards.
- **Yellow "नाशिक रोड / नासिक रोड / NASHIK ROAD" boards** hung from the track-side shelter eaves about every 90 m.
- The existing platform station boards now carry the Marathi / Hindi / English lettering from the photographs.
- **India Post Transit Mail Office** near the PF-1 end beside the SSE / Tele office, facing the exit walkway:
  - red "भारतीय डाक / India Post" board with the "नासिक रोड आर.एस. / परिवहन डाक कार्यालय / Nasik Road R.S. / Transit Mail Office / 422101" panel
  - red letter box and door
- **MSRTC Nashik Road bus stand** across Station Road, opposite the main entrance:
  - yellow arcade with arches, raised platform with steps, seats and dustbins
  - boards "महाराष्ट्र राज्य मार्ग परिवहन महामंडळ / नाशिक रोड बसस्थानक" and "नाशिकरोड बस स्थानक"
  - two MSRTC buses at the bays
- **Street View:** the bus stand and post office are walkable. Building "go inside" icons sit on rooftops, and icons show between 18 m and 150 m away (or while the pegman is dragged).

## Hanging objects connected; Follow: Off / Inside / Outside
- **Camera supports** (no camera hangs in the air):
  - every FOB has a services purlin along its centreline at bottom-chord level, and the 28 FOB roof cameras hang from it on a drop rod
  - the 23 indoor cameras (waiting halls, lobby, 2nd entry hall) have drop rods to the ceiling
  - the 2 frontage-canopy cameras have drop rods to the canopy underside
  - LED battens now sit on the rafter underside
- **Follow is one three-way switch in the header: Off | Inside | Outside** (`SegmentSwitch` in `ui/Switch.jsx`, keyboard arrows supported).
  - **Outside:** the existing aerial fly-through.
  - **Inside:** a new eye-level walk from the main entrance, end to end:
    1. forecourt → main entrance → booking hall → Platform 1
    2. Platform 1 → FOB-3 stairs
    3. up FOB-3, across, down to Platform 2/3
    4. along the island → FOB-5 stairs
    5. up FOB-5, across, down to Platform 4
    6. Platform 4 to the Devlali end
  - The Inside walk uses the real FOB stair links, a look-ahead gaze and centripetal curves, and its walking lines clear benches, columns and stair bands.
  - While walking inside, buildings are drawn from inside and daylit, labels are limited to 45 m, and map icons are hidden.
  - Switching Inside ↔ Outside restarts on the new route without turning Follow off. Each route resumes from where it was stopped.
  - Store: `followKind` and `setFollow('off' | 'inside' | 'outside')`. App test updated.

## Inside walk: real entrance and concourse (no walking through walls)
- **Main entrance:** the frontispiece now has a real 18 m doorway (piers and a block over the opening) instead of a painted dark panel.
- **Concourse:** the Main Station Building is now two wings either side of a hollow concourse (`MAIN_HALL` in `data/structures.js`), with:
  - an entrance doorway on the forecourt side and a doorway to Platform 1 on the platform side
  - plastered walls, roof slab, columns, benches, ceiling lights
  - a train indicator board over the platform doorway (no invented text)
- **Platform steps:** seven steps lead from the frontage up to Platform 1 at the platform doorway.
- **Plinth:** building plinths are now an outside band (open at doorways), so interior floors are clean.
- **Inside Follow:** starts in the forecourt facing the entrance (canopy and doorway in view), walks in through the doorway, across the concourse, out of the platform doorway and up the steps onto Platform 1. Nothing passes through walls.

## Coverage layer visible everywhere; camera mounts reviewed
- **Coverage (3D):**
  - Every camera's coverage polygon is drawn over all surfaces with stronger fills (bullet red, dome blue, PTZ purple) and a darker outline per camera. Previously it sat 0.07 m above ground, under the holding-area, forecourt and yard surfaces (0.08–0.09 m) and the track ballast, and was very faint.
  - With Coverage on, each camera also shows a dark dot on the floor beneath it and a thin line up to the device, so every fan visibly starts at its camera.
- **Camera mounting** (site / installer logic):
  - Indoor and canopy ceiling cameras are now fixed to the ceiling (dome 0.3 m below a ceiling up to 6.5 m) instead of hanging on long rods.
  - Free-standing cameras (open platform ends, stair feet, open areas: no wall or column within reach) now stand on full GI poles with base plate and cap, instead of thin rods.
  - Unchanged: under-roof cameras on drop rods, FOB cameras on the services purlin, lift-wall domes on their plates.
  - Bullet orientation was checked against coverage direction and they agree.

## OFC joints, grouped layer control, clean coverage, full-station overview, RPF post
- **OFC joints** (new `domain/ofcJoints.js` + test), derived from the planned route geometry:
  - 15 route joints: 12 branch (T) joints where risers / feeders meet a cable, 3 straight-through joints where one route continues as the next
  - 16 JB fusion splices (the design loops the OFC JB to JB through each box's LIU)
  - Control-room ODF terminations are not joints. Joint-closure type and chamber size are not verified (railway OFC specification not obtained).
  - **3D:** each route joint has a joint-chamber cover, a black joint closure with an orange band, and an orange route-marker post.
  - **2D:** diamonds on the cable.
  - **New footer toggle "OFC joints":** amber rings on every joint and splice, plus ID chips (hover for routes) in 3D, and halos, ID labels and splice rings in 2D. A legend entry was added.
- **Footer layers:** one grouped control with dividers — Coverage | OFC · OFC joints · JB · Cat-6E | People · Labels.
- **Coverage:**
  - Each camera type is drawn as one light, even wash (a stencil bit per type, so overlapping fans never stack into dark patches).
  - Outlines are faint across the whole station and clearer when a region is focused.
  - Focusing a region shows only that region's cameras.
  - The renderer now has a stencil buffer.
- **Overview:** the whole-station view now frames the station side to side (PF-4 back-side road to the bus stand) as well as end to end. The camera picks the viewing angle whose view the station fills most for the current window shape: side-on on wide screens, diagonal on narrow ones.
- **RPF post** on the PF-1 side between the platform centre and the SSE offices:
  - board "RPF · रेलवे सुरक्षा बल / RAILWAY PROTECTION FORCE / Helpline 182", door and grilled windows
  - walkable in Street View
- The OFC height at level crossings now follows the rail-level datum.

## Coverage without clutter, click-to-see coverage, night view
- **Coverage:**
  - The whole-station view shows fills only: one soft wash per camera type, no outline web.
  - Outlines appear when a region is focused, where they help read individual cameras.
- **Click a camera or its pole in 3D:** the camera set's own coverage is shown at once (strong fill and outline, even with the Coverage layer off), with the camera card. The pole and drop rod are now clickable as well as the head. The coverage follows pan-direction overrides.
- **Dark theme is a night view:**
  - cool moonlight and sky, and the ground blends into the navy background
  - every camera shows a lit lens glow and a warm pool of light on the floor beneath it (one draw call each)

## Indoor cameras at corners / hall centres; coverage stops at walls; click cameras in Street View
- **Waiting halls 1–4:** the four ceiling domes in each hall are now in the corners, 0.6 m in from both walls (previously a 2×2 grid 4 m / 5.6 m from the walls). Floor coverage is 99.8 % either way.
- **Second entry hall:** its dome is now at the hall centre. The Godavari rooms and the Lobby already had a dome at each room centre.
- **Coverage engine (shared by 2D and 3D):** a camera mounted inside a building now sees only up to its own walls, or to its own room's partitions where a hall is divided into rooms (Godavari waiting hall, 5 rooms). Previously indoor dome coverage ran through the walls onto the platform and forecourt.
- **Street View:** clicking a camera (dome, bullet or PTZ, indoors or out) selects it and shows its exact coverage and camera card instead of walking there. Clicking the floor walks as before and keeps the selected camera's coverage on screen.

## Washroom block on Platform 1
- New washroom block on PF-1 (`WASHROOM_PF1` in `data/structures.js`), on the back side of the platform just beyond the last PF-1 shelter, nearest the RPF post and the India Post office. It is clear of the walking line, the bench / column line, the FOB-5 stairs, the PF-1 OFC trench and every camera / JB (visual placement, not surveyed).
- Tiled walls with a maroon dado, flat roof with parapet and a black overhead water tank, louvred ventilation band.
- Three screened entrances facing the platform, with blue-on-white signs: पुरुष / GENTS, दिव्यांगजन / ACCESSIBLE (wheelchair symbol), महिला / LADIES. Rooftop board शौचालय / TOILETS.
- Wash basins with a mirror at the east end. Label and a Street View zone added; the simulated lamp post that fell on the spot is skipped.

## Post office and RPF moved onto Platform 1
- **RPF post** (`RPF_PF1`) and **India Post Transit Mail Office** (`POST_PF1`) now stand on the PF-1 deck, facing the tracks. Both were previously outside the platform.
- Order along PF-1 towards the Devlali end: washrooms (x 131–147) → RPF post (x 152.5–167.5) → India Post office (x 190.5–203.5) → platform end. The SSE / Tele office, SSE / Signal office and Relay / IPS room follow outside the platform towards the yards (unchanged plan buildings).
- Both blocks are on the platform's back side, clear of the FOB-5 stairs and deck, the walking routes, the PF-1 OFC trench and every camera / JB.
- They keep their boards (RPF Helpline 182; India Post with the Nasik Road R.S. Transit Mail Office panel), doors, windows and the red letter box, now on the platform face.
- `PF1_BLOCKS` keeps lamp posts off all three blocks. Street View zones were moved to platform level.

## FOB access points clearly shown (no continuous cage)
- **Openings:** the FOB lattice parapets now open at every access point (stairs and folded-ramp stairs, escalators, lift doors, end stairs and the PF-4 back-road slope), with a heavier post on each edge of the opening. Previously the railing ran unbroken across them and the deck read as a closed cage. Roof posts are never placed inside an opening; there is one at each edge.
- **Markings:** at each access there is a yellow tactile warning band on the deck edge, and an overhead blue direction sign facing along the deck, e.g. "प्लेटफार्म 1 / ↓ Platform 1 · Stairs", "↓ Platforms 2 / 3 · Escalator", "Platform 4 · Lift", "निकास / ↓ Exit · Stairs" (IRWM Jan 2026 para 410(1)(d)). Signs hang 2.3 m above the deck at their lower edge, above the 2 m head-clearance rule.

## 2026-12-03 — Night camera beams, platform-end canopies, entries/exits, crowd simulation

- **Dark theme camera light**: each camera throws a soft warm beam onto exactly its coverage area,
  lit once per pixel (stencil) so overlaps no longer wash out, with a warm rim where the view ends.
- **Platform-end name boards** rebuilt from the site photo: blue corrugated pitched canopy on one
  column, deep gable fascia with the yellow "नाशिक रोड / नाशिक रोड / NASHIK ROAD" board at the
  centre and two red notice boards hung either side (notice text not legible in the photo, so not
  written). Six canopies placed clear of FOB stairs, lifts, escalators and the PF-1 buildings.
- **Entries & exits** (`src/data/gates.js`): 10 named points taken from the plan (first and second
  entry, PF-1 exit, holding-area entry, FOB end stairs / skywalk / slope). Listed in the side menu
  under the regions; FOB-end ones labelled in 3D.
- **Crowd simulation** (SIMULATED, `src/domain/crowdScenario.js`): header "Simulation" menu
  (hover or click) — pick area(s) (whole station or any of halls / FOBs / platforms, multi-select)
  and Light / Moderate / Heavy, optional numbers. Header counters Entered · Exited · Inside % ·
  Trains open a right drawer with entry and exit counts per gate, people per area, the train list,
  and an alerts timeline (bell with unread count): area crowded / crush risk, station 60/80/95/100 %
  full with trains still due, stampede risk before an overfilling train. Trains call at PF-1…4 on
  the 3D model in step with the model; waiting passengers stand on the platforms as they fill.
  Capacity density, FOB flow, level thresholds and gate shares are assumptions marked
  ENGINEERING REFERENCE REQUIRED – NOT VERIFIED.

## 2026-12-03 — Crowd simulation: cleaner header, tables, trains timeline

- Header: crowd tools grouped in the centre (Entered · Exited · Inside · Trains in / out · sim
  time, then Simulation menu and alerts bell), view controls on the right. Counters always shown
  (0 / "Off" before a run); no percentage in the header. Equal cell widths, same 40 px height.
- Drawer now opens outside the layout at full window height, with a widen / narrow button.
- Entries / Exits: table of location · capacity per hour · count, grouped Station Road side and
  PF-4 side, with the train line and a total. Gate capacity = assumed clear width × assumed walking
  flow (ENGINEERING REFERENCE REQUIRED – NOT VERIFIED).
- Inside: table of area · capacity · now · occupancy (% and bar), station total.
- Trains: timeline with a coloured train icon per type (Kumbh Mela Special, Mail / Express, MEMU,
  Passenger), simulated run code, platform, direction, coaches, and on board / getting off /
  boarding. Kumbh-peak runs are mostly Kumbh specials. Types and codes are simulated, not the
  timetable.
- Region bar moved to the bottom of the screen, plainer shadow.

## 2026-12-03 — Simulation as real-life use cases, structured alerts, header tidy

- Simulation menu (now the first cell of the header counters group): "What kind of day?" — Normal
  day, Weekend or holiday, Festival travel, Kumbh Mela day, Kumbh Amrit Snan — and "What happens?"
  (pick any): a train 45 min late (choose platform), two crowded trains together (PF-2 / PF-3), one
  FOB closed, crowd control at the gates (entry held above 80 %, reopened below 65 %). Light /
  Moderate / Heavy, area chips and the "10× faster" note removed; "Adjust numbers" kept, folded.
- Alerts: numbered cards — type, time, location, people, capacity, occupancy (now → expected for
  forecasts), "Over capacity?" Yes / No (stampede forecasts are settled when their train arrives),
  plain suggested action, Show on map. Calmer wording.
- Header: bell next to the profile at the right; Off / Inside / Outside shown only in 3D, and the
  Follow choice is remembered when you come back to 3D (this browser session).
- 3D labels no longer draw over header menus (main area has its own stacking layer).
- Train records guard against unknown kinds (no NaN after a reload mid-run).

## 2026-12-03 — Simple simulation dialog, slimmer region bar

- Simulation opens a small dialog: Area (Entire station or any of halls / FOBs / platforms,
  multi-select) → Crowd (Light · Moderate · Heavy, tuned to everyday / festival-Kumbh day /
  Kumbh peak) → Trains per hour, Arriving and Departing set separately (− / + steppers) →
  Adjust numbers (folded) → Start. Live controls (hold entry, crowded train, pause, stop, apply)
  appear in the same dialog while running. Day-type and event lists removed from the UI.
- Model: of each hour's calls, the arriving count bring passengers and the departing count take
  them away (Kumbh specials can come in full and leave empty); trains list shows the service.
- Region bar: 36 px tall, plain text links with dividers — ‹ · name and counts · Details › ·
  ⌂ Whole station · ›.

## 2026-12-03 — 4K face-recognition cameras, real moving crowd, plainer tables

- 4K UHD face-recognition cameras (LOA Sch-A 31, licence Sch-A 32, server Sch-A 33) proposed
  for Nashik Road: 45 cameras on 27 points, each looking at the faces coming towards it —
  first and second entry doorways, PF-1 exit gate, holding-area entry gates and exits to PF-1,
  the walkway onto PF-1, both outside ends of every FOB (stairs, skywalk, slope, landings) and
  mid-deck on all five FOBs, and the parcel office passages (outside-area door, passage onto
  PF-1, gate from Station Road). The LOA gives 88 for all five stations with no station split,
  so this is a PROPOSED DESIGN. New camera type `F`: points appended after the 224 surveyed
  points (Full HD camera IDs and the 103 surveyed JBs unchanged); 16 own JBs (PoE switch for
  the 4K streams); range from IEC 62676-4 "Identify" 250 px/m (≈13 m, reference only).
- BOM adds Sch-A 31 (45), 32 (45) and 33 (6 servers, min. 8 cameras each); LOA comparison,
  region table, camera list / CSV, camera card, region bar, 2D plan symbol and coverage, 3D
  box-camera model (≈3 m high, tilted down at faces) and the legend all show them. Full HD
  budget check (347–350) unchanged at 348.
- Crowd simulation: the dense crowd is now people, not pegs — men in shirt and trousers, women
  in saree or kurta, hair, shoes — animated on the GPU: walkers swing legs and arms and pace on
  the platforms, stream both ways across the FOB decks and mill in the forecourts and holding
  areas; those waiting shift their weight and look around. Full figures within 160 m of the
  camera, light stand-ins beyond and from high above.
- Alerts: "Full" and "Over capacity?" replaced by one Occupancy cell (e.g. 103% · Over
  capacity, 88% · 211% after train). Drawer tables keep their bottom line under the total row;
  header counters are centred. Legend items hide on narrow windows by name, not position.

## 2026-12-03 — Tracks checked against OpenStreetMap, parcel parking, walking speed, tidier header

- Tracks checked against OpenStreetMap (rail ways round Nashik Road, 2026-12-03) and Esri World
  Imagery. Along the line the plan already matched OSM within a few metres (it is built from it,
  station node 19.9480582 N, 73.8420837 E); across the line it stays schematic. Corrected:
  Yard 1 6 → 3 tracks; Yards 2 / 3 10 → the 2 goods-shed lines (one run, buffer stops);
  Yard 4 3 → 1 stabling line, joined to the PF-4 line at its Devlali end (was the Manmad end).
  Yard ground is now plain gravel (the old ballast texture read as dozens of extra tracks).
- Parcel siding: buffer stop by the parcel office, joining the PF-1 line beyond the platform
  end (turnout facing Manmad) — it no longer cuts through Platform 1 and the parcel office.
  Track data shared by 2D and 3D (`YARD_LINKS`, `PARCEL_SIDING` in `data/site.js`).
- Parcel office parking: the outside area is now a large marked parking with parcel mini-trucks,
  cars, two-wheelers, covered trucks loading in the aisle, handcarts and parcel stacks (3D,
  visual only).
- No HV transmission towers added: OSM's 220 kV / 132 kV lines pass ≈ 400 m beyond the Devlali
  end, outside the station. The 25 kV OHE masts on the running lines stay as they were.
- Simulation: People walk Slow / Normal / Fast (3D walkers and the dense crowd; applies at once).
  Live controls are two matching cards (Entry at the gates · Extra crowded train → Send).
  Trains list and key show coloured train icons.
- Header: Follow is a captioned group (Follow | Off | Inside | Outside) in the same bordered
  cell style as the simulation counters.

## 2026-12-03 — Shelter roofs as built, smooth turnouts, people in the parking areas

- Platform shelter roofs as at Nashik Road (photographed): blue profiled sheets, maroon barge
  boards up each gable end and a maroon ridge, and the yellow trilingual name board
  (नाशिक रोड / नासिक रोड / NASHIK ROAD) hung in the gable at both ends of every platform shelter.
- Track turnouts are smooth reverse curves (`turnoutCurve` in `data/site.js`), leaving and
  joining each track tangentially — Yard 1, the goods-shed lines, Yard 4 and the parcel siding,
  in 2D and 3D. Ballast beds and rails are merged into one mesh each (no extra draw calls).
- All parking areas (parcel office, PF-1 exit back side, holding-area parking, FOB parking)
  have vehicles in their bays — cars, autorickshaws, two-wheelers, parcel mini-trucks, covered
  trucks — and people around them (drivers, porters, passengers walking to their vehicles).
  `ParcelYardBuilder` became `ParkingBuilder`.
- Header: Follow, 2D / 3D and the light / dark switch sit in one bordered group.

## 2026-12-03 — Indian trains end to end, cleaner alerts bell

- Trains rebuilt to published dimensions: WAP-7 (20.56 m, Co-Co on two 3-axle bogies with
  1.85 m axle spacing, 1.092 m wheels; white body, single red band, dark lower body; twin
  windscreens, headlight pod, marker lamps, buffers, CBC coupler, cowcatcher, cab steps and
  grab rails; two pantographs — rear raised — roof insulators, HV bus bar, transformer tank and
  air reservoirs; class/number plates). LHB coaches (23.54 m body, 24.0 m pitch, 3.24 m wide,
  4.04 m high; FIAT bogies 2.56 m wheelbase, 14.9 m centres, coil + air springs; CBC couplers
  at 1.105 m; gangway bellows; door steps; underframe boxes and tanks). Mail / express rakes
  have power cars at both ends, general, sleeper, AC 3-tier and pantry coaches with their own
  window types and roof gear (AC units or ventilators), and a red tail lamp with the "X" board
  on the last coach. The MEMU no longer has a locomotive: driving cabs at both ends and
  pantographs on the motor cars. Freight: 40 BOXN wagons (10.71 m) on two-axle bogies.
- Alerts bell: a bordered tile matching the header groups, badge on its corner.

## 2026-12-03 — Shelter roof trusses, parcel siding at the parcel office

- Platform shelter steelwork as on Indian Railways umbrella-type shelters: cantilever roof
  trusses every 7.5 m off the column line (top chord under the sheets, bottom chord tapering to
  the eave, verticals and Pratt diagonals), a lattice spine girder along the column tops carrying
  the intermediate trusses, knee braces from each column, purlins at every panel point and
  roof-plane X-bracing in the end bays. The blue strips drawn on top of the sheets are gone.
- Parcel siding re-planned so it works the way a parcel office does: a dead-end dock line along
  the back face of the parcel platform (PF-1 extension), buffer stop beside the parcel office,
  joining the PF-1 line beyond the platform end — parcels move between office, vans and PF-1
  without crossing a track; the road side keeps the parcel parking. Two LHB parcel vans stand on
  the siding.

## 2026-12-03 — Roofed goods sheds in the yards, Yard 1 access at both ends

- Goods sheds (`ShedBuilder.js`, data `GOODS_SHEDS` / `GOODS_PLATFORMS` in `data/site.js`):
  raised goods platforms with roofed sheds built like the platform shelters — blue profiled-sheet
  gable roof, maroon ridge and barge boards, umbrella trusses on a central column line with a
  lattice spine, purlins, end-bay bracing, gutters, columns banded yellow, and a
  "माल गोदाम / GOODS SHED" board in each gable; eaves clear a loaded wagon. One beside the
  goods-shed line in Yard 1, two over the goods lines in Yards 2 / 3 (placed clear of the
  surveyed camera poles). Shown on the 2D plan as roofed footprints with their platforms.
- Yard 1 has access at both ends (survey "both-end access", OSM): its yard line also turns out
  to the long siding at the Devlali end; the goods-shed line ends at a buffer stop. Wagons at the
  goods shed are covered wagons.

## 2026-12-03 — Inside walk avoids obstructions

- Follow › Inside walks round whatever actually stands in the way, like a person
  (`modes/walkAvoid.js`): when the walk starts, the footprints of scene objects at body height
  on each walking level (ground, platform deck, FOB deck) — buildings and kiosks, shelter
  columns, camera and lamp poles, benches, stair bases, parapets — are rasterised on a 25 cm
  grid; the route (sampled every 0.5 m) steps out of any obstruction and is smoothed while
  keeping ≥ 0.9 m clearance. Stair runs and stair feet / heads stay fixed. Invisible click
  targets, see-through overlays, people and very large merged objects are ignored. Built in
  ≈150 ms; an audit of the whole route found no solid object within 0.4 m of the walker
  (one step past a stair handrail at 0.3 m).
- Gliding onto the walk (start / resume) and between parts arcs up and over when the hop is
  longer than 12 m, instead of cutting through buildings at eye level.

## 2026-12-03 — Yard tracks placed at their OpenStreetMap positions

- Every yard turnout and track end now comes from the OSM rail ways (x along the line),
  listed explicitly in `YARD_TRACKS` / `YARD_LINKS` (`data/site.js`) and drawn from there in 2D
  and 3D: Yard 1 siding off the PF-1 line at 211–251 (on to the end shunt); yard line 300–1027,
  rejoining at 1027–1090 (access at both ends); goods-shed line off at 310–400, dead end 864;
  goods lines B (off at 405, 559–812) and A (off at 440, 576–827); Yard 4 dead end 720, joining
  the PF-4 loop at 931–973; and the crossover between the main lines past Platform 2 / 3
  (518 → 605), which was missing. Buffer stops at every dead end.
- Goods sheds / platform refitted to the corrected goods lines; wagons re-placed.
- Parcel siding turnout now ends before the Manmad-end level crossing road (x −549).

## 2026-12-03 — Closed triangular gables, realistic vehicles

- Platform shelters and goods sheds: gable ends closed as on the station (photographed) — a
  triangle of blue profiled sheet with vertical ribs from the eaves to the ridge, a maroon tie
  along its foot and maroon barge boards, the name board fixed on it. Shelter pitch raised a
  little (rise 0.15 × half-width, 0.5–1.7 m) so the triangular bent reads as on site.
- Parking vehicles rebuilt from real side profiles (extruded with rounded edges) instead of
  boxes: sedans, hatchbacks and SUVs with bonnet / boot lines, raked glass house, pillars,
  mirrors, bumpers, head / tail lamps, number plates and tyres with silver rims; Bajaj-type
  autorickshaws (black body, curved yellow canopy, windscreen, single front wheel); motorcycles
  and scooters (tyres, rims, tank / apron, seat, handlebar, lamp); Tata Ace-type mini-trucks
  (forward cab, drop-side deck, tarp load) and covered Eicher-type trucks (tilt cab, curved
  tarpaulin body, dual rear wheels).

## 2026-12-03 — Triangular roof trusses with a flat tie, covered parcel passage

- Platform shelters and goods sheds: every bent is now a full triangular roof truss — a flat
  bottom chord (tie) at eave level from eave to eave, top chords rising to the apex, verticals
  at every panel point and Howe diagonals rising towards the centre; chords blue, web members
  maroon. The trusses bear on a lattice spine girder under the ties along the column line
  (columns stop under it, knee braces from each column). Lights and roof-hung CCTV cameras
  hang from the tie.
- Covered passage beside the parcel office (`PARCEL_PASSAGE`): from the platform frontage to
  the parcel parking at the back, at the platform canopy's height — paved floor, blue columns
  banded yellow, blue profiled-sheet roof with maroon fascia and gutter, and
  "PARCEL OFFICE ⇄ PARKING / पार्सल कार्यालय ⇄ पार्किंग" signs; shown on the 2D plan.

## 2026-12-03 — M-shaped (butterfly) shelter roofs with lattice girders

- Roof shape as drawn for the station: the column line carries the valley; the roof rises
  outward to a peak near each edge and turns down a short way to the eave (`roofProfile` in
  `helpers3d.js`; valley at the old eave level, so platform headroom is unchanged). New
  `roofKit.js`, shared by the platform shelters and the goods sheds: profiled-sheet planes per
  leg, maroon peak caps, valley and eave gutters, gable ends closed in blue sheet along the M
  with maroon barge boards and tie; lattice girder bents of constant depth (0.6 m) following the
  roof — chords parallel to the sheets (blue), verticals and diagonal bracing (maroon), a short
  lattice drop at each edge — on a lattice spine girder under the valley (columns stop under it,
  knee braces), purlins and end-bay bracing.
- Lights, platform number / LED boards, trilingual hanging signs and roof-hung CCTV cameras hang
  under the roof steel (`underSteel`); name boards hang under the valley at the gable ends.

## 2026-12-03 — Devlali, Odha, Kherwadi and Kasbe Sukene; station switch in the header

- Station switch in the header, in place of the "Nasik Road Railway Station" title: lists the five
  tender stations in line order (Mumbai end → Manmad end) with their Marathi names and codes.
  Choosing one reloads the app on that station, staying in 2D or 3D; the choice is kept in the URL
  (`?station=odha`) and the browser session. Page title, login screen, print-out header, CSV name
  and every name board (rooftop, entrance canopy, platform-end canopies, eave and gable boards,
  platform boards) follow the station.
- Nashik Road's data moved to `src/data/stations/nashik/`; `src/data/<module>.js` now pass on the
  shown station's data. The other four stations are compact specs (`src/data/stations/specs.js`)
  measured from OpenStreetMap rail ways and level crossings and Esri imagery, expanded by
  `generate.js` into the same data as Nashik Road, so the plan, 2D, 3D, BOM, simulation and Follow
  all run unchanged on them:
  - Devlali: PF-1 on the Up main, island PF-2/3 (PF-3 on the loop), yard line, FOB-1 across all
    lines with an east exit, military siding to the cantonment, Lam Road forecourt and parking.
  - Odha: PF-1 on the loop (trains cross over from the Up main), Up main through line, PF-2 on the
    Down main, FOB-1, siding south from the Mumbai end.
  - Kherwadi: island platform between the mains reached by a foot crossing, north loop, goods
    siding with two roofed goods sheds (same M roof as the yards), level crossing.
  - Kasbe Sukene: PF-1 and PF-2 on the mains with a foot crossing, south loop, MDR 42 level crossing.
  Platform faces sit 1.675 m from the line they serve (IRSOD Ch II item 3(i)); OHE masts on the
  clear side of each line; platform and building positions are visual placements (confirm at site).
- Entrances look and work like Nashik Road's: the station building has a concourse through its
  middle (doorways on the forecourt and platform sides, steps up to PF-1), the same stone
  frontispiece, rooftop name board, roundel / Central Railway boards and vaulted navy canopy,
  sized to each building; CCTV control room in a wing.
- Cameras for the four stations are a planned design (marked "Planned design" in the camera
  schedule; no station-wise split exists in the LOA): bullets back to back along the platforms, PTZ
  at the platform ends, station limits and level crossings, domes at FOB stair feet and in the
  halls, 4K face-recognition cameras at every entry and FOB deck. Together: 234 bullet, 9 dome,
  33 PTZ, 24 4K — inside what the LOA leaves after Nashik Road (273 / 9 / 143 / 43).
- Shared code now reads the station's data instead of Nashik Road values: track and OHE extents,
  train runs (`TRAIN_RUNS`), level-crossing decks, FOB direction signs and pier positions,
  platform-number boards, lamp lines, walking lanes and waiting areas of both crowds, passenger
  journeys, the crowd scenario's platforms, areas and events (foot crossing where there is no
  FOB; crowd levels scaled to the station's size), simulation drawer sides, street-view entry
  points, compass and direction words, and Follow › Inside / Outside routes (entrance →
  concourse → platforms over the FOB or the foot crossing). Nashik-only pieces (parcel siding and
  passage, holding areas, BIM new building, PF-1 buildings, bus stand) are drawn only there.
- Tests: `src/data/stations/packs.test.js` checks each station's points, regions, platform
  coping, references and concourse, the four stations' total against the LOA remainder, and builds
  the whole plan and crowd model for each station.

## 2026-12-04 — Station entrances, clean routing, lifelike passengers, heat map, legend focus

- Each station's main entrance in its own form, placed from Esri imagery (and the Railway Board
  heritage list for Devlali): Devlali — 1900 heritage block right behind Platform 1, hipped red
  Mangalore-tile roof, tiled verandah over the platform on cast-iron columns with a timber valance,
  arched stone porch on the circulating area with the name board; Odha — small flat-roofed booking
  office, RCC canopy over the booking window, entry gate (pillars, beam, name board, steps,
  platform railing) from the forecourt where Station Road arrives; Kherwadi — small office with a
  lean-to sheet canopy at its forecourt end, name board on posts, foot crossings to the island from
  the village lane and from the goods-yard road; Kasbe Sukene — sheet gable roof, blue gable porch
  with the name board, concourse ramping up to Platform 1. Entries / exits, cameras, crowd routes
  and Follow › Inside follow each station's own way in (`ENTRANCE` in the station data).
- Roofs in the Indian Railways blue of the site photographs: a profiled-sheet texture with lit ribs
  on all shelters, FOB roofs, goods sheds, passages, canopies and porches.
- Clean addresses: `/<station>/2d` and `/<station>/3d` (e.g. `/devlali/3d`, `/nasik-road/2d`);
  `vercel.json` serves the app for every path, so a refresh or a shared link no longer gives 404.
  Old `/panel`, `/2d`, `/3d` and `?station=` links redirect. Sign-in, station and view are kept in
  the browser (localStorage) until the user signs out: a refresh stays on the same station and view.
- Login screen: Nashik Simhastha Kumbh Mela 2027 project, tender BSL-N-SNT-20-2026-27, Bhusawal
  Division, the five stations and their 2D / 3D plans; the station is switched inside the app.
- Every passenger is a lifelike human (from the local 3d-human-model project's rigged Ready Player
  Me models, `public/models/humans/`; the project folder itself stays local and git-ignored):
  - dressed as Indian passengers — shirt and trousers, kurta-pyjama, saffron pilgrim kurta, elderly
    man in a Gandhi topi; sarees with woven borders, pallu and braid; salwar kameez with dupatta —
    with Indian skin tones, black hair, and luggage (backpack, shoulder bag, suitcase, head bundle);
  - each walks in their own way (stride, arm swing, hip sway, stoop, a suitcase arm held still) and
    blinks (facial morph targets);
  - the nearest few dozen are fully rigged; everyone else (walking crowd, scenario crowd, seated and
    waiting passengers, people at the vehicles) uses the same humans baked into walk / stand / sit
    frames and drawn instanced at three detail levels (`LifelikeCrowd.js`).
- Crowd heat map (tender Ch. II / IV "crowd heat map … density monitoring"): "Heat map" layer in
  3D colours every platform, FOB deck, hall and forecourt by persons/m² (free flow < 0.5, busy,
  crowded, congested, critical ≥ 4 — planning bands, not verified), scaled to the simulation's
  modelled counts while it runs; roofs turn see-through and a scale card explains the colours.
- Legend focus: click a legend item (bullet, dome, PTZ, 4K, pole, junction box, Cat-6E, OFC, OFC
  joint) to dim the whole 2D plan / 3D model and highlight only that kind (glowing beacons on the
  cameras in 3D); click again to show everything.

## 2026-12-04 — Heat map explainer, multi-select legend highlight

- Heat map key: the always-open scale card is now a small button (colour ramp + info icon) that
  opens a window explaining what the heat map shows, how it is worked out, and each level one by
  one (persons/m², what it means for passengers, what staff should do).
- Login: tender number and plans line removed; project, stations and Bhusawal Division remain.
- Legend highlight is multi-select: any legend items can be highlighted together and each toggles
  on its own; a summary bar names what is highlighted with this station's count (e.g. Junction
  boxes 119, OFC joints 33, Cat-6E 13.9 km), each removable, and "Show all" clears it.
- Clearer network highlight in 3D: junction boxes (square markers), OFC joints (diamond markers),
  cameras (round markers) in the legend colours, with Cat-6E and OFC drawn solid in front of the
  dimmed model. A layer the highlight switched on (e.g. OFC joints) is switched off again after.

## 2026-12-04 — Reset, plain-language heat map card, pinned sidebar

- Footer "Reset" after the legend: one click clears every highlight, the region and the selected
  camera, and returns the 2D plan / 3D model to the whole-station view straight away (the layers
  a highlight switched on go back off). Legend spacing tightened so every item and Reset fit.
- Heat map card: the info button now opens a light, see-through card in everyday words —
  Comfortable, Getting busy, Crowded, Very crowded, Danger — each with what it means and the
  people-per-m² figure; "How is this worked out?" opens the working for those who want it. Closes
  with ✕, Escape or a click elsewhere.
- Simulation / notifications sidebar can be pinned: while pinned it stays open (the bell and the
  header counters switch its tab instead of closing it, the ✕ is hidden), also after a refresh,
  until it is unpinned.

## 2026-12-04 — Survey team comment: 3 FOBs, stabling lines, 4K analytics cameras

- Passenger FOBs are 3 only: FOB-3, FOB-4 and FOB-5 stay. FOB-1 and FOB-2 are removed from the
  plan with their cameras (survey lines S04–S08: 18 bullet + 6 dome, and their 4K points), OFC
  routes OF-08 / OF-09 and entry gates G5 / G7 / G10 (gate shares moved to G2 and G8). Full HD
  budget now 335–338 (was 347–350).
- Bhusawal-side stabling lines: 4 lines on the PF-4 side at the Manmad end, with a ladder from the
  PF-4 line and buffer stops near FOB-3 (new region "Stabling lines", position to be confirmed at
  site). Survey line S58: 5 poles × 2 bullet + 2 PTZ on 4 JBs, OFC route OF-20. The 3D model shows
  a stabled MEMU and an LHB rake on two of the lines.
- 4K UHD cameras are now "4K analytics" (face recognition, left object, crowd density) everywhere
  in the app. 20 new 4K cameras at the foot of every FOB staircase / escalator / lift / ramp,
  inside both holding areas, the holding-area parking entry, the main concourse doorway onto PF-1
  and the PF-4 reservation counter: 4K total 45 → 55. AI video-analytics licences (Sch-A 8) now
  allocated one per 4K camera.
- Totals: 391 cameras (336 Full HD + 55 4K), 246 points, 122 JBs, 100 poles, OFC 8,040 m,
  Cat-6E 13,990 m. Tests updated to the new counts.
- Updated survey report: `npm run report` builds
  `reports/Nashik_Road_CCTV_Survey_Update_04-12-2026.pdf` (and .html) from the plan model.

## 2026-12-04 — FOBs renumbered 1–3, camera brackets, natural walking, heat map card

- The three passenger FOBs are renumbered from the Manmad end to match the map: FOB-1 (was
  FOB-3), FOB-2 (was FOB-4), FOB-3 (was FOB-5) — in 2D, 3D, gates, OFC riser names, survey lines,
  camera and JB IDs (e.g. NK-FOB1-…) and the survey report. The removed bridges are called the
  "old FOB-1 / FOB-2" (zone OLD-FOB1 / OLD-FOB2 on survey lines S04–S08).
- Camera brackets connect cleanly: on poles with a PTZ the pole now rises to the PTZ arm (it
  stopped short and the bracket floated above it); dome arms rest on the dome base; PTZs hung
  from a roof meet the drop rod instead of poking through the roof.
- Passengers: nothing is carried on the head any more (no head bundle, no cap). New walking gait
  after measured human joint curves — heel strike, knee give, push-off, knee lift in swing,
  pelvis rise and shift over the stance leg, arms swinging opposite the legs — and each
  passenger's step cycle matches their own stride so feet no longer slide (saree / elderly
  walkers). The baked crowd uses 12 walk frames (was 8).
- Heat map card redesigned: solid panel, one level per row with a colour bar, plain meaning and
  the people-per-m² figure on the right, thin dividers; "How is this worked out?" removed,
  replaced by one line: "Simulated data, not live camera data."

## 2026-12-04 — Station line under the map, bottom-right 3D dock

- Station line: a strip under the map, end to end, draws the railway as a track line (rail with
  sleeper ticks) from the Manmad end on the left to the Mumbai end on the right, with the five
  tender stations on it in line order (Kasbe Sukene, Kherwadi, Odha, Nasik Road, Devlali — the
  same left-to-right direction as the plan). The station shown is marked; one click on another
  opens it straight away in the same view (2D or 3D). On phones the other stations show their
  codes.
- Header: the station dropdown is gone; the header shows the station name (hidden when the 3D
  header is crowded — the station line names the station).
- 3D dock, bottom right: the compass with "Facing …" (was top left), the heat map key and Street
  View now sit in one row of equal-height tiles of the same shape. When the region bar is open on
  narrower screens the dock steps up above it.
- All bottom controls (zoom, 3D pad, region bar, hints) sit above the station line via one
  shared offset (`--ui-b`).

## 2026-12-04 — Train on the station line, direction indicator back top left

- 3D direction indicator (compass + "Facing …") is back in the top-left corner, as one tile; the
  bottom-right dock keeps the heat map key and Street View.
- Station line: a small MEMU train stands at the station shown. Click another station and the
  train runs along the line to it (headlight blinking, the station outlined while it waits), stops
  at it, the station lights up, and that station opens in the same view. The train stops on the
  side it came in from, and after the page opens it stands there, facing the way it travelled.
  With reduced motion turned on, the station opens straight away.

## 2026-12-04 — Full-screen button, continuous train service on the station line

- Header: full-screen toggle (expand / collapse icon) at the right end, a tile matching the
  alerts bell, then the account; Esc also leaves full screen.
- Station line: the train now runs all the time — a 4-car MEMU rake comes in from one end,
  brakes into the station shown (the station pulses while it stands), departs and runs out at
  the other end; the next one comes the other way. Stations at the ends are always approached
  from the inner side. Clicking a station sends the train there, it stops, the station lights up
  and opens in the same view. The train runs under the station names, clipped to the line; with
  reduced motion it simply stands at the station.

## 2026-12-04 — Station change card, train runs once from the previous station

- Changing station shows a "Changing station" card: the current station's name slides up and
  away, the next one rises into place (with its Marathi name and code) while a dot runs along a
  rail from one to the other; then the next station opens. The same card is put up by
  index.html the moment the next page starts loading (no blank page) and fades out once the app
  has drawn; a safety timeout removes it if the sign-in screen opens instead.
- Station line: no train on a normal visit. After a station change the train sets off once from
  the previous station, runs to the new one, stops (the station lights up) and fades away; a
  refresh does not replay it. The last change is kept for the tab only (sessionStorage).

## 2026-12-04 — Station change card removed, new login panel

- The "Changing station" card (and its copy in index.html) is removed: changing station goes
  straight to the next station with the existing loading skeleton. The train still runs once on
  the station line from the previous station to the new one.
- Login, left panel: SNR logo removed; new deep railway-blue panel with a faint drafting grid
  and a railway track along its foot, saffron project line, white title, and the five stations
  as a route (gold dots on a line, Manmad end → Mumbai end) above the division.

## 2026-12-04 — Finer 3D legend highlight

- Legend highlight in 3D: each highlighted item is now a fine map pin — a small dot (square for
  junction boxes, diamond for OFC joints) in the legend colour with a crisp white ring and a soft
  shadow, a hairline stem down to a small ring on the ground. No pulsing; markers about half
  their former size. The rest of the model dims a little less (16 %) so the station stays
  readable behind the pins. Old markers are freed when the highlight changes.

## 2026-12-04 — Tender Ch. IV dashboard items: waiting time, surges, two-way flow, holding areas, summary, report

All SIMULATED (crowd model, no backend); thresholds are planning assumptions marked
ENGINEERING REFERENCE REQUIRED – NOT VERIFIED (`WATCH` in `src/domain/crowdScenario.js`).

- **Time here / dwell time** (item 4): side panel › Inside has a "Time here" column — average
  time people spend in halls and on bridges, and on platforms how long people have been waiting
  for their train (average and longest; waiting passengers tracked oldest-first). "Long wait"
  alert when 200+ people wait over 40 min; "Slow moving" when halls / bridges take far longer than
  usual.
- **Sudden rise / surge** (item 4): alert when an area's occupancy jumps by 40 % of its capacity
  within 5 minutes (e.g. a packed extra train).
- **Two-way crowding / conflict** (item 3): alert when people going to the platforms and people
  leaving trains crowd the bridges at the same time.
- **Directional flow** (item 4): new side-panel tab **Flow** — people per minute both ways on the
  bridges and at every entry / exit; new 3D layer **Flow** — green arrows coming in / to the
  platforms, blue going out, sized by the flow, with a per-minute tag at every gate and bridge
  (red when two-way crowding); roofs turn see-through as for the heat map; key in the 3D dock.
- **Holding-area mobilisation** (item 1, Nashik Road): "Start holding people" sends people
  arriving from the road into the holding areas (outside the station, not counted inside); "Let
  people through" releases them in steady batches (full areas empty in about 20 min). The holding
  areas fill and empty in 3D and on the heat map. Card in the simulation dialog and under Inside;
  alerts for in use / full / empty / long wait; advice suggests them when the station is crowded.
- **Decision-maker summary** (item 7): `/<station>/summary` — read-only, phone-friendly page:
  status, key figures, what to do now, areas, holding areas, bridges, latest alerts. Opens from the
  side panel (eye icon) or the menu (Crowd summary) and follows the run in this browser
  (BroadcastChannel; another window or tab, same browser only).
- **Crowd report** (item 7): print icon in the side panel opens a printable page — situation,
  areas with time here and busiest moment, holding areas, flow, advice, every alert with its
  suggested action — with Print / Save as PDF.
- **Linked camera systems** (items 10, 11): side menu lists the Maharashtra Govt Ghat-area CCTV
  and the existing CCTV at Devlali, Odha, Kherwadi and Kasbe Sukene as "Locations awaited";
  `src/data/linkedCameras.js` takes their locations when received. No positions invented.
- Tests: waiting times, long wait on a late train, gate / bridge flow, two-way crowding, sudden
  rise, busiest moments, holding / release / full, summary route, report (111 tests).

## 2026-12-05 — User guide, README, phone header

- New plain-language **User Guide** (`docs/USER_GUIDE.md`) for everyday, non-technical users: quick
  start, sign-in, the screen at a glance (numbered pictures), switching stations, 2D plan, 3D
  digital twin (moving around, Street View, Follow, heat map, flow), legend highlight, layers,
  menu and search, Details (with CSV / Print), crowd simulation step by step, keyboard shortcuts,
  common questions and a glossary. 36 screenshots of the real app in `docs/guide/img`.
- `npm run guide` builds the guide into `docs/guide/User_Guide.html` and `User_Guide.pdf`;
  `npm run guide:shots` retakes the screenshots from the running dev server (headless Chrome,
  no extra packages: `scripts/guide/`).
- README rewritten for the project (was the Vite template).
- On-screen text brought up to date: menu button tooltip, 3D help card (no old "3D view" menu;
  right-drag behaviour per mode), Move / Turn tooltips, compass and Follow tooltips name the
  Manmad / Mumbai ends at every station, side-menu product name and the region table heading no
  longer say Nasik Road / Devlali at the other stations.
- Phones: the header no longer runs off the screen. In 2D the gaps tighten and the full-screen
  button (which phones mostly cannot use) is left out; in 3D the header takes two rows (menu,
  simulation, alerts, account / Follow, 2D-3D, theme). Overlays under the header follow its
  height (`--ui-t`).

## 2026-12-05 — Command centre: tender Ch. IV high-priority items (front-end demo, SIMULATED)

All figures come from the crowd model or scripted demo events — no backend, no live feeds.
Assumptions are marked ENGINEERING REFERENCE REQUIRED – NOT VERIFIED in the code.

- **Platform yellow line** (item 3): the 1.8 m line (IRWM-26 413(3)(d)(v), shared by the 3D
  model and the simulation in `src/data/platformEdges.js`). Space behind it is the safe space;
  people a platform holds beyond that stand past the line. Red pulsing strip and tag on the model
  (faster while a train comes in), *Past the yellow line* alert (critical with a train coming in;
  repeats at most every 15 min), first line of *What to do now*, Inside tab, summary, report.
- **Breakdowns and blockages** (item 5): every bridge, its lifts, escalators, stairs and ramps, and
  every entry / exit (`src/domain/assets.js`, each with the camera that would spot it). Report one
  (or *Something breaks*), red ring + ⛔ tag on the model, effect on bridge capacity / gate use,
  the way round, *Open faults* in the panel with Show · Divert people · Put right, time to put right.
- **Route / path diversion** (item 3): *Divert people* sends the crowd the other way (green arched
  arrow on the model, *Diversion in place*), getting back 60 % of the lost flow (assumption).
- **Evacuation** (item 3): whole station, a platform, the bridges or the halls. Nobody goes in,
  trains for it wait outside, entry held for the halls / whole station, people leave by the
  nearest open exits; green exit routes and a countdown on the model, banner on every panel tab,
  estimate as a range, *Area clear*, End evacuation.
- **Camera view** (items 6, 8): *View* in the camera card renders what the camera sees from the
  3D model at its mount and lens (live crowd, CCTV-style overlay, Previous / Next in the area,
  PTZ/dome tour). Labelled SIMULATED VIEW — the real system shows the VMS video there.
- **VMS / AI analytics alerts** (items 6, 8, 9; scripted demo): intrusion, fallen person,
  abandoned object, watchlist match (generated demo profiles only), crowd density, loitering,
  vehicle, camera tampering — each from a camera that would raise it (`src/domain/analytics.js`);
  automatic stream or one at a time; purple marker on the model, *AI alerts* list with View camera
  and Done.
- **All five stations at a glance** (item 2): while a simulation runs, the other four stations run
  the same crowd level in background workers (`src/features/network/`), each on its own plan.
  Badges on the station line, **Stations** tab, decision-maker summary.
- **Command-centre dashboard** (item 6): *Dashboard* in the header — key figures for all five
  stations, a card per station, this station's areas and bridges, *Act now* with every open fault,
  evacuation and AI alert (with their buttons), latest alerts from every station.
- **Routes to the station** (item 1): Flow layer arrows along each road of the plan from both ends
  to its entries (`src/domain/approaches.js`), *Arriving by road* in the Flow tab. No Ghat route is
  drawn (no data); it is added when the State Govt supplies it.
- User guide: new sections for all of the above, new pictures (`npm run guide:shots` names
  3d-yellow-line, 3d-fault, 3d-evac, 3d-camera-view, 3d-ai, stations-tab, dashboard).
- Tests: yellow line, faults and diversions, evacuation of every area, analytics, station
  summary, routes (136 tests).

## 2026-12-05 — Simpler command centre

- **Dashboard** is now one strip under the top bar, over the 3D model (which stays in view): a
  column per station (how full, busiest spot, what needs action — click to open that station)
  and *Act now* with only this station's actions and their buttons. The repeated parts are gone
  (number tiles, area bars and alert table — the top bar and side panel already show them).
  Square edges, thin lines.
- **Report** goes straight to the browser's print window (print or Save as PDF) from a hidden
  frame — no new tab, no pop-up.
- **Live controls**: shorter names and no explanation lines (hover tips instead): *Evacuate an
  area*, *Breakdown or blockage* (Report · Random), *AI alerts (demo)* (Automatic · Send).
- Header: the clock (below 1860 px) and Entered / Exited (below 1700 px) step aside earlier so the
  Dashboard button always fits.

## 2026-12-05 — Everyday words, station window

- **Station window**: click a station on the dashboard or in the Stations tab to see it end to
  end, part under part — how it is in a word, right now (inside, coming in, going out, next
  train), each area (people, room for, how full, waiting, too close to the edge), the bridges,
  breakdowns and camera alerts, what to do, latest alerts; Print report here, or Open … in the
  model for another station. The other stations' background runs now send these details too.
- **Dashboard cards**: station icon, more room, "45% full · Comfortable", the most crowded place
  on its own line (no cut-off names), what needs action in plain words; Escape closes the top-most
  window only.
- **Everyday words** everywhere: *urgent alert* (was critical), *too close to the platform edge*
  (was beyond the yellow line), *room for* (capacity), *how full* (occupancy), *waiting* (time
  here), *a minute* (per min). Stations tab: How full · Most crowded place · Needs action, a row
  opens the station window. Shorter footnotes.

## 2026-12-05 — Dashboard in words, see-through

- **Dashboard opens straight onto the figures**: with no simulation running, the Dashboard button
  starts a Kumbh day itself (no "Start" strip); stopping the simulation closes the strip.
- **No percentages** on the dashboard, the station line, the Stations tab and the station window:
  *Comfortable / Busy / Crowded / Too crowded* and where (*at Foot crossing*, *Room everywhere*);
  bridges *moving freely / busy / very busy / jammed*; people inside as a plain number. The
  station line shows a coloured dot per station (red ring for an urgent alert).
- **Station cards**: an open icon (↗) on each; a click opens that station's own window. The
  station on the map is marked *Here*. "Act now" is now *What to do now*.
- **See-through strip**: lighter background with a blur so the 3D model shows under it, thinner
  dividers; the compass and camera card sit below the taller strip.
- **Side menu**: *Crowd summary* removed (still in the side panel, eye icon).
- **Side panel (alerts and tables)**: half the screen wide by default; the enlarge button makes it
  the full screen width, and again back to half.
- **Station window** opens as a side panel from the right, half the screen wide, with the model in
  view beside it (was a box in the middle).
- **Side menu**: *Linked camera systems* (Ghat area, existing station CCTV — "locations awaited")
  taken out until the owners confirm their camera locations; the data file stays for later.
- **Dashboard**: the top line (people at the five stations, time, Simulated, Print report, close)
  is now the first card in the row, so the strip is one row of cards; the compass and camera card
  follow the strip's real height at any window width. *Here* is hidden on narrower windows (the
  highlighted card already marks the station on the map).
- **Camera view**: now a side panel from the right, half the screen and full height, light like
  the station window, drawn over the top and bottom bars; the picture is twice the resolution
  (960 × 540) and large; under it where the camera is (place, area, type, junction box); at the
  bottom Previous / Next ("Camera 2 of 25 in this area") and Show on the model.
- **Camera card**: wider (360 px), each camera on one line (no broken IDs), the card steps to the
  left of the camera view while it is open.
- **Camera view and camera card, one at a time**: opening a camera view hides the camera card
  (the view now shows the pole's details itself — junction box, Cat-6E cable, and the cameras on
  the same pole with *Showing now* / **View**); closing the view brings the card back.

## 2026-12-08 — People placed and moving logically at Devlali, Odha, Kherwadi and Kasbe Sukene

Checked station by station, inside and outside, with the crowd simulation running (everyday crowd
and a heavy Kumbh day): every walker and waiting passenger was traced for several minutes and
tested against the 3D model (what they stand on, what they walk into) and against the station
layout (yellow line, tracks, buildings). Nashik Road is unchanged (same crowd, position for
position).

- **Walk space** (`src/engines/3d/simulation/walkSpace.js`): where people can walk and stand at the
  four stations, from the same data and placement rules the 3D model is drawn from — benches and
  stalls beside the shelter columns, columns and name-board plinths, lamp posts, coach-board poles,
  camera poles, FOB stairs and piers, verandah columns, end-canopy columns, the fenced platform
  ends; on the ground the buildings, porch / steps / gate pillars / canopy and board posts, roads,
  parking and the track formation. Bench, stall and lamp placement is shared with the 3D model
  (`shelterFurniture`, `lampPosts`, `coachBoardSpots`), so the two cannot drift apart.
- **Platforms**: walking lanes run the whole platform, a body's width behind the yellow line and
  short of the benches (they used to cut through benches and stalls); waiting passengers stand
  under the shelters / verandah behind the yellow line, clear of the furniture, facing the track
  (they used to stand inside benches and between the yellow line and the edge). The dense crowd
  fills only clear places, and a walker's whole to-and-fro must be clear.
- **Past the yellow line**: nobody stands between the yellow line and the edge unless the crowd
  model reports people there; then exactly that many are shown there (matching the *too close to
  the edge* alert).
- **Ways in and out**: arrivals come along the road that serves each gate (down Station Road at
  Odha, the village road and lane at Kherwadi), through the gate, across the forecourt to the
  entrance, through the porch and concourse (or the entry gate / booking window) onto the platform
  lane; leaving is the same way back out to the road, where someone else arrives — no more people
  vanishing on the platform and reappearing at the gate, or walking diagonally through the station
  building. Car-park gates walk in along the car park's edge; a gate far from the entrance joins
  the main gate along the road; the gate on the MDR 42 road at Kasbe Sukene comes in up Platform
  1's end ramp. Far-side entries go from the road on that side to the FOB's end stairs (Devlali,
  Odha) or the south foot crossing (Kherwadi), instead of pacing on the spot.
- **FOB stairs** (Devlali, Odha): the shelter roofs are now gapped over the stairs, as at Nashik
  Road (people on the stairs walked through the roof sheets); coach-position boards are not hung
  inside a stair opening.
- **Foot crossings** (Kherwadi, Kasbe Sukene): a notch is cut into the platform face where the
  crossing meets it — a landing at rail level and a 1 in 6 ramp along the face, fenced on the
  platform side (as the platform-end ramps) — and the crossing is a rail-level deck across the
  tracks. People go down the ramp, across and up the other side single file (they used to walk
  across at platform height in mid-air). Nobody starts across while a train stands at the crossing
  or will reach it within 30 s (worked out from the trains' own runs in the model); people wait up
  on the platform behind the yellow line, or on the ground 3.5 m back from the track. Follow ›
  Inside takes the same way.
- **Entrances**: the concourse walk follows the ramp from the forecourt doorway up to platform
  level (people sank into it); a landing fills the gap between the Kasbe Sukene building and its
  platform; the maroon dado no longer runs across the concourse doorways; where a platform runs
  along a building wall, the window chhajja is raised by the platform height (it hung at head
  height across the platform doorway at Devlali and Kasbe Sukene); walks step round a pole or
  column on their line (the verandah column in front of Devlali's doorway, the camera pole in
  Odha's entry gate). Each walk has its own width at each point (single file on ramps, wide on the
  forecourt).
- Tests: `crowdPlacement.test.js` — lanes and waiting places behind the yellow line and clear,
  walkers clear of obstacles and off the tracks except on a crossing deck, every dense-crowd place
  standable, nobody past the yellow line unless reported, everyone standing on a real floor of the
  3D model (ray-cast), waiting at a crossing while a train is there; Nashik Road's crowd unchanged.

## 2026-12-08 (2) — End-to-end check of all five stations: nobody on roofs, under trains or in the floor

Every person in every station was followed for several minutes of simulated time with the real
train timetable running (every 0.5 s: the floor under their feet ray-cast against the 3D model,
whether it is a roof, a train or a real walking surface, headroom, and how they move). Result: at
all five stations nobody stands or walks on a roof, inside or under a train, below a floor or
through a gap; the few remaining contacts are single-frame brushes at stair feet. Platform edges
follow Indian Railways practice already in the model (coping 1.675 m from track centre, 0.84 m
platform, 1.8 m yellow line, 1 in 6 end ramps; LHB coach 3.24 m wide, about 55 mm gap).

- **Nashik Road**
  - The way from the holding areas down the exit walkway onto Platform 1 now walks beside (not
    through) the CCTV poles at the walkway corners, goes up the slope through an opening in the
    platform-end railing (it used to pass through the railing), and along Platform 1 between the
    post-office / RPF / washroom blocks and FOB-3's stair, clear of the stair-foot CCTV poles.
  - The post office's red letter box is now a flat wall-mounted box (it stood 0.5 m out into the
    walking lane).
  - The end canopy that stood at the escalator foot is removed; coach-position boards are not hung
    inside stair openings; people on FOB-2's deck stay out of the new building; escalator walks keep
    off the handrails.
  - Waiting passengers and the dense crowd stand clear of benches, stalls, columns and poles on the
    platforms and of the CCTV poles in the holding areas and forecourt.
- **Foot crossings** (Kherwadi, Kasbe Sukene): people wait while a train is at the crossing or will
  reach it within 20 s; after a minute or so some give up and go back the way they came. Kasbe
  Sukene's express timing moved so the crossing is not blocked for minutes at a time.
- **Movement**: walkers take corners on a short straight cut (they used to step backwards on the
  inside of a turn), turn round on the spot at a lane end (they used to slide across the lane),
  and ease onto a new walk no faster than a slow walk. Platform walking lanes are at most 1.2 m wide
  so coach-board poles no longer break them into short pieces.

## 2026-12-09 — Devlali and Kherwadi rebuilt from their site surveys

Both stations now follow the CCTV site surveys received on 09-12-2026 (hand sketch + camera list):
the layout in 2D and 3D, the camera plan, the Details tables and the AutoCAD plans. Every bullet,
dome and PTZ camera is one the survey lists; each survey item is a survey line (S01 …) in the plan
and the line check confirms drawn = surveyed. Positions are drawn from the sketch over the existing
OSM / imagery frame and are to be confirmed at site. The 4K analytics cameras stay a planned design.

- **Devlali** (25 survey lines; 105 bullet, 31 dome, 60 PTZ; 32 GI poles, 67 JBs)
  - Four platforms: PF-1 750 m (station building side), PF-2 / 3 island 650 m, PF-4 750 m on a new
    PF-4 line; PTZ at both ends of PF-1, the island and PF-4.
  - Three FOBs: FOB-1 (10 bullet), FOB-2 with lifts to every platform (3 dome, 5 bullet) crossing
    the cleaning yard to the east side, FOB-3 (12 bullet) down into the shed beside the office block.
  - Waiting hall (2 dome) in the heritage building, new ticket centre (2 dome, 1 PTZ), station
    approach road 200 m (2 pole, 4 bullet, 1 PTZ), parking A / B (4 pole, 8 bullet), east side
    parking (2 pole, 2 bullet + 2 PTZ).
  - Holding area beyond Lam Road: 6 blocks × 4 bays, 24 dome, 2 PTZ, 4 bullet at the gates, with a
    covered walkway to the station; it works as a holding area in the crowd simulation.
  - Train holding / cleaning yard beyond PF-4 (2 lines, 650 + 950 m): 5 poles, 10 PTZ.
  - Approaches on poles, 2 PTZ each: PF-4 → Nashik 1000 m (5), PF-1 → Nashik 840 m (5), PF-1 → LTT
    840 m (4), PF-4 → LTT 940 m (5). The plan now spans −1300 … +1500 m.
- **Kherwadi** (16 survey lines; 98 bullet, 14 dome, 36 PTZ; 28 GI poles, 51 JBs)
  - Four platforms: PF-1 550 m on a new PF-1 line, PF-2 / 3 island (550 / 570 m, PTZ both ends),
    PF-4 590 m on a new PF-4 line; 12 bullets each, PF-1 3 more at the entry.
  - Two FOBs (10 bullet each) with stairs to every platform and to the ground on both sides; the
    foot crossings are gone. The entry beside the station building (waiting hall + ticket counter,
    4 dome) opens onto Platform 1 (entrance form now "gateway").
  - Parking PF-1 side (3 bullet + 1 PTZ), PF-4 side (4 bullet + 1 PTZ); holding area beyond the
    village road, 10 dome (position not on the sketch — confirm at site).
  - Approaches: PF-1 → Nashik 450 m (4 pole, 8 bullet + 1 PTZ), PF-4 → Nashik 650 m (6 pole, 12
    bullet + 1 PTZ), PF-1 → Manmad 1500 m (8 pole, 16 PTZ), PF-4 → Manmad 1500 m (7 pole, 14 PTZ).
  - The goods sheds and goods siding (from imagery) are not on the survey and are removed; the
    level crossing stays.
- **LOA variance**: with these surveys the four smaller stations need 34 more bullets and 40 more
  domes than the LOA has left after Nashik Road (Sch-A 1 and 2), and GI poles go past Sch-A 13
  (195 against 161). PTZ and 4K stay inside. The test suite records the shortfall so any change to
  it is noticed.
- Generator: a station spec can carry `survey` (groups of surveyed points, each a survey line); the
  plan area now also takes in areas beyond the outer roads. The Details note and the CAD sheet notes
  say when a station's cameras come from a site survey.
- AutoCAD: `Devlali_CCTV_Plan` and `Kherwadi_CCTV_Plan` (.dxf / .pdf) regenerated, 12 A1 sheets
  each; `cad/data/devlali.json` and `kherwadi.json` re-exported.

## 2026-12-09 (2) — Odha rebuilt from its site survey

Odha now follows its CCTV site survey (sketch + camera list, received 09-12-2026), in the same way as
Devlali and Kherwadi: 2D and 3D layout, camera plan with one survey line per item (13 lines, all
drawn = surveyed), Details tables and the AutoCAD plan.

- **Odha** (88 bullet, 23 dome, 102 PTZ; 56 GI poles, 60 JBs)
  - Platform 1 650 m on the PF-1 line (16 bullet); the PF-2 / PF-3 island 650 m between the Down
    main and a new PF-3 line (24 bullet, 12 on each face), in place of the old Platform 2.
  - FOB-1 at the Manmad end (14 bullet) and FOB-2 beside the station building (14 bullet), each
    with stairs to both platforms and down to the far side; FOB-1 also to the station side.
  - Waiting hall (2 dome); entry & exit at the forecourt (entry 4 bullet + 1 PTZ, exit 4 bullet + 1
    PTZ) and 1 dome inside the entry arch; holding area 200 m behind the station, 20 dome.
  - Approaches every ≈200 m: PF-1 and PF-3 → Manmad 4300 m (22 poles each: 40 PTZ + 4 bullet, the
    bullets on the two poles nearest the station), PF-1 → Nashik 1000 m and PF-3 → Nashik 1050 m
    (5 poles each: 10 PTZ + 2 bullet). The plan now spans −5000 … +1150 m.
  - The PF-3 side entry moved beyond the new PF-3 line; the siding south of the Down main stays.
- **3D**: the opening whole-station view of the generated stations now frames the station itself
  (platforms, buildings, forecourts, parking, holding area) instead of a fixed box, so stations with
  kilometres of approach track open on the platforms.
- **LOA variance** (updated): with three surveyed stations the four smaller stations need 66 more
  bullets, 60 more domes and 63 more PTZ than the LOA has left after Nashik Road; 4K analytics stay
  inside (42 of 43). GI poles: 233 against 161 in Sch-A 13.
- AutoCAD: `Odha_CCTV_Plan` (.dxf / .pdf) regenerated, 23 A1 sheets (key plan 1:10000, 20 detail
  sheets at 1:500, schedules); `cad/data/odha.json` re-exported.

## 2026-12-09 (3) — Kasbe Sukene rebuilt from its site survey; all four stations now surveyed

Kasbe Sukene now follows its CCTV site survey (sketch + camera list, received 09-12-2026), as
Devlali, Odha and Kherwadi do: 2D and 3D layout, camera plan with one survey line per item (15 lines,
all drawn = surveyed), Details tables and the AutoCAD plan.

- **Kasbe Sukene** (111 bullet, 22 dome, 37 PTZ; 33 GI poles, 53 JBs)
  - Platform 1 650 m on the Up main (14 bullet, PTZ at both ends) and, along its station-side
    boundary, 8 bullet plus 1 PTZ + 1 bullet ("PF beside", new region *Beside Platform 1*).
  - The PF-2 / PF-3 island 600 m between the Down main and a new PF-3 line (12 bullet on each face),
    in place of the old Platform 2. The platforms end short of the MDR 42 level crossing.
  - FOB-1 at the Nashik end and FOB-2 at the Manmad end (12 bullet each), stairs to both platforms
    and to the ground on both sides; the foot crossing is gone.
  - Entry & exit at the forecourt (4 bullet + 2 PTZ), parking (4 bullet + 2 PTZ on 2 poles),
    holding area 1 (8 dome) and holding area 2 (14 dome) beyond Station Road (positions to confirm).
  - Approaches every ≈200 m: PF-1 → Nashik 600 m (6 poles, 12 bullet + 1 PTZ), PF-3 → Nashik 800 m
    (8 poles, 16 bullet + 1 PTZ), PF-1 → Manmad 1100 m (6 poles, 12 PTZ + 2 bullet), PF-3 → Manmad
    1450 m (8 poles, 16 PTZ + 2 bullet). The plan now spans −1950 … +1050 m.
  - One 4K analytics camera at the porch, plus the two FOB mid-decks (the planned 4K total for the
    four stations stays at the LOA's 43).
- **Tests**: no station has a foot crossing any more, so the two foot-crossing crowd checks are kept
  but skipped; the LOA test now records the shortfall of all four surveys.
- **LOA variance** (updated, all four surveyed): 129 more bullets, 81 more domes and 92 more PTZ than
  the LOA has left after Nashik Road; 4K analytics 43 of 43. GI poles: 249 against 161 in Sch-A 13.
- AutoCAD: `Kasbe_Sukene_CCTV_Plan` (.dxf / .pdf) regenerated, 12 A1 sheets; `cad/data/kasbe.json`
  re-exported.

## 2026-12-09 (4) — Details: all-stations material breakdown, one-sheet PDF

- New **All Stations** tab in the Details window: every material (the same 17 lines as each
  station's Materials tab) with its quantity at Kasbe Sukene, Kherwadi, Odha, Nasik Road and Devlali
  (line order, Manmad end → Mumbai end; the station open now shaded) and the **Grand total**. Under
  each station: what its numbers rest on (preliminary survey / site survey and date).
- **Export PDF (1 sheet)**: a clean one-page A4 landscape summary — company header, tender line,
  the table with LOA Sch-A item numbers, stations as column heads, grand totals, a *Total cameras*
  line and a short basis note — printed from its own page, so *Save as PDF* gives exactly one sheet.
- **Export CSV**: the same table as a spreadsheet (`All_Stations_CCTV_material_breakdown.csv`).
- How: each station's data is chosen when its modules load, so the other four stations are worked
  out in background workers (`features/details/bom.worker.js`), the same planning model on their own
  plans; the open station comes from its own plan. New `domain/allStations.js` (merge, CSV, basis),
  `features/details/summarySheet.js` (the sheet) and `AllStationsSummary.jsx` (the tab), with tests
  that every column equals that station's own Materials list and the grand totals add up.
- A copy of the sheet as generated today: `reports/All_Stations_Material_Breakdown_09-12-2026.pdf`.

## 2026-12-09 (5) — Details: one caution note, no survey dates

- The Details window, the All Stations tab, its one-sheet PDF and its CSV no longer show survey
  dates or the basis of each station.
- One caution note replaces the station-specific notes, the same on every tab and every print-out:
  *These quantities are as per the site survey and the plan. They may change once execution starts,
  depending on actual site conditions (final pole positions, obstructions, cable routes and the
  railway's approvals). Final quantities will be confirmed by a joint measurement at site.*
- The one-sheet PDF has a single header row (station name and code) and the caution note as its
  footer; the CSV is the table only. `stationBasis` is removed from `domain/allStations.js`.
- `reports/All_Stations_Material_Breakdown_09-12-2026.pdf` regenerated.

## 2026-12-12 — 360° dial on the 3D control pad

- The 3D control pad (bottom left) has a round **360° dial**, like the PTZ joystick on a
  control-room keyboard: drag the knob any way to turn the view all the way round (left / right)
  and look up / down; the further it is pushed, the faster (full push: a full turn in about 4 s);
  letting go brings the knob back and stops the view. It also works in Street View.
- The four turn / tilt buttons are replaced by the dial; Q / E / R / F, right-drag, Turn mode and
  the compass still turn and tilt as before. A **house** button (standard view, Manmad end on the
  left; same as clicking the compass or H) takes the freed place.
- Engine: `Engine.setStick(x, y)` (each -1…1); the dial turns at a steady speed per second, the
  same on fast and slow computers, and stops when the window loses focus, the 3D view closes or
  Follow starts. The tilt limits are unchanged.
- Files: `features/viewer3d/NavControls3D.jsx`, `engines/3d/index.js`,
  `engines/3d/modes/StreetViewMode.js`, `app/app.css`, `docs/USER_GUIDE.md`.

## 2026-12-12 (2) — Outdoor look for the 3D view (Realistic, light theme)

The 3D view no longer floats on a white sheet when **Real** is on by day: the station stands
outdoors. Basic and the dark (night) theme are exactly as before, and Real still switches itself
off on slow graphics cards.

- **Sky, haze and ground** (`visualization/OutdoorEnvironment.js`): three.js `Sky` (turbidity 2.5,
  Rayleigh 1.5, light clouds), sun at 45° in the south-east (late morning at Nashik, so shadows fall
  towards the station-building side the views look from); `FogExp2` haze whose colour is measured
  from the sky's own horizon, so the far ground melts into the sky without a seam; dry ochre earth
  with dry-grass patches (procedural, no download) as a matte ground (roughness 0.92, metalness 0)
  that receives the sun's shadows. The Sky shader is scaled to suit AgX at exposure 1.0 (it is made
  for about 0.5 and otherwise renders almost white).
- **Image-based light from the same sky** (PMREM), with a sunlit-earth lower half: light from below
  is ground bounce, so roof undersides, FOB soffits and shade stay shaded.
- **Cascaded sun shadows** (`visualization/ShadowCascades.js`, three.js `CSM`, 3 cascades to
  2.4 km, 2048 px; 1024 px on slow cards): sharp near the camera, covering the whole yard from the
  air. Every lit material is prepared just before it is first drawn (also people and trains loaded
  later), keeping its own shader changes (weathering); switching off restores the studio sun and
  every material.
- **Light and colour**: sun `#fff4e0`, hemisphere sky `#87ceeb` / ground `#5c5346`, about 3 : 1
  sun to shade; AgX tone mapping at exposure 1.0 (renderer and post-processing); a slightly
  stronger contrast / colour grade outdoors, as AgX is flat.
- **Materials** (`visualization/materialTuning.js`), recognised from their relief sets and
  metal / glass settings, values only (same material objects, so picking and highlighting are
  unchanged; all restored on switch-off): concrete, paving, roads, ballast, plaster metalness 0,
  roughness 0.85–0.95; rails and steel metalness 0.85, roughness 0.3; glass roughness 0.08,
  metalness 0.1, reflection 1.5; painted roof sheets metalness 0.3, roughness 0.42, reflection 1.1,
  blue toned very slightly. (0.55 was tried for the roof sheets: they mirrored the bright sky and
  turned pale cyan under AgX, from the air and at eye level; paint over steel reflects like paint.)
- **Post-processing** (`RealismPipeline.js`): N8AO at metre scale outdoors (radius ≥ 2 m, intensity
  1.6, falloff 1.0, half resolution), SMAA and the high-threshold bloom as before; the plain
  backdrop is skipped so the sky shows.
- HTML pins and labels (FOB-1/2/3, numbered region pins), camera presets, Follow, Street View, the
  360° dial and click picking work as before.
- Tests: `visualization/outdoor.test.js` (sun position, material kinds and exact restore, cascade
  set-up / tear-down keeping each material's own shader hook).
- Files: `engines/3d/index.js`, `engines/3d/builders/SiteBuilder.js` (returns the ground planes),
  `engines/3d/visualization/RealismPipeline.js`, the three new modules above, `docs/USER_GUIDE.md`.
- Note: `package-lock.json` is missing `n8ao` and `postprocessing` (already before this change), so
  `npm ci` stops; `npm install` works and brings the lock file up to date.


## 2026-12-12 (3) — OFC and Cat-6E start hidden

- The footer Layers **OFC** and **Cat-6E** start off (2D and 3D) for a cleaner first look; one
  click shows them, as before. Highlighting OFC or Cat-6E in the legend still switches its layer on
  for as long as it is highlighted. (`store/useAppStore.js`; test in `app/App.test.jsx`; layer
  table in `docs/USER_GUIDE.md`.)

## 2026-12-12 (4) — Classic look only, boards placed as on Indian Railways platforms, covered stairs and escalators

- **Look**: the outdoor look (sky, sun, shine) is removed; the 3D view is always the classic look as
  it was before (white studio background, soft contact shadows, smooth edges; it steps down by
  itself on slow graphics cards). The **Basic / Real** switch is removed from the header; an old
  saved choice is ignored. `index.js`, `RealismPipeline.js` and `SiteBuilder.js` are back to their
  earlier versions; `visualization/OutdoorEnvironment.js`, `ShadowCascades.js`,
  `materialTuning.js` and `outdoor.test.js` are no longer used (delete them).
- **Boards** (`StationDetailBuilder.js`, `SiteBuilder.js`, `CoachGuidanceBuilder.js`):
  - removed the large yellow name boards that floated above the platforms with no support, and
    the extra name boards hung across the walkway every 76 m; station name boards stay on the
    shelter columns, under the eaves on the track side and at the platform ends;
  - removed the large "train + coach composition" boards from the platforms (one was pierced by a
    shelter column); the coach guidance boards along each platform edge show each coach, as on
    Indian Railways platforms;
  - platform display boards hang from the spine girder half-way between a column and the next
    truss, about every 45 m, never at a column and never over a FOB stair or escalator, with the
    platform-number boards beside them.
- **Covered stairs and escalators** (`FobBuilder.js`): every FOB staircase (and the ramps and the
  slope shown as stairs) and every escalator has a roof of the FOB's blue sheets, 3.3 m above the
  nosing line and parallel to it, meeting the deck roof's eaves at the top, overhanging each side,
  on steel posts every ~4.5 m with a cross beam and gutters. Clear height and spacing: ENGINEERING
  REFERENCE REQUIRED – NOT VERIFIED.

## 2026-12-12 (5) — Platform shelters: V butterfly roof

- Platform shelter roofs are the Indian Railways single-column **V butterfly** shelter: straight
  wings from the valley gutter on the column line up to each outer edge (1 in 10), a fascia board
  along each high edge, the zig-zag valance below it, and open ends with a steel end tie (no boxed
  gable). The M shape (peak near each edge, then a short drop) and the gable cladding are gone; the
  valley stays at the same height, so headroom on the platform is unchanged. The gable-end station
  name boards hang from the end tie on two drop rods. Goods sheds keep their own roof.
  (`builders/helpers3d.js` `roofProfile(…, 'v')`, `builders/roofKit.js`, `builders/PlatformBuilder.js`;
  slope: ENGINEERING REFERENCE REQUIRED – NOT VERIFIED.)
- The small platform-end canopies (modelled from a photograph at Nashik Road) are unchanged.

## 2026-12-14 — Simulation crowd fills the platforms round the FOBs, and the halls

- **Nasik Road platforms round the FOBs**: during a crowd simulation the stretches of PF-1, PF-2/3
  and PF-4 round each FOB (lifts, escalators, stairs and the folded-ramp stairs) stood empty,
  30–80 m at a time, while the rest of the platform was packed. The open-stretch fill blocked a wide
  band round every FOB (±9 m round the deck, and each flight's length with 4 m extra each side). It
  now checks each place against the footprints the 3D model actually draws (stairs, escalators,
  lift towers, piers, PF-1 buildings; `OBSTACLE_SPACE`, as the other four stations already did), so
  people stand right up beside the stairs and lifts and under the decks, as on a real platform.
- **Stair and escalator feet kept clear** (all five stations): nobody waits or paces on the 3 m
  landing at the foot of a FOB stair, stair-shown ramp or escalator, so people coming down can
  step off (`walkSpace.stairFeet`, `FOOT_CLEAR_M`; clearance: ENGINEERING REFERENCE REQUIRED – NOT
  VERIFIED).
- **Nasik Road halls**: the glass-walled waiting halls, lobby, booking / reservation hall, 2nd entry
  hall and the main concourse now fill with the "Entrance & halls" crowd instead of standing empty
  (seen in Street View and the Inside walk): 0.8 m off the walls and room partitions, clear of the
  concourse columns, wall benches and camera mounts, with the doorway mouths and a 6 m aisle from
  the entrance to the platform door kept clear.
- Everyone is still drawn as the lifelike passengers (same outfits and walking); only where they
  stand changed. Checked at Nasik Road: every standing passenger is on a floor of the 3D model (none
  inside a stair, lift, bench or wall).
- Tests: `simulation/crowdPlacement.test.js` (no 10 m stretch of a platform empty where there is
  room to stand, stair feet clear, at all five stations; the Nasik Road halls filled and clear of
  walls, partitions and the concourse aisle).
- Files: `engines/3d/simulation/DenseCrowd.js`, `engines/3d/simulation/walkSpace.js`,
  `engines/3d/simulation/crowdPlacement.test.js`, `CHANGELOG.md`.

## 2026-12-14 (2) — FOB roofs: V butterfly, as the platform shelters

- **Deck roofs** (every FOB, all five stations): the gable roof (ridge on the centre line) is now
  the V butterfly of the platform shelters: two wings of the FOB's blue sheet, dark steel-grey
  underneath, falling 1 in 10 from a fascia board along each high outer edge to a valley gutter on
  the bridge centre line (3.75 m above the deck; edges about 4.2 m), the zig-zag valance below each
  fascia, and a steel end tie under the valley at both ends, as at the shelter ends. Carried by V
  lattice trusses every 6 m (top chords along the wings, posts at the edges and under the valley,
  diagonals) with purlins along the bridge.
- The trusses' **flat bottom tie stays at 3.3 m above the deck**, with the side beams and the centre
  services purlin, so the deck cameras, JBs, cable runs and direction signs hang exactly as before.
- **Stair and escalator covers**: the same V cross-section along the flight (valley gutter over the
  middle, fascia along both high edges, a pair of V rafters on a flat cross tie at every post); at
  the top a closing sheet fills the gap up to the higher deck roof edge.
- Roof sheets still turn see-through with the Heat map / Flow layers.
- Slope, heights and member sizes: ENGINEERING REFERENCE REQUIRED – NOT VERIFIED.
- Tests: `builders/fobRoof.test.js` (V shape about 1 in 10 on every deck at all five stations, every
  sheet a closed slab facing outward, roof clear above the 3.3 m tie).
- Files: `engines/3d/builders/FobBuilder.js`, `engines/3d/builders/fobRoof.test.js`, `CHANGELOG.md`.

## 2026-12-14 (3) — Photographed concrete and painted steel on the platforms and FOBs (Poly Haven)

Three CC0 texture sets from Poly Haven, 1k (4.2 MB together), in `public/textures/pbr/`, each with
its colour, normal, roughness and ambient-occlusion maps. Their wear is laid over the station's own
colours (re-coloured in the app, ambient occlusion baked in), so the Indian Railways colours stay
exactly as they were; thin members (truss bars, lattice, rails) are unchanged.

- **Platform floors, station-building floors and FOB decks**: worn concrete
  (`concrete_floor_worn_001`) in the platforms' grey, with the 1 m × 2 m expansion joints; the FOB
  walking surface is now the same concrete instead of a flat pale tint.
- **Platform copings, shelter-column pedestals, FOB-pier pedestals**: weathered cast concrete
  (`concrete_wall_008`).
- **FOB plate girders and round piers**: worn painted steel (`rusty_painted_metal`) as a near-white
  detail map: the same maroon, with light chips and rain streaks running down the steel.
- Textures are tiled to real size per platform and per bridge (concrete ≈ 4 m, cast concrete ≈ 3 m,
  steel ≈ 2 m a repeat); they load before the scene is built, as the other photographed textures.
- `concrete_floor_02` is no longer loaded (its files stay in `public/textures/pbr/`).
- `public/textures/pbr/CREDITS.md` lists the new sets.
- Files: `engines/3d/visualization/MaterialManager.js`, `engines/3d/visualization/Textures.js`,
  `engines/3d/builders/PlatformBuilder.js`, `engines/3d/builders/FobBuilder.js`,
  `public/textures/pbr/CREDITS.md`, `CHANGELOG.md`.

## 2026-12-14 (4) — Field checks: JBs on columns and camera poles, canopies clear of cameras, runs within 90 m

Checked the plan as a CCTV field team and a railway inspector would, at all five stations.

- **Platform JBs hang on a structure already standing there** (`domain/junctionBoxes.js`): a
  shelter column under the roof, or the pole of a camera (one it serves first), whichever keeps its
  Cat-6E shortest, within 12 m of where the grouping put it and never making a camera run longer
  than 90 m; two JBs never share a mount. 92 platform JBs stood on an extra pole of their own in the
  passenger area (a pole the BOM's GI-pole count did not include), e.g. JB-PF23-9 in the middle of
  Nasik Road PF-2/3's Devlali end, now on camera P016's pole. 10 keep their own pole, where nothing
  suitable stands within reach. The fibre tap runs from the nearest point of the JB's OFC route.
  In 3D a fixed JB hangs on the side of its column / pole facing away from the track, on two steel
  straps, with **2.05 m clear under it** (IRWM Jan 2026 para 410(2)(a): ≥ 2000 mm under hanging
  items) and no pole of its own (`NetworkBuilder.js`); the crowd keeps off the JB poles that remain
  (`walkSpace.js`).
- **No two JBs in one place**: pairs that sat on the same route point (a 4K analytics JB and its Full
  HD JB, e.g. Nasik Road JB-HA1-1 / JB-HA1-2, Odha JB-HA1-3 / JB-HA1-6) move apart along their own
  OFC route in 1.5 m steps (no extra fibre tap).
- **Every Cat-6E run within 90 m**: two approach-road groups were over (Devlali P117 → JB-APD-4
  95 m, Kherwadi P068 → JB-APM-6 101 m, past the 100 m Ethernet channel); a group whose farthest
  camera is too far now places its JB along its OFC route where the longest run is shortest (87 m,
  88 m). No JB added.
- **End canopies clear of the CCTV** (`StationIdentityBuilder.js`, `endCanopies`): Nasik Road
  camera P028's pole went through the PF-4 Devlali-end canopy roof, and eight platform-end PTZ poles
  at Devlali and Kasbe Sukene stood 0.1–0.5 m from a canopy roof edge (blocking part of the PTZ's
  view). A canopy (a model placement, not survey) now moves along the platform, inward first, up to
  6 m, to stand 3 m clear of every camera and JB, the shelters, the FOB stairs / escalators / lifts
  and the end ramps; where no such place exists (Kasbe Sukene PF-1, east end, between the FOB-1
  stair landing and PTZ P009) there is no canopy. Surveyed cameras never move.
- **Quantities**: camera, GI-pole, JB, switch, LIU, pigtail and splicing quantities unchanged.
  Cat-6E (Sch-A 25 / 26) changes slightly: Nasik Road 13,990 → 14,000 m, Devlali 6,980 → 6,920 m,
  Odha unchanged, Kherwadi 4,420 → 4,410 m, Kasbe Sukene 4,440 → 4,520 m.
- **CAD plans regenerated** (`cad/data/*.json`, `cad/plans/*.dxf`, `*.pdf`): JB positions, fibre
  taps and splice markers as in the app (DXF audit: 0 errors; JB, tap and joint counts match).
- **Survey mount note, not changed**: 164 surveyed cameras are recorded on a "shelter column",
  "column / wall bracket" or "boundary wall / fence post" where the model has no such structure at
  that spot (the model's shelters are placements, not surveyed), so the 3D model draws them on a
  pole that the BOM does not count. Needs the shelter / wall extents from the survey photos, or a
  decision to count those poles.
- Tests: `domain/fieldChecks.test.js` (JB mounts, one JB per mount, no overlaps, runs ≤ 90 m,
  canopies 3 m clear, 2 m under fixed JBs); `bom.test.js` and `cabling.test.js` updated to 14,000 m.

## 2026-12-14 (5) — Photographed plaster on station buildings; concrete on platform faces, lift rooms, stair slabs

- **Station-building walls**: weathered plaster relief (Poly Haven `plastered_wall_02`, normal and
  roughness, 1k; trowel marks, pores, hairline cracks) with light grime, ≈ 2.25 m a repeat; windows
  and colours unchanged (`Textures.js` facade; `MaterialManager` relief tiling can now differ
  across and up a non-square colour repeat).
- **Platform faces** (the maroon walls down to the track), **lift machine rooms** and **stair waist
  slabs**: weathered cast concrete (`concrete_wall_008`, added earlier today) in their own colours.
- Not used, and why: Poly Haven's gravel sets are fine gravel, brown soil or compacted limestone,
  not the angular grey granite ballast of Indian Railways track, so the drawn ballast stays;
  `metal_plate` (diamond chequer plate) is not used, as the escalator landings are the yellow
  safety comb plates.

## 2026-12-14 (6) — Station-name boards at the platform ends, no buffer stops at Nasik Road, drinking water and stalls, realistic parked vehicles
- **Platform-end name boards.** The small platform-end canopies are gone (there are none at the real
  station). In their place, at both ends of every platform, stands the Indian Railways RCC
  station-name board: a yellow board between two yellow RCC posts with black base bands, the
  station name in black in Marathi on the first line and Hindi and English on the second. Each
  board stands 10 m in from the platform end, across the platform so the name faces along the
  track (towards an arriving train and people walking along the platform), as near the centre line
  as allows: its track-side post behind the yellow line (2.3 m from the edge), its back post off
  the back edge and neither post on the shelter column line. It keeps 2 m clear of cameras, poles
  and junction boxes. People walk under the board between the posts and round the posts. (`builders/StationIdentityBuilder.js`
  `NAME_BOARD`, `endCanopies()`; sizes: ENGINEERING REFERENCE REQUIRED – NOT VERIFIED.)
- **No buffer stops at Nasik Road.** The red buffer stops at the yard / stabling line ends and the
  parcel siding are no longer drawn at Nasik Road, which has none. The other stations keep them.
  (`builders/TrackBuilder.js`.)
- **Drinking-water booths.** Between the shelter columns, two bays on from each stall: a
  white-tiled wall with four push taps over a stainless trough and drain on a granite plinth, a
  stainless water cooler at one end and a blue "पेय जल · DRINKING WATER" board. The taps face the
  walking lane, kept clear of cameras as the benches are, and the crowd walks round the booth
  (`walkSpace` obstacle `'water booth'`, 2.6 m × 1.2 m).
- **Catering and book stalls.** Each stall is now a closed steel kiosk: plinth, cabinet with a red
  fascia band, granite counter with a glass display case, three shelves of goods, side panels,
  roller-shutter box, roof, and a bilingual name board on top. Tea / snacks / cold drinks and
  books / newspapers stalls alternate. Same places and footprint as before.
  (`builders/StationDetailBuilder.js` `shelterFurniture()` now returns `water` too; amenity
  locations are SIMULATED, not survey data.)
- **Parked vehicles.** Cars in glossy lacquered paint that reflects the sky, mostly white and silver
  as in Indian car parks; tinted glass with B and C pillars, window lines, door shut lines and
  handles, grille with a chrome bar, dark wheel-arch liners. Number plates are white on private
  cars and two-wheelers and yellow on autos and goods vehicles. Autos have a fare meter, mirrors
  and a front mudguard; motorcycles and scooters lean on their side stands with mirrors,
  mudguards and a tail lamp. Every vehicle is parked a little off the bay centre and a few degrees
  off square, with a soft contact shadow under it. (`builders/ParkingBuilder.js`; visual only.)
- **PF-1 washrooms (Nasik Road).** Pilgrims released from the holding areas onto PF-1 used to walk
  in single file 0.8 m along the washroom doorways, as if queueing into them. They still pass the
  FOB-3 stair beside the RPF block (the only way past it), but once clear of the stair foot they
  step out to the middle of the platform, 3 m off the washrooms, pass between the name-board pole
  and the CCTV pole, and join the shelter lane. The 1.5 m in front of the washroom block is kept
  clear of the waiting crowd, so nobody stands in the doorways.
  (`simulation/PedestrianSimulation.js` `nashikJourneys()`; `simulation/walkSpace.js`
  obstacle `'doorway apron'`.)

## 2026-12-14 (7) — Trains: LHB rakes as run by Central Railway, with coach positions and route boards
- **Livery.** Passenger coaches are now in the Indian Railways LHB red-grey livery: red body, light
  grey window band edged in black, black-framed tinted windows with a sheen, sliding doors at both
  ends with a door window and grab handles, panel seams, "भारतीय रेल / INDIAN RAILWAYS", the zone
  and coach code (e.g. CR LWACCN 3A). Twice the texture detail of before (2048 × 256 per side).
- **Windows by coach type.** AC 3-tier (B), AC 2-tier (A, fewer wider bays), AC chair car (C),
  second sitting 2S (D), sleeper (S) and general (GS) with louvre shutters and bars, pantry car
  (PC), and the SLRD at each end (Divyangjan compartment windows, two luggage doors, guard's
  window, wheelchair sign). One emergency window on each passenger coach side is marked in red.
  AC coaches carry roof AC units; non-AC coaches carry roof ventilators.
- **Real rakes.** Head-on-generation rakes: an SLRD at both ends, general coaches next to them,
  then the reserved coaches in order. The train at each Nasik Road platform is the one on its
  indication board: PF-1 12110 Panchavati Express (2S and AC chair cars), PF-2 12137 Punjab Mail
  and, in a crowd scenario, PF-4 12141 Patliputra Express (sleepers, AC 3-tier, AC 2-tier, pantry).
  Every coach shows its position code (D1, C2, S3, B1, A1, GS, SLRD, PC) beside both doors and
  the white route board (number, route and name in Hindi and English) at mid-length, both sides.
  Compositions are representative, not the official rake charts. (`builders/TrainBuilder.js`
  `RAKES`, `positionCodes()`, `addDecals()`; `visualization/Textures.js` `coachSide`.)

## 2026-12-14 (8) — No shimmer or flicker when zooming out
- Surfaces lying very close together (lines painted on the platforms, lettering and boards on
  coaches and buildings, roof sheets on purlins) could flicker or shimmer as the 3D view zoomed
  out: with the near clip plane fixed at 0.3 m, the depth buffer could not tell them apart at a few
  hundred metres. The near plane now follows the orbit distance and the camera height (0.3 m up
  close, up to 8 m from far away, always well short of anything in view), so depth precision stays
  fine at every zoom. Street view and follow mode keep the 0.3 m near plane.
  (`engines/3d/index.js` `fitNearPlane()`.)

## 2026-12-14 (9) — Nasik Road front elevation as in Street View
Taken from the user's Street View captures of the forecourt (Jan 2022). Sizes are read from the
photographs: ENGINEERING REFERENCE REQUIRED – NOT VERIFIED.
- **Main entrance block.** A tall flat-roofed block (15 m) in pale mint-white plaster with rain
  staining, a dark plinth band and a coping; two slender fins up its face standing above the
  parapet; the station name "नाशिक रोड NASHIK ROAD" in dark letters standing on the parapet (the
  white rooftop board, the roundel and the Central Railway board are gone); the CR emblem in
  relief under the parapet; a row of tall narrow windows in grey frames; lamp posts at the roof's
  front corners; maroon-framed transom glazing over the doorway.
- **Green vaulted canopy** over the entrance in place of the navy one: a segmental vault, deep
  green fascia lettered नाशिक रोड · नाशिक रोड · NASHIK ROAD in white with a small red IR logo at
  the crown, lighter green soffit with downlights, four slim dark-green columns.
- **Station building wings** in the same mint-white plaster with small dark windows in grey-green
  frames, white sills and an AC unit under every other window. Each wing now has its own window
  spacing (both wings of the main building used to share one texture spread over the whole
  building, which squeezed the windows three-fold).
- **Booking office** with a teal fascia and a small teal pediment carrying a round emblem on its
  roof edge, a white first-floor band and a brown board "तिकीट घर · टिकट घर / BOOKING OFFICE".
- **National flag** on an 18 m steel mast on a plinth in the forecourt, left of the main entrance.
- **New station building**: pale blue painted walls with rows of punched windows (dark glass,
  white sills), white floor bands, a glazed entrance bay under a dark canopy at its Manmad end, a
  grey gable roof along the building and a cross gable facing the forecourt over the entrance
  (the BIM cutaway still removes the road-side walls and the roofs).
- **Telecom lattice tower** (38 m, with antenna panels and a dish) behind the building line,
  between the main building and the new station building.
(`builders/StationIdentityBuilder.js`, `builders/BuildingBuilder.js`, `builders/BimBuilder.js`,
`visualization/Textures.js` `facadeNk`.)

## 2026-12-14 (10) — Nasik Road frontage: L-shaped wings beside the forecourt
- The long centre building stays as it is. At each side of the main forecourt a wing now comes
  forward from the frontage (≈ 6 m), so the front reads as an L on each side, as in Street View:
  - **Left:** the booking office block, in the mint-white plaster with windows to scale, entrance
    doors under a small canopy, and its teal fascia and pediment and the brown
    "तिकीट घर · टिकट घर / BOOKING OFFICE" board now on the wing's front.
  - **Right:** the new station building's entrance block, in its pale blue paint with three floors
    of windows, entrance doors under a dark canopy, a blue "मध्य रेल / CENTRAL RAILWAY" board and a
    front gable (grey sheet roof, gable face with a louvred vent) running back to the main roof.
    The cross gable and entrance canopy previously drawn on the building line are removed.
- The crowd and the forecourt walks keep out of both wings (walk-space obstacles); no camera,
  junction box, gate or walk was in their footprints. Data: `FRONT_WINGS` in
  `data/stations/nashik/structures.js` (depth from the photographs: ENGINEERING REFERENCE
  REQUIRED – NOT VERIFIED).

## 2026-12-14 (11) — Personal space in the crowd, a smooth outside fly-through, goods platform clear of the line
- **Nobody walks through anybody.** Walking passengers and the waiting / pacing crowd now keep
  their personal space, as people do (`simulation/PersonalSpace.js`, used by
  `CrowdSimulation.js` and `DenseCrowd.js` for the lifelike figures):
  - catching up someone slower going the same way, a walker slows to their pace and follows, or
    steps out round them where there is room;
  - two people meeting head-on each step to their own left (keep left) and pass shoulder to
    shoulder;
  - reaching someone standing in the way, a walker steps round them, or stops and waits for a gap;
    the person standing shifts a little aside;
  - bodies closer than shoulder to shoulder (0.62 m) are eased apart.
  Sidesteps are at most a slow step's speed, stay on the floor the person is on, never step into
  furniture, poles or past the yellow line, are small on stairs and the FOB deck, and ease back to
  the person's own line once clear. A pacing person held up resumes from where they stopped (their
  steps stay matched to the ground). Measured in a heavy Kumbh crowd (≈ 12,800 people in view on
  PF-1): pairs of bodies overlapping (closer than 0.4 m) fell from ≈ 1,310 per frame to ≈ 100.
- **Outside fly-through without blinking.** The outside follow no longer fades to a title card
  between parts: it glides on to the next part, arcing up over the roofs on a long hop. (The
  inside walk keeps its fade between distant parts, so it never walks through walls.) The depth
  precision now follows the camera height during the fly-through too, so surfaces lying close
  together no longer flicker from the air. (`modes/FollowMode.js`, `engines/3d/index.js`.)
- **Goods platform clear of the line.** The Yard 1 goods platform at Nasik Road ran over the
  Yard 2 goods line where it curves across x 480–495; the platform now starts at x 500 with its
  shed. A new field check confirms that no track runs under or into any passenger or goods
  platform at any of the five stations (`domain/fieldChecks.test.js`). The CAD drawing of Nasik
  Road is regenerated.

## 2026-12-14 (12) — Personal space taken out again
- At the station team's request the crowd walks as it did before entry (11): the personal-space
  behaviour (`simulation/PersonalSpace.js`) is removed and `CrowdSimulation.js` / `DenseCrowd.js`
  are back to their earlier versions. The smooth outside fly-through, its flicker fix and the
  goods platform fix from entry (11) stay.

## 2026-12-17 — People on the foot over bridges move as at a real station
Checked at all five stations against how passengers really use an Indian Railways FOB. Before,
the crowd joined each stair only to the next one along the bridge, so people went up a platform's
escalator and straight back down its stairs, nobody crossed from PF-1 to PF-4 in one go, nobody
came from the booking hall or the new station building, escalators were ridden both ways
(half the time against the treads), riders walked on them, lifts stood empty, people going each
way walked through each other, and in the simulation crowd deck walkers vanished at the end of
the deck and reappeared at the other end. Now (`simulation/fobTrips.js`, shared by both crowds):
- **Whole journeys, never up-and-back.** Every walk over a bridge goes up from one place — a
  platform, an exit stair, the slope to the PF-4 back road, or a building at deck level (Nasik Road
  FOB-1 booking hall, FOB-2 new station building) — across, and down to a **different** place:
  in to the platforms, out to the exits, platform to platform, and a few crossing the line on foot
  between exits on opposite sides. Nobody goes up and comes back down to the same platform.
- **Escalators one way, people standing.** FOB escalators run up (platform → bridge), as Indian
  Railways runs them; people going down take the stairs. Riders stand on the treads and are
  carried at tread speed (0.5 m/s), in the middle of the escalator.
- **Lifts used.** A few people (about 5 %) take the lift: they wait at the door (8–30 s), step in,
  are out of sight in the car, and step out at the other level.
- **Keep left.** On the decks and stairs everyone keeps to the left, so the two directions pass
  each other ("Keep Left", as signed on IR FOBs).
- **Onto and off the bridges.** People walking along a platform turn off to a bridge (about a
  third as they pass; at a lane's end by the stairs, most go up), choosing escalator, stairs or
  lift. Walks to stair feet and lift doors go round the CCTV poles, board posts and columns
  standing there. Coming down, people walk on to the platform lane. People leaving by a building
  door or an exit stair go out of the scene and someone else arrives.
- **Simulation crowd.** The dense deck walkers now follow the same journeys (up the stairs, across
  keeping left, down the other side; standing on escalators, waiting at lifts) instead of
  appearing and vanishing on the deck. A few stand by the parapets, out of the way.
- **Closed bridges are empty.** The "One foot over bridge closed" event now names the bridge
  (the one with the fewest ways on and off: Nasik Road FOB-2) and nobody is on it in 3D; a
  broken-down or blocked deck, stair, escalator or lift (Incidents) is empty too, and people use
  the other ways or turn back (`crowdScenario.closedWays`, `MAINTENANCE_FOB`).
- Tests: `simulation/fobJourneys.test.js` checks every station (no up-and-back journeys,
  escalators only with the treads, stair feet where the 3D stairs are, every way up reachable,
  ≥ 99.8 % keeping left, nobody turning round on a deck, escalator riders carried up at tread
  speed, lift users waiting and hidden in the car, closed bridges empty). The usual figures,
  lanes, platforms and everything else are unchanged. Mix of ways up / down and of journeys:
  ENGINEERING REFERENCE REQUIRED – NOT VERIFIED.

## 2026-12-17 (2) — Sky and open land round the stations (light theme)

As in the station team's reference tour (`NashikRoad_Outside_Tour.mp4`): by day the 3D view no
longer floats on a white sheet — every station stands on open land under a real sky. The night
(dark) theme is exactly as before. Lighting, materials, buildings and everything on the stations are
unchanged.
- **Real sky** (`visualization/SkyManager.js`): the photographed Poly Haven sky already used for the
  light (`kloofendal_48d_partly_cloudy_puresky`, CC0) is now also the background: blue sky with
  real clouds, turned so the photo's sun stands at the scene sun's compass bearing (found from the
  photo's brightest point), so shadows fall the right way under it. Until the photo has loaded the
  drawn sky stands in.
- **Haze where land meets sky**: the far ground fades (from 2.2 km, fully by 8.2 km, inside the
  camera's 9 km reach) into the photo's own horizon colour, so no ground edge or seam shows.
- **Open land** (`visualization/Terrain.js`, used by `builders/SiteBuilder.js`): dry ochre earth with
  irregular patches of green grass out to the horizon. Photographed ground from Poly Haven (CC0)
  once its files are in `public/textures/pbr/brown_mud_dry/` and `leafy_grass/` (`diff.jpg`,
  `nor.jpg`, `rough.jpg`, 1K — see `CREDITS.md`); until then built-in soil and grass textures draw
  the same land. No visible repeats (soil at three scales, grass from large noise, a gentle
  large-scale light / dark variation; relief fades with distance). The land is lit and takes the
  sun's shadows itself (the soft shadow sheet stays for the night ground).
- Post-processing (`RealismPipeline.js`) keeps a plain backdrop only at night, so the sky shows by day.
- Tests: `visualization/sky.test.js` (the photo's sun turned to the scene sun's bearing; haze
  colour from the photo's horizon).

## 2026-12-17 (3) — Nasik Road: Railways Plan / SNR Internal Survey Plan switch

- **Header switch in 2D (Nasik Road)**: *Railways Plan* (the plan issued by the railway officials,
  the default) or *SNR Internal Survey Plan* (the plan drawn from SNR's own site survey). The survey
  plan shows a card with its AutoCAD drawing — `cad/plans/Nashik_Road_CCTV_Plan.pdf` (opens) and
  `.dxf` (downloads), served straight from `cad/plans`. The choice is kept for the browser session;
  3D and the other stations are unchanged. Phones: the header takes two rows, as in 3D.

## 2026-12-17 (4) — Nasik Road to the department's camera particulars; the other stations to the LOA

**Nasik Road** follows the department's *Location Wise Camera Particulars* (17-12-2026) line for line
(`data/stations/nashik/points.js`, `survey.js`): 197 bullet + 30 PTZ + 18 dome + 24 4K = 269, every
line of the sheet drawn at its place (lines S01–S29, F01–F03 in the sheet's order; "PF No.1 –
covering passage 12" is on the sheet twice and both are on PF-1). On top, 44 **SNR additional**
cameras (lines A01–A11, dashed ring on the plan) at places the sheet leaves uncovered: **313** in all,
the agreed maximum. Both 2D plans, the 3D model, junction boxes, cabling and every quantity follow
(98 JBs, 63 GI poles, Cat-6E 9,860 m, OFC 8,190 m with a short spur OF-21 to the PF-1 CSMT-end
IOW / PWI / office / GS area, so every Cat-6E run stays ≤ 90 m).
- **Details → Camera Particulars** (new first tab at Nasik Road): the sheet line by line with the
  cameras drawn for each and a check, the department summary, the SNR additional lines and the
  station total against 313. Clicking a camera shows its line of the sheet.
- A pole can carry cameras of two lines of the sheet (`typeLine`: e.g. a yard pole's PTZ and bullets).

**Devlali, Odha, Kherwadi, Kasbe Sukene** share exactly what the LOA (Sch-A, all five stations)
leaves after Nasik Road — 327 bullet, 14 dome, 143 PTZ, 64 4K — in proportion to their surveyed plans:
Devlali 85 / 5 / 36 / 24 = 150, Odha 72 / 4 / 62 / 15 = 153, Kherwadi 80 / 2 / 22 / 18 = 122, Kasbe
Sukene 90 / 3 / 23 / 7 = 123. The five together are **550 bullet / 46 dome / 177 PTZ / 88 4K**,
exactly the LOA, on **156 GI poles** (LOA 161). Each site-survey line keeps the survey's figure; a
line drawn with fewer cameras says so (`reason`: drawn as per the LOA quantities). Domes come mostly
off the holding areas, PTZ and poles off the long track approaches, extra bullets off FOB decks and
approach poles; new 4K cameras at the other entries / exits and FOB stairs.
- **Details → All Stations**: an *LOA qty* column (Sch-A, all five stations) with a check on every
  row (cameras exactly, the rest within the LOA); also in the CSV and the one-sheet PDF.
- AutoCAD plans of all five stations regenerated (`cad/plans`, `cad/README.md`).
- Tests: the department sheet word for word and camera for camera; 313 maximum; LOA exact across
  the five stations with every Sch-A item within the LOA; each station's share and survey record.
  FOB crowd check: a walker handed over at a building door (a jump of more than 0.5 m in one 0.1 s
  step) is no longer counted as turning round.

## 2026-12-18 — Every material as per the LOA

All five stations together now come to the LOA Schedule A quantity of every material, exactly.
- **Drawn on the plans**: cameras (550 / 46 / 177 / 88), face-recognition licences (88) and servers —
  now one for every 4 face-recognition cameras, **23** — and GI poles, **161**: 5 more poles where a
  camera stood on no frame (Nasik Road: the ORH front and approach and the holding-area parking entry
  4K; Devlali and Kherwadi: the open parking entry 4K).
- **Network items** (JB racks 793, PoE switches 849, LIU 754, pigtails / splices 9,048, Cat-6E
  58,200 m, conduit 46,560 m, OFC 76,400 m, HDPE 74,400 m): each station's materials list is what its
  plan draws plus its **reserve** share of the LOA quantity not drawn (`domain/loaReserve.js`; shared
  in proportion to what each station draws, cable in whole 10 m, pigtails / splices 12 per LIU). The
  drawings, the region-wise table and the Railways Plan show what is drawn.
- **Details → Materials**: each network row shows *drawn + reserve*. **Details → All Stations**: the
  LOA qty and Difference columns are gone — the grand total carries a ✓ where it equals the LOA, with
  a one-line note under the table (also in the CSV and the one-sheet PDF).
- AutoCAD plans regenerated (poles). Tests: every material's five-station total equals the LOA; the
  reserve table is what the current plans give (worked out again in the test).

## 2026-12-18 (2) — Nasik Road: the built-up town round the station (3D)

Nasik Road no longer stands in open fields: an organised, built-up town on both sides of the railway
(`data/stations/nashik/city.js`, drawn by `builders/CityBuilder.js`, its own `city` layer).
- **Layout**: shops and commercial buildings (2–4 storeys) facing Station Road, residential
  colonies (2–6 storeys, a few taller) behind them on a regular street grid — service lanes,
  avenues and cross streets every ~130 m — lower housing (1–4 storeys) on the PF-4 (Jail Road) side,
  a small park in every seventh block. The two level-crossing roads carry on as town streets and
  Station Road carries on past the station. The open forecourt facing the main entrance is kept
  clear, and nothing comes onto railway land, the station areas or their roads (tested).
  Representative: OpenStreetMap could not be reached from the build environment, so the blocks
  follow the station's own axis and roads, not surveyed footprints.
- **Look** (Poly Haven, CC0, already in `public/textures/pbr`): weathered-concrete stains and
  ambient occlusion, plaster and rough-plaster relief, asphalt relief, all sampled by world position
  so every building carries them at true scale. Each building has its own façade — framed windows
  with sills and chajjas in its own rhythm, blank party walls at the sides, rolling shutters and
  coloured signboards on the shop rows — balconies with solid parapets, roof parapets, stair
  head-rooms (mumty) and black water tanks, footpaths with kerbs, dashed centre lines, street trees
  and park trees in clusters. At night some windows are lit.
- All instanced: some 1,850 buildings in a few draw calls.
- Tests: `data/stations/nashik/city.test.js`.

## 2026-12-18 (3) — Sky in view by default (3D)
- The opening whole-station view is now a low three-quarter view (10°–12° below level): the
  photographed daylight sky with its clouds shows across the top of the screen, the station and
  the town below it. `CameraManager.flyToRegion` overview search.
- Outside fly-through (Follow → Outside): the aerial camera looks down no steeper than 11°, so the
  sky stays in view for the whole tour (`FollowMode` `SKY_PITCH`). The inside walk is unchanged.
- Orbit tilt limit raised from 64° to 84° so the view can be tilted up towards the sky anywhere.

## 2026-12-18 (4) — Trains stay on the track (3D)
- Moving trains now run only on the modelled track: a train comes in at one track end and goes out
  at the other, each vehicle cut off exactly at the end of the rails (shadows too), and the train
  is taken out of the scene once its last vehicle is past the end. Nothing runs on into the open
  land any more. `TrainBuilder` (track-end clipping on the moving trains' own materials).
- Passenger trains run in from the track end at line speed before braking to the platform, and
  after pulling out keep going until the last coach has passed the far end; the freight comes round
  again about 45 s after it has gone.
- `SectionManager` keeps per-material clipping on (the section cut is unchanged).

## 2026-12-18 (5) — Materials checked line by line against the LOA and the BOQ
- The BOQ working sheet (BUSAAWAL_MAIN_SHEET_WORKING_26102026_F.xlsx) has the same quantities as
  the LOA (02-11-2026) for all 45 Schedule A items and all 103 Schedule B items.
- Materials list and All Stations: four LOA items added, each five-station total equal to the LOA:
  Sch-A 5 Video Management & Recording licence and Sch-A 8 AI Video Analytics licence (one per Full
  HD camera: 773 = 550 + 46 + 177), Sch-A 6 AI Video Analytics server hardware and Sch-A 7 its
  installation (the LOA's 25, shared by each station's Full HD cameras: Kasbe Sukene 4, Kherwadi 3,
  Odha 5, Nasik Road 9, Devlali 4; `AI_SERVERS`, checked against the plans by a test).
- Face Recognition server hardware is LOA Sch-A 33 = 23 (each server for a minimum of 8 cameras);
  its wording no longer says "one for every 4 cameras". The 25 in the BOQ/LOA is Sch-A 6, the AI
  Video Analytics server, now its own row.
- New "LOA Sch-A" column on the Materials and All Stations tabs, so every row matches the BOQ.
- LOA reference list now has all 45 Schedule A items (36, 37, 38, 42, 44 added); the Nasik Road
  VMS / AI licence allocation (289) fixed (it read an undefined total).
- Tests: `aiServers.test.js`; `loaSchedule.test.js` checks all 45 items against the LOA.

## 2026-12-18 (6) — End-to-end check of every quantity shown
- Checked in the browser, all five stations: Materials = All Stations column for every row; the
  Region-wise totals = what the Materials tab says is drawn; Camera List rows = cameras; OFC tab
  total = drawn OFC; every All Stations total = the LOA (21 rows, all ✓); the one-sheet PDF fits on
  one page; Details → Print / PDF carries the new rows and the Sch-A column.
- Railway-plan PDF export: its note now says its quantities are what the plan draws, as in Details →
  Region-wise Quantities (the Materials tab adds the LOA reserve to the network items); it named a
  "Bill of materials" tab that no longer exists.
- Wording: LOA reference basis for JBs; survey report note on which servers / licences the
  analytics run on (FR: Sch-A 33 + 32; Full HD AI analytics: Sch-A 6 + 8).

## 2026-12-18 (7) — One total everywhere, as per the LOA and the BOQ
- Every place that shows the station's quantities now shows one total, equal to the LOA Schedule A
  / BOQ quantity (the same as Details → Materials), with no "drawn" / "reserve" split:
  - Details → Materials: one quantity per row; the Region-wise table's Total row; the highlight
    chips on the 2D plan (Junction boxes, Cat-6E, OFC).
  - Railway-plan PDF export (2D Railways Plan → download): the overview summary tiles (e.g. Nasik
    Road: 281 junction boxes, 22,980 m Cat-6E, 13,110 m OFC) and the breakdown page's
    "Total, whole station" row; its tooltip now says 6 pages (it said 3).
  - All Stations notes and the one-sheet PDF: "✓ = equal to the LOA Schedule A quantity and the BOQ".
- Exported PDF: "2100 m²" printed as "2100 m " (the font has no ²); now "2100 sq m".
- Material names: "AI Video Analytics server hardware", "Face Recognition server hardware (each
  server for minimum 8 cameras)".

## 2026-12-19 — Railways Plan at Devlali, Odha and Kasbe Sukene
- The 2D plan of Devlali, Odha and Kasbe Sukene now has the same two plans as Nasik Road, chosen in
  the header: **Railways Plan** (default) — the railway's own line diagram as issued, with the
  station's CCTV layout on it (cameras, GI poles, JBs, Cat-6E, OFC, OFC joints) — and **SNR Internal
  Survey Plan** — the plan from SNR's site survey, with its drawing (PDF / DXF) linked. Kherwadi keeps
  its survey plan until the railway sends its line diagram.
- The drawings are in the codebase: `public/plans/railway/<Station>_Line_Diagram.pdf` (as received,
  byte for byte the same as sent again on 19-12-2026) and the on-screen copies
  `<Station>_Line_Diagram.svg` (sheet frame left out; `scripts/railplan/make_svg.py`).
- Placement on each drawing (`src/data/stations/<station>/railPlan.js`, shared
  `railPlanKit.js`): by what each item belongs to — platform, FOB, station building, holding area,
  station end — between reference points read off the drawing, as for Nasik Road. Every platform's
  cameras land on that platform as drawn, the holding areas' cameras inside the holding areas as
  drawn; approach poles kept clear of the drawings' end labels.
- Same tools as Nasik Road: whole plan / CSMT end / Station centre / BSL end, zoom, full colour,
  the railway's PDF, and Export plan (6-page PDF with the station's own name, the railway's legend
  of proposed structures, summary and region-by-region breakdown; legend box sized to the legend).
- Shared code: the overlay takes each station's region names / tags / caution; the export and the
  plan view name the station on screen and in the PDF. Nasik Road is unchanged.
- Tests: `src/data/stations/railPlans.test.js` (19).

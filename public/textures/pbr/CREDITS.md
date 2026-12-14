# Photographed textures and sky light

All CC0 (public domain) from Poly Haven — https://polyhaven.com — downloaded at 1k (textures) / 2k (HDRI).

| Folder / file | Poly Haven asset | Used for |
| --- | --- | --- |
| `concrete_floor_02/` (nor, rough) | concrete_floor_02 | Earlier relief on platform and floor concrete (no longer loaded; kept for reference) |
| `concrete_floor_worn_001/` (diff, nor, rough, ao) | concrete_floor_worn_001 | Platform, FOB-deck and building-floor concrete (re-toned to the platforms' grey, joints drawn on) |
| `concrete_wall_008/` (diff, nor, rough, ao) | concrete_wall_008 | Weathered cast concrete: platform copings and faces, shelter-column and FOB-pier pedestals, lift machine rooms, stair waist slabs |
| `rusty_painted_metal/` (diff, nor, rough, ao) | rusty_painted_metal | Worn painted steel: FOB plate girders and round piers (a near-white detail map, so the maroon stays exact) |
| `plastered_wall_02/` (nor, rough) | plastered_wall_02 | Relief on the station-building plaster facades |
| `asphalt_02/` (nor, rough) | asphalt_02 | Surface relief on roads and parking |
| `gravel_floor_02/` (diff, nor, rough) | gravel_floor_02 | Railway-yard gravel |
| `corrugated_iron_02/` (nor, rough) | corrugated_iron_02 | Relief on galvanised corrugated sheets |
| `box_profile_metal_sheet/` (nor, rough) | box_profile_metal_sheet | Relief on the blue trapezoidal platform / FOB roof sheets |
| `white_plaster_rough_02/` (nor, rough) | white_plaster_rough_02 | Relief on the flat RCC roofs of station buildings |
| `interlocking_concrete_pavers/` (diff, nor, rough) | interlocking_concrete_pavers | Forecourt and pavement paving (colour re-toned to clean grey in the app) |
| `../../hdri/kloofendal_48d_partly_cloudy_puresky_2k.hdr` | kloofendal_48d_partly_cloudy_puresky | Daylight image-based light (not drawn as background) |

Only relief maps are kept for asphalt and corrugated iron: the station keeps its own
clean drawn colours for those surfaces (and for the blue roof sheets and roof slabs).

The photographed colour maps of the concrete and painted-steel sets are re-coloured in the app
(`Textures.js`, `photo()`): their light and dark (wear, stains, streaks) and ambient occlusion are
kept, the colour is the station's own (platform grey, Indian Railways maroon).

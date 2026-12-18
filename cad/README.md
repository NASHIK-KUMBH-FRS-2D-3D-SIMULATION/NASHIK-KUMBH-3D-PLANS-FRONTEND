# CCTV AutoCAD plans: five stations

One plan per station in `plans/`, each as:

- **`<Station>_CCTV_Plan.dxf`**: AutoCAD drawing (DXF 2018, units = metres). Opens in AutoCAD, BricsCAD, LibreCAD and QCAD. To get `.dwg`, convert it with ODA File Converter (Output version: 2018 DWG).
- **`<Station>_CCTV_Plan.pdf`**: the same sheets, A1, ready to print or view.

| Station | Sheets | Cameras (B / D / PTZ / 4K) | GI poles | JBs |
|---|---|---|---|---|
| Nasik Road (department particulars 17-12-2026 + SNR additional) | 10 | 223 / 32 / 34 / 24 = 313 | 66 | 98 |
| Devlali (site survey 09-12-2026, within the LOA) | 12 | 85 / 5 / 36 / 24 = 150 | 22 | 54 |
| Odha (site survey 09-12-2026, within the LOA) | 23 | 72 / 4 / 62 / 15 = 153 | 36 | 42 |
| Kherwadi (site survey 09-12-2026, within the LOA) | 12 | 80 / 2 / 22 / 18 = 122 | 17 | 42 |
| Kasbe Sukene (site survey 09-12-2026, within the LOA) | 12 | 90 / 3 / 23 / 7 = 123 | 20 | 41 |
| **All five = LOA Sch-A 1 / 2 / 3 / 31** | | **550 / 46 / 177 / 88 = 861** | **161 = LOA Sch-A 13** | 277 drawn |

## What is in each drawing

- **Model space** (1 unit = 1 m). X is the chainage from the station building and Y is across the tracks. It holds the whole station: tracks (BG 1676 mm, two rails and a centre line), platforms with the yellow line, FOBs, stairs, lifts, escalators and ramps, buildings, roads, holding areas, level crossings and the control room.
  - The CCTV and network items, each on its own layer: bullet, dome, PTZ and 4K analytics cameras (with view direction), GI poles, junction boxes, Cat-6E drops, OFC routes (surveyed solid, estimated dashed), OFC taps, and branch / straight-through joints and fusion splices.
  - Dimensions in metres: platform lengths and widths, track centre spacing, and track centre to platform edge.
  - A chainage scale, point IDs and JB IDs.
  - The title / legend / quantities panel, below the plan.
- **Paper space layouts (A1)**:
  - `01 Key plan`: the whole station, with the sheet areas marked.
  - `0x Layout n`: 1:500 sheets along the station.
  - `Schedules`: every camera point (ID, X/Y, zone, location, mount, cameras, JB, OFC) and every junction box.
  - Every sheet has the legend, the station quantities, notes and a title block.

LibreCAD shows the model space only. AutoCAD, BricsCAD and QCAD also show the A1 layouts as tabs.

## Layers

| Layer | Contents |
|---|---|
| `CCTV-BULLET` | Bullet cameras |
| `CCTV-DOME` | Dome cameras |
| `CCTV-PTZ` | PTZ cameras |
| `CCTV-4K` | 4K analytics cameras |
| `CCTV-POLE` | GI poles |
| `CCTV-MOUNT` | Mount points |
| `CCTV-ID` | Camera point IDs |
| `NET-JB` | Junction boxes |
| `NET-JB-ID` | Junction box IDs |
| `NET-CAT6` | Cat-6E drops |
| `NET-OFC` | OFC routes, surveyed |
| `NET-OFC-EST` | OFC routes, estimated |
| `NET-OFC-TAP` | OFC taps into JBs |
| `NET-OFC-JOINT` | OFC joints and splices |
| `NET-OFC-ID` | OFC labels |
| `R-TRACK-CL` | Track centre lines |
| `R-RAIL` | Rails |
| `R-PLAT` | Platforms |
| `R-YELLOW` | Yellow safety line |
| `R-FOB` | FOBs, stairs, lifts, escalators, ramps |
| `R-LC` | Level crossings |
| `R-CROSSING` | Foot crossings |
| `A-BLDG` | Buildings |
| `A-ROAD` | Roads |
| `A-AREA` | Areas (forecourts, parking, holding areas) |
| `A-WALK` | Walkways |
| `E-CR` | CCTV control room |
| `DIM` | Dimensions |
| `C-CHAINAGE` | Chainage scale |
| `G-*` | Sheet frames, title blocks, key plan |

Switch a layer off to see, for example, only the OFC network.

## Regenerating after the plan changes

```bash
node scripts/cad/export-cad-data.mjs all      # station data from the app -> cad/data/*.json
pip install ezdxf pymupdf                     # once
python3 scripts/cad/make_cad.py               # -> cad/plans/*.dxf and *.pdf
```

The quantities come from the same planning model as the app, and the camera / JB / joint counts in each DXF match it exactly. At Devlali, Odha, Kherwadi and Kasbe Sukene every bullet, dome and PTZ camera is one the site survey of 09-12-2026 lists, and the layout follows the survey sketch (note 10 on each sheet); the 4K analytics cameras are planned. Positions are planning positions and should be confirmed by a joint site survey. At Nasik Road the cross-track offsets follow the surveyed station frame, so track-to-platform-edge distances there are not dimensioned. At the other four stations the platform edge is 1.676 m from track centre (IRSOD coping, nominally 1.675 m).

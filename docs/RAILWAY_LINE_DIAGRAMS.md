# Railway line diagrams (official)

The station line diagrams issued by the railway officials, kept exactly as received (byte for byte,
not edited). They are the base for the portal's 2D plans.

| Station | File | Status in the portal |
|---|---|---|
| Nasik Road | `public/plans/railway/Nasik_Road_Line_Diagram.pdf` | Railways Plan = this drawing with the CCTV layout on it (17-12-2026) |
| Devlali | `public/plans/railway/Devlali_Line_Diagram.pdf` | Railways Plan = this drawing with the CCTV layout on it (19-12-2026) |
| Odha | `public/plans/railway/Odha_Line_Diagram.pdf` | Railways Plan = this drawing with the CCTV layout on it (19-12-2026) |
| Kasbe Sukene | `public/plans/railway/Kasbe_Sukene_Line_Diagram.pdf` | Railways Plan = this drawing with the CCTV layout on it (19-12-2026) |
| Kherwadi | — | Not yet provided by the railway: the 2D plan stays the SNR survey plan |

At each station with a railway drawing, the 2D header has the switch **Railways Plan** (default) /
**SNR Internal Survey Plan** (the plan drawn from SNR's own site survey, with its AutoCAD drawing
`cad/plans/<Station>_CCTV_Plan.dxf / .pdf`). The drawings received again on 19-12-2026 for Devlali,
Odha and Kasbe Sukene are byte for byte the same as those stored on 17-12-2026.

Received 17-12-2026. Each is one A3 landscape sheet (1191 × 842 pt). SHA-256 of the files as received:

```
26e081835f1925d26a4ee05907dc8df1489861477ebaf68afbb093d4cff4edea  Nasik_Road_Line_Diagram.pdf
0ad2476d3a06e356f7742f5b054cb6b44a2d61ee7335a0d1bfea2ac95419358a  Devlali_Line_Diagram.pdf
16633ae3a19d20e7527e58535f8887e42cc82bab3cac6dd9393df280e7438ed0  Odha_Line_Diagram.pdf
213f5933a3549087eebc421b1984bea38f4bc812dfb455c9b3ea6216216acdf9  Kasbe_Sukene_Line_Diagram.pdf
```

`<Station>_Line_Diagram.svg` is the same page converted to SVG for display in the browser
(PyMuPDF `get_svg_image(text_as_path=True)`), with only the sheet frame lines left out (for Nasik
Road also the outer border and the "Nashik Railway Station" heading box), so the plan fills the
screen edge to edge. Every line, symbol and word of the drawing itself is kept. The PDF export
embeds the original PDF page. Devlali, Odha and Kasbe Sukene's copies are made by
`python3 scripts/railplan/make_svg.py`.

## How the CCTV layout is placed on the railway drawing

The same method is used at every station: Nasik Road in `src/data/stations/nashik/railPlan.js`,
Devlali, Odha and Kasbe Sukene in `src/data/stations/<station>/railPlan.js` on the shared
`src/data/stations/railPlanKit.js` (reference points, holding areas and FOB matches listed in each
file; checked by `src/data/stations/railPlans.test.js`).

- **Devlali**: station building (C.L. KMS 181-41); FOBs matched by place: plan FOB-1 = drawing FOB
  at CH(+)36.00 m, FOB-2 = the existing FOB beside the station building, FOB-3 = drawing FOB at
  CH(−)195.00 m; PF 1 (576.05 m), PF 2 & 3 (583.70 m), proposed PF 4 (555 m) ends as drawn; holding
  areas 1 and 2 (2100 m² each) as drawn.
- **Odha**: station building (C.L. KM 198.649); plan FOB-2 (by the station) = drawing FOB 1 at
  CH(+)136.00 m, plan FOB-1 = drawing FOB 2 at CH(+)487.00 m; DN H.L. PF / proposed PF 1 and
  UP H.L. PF / proposed PF 2 – 3 ends as drawn; holding areas 1 and 2 (1100 m² each) as drawn.
- **Kasbe Sukene**: station building (C.L. KMS 212.410); plan FOB-2 = drawing FOB 2 at CH(+)115.00 m;
  DN H.L. PF No. 1 (with the proposed extension to 555 m) and UP L.L. PF / proposed PF 2 – 3 ends as
  drawn; holding areas 1 and 2 (700 m² each) as drawn. The drawing's FOB 1 at CH(−)256.60 m stands
  beyond the drawn platforms; the plan's FOB-1 (on Platform 1, from the site survey) stays on the
  platform.

The line diagram is a schematic: it is **not to scale** (for example, the station CL to the FOB at
CH(−)201 m is drawn shorter than the CL to the FOB at CH(+)113.6 m). The CCTV plan (cameras, poles,
junction boxes, cables) is kept in true chainage in `src/data/stations/nashik/`. It is placed on the
drawing by matching what each item belongs to: the same platform, FOB, building, area and station
end, between fixed reference points read off the drawing (`src/data/stations/nashik/railPlan.js`):

- station building CL, KM 187.080 (chainage 0)
- the FOB centre lines: FOB 1, 12 m wide, CH(−)201.00 m; the existing FOB beside the station
  building; FOB 2, 6 m wide, CH(+)113.60 m; the existing FOB at CH(+)232.00 m (to be dismantled)
- the ends of PF 1, PF 2 / 3 and PF 4 as drawn, LC 88 (CSMT end) and LC 90 (BSL end)
- the holding areas 1 and 2 as drawn

The drawing is turned the other way round from the old 2D plan: CSMT end on the left, BSL
(Manmad) end on the right, station building at the top, PF 4 at the bottom.

Positions on the drawing are therefore indicative: the true positions and every quantity come from
the planning model, as before. Confirm at the joint site survey.

# Railway line diagrams (official)

The station line diagrams issued by the railway officials, kept exactly as received (byte for byte,
not edited). They are the base for the portal's 2D plans.

| Station | File | Status in the portal |
|---|---|---|
| Nasik Road | `public/plans/railway/Nasik_Road_Line_Diagram.pdf` | 2D plan = this drawing with the CCTV layout on it (17-12-2026) |
| Devlali | `public/plans/railway/Devlali_Line_Diagram.pdf` | Stored; 2D plan not yet switched |
| Odha | `public/plans/railway/Odha_Line_Diagram.pdf` | Stored; 2D plan not yet switched |
| Kasbe Sukene | `public/plans/railway/Kasbe_Sukene_Line_Diagram.pdf` | Stored; 2D plan not yet switched |
| Kherwadi | — | Not yet provided by the railway |

Received 17-12-2026. Each is one A3 landscape sheet (1191 × 842 pt). SHA-256 of the files as received:

```
26e081835f1925d26a4ee05907dc8df1489861477ebaf68afbb093d4cff4edea  Nasik_Road_Line_Diagram.pdf
0ad2476d3a06e356f7742f5b054cb6b44a2d61ee7335a0d1bfea2ac95419358a  Devlali_Line_Diagram.pdf
16633ae3a19d20e7527e58535f8887e42cc82bab3cac6dd9393df280e7438ed0  Odha_Line_Diagram.pdf
213f5933a3549087eebc421b1984bea38f4bc812dfb455c9b3ea6216216acdf9  Kasbe_Sukene_Line_Diagram.pdf
```

`Nasik_Road_Line_Diagram.svg` is the same page converted to SVG for display in the browser
(PyMuPDF `get_svg_image(text_as_path=True)`), with only the sheet frame, the outer border and the
"Nashik Railway Station" heading box left out, so the plan fills the screen edge to edge. Every
line, symbol and word of the drawing itself is kept. The PDF export embeds the original PDF page.

## How the CCTV layout is placed on the railway drawing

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

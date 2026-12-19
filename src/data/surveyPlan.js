// SNR internal survey plan: the 2D plan drawn from SNR's own site survey, kept beside the railway's
// plan where a station has one. The interactive plan on screen is the app's own survey plan
// (features/plan2d); its AutoCAD drawing and A1 PDF are cad/plans/<Station>_CCTV_Plan.dxf / .pdf
// (made from the same station data by scripts/cad/make_cad.py). The files are served straight from
// cad/plans, so a regenerated drawing is picked up by the next build with nothing to copy.
import { STATION_ID } from './station.js';

const drawing = (pdf, dxf, pdfName, dxfName) => Object.freeze({ title: 'SNR internal survey plan', pdf, pdfName, dxf, dxfName });

// Each URL is written out in full so the bundler finds and ships the file
const DRAWINGS = Object.freeze({
  nashik: drawing(new URL('../../cad/plans/Nashik_Road_CCTV_Plan.pdf', import.meta.url).href, new URL('../../cad/plans/Nashik_Road_CCTV_Plan.dxf', import.meta.url).href, 'Nashik_Road_CCTV_Plan.pdf', 'Nashik_Road_CCTV_Plan.dxf'),
  devlali: drawing(new URL('../../cad/plans/Devlali_CCTV_Plan.pdf', import.meta.url).href, new URL('../../cad/plans/Devlali_CCTV_Plan.dxf', import.meta.url).href, 'Devlali_CCTV_Plan.pdf', 'Devlali_CCTV_Plan.dxf'),
  odha: drawing(new URL('../../cad/plans/Odha_CCTV_Plan.pdf', import.meta.url).href, new URL('../../cad/plans/Odha_CCTV_Plan.dxf', import.meta.url).href, 'Odha_CCTV_Plan.pdf', 'Odha_CCTV_Plan.dxf'),
  kasbe: drawing(new URL('../../cad/plans/Kasbe_Sukene_CCTV_Plan.pdf', import.meta.url).href, new URL('../../cad/plans/Kasbe_Sukene_CCTV_Plan.dxf', import.meta.url).href, 'Kasbe_Sukene_CCTV_Plan.pdf', 'Kasbe_Sukene_CCTV_Plan.dxf'),
});

/** The active station's survey drawings (PDF + DXF), or null where none is linked. */
export const SURVEY_DRAWING = DRAWINGS[STATION_ID] ?? null;

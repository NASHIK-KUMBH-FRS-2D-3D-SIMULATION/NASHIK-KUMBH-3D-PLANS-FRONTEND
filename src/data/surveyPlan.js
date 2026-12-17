// SNR internal survey plan: the 2D plan drawn from SNR's own site survey, kept beside the railway's
// plan where a station has one (Nasik Road). The interactive plan on screen is the app's own survey
// plan (features/plan2d); its AutoCAD drawing and A1 PDF are cad/plans/<Station>_CCTV_Plan.dxf / .pdf
// (made from the same station data by scripts/cad/make_cad.py). The files are served straight from
// cad/plans, so a regenerated drawing is picked up by the next build with nothing to copy.
import { STATION_ID } from './station.js';

const NASHIK = Object.freeze({
  title: 'SNR internal survey plan',
  pdf: new URL('../../cad/plans/Nashik_Road_CCTV_Plan.pdf', import.meta.url).href,
  pdfName: 'Nashik_Road_CCTV_Plan.pdf',
  dxf: new URL('../../cad/plans/Nashik_Road_CCTV_Plan.dxf', import.meta.url).href,
  dxfName: 'Nashik_Road_CCTV_Plan.dxf',
});

/** The active station's survey drawings (PDF + DXF), or null where none is linked. */
export const SURVEY_DRAWING = STATION_ID === 'nashik' ? NASHIK : null;

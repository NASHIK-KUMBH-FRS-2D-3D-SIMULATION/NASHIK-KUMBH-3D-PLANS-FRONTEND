import { SURVEY_DRAWING } from '../../data/surveyPlan.js';
import { Icon } from '../../ui/icons.jsx';

/**
 * Shown over the 2D plan while "SNR Internal Survey Plan" is chosen in the header: names the plan
 * on screen and opens its AutoCAD drawing as issued — the A1 PDF (opens in a new tab) and the DXF
 * (downloads, for AutoCAD / QCAD / LibreCAD).
 */
export function SurveyPlanCard() {
  const d = SURVEY_DRAWING;
  return (
    <div className="sp-card" role="region" aria-label="SNR internal survey plan">
      <span className="sp-name">
        <b>SNR Internal Survey Plan</b>
        <small>Drawn from SNR’s own site survey</small>
      </span>
      {d ? (
        <span className="sp-files">
          <a href={d.pdf} target="_blank" rel="noreferrer" title={`Open the survey drawing (${d.pdfName}, A1 sheets)`}>
            <Icon name="open" size="sm" />
            PDF
          </a>
          <a href={d.dxf} download={d.dxfName} title={`Download the AutoCAD drawing (${d.dxfName})`}>
            <Icon name="download" size="sm" />
            DXF
          </a>
        </span>
      ) : null}
    </div>
  );
}

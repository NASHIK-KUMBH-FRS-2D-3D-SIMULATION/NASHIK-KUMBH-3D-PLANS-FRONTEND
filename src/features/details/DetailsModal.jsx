import { useState } from 'react';
import { buildCameraCsv, SURVEY_NOTE } from '../../domain/bom.js';
import { STATION } from '../../data/station.js';
import { DEPT_SHEET } from '../../data/survey.js';
import { PLAN } from '../../domain/plan.js';
import { useAppStore } from '../../store/useAppStore.js';
import { BRAND } from '../../resources/brand.js';
import { Brand } from '../../ui/Brand.jsx';
import { Button } from '../../ui/Button.jsx';
import { Modal } from '../../ui/Modal.jsx';
import { Note } from '../../ui/Note.jsx';
import { AllStationsSummary } from './AllStationsSummary.jsx';
import { BillOfMaterials } from './BillOfMaterials.jsx';
import { CameraList } from './CameraList.jsx';
import { CameraParticulars } from './CameraParticulars.jsx';
import { OfcTable } from './OfcTable.jsx';
import { RegionTable } from './RegionTable.jsx';

const TABS = [
  // Nasik Road: the department's location-wise camera particulars first
  ...(DEPT_SHEET ? [['dept', 'Camera Particulars']] : []),
  ['bom', 'Materials'],
  ['region', 'Region-wise Quantities'],
  ['ofc', 'OFC Cable'],
  ['list', 'Camera List'],
  ['all', 'All Stations'],
];

/**
 * Full-screen details window: materials and quantities, region-wise quantities, OFC cable,
 * camera list, the all-stations material breakdown (its own one-sheet PDF and CSV), CSV export and
 * Print / PDF.
 */
export function DetailsModal() {
  const open = useAppStore((s) => s.detailsOpen);
  const tab = useAppStore((s) => s.detailsTab);
  const setTab = useAppStore((s) => s.setDetailsTab);
  const openDetails = useAppStore((s) => s.openDetails);
  const [printingAll, setPrintingAll] = useState(false);

  const exportCsv = () => {
    const csv = buildCameraCsv(PLAN);
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${STATION.en.replace(/\s+/g, '_')}_CCTV_camera_schedule.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    setPrintingAll(true);
    window.setTimeout(() => {
      window.print();
      setPrintingAll(false);
    }, 60);
  };

  const actions = (
    <>
      <Button icon="download" title={`Export ${PLAN.cameras.length}-row camera schedule CSV`} onClick={exportCsv}>
        Export CSV
      </Button>
      <Button icon="print" title="Print / save PDF of all Details tabs" onClick={handlePrint}>
        Print / PDF
      </Button>
    </>
  );

  return (
    <Modal
      open={open}
      title="Materials & Quantities"
      actions={actions}
      onClose={() => openDetails(false)}
      ariaLabel="Plan details"
    >
      {!printingAll ? (
        <>
          <div className="tabs" role="tablist" aria-label="Details sections">
            {TABS.map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                className={tab === id ? 'on' : ''}
                onClick={() => setTab(id)}
              >
                {label}
              </button>
            ))}
          </div>
          <div style={{ paddingTop: 14 }}>
            <Note title={SURVEY_NOTE.title} text={SURVEY_NOTE.text} />
            {tab === 'dept' ? <CameraParticulars /> : null}
            {tab === 'bom' ? <BillOfMaterials /> : null}
            {tab === 'region' ? <RegionTable /> : null}
            {tab === 'ofc' ? <OfcTable /> : null}
            {tab === 'list' ? <CameraList /> : null}
            {tab === 'all' ? <AllStationsSummary /> : null}
          </div>
        </>
      ) : (
        <div className="print-all">
          <div className="print-brand">
            <Brand variant="print" />
            <div>
              <b>{BRAND.company}</b>
              <span>{STATION.en} Railway Station</span>
            </div>
          </div>
          <Note title={SURVEY_NOTE.title} text={SURVEY_NOTE.text} />
          {DEPT_SHEET ? (
            <>
              <h2>Camera Particulars</h2>
              <CameraParticulars />
            </>
          ) : null}
          <h2>Materials</h2>
          <BillOfMaterials />
          <h2>Region-wise Quantities</h2>
          <RegionTable />
          <h2>OFC Cable</h2>
          <OfcTable />
          <h2>Camera List</h2>
          <CameraList />
        </div>
      )}
    </Modal>
  );
}

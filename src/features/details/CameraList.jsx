import { Fragment } from 'react';
import { PLAN } from '../../domain/plan.js';

const TYPE_LABEL = { B: 'Bullet', D: 'Dome', P: 'PTZ', F: '4K face recognition' };

/**
 * Complete camera schedule (Full HD and 4K face recognition) grouped by the 24 regions.
 */
export function CameraList() {
  return (
    <div className="pane">
      <table className="t">
        <thead>
          <tr>
            <th>Camera ID</th>
            <th>Type</th>
            <th>Location</th>
            <th>Region</th>
            <th>JB</th>
          </tr>
        </thead>
        <tbody>
          {PLAN.zones.map((zone) => {
            const cams = PLAN.cameras.filter((c) => PLAN.pointById[c.pointId].zone === zone.id);
            if (!cams.length) return null;
            return (
              <Fragment key={zone.id}>
                <tr className="grp">
                  <td colSpan={5}>
                    {zone.name} · {cams.length}
                  </td>
                </tr>
                {cams.map((cam) => {
                  const pt = PLAN.pointById[cam.pointId];
                  return (
                    <tr key={cam.id}>
                      <td>{cam.id}</td>
                      <td>{TYPE_LABEL[cam.type]}</td>
                      <td>{pt.label}</td>
                      <td>{zone.name}</td>
                      <td>{pt.jbId}</td>
                    </tr>
                  );
                })}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

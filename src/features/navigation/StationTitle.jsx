import { STATION } from '../../data/station.js';

/**
 * Header title: the station shown. Switching station is done on the station line under the map
 * (StationLine), one click, so the header carries no dropdown.
 */
export function StationTitle() {
  return (
    <h1 className="stn-head" title={`${STATION.en} Railway Station`}>
      <span className="stn-title">
        {STATION.en} <span className="stn-rs">Railway Station</span>
      </span>
    </h1>
  );
}

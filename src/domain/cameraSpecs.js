/**
 * Camera Specification Library & optical calculator.
 *
 * Source hierarchy (see LOA LETTER DTD02112026.pdf, Tender BSL-N-SNT-20-2026-27):
 *  - LOA Schedule A fixes the CATEGORY, resolution class ("Full HD" / "4K UHD"), housing,
 *    128 GB SD card and the governing spec: RDSO/SPN/TC/65/2021 Version 6.0 Amendment 3
 *    (4K: Amendments 1, 2 & 3), conforming to Chapter III, inspection by RDSO.
 *  - The LOA does NOT state make, model, sensor size, lens focal range, FOV, IR range,
 *    minimum illumination or IP rating. Those come from the RDSO spec / Chapter III and the
 *    approved OEM datasheet. Until entered, they are either MISSING or a clearly labelled
 *    PLANNING BASELINE used only so the geometry can be computed.
 */

export const MISSING_SPEC = 'Requires OEM datasheet verification';

/** Provenance labels attached to every spec field. */
export const BASIS = Object.freeze({
  LOA: 'LOA Sch-A',
  RDSO: 'RDSO/SPN/TC/65/2021 v6.0 (per LOA) — confirm clause',
  BASELINE: 'PLANNING BASELINE — replace with OEM datasheet',
  MISSING: 'MISSING — OEM datasheet required',
  OEM: 'OEM DATASHEET (engineer entered)',
});

const RDSO_CAM = 'RDSO/SPN/TC/65/2021 Version 6.0 Amendment 3 or later; Chapter III of tender; inspection by RDSO';
const RDSO_4K = 'RDSO/SPN/TC/65/2021 Version 6.0 Amendments 1, 2 & 3 or latest; Chapter III & IV of tender; inspection by RDSO';

/**
 * Compute horizontal, vertical and diagonal FOV (deg) from sensor dimensions (mm) and focal length (mm).
 * Pinhole model, rectilinear lens.
 * @param {number} sensorW
 * @param {number} sensorH
 * @param {number} focalMm
 */
export function computeFovFromOptics(sensorW, sensorH, focalMm) {
  if (!(sensorW > 0 && sensorH > 0 && focalMm > 0)) {
    return { hfovDeg: 0, vfovDeg: 0, dfovDeg: 0 };
  }
  const rad2deg = 180 / Math.PI;
  const diag = Math.hypot(sensorW, sensorH);
  return {
    hfovDeg: +(2 * Math.atan(sensorW / (2 * focalMm)) * rad2deg).toFixed(1),
    vfovDeg: +(2 * Math.atan(sensorH / (2 * focalMm)) * rad2deg).toFixed(1),
    dfovDeg: +(2 * Math.atan(diag / (2 * focalMm)) * rad2deg).toFixed(1),
  };
}

/**
 * Horizontal pixel density (px/m) at optical-axis depth `depthM`.
 * @param {number} resWidthPx
 * @param {number} hfovDeg
 * @param {number} depthM
 */
export function computePixelDensity(resWidthPx, hfovDeg, depthM) {
  if (!(resWidthPx > 0 && hfovDeg > 0 && depthM > 0)) return 0;
  const sceneWidthM = 2 * depthM * Math.tan((hfovDeg * Math.PI) / 360);
  return sceneWidthM > 0 ? Math.round(resWidthPx / sceneWidthM) : 0;
}

/**
 * Maximum optical-axis depth (m) at which a required pixel density is still achieved.
 * @param {number} resWidthPx
 * @param {number} hfovDeg
 * @param {number} requiredPxPerM
 */
export function depthForPixelDensity(resWidthPx, hfovDeg, requiredPxPerM) {
  if (!(resWidthPx > 0 && hfovDeg > 0 && requiredPxPerM > 0)) return 0;
  return resWidthPx / (2 * Math.tan((hfovDeg * Math.PI) / 360) * requiredPxPerM);
}

/** A spec field: value + provenance. */
const f = (value, basis) => Object.freeze({ value, basis });

/**
 * Approved LOA camera categories (Schedule A items 1, 2, 3 and 31).
 * `optics.*` drive the geometry; everything else is documentation.
 */
export const CAMERA_SPECS = Object.freeze({
  B: Object.freeze({
    categoryCode: 'B',
    categoryName: 'Full HD Bullet IP Camera',
    schAItem: '1',
    loaCombinedQty: 550,
    loaDescription:
      'Supply of Full HD Bullet type IP colour camera, with Housing & Accessories and SD Memory card (128 GB)',
    compliance: RDSO_CAM,
    use: 'Outdoor / long-direction surveillance (platform runs, yards, approaches)',
    manufacturer: f(null, BASIS.MISSING),
    modelNumber: f(null, BASIS.MISSING),
    resolution: f('1920 × 1080 (Full HD)', BASIS.LOA),
    resWidthPx: 1920,
    resHeightPx: 1080,
    optics: Object.freeze({
      sensorW: 5.37,
      sensorH: 3.02,
      sensorLabel: '1/2.8" CMOS',
      focalMinMm: 2.8,
      focalMaxMm: 12,
      planningFocalMm: 6.0,
      basis: BASIS.BASELINE,
    }),
    lensType: f('Varifocal (range per OEM)', BASIS.BASELINE),
    opticalZoom: f(null, BASIS.MISSING),
    digitalZoom: f(null, BASIS.MISSING),
    minIllumination: f(null, BASIS.MISSING),
    irRangeM: f(null, BASIS.MISSING),
    dayNight: f('Colour IP camera; day/night per RDSO spec', BASIS.RDSO),
    wdr: f(null, BASIS.MISSING),
    frameRate: f(null, BASIS.MISSING),
    compression: f(null, BASIS.MISSING),
    ipRating: f(null, BASIS.MISSING),
    operatingTemp: f(null, BASIS.MISSING),
    power: f('PoE from 8-port L2 PoE switch (Sch-A 19)', BASIS.LOA),
    onvif: f(null, BASIS.MISSING),
    storage: f('128 GB SD memory card', BASIS.LOA),
    housing: f('Housing & accessories included', BASIS.LOA),
    mounting: f('Column / wall bracket, or 5 m octagonal GI pole with double bracket (Sch-A 13)', BASIS.LOA),
  }),
  D: Object.freeze({
    categoryCode: 'D',
    categoryName: 'Full HD Dome IP Camera',
    schAItem: '2',
    loaCombinedQty: 46,
    loaDescription:
      'Supply of Full HD Dome type IP colour camera, with Housing & Accessories and SD Memory card (128 GB)',
    compliance: RDSO_CAM,
    use: 'Indoor / protected areas (waiting halls, lobbies, lifts, stair heads)',
    manufacturer: f(null, BASIS.MISSING),
    modelNumber: f(null, BASIS.MISSING),
    resolution: f('1920 × 1080 (Full HD)', BASIS.LOA),
    resWidthPx: 1920,
    resHeightPx: 1080,
    optics: Object.freeze({
      sensorW: 5.37,
      sensorH: 3.02,
      sensorLabel: '1/2.8" CMOS',
      focalMinMm: 2.8,
      focalMaxMm: 4.0,
      planningFocalMm: 2.8,
      basis: BASIS.BASELINE,
    }),
    lensType: f('Fixed / short varifocal (per OEM)', BASIS.BASELINE),
    opticalZoom: f(null, BASIS.MISSING),
    digitalZoom: f(null, BASIS.MISSING),
    minIllumination: f(null, BASIS.MISSING),
    irRangeM: f(null, BASIS.MISSING),
    dayNight: f('Colour IP camera; day/night per RDSO spec', BASIS.RDSO),
    wdr: f(null, BASIS.MISSING),
    frameRate: f(null, BASIS.MISSING),
    compression: f(null, BASIS.MISSING),
    ipRating: f(null, BASIS.MISSING),
    operatingTemp: f(null, BASIS.MISSING),
    power: f('PoE from 8-port L2 PoE switch (Sch-A 19)', BASIS.LOA),
    onvif: f(null, BASIS.MISSING),
    storage: f('128 GB SD memory card', BASIS.LOA),
    housing: f('Dome housing & accessories included', BASIS.LOA),
    mounting: f('Ceiling / lift wall / canopy / column bracket', BASIS.BASELINE),
  }),
  P: Object.freeze({
    categoryCode: 'P',
    categoryName: 'Full HD PTZ IP Camera',
    schAItem: '3',
    loaCombinedQty: 177,
    loaDescription:
      'Supply of Full HD P/T/Z type IP colour camera with Housing & Accessories and SD Memory card (128 GB)',
    compliance: RDSO_CAM,
    use: 'Platform ends, yards, large open areas; operator-steered with presets (joystick Sch-A 41)',
    manufacturer: f(null, BASIS.MISSING),
    modelNumber: f(null, BASIS.MISSING),
    resolution: f('1920 × 1080 (Full HD)', BASIS.LOA),
    resWidthPx: 1920,
    resHeightPx: 1080,
    optics: Object.freeze({
      sensorW: 5.37,
      sensorH: 3.02,
      sensorLabel: '1/2.8" CMOS',
      focalMinMm: 4.8,
      focalMaxMm: 120,
      planningFocalMm: 4.8,
      basis: BASIS.BASELINE,
    }),
    lensType: f('Motorised optical zoom (ratio per OEM)', BASIS.BASELINE),
    opticalZoom: f(null, BASIS.MISSING),
    digitalZoom: f(null, BASIS.MISSING),
    minIllumination: f(null, BASIS.MISSING),
    irRangeM: f(null, BASIS.MISSING),
    dayNight: f('Colour IP camera; day/night per RDSO spec', BASIS.RDSO),
    wdr: f(null, BASIS.MISSING),
    frameRate: f(null, BASIS.MISSING),
    compression: f(null, BASIS.MISSING),
    ipRating: f(null, BASIS.MISSING),
    operatingTemp: f(null, BASIS.MISSING),
    power: f('PoE / PoE+ (class per OEM) from field PoE switch', BASIS.BASELINE),
    onvif: f('ONVIF support required for joystick control (Sch-A 41)', BASIS.LOA),
    storage: f('128 GB SD memory card', BASIS.LOA),
    housing: f('PTZ housing & accessories included', BASIS.LOA),
    mounting: f('Pendant arm on 5 m GI pole / platform-end pole', BASIS.BASELINE),
  }),
  UHD4K: Object.freeze({
    categoryCode: 'UHD4K',
    categoryName: '4K UHD IP Camera',
    schAItem: '31',
    loaCombinedQty: 88,
    loaDescription:
      'Supply, Installation, Testing & Commissioning of 4K UHD IP colour camera (with Face Recognition licence Sch-A 32)',
    compliance: RDSO_4K,
    use: 'Multi-analytics points — face recognition (FRS), left / abandoned object, crowd density — at entries, exits, stairs, FOBs, holding areas (FR server Sch-A 33, min. 8 cameras per server)',
    manufacturer: f(null, BASIS.MISSING),
    modelNumber: f(null, BASIS.MISSING),
    resolution: f('3840 × 2160 (4K UHD)', BASIS.LOA),
    resWidthPx: 3840,
    resHeightPx: 2160,
    optics: Object.freeze({
      sensorW: 7.18,
      sensorH: 4.04,
      sensorLabel: '1/1.8" CMOS (16:9 active)',
      focalMinMm: 2.8,
      focalMaxMm: 12,
      planningFocalMm: 6.0,
      basis: BASIS.BASELINE,
    }),
    lensType: f('Motorised varifocal (per OEM)', BASIS.BASELINE),
    opticalZoom: f(null, BASIS.MISSING),
    digitalZoom: f(null, BASIS.MISSING),
    minIllumination: f(null, BASIS.MISSING),
    irRangeM: f(null, BASIS.MISSING),
    dayNight: f('Colour IP camera; day/night per RDSO spec', BASIS.RDSO),
    wdr: f(null, BASIS.MISSING),
    frameRate: f(null, BASIS.MISSING),
    compression: f(null, BASIS.MISSING),
    ipRating: f(null, BASIS.MISSING),
    operatingTemp: f(null, BASIS.MISSING),
    power: f('PoE (class per OEM)', BASIS.BASELINE),
    onvif: f(null, BASIS.MISSING),
    storage: f('External storage min. 240 TB per unit (Sch-A 34, 26 units combined)', BASIS.LOA),
    housing: f(null, BASIS.MISSING),
    mounting: f('Face-height mount at entries, exits, stair / escalator / lift feet, FOB ends & decks, holding areas, parcel office (Nashik Road plan)', BASIS.BASELINE),
  }),
});

export const CAMERA_TYPE_LABEL = Object.freeze({ B: 'Bullet', D: 'Dome', P: 'PTZ', F: '4K analytics', UHD4K: '4K UHD' });

/** Spec key for a camera type in the plan ('F' = the 4K UHD face-recognition camera, Sch-A 31). */
const SPEC_KEY = Object.freeze({ B: 'B', D: 'D', P: 'P', F: 'UHD4K', UHD4K: 'UHD4K' });

/**
 * Resolve the effective optics for a spec, applying engineer-entered OEM datasheet overrides.
 * A datasheet HFOV/VFOV (at the stated focal length) wins over the computed value.
 * @param {keyof typeof CAMERA_SPECS} specKey
 * @param {Record<string, any>} [specOverrides] keyed by spec key
 */
export function resolveSpec(specKey, specOverrides = {}) {
  const base = CAMERA_SPECS[SPEC_KEY[specKey] ?? specKey] || CAMERA_SPECS.B;
  const ov = specOverrides[specKey];
  if (!ov) return { ...base, verified: false };
  const optics = {
    ...base.optics,
    ...(ov.sensorW > 0 ? { sensorW: +ov.sensorW } : null),
    ...(ov.sensorH > 0 ? { sensorH: +ov.sensorH } : null),
    ...(ov.focalMinMm > 0 ? { focalMinMm: +ov.focalMinMm } : null),
    ...(ov.focalMaxMm > 0 ? { focalMaxMm: +ov.focalMaxMm } : null),
    ...(ov.planningFocalMm > 0 ? { planningFocalMm: +ov.planningFocalMm } : null),
  };
  const verified = !!(ov.manufacturer && ov.modelNumber && optics.sensorW > 0);
  optics.basis = verified ? BASIS.OEM : base.optics.basis;
  return {
    ...base,
    optics,
    manufacturer: ov.manufacturer ? f(ov.manufacturer, BASIS.OEM) : base.manufacturer,
    modelNumber: ov.modelNumber ? f(ov.modelNumber, BASIS.OEM) : base.modelNumber,
    irRangeM: ov.irRangeM ? f(+ov.irRangeM, BASIS.OEM) : base.irRangeM,
    verified,
  };
}

/**
 * Effective optics for a given spec and focal length.
 * @param {ReturnType<typeof resolveSpec>} spec
 * @param {number} [focalMm]
 */
export function opticsAt(spec, focalMm) {
  const o = spec.optics;
  const focal = Math.min(o.focalMaxMm, Math.max(o.focalMinMm, focalMm || o.planningFocalMm));
  const fov = computeFovFromOptics(o.sensorW, o.sensorH, focal);
  return { focalMm: focal, ...fov, resWidthPx: spec.resWidthPx, basis: o.basis };
}

/**
 * Design pixel-density criterion used to turn optics into a usable range.
 * The LOA does not state a pixel-density requirement; IEC 62676-4 "Observe" is used as a
 * reference until the tender Chapter III / RDSO requirement is entered.
 */
export const DESIGN_CRITERION = Object.freeze({
  id: 'observe',
  label: 'Observe — 62.5 px/m (IEC 62676-4 reference)',
  pxPerM: 62.5,
  basis: 'REFERENCE ONLY — LOA states no pixel-density requirement; confirm from tender Chapter III / RDSO spec',
});

/**
 * Face-recognition criterion for the 4K cameras: IEC 62676-4 "Identify" (250 px/m), the usual
 * minimum for face matching. REFERENCE ONLY until the RDSO / Chapter III figure is entered.
 */
export const FACE_CRITERION = Object.freeze({
  id: 'identify',
  label: 'Identify — 250 px/m (IEC 62676-4 reference, face recognition)',
  pxPerM: 250,
  basis: 'REFERENCE ONLY — confirm from tender Chapter III / RDSO spec',
});

/**
 * Effective optical profile for a camera category: FOV from sensor + focal length,
 * usable range = depth at which the design criterion pixel density is still met.
 * Domes and PTZs keep a 360° planning envelope (pan/aim not yet surveyed).
 * @param {'B'|'D'|'P'|'F'|'UHD4K'} type
 * @param {string} [_zoneId]
 * @param {number} [focalMmOverride]
 */
export function getCameraOpticalProfile(type, _zoneId, focalMmOverride) {
  const spec = resolveSpec(type);
  const o = opticsAt(spec, focalMmOverride);
  // Face-recognition cameras are sized for faces (Identify), the rest for general watching (Observe)
  const criterion = SPEC_KEY[type] === 'UHD4K' ? FACE_CRITERION : DESIGN_CRITERION;
  const rangeM = Math.round(depthForPixelDensity(o.resWidthPx, o.hfovDeg, criterion.pxPerM));
  return {
    spec,
    focalMm: o.focalMm,
    hfovDeg: type === 'D' || type === 'P' ? 360 : o.hfovDeg,
    instantHfovDeg: o.hfovDeg,
    vfovDeg: o.vfovDeg,
    dfovDeg: o.dfovDeg,
    rangeM,
    pxPerMeterAtRange: computePixelDensity(o.resWidthPx, o.hfovDeg, rangeM),
    basis: o.basis,
  };
}

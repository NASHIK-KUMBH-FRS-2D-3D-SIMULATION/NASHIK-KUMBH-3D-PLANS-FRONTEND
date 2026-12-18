import { AI_SERVERS, frServers } from './bom.js';

/**
 * LOA-based technical & contractual reference (Tender No. BSL-N-SNT-20-2026-27, LOA dated 02/11/2026).
 * Strictly separates combined 5-station tender quantities from Nashik Road station-wise allocations.
 */

export const ASSET_CLASSIFICATIONS = Object.freeze([
  'VERIFIED EXISTING',
  'APPROVED / SANCTIONED WORK',
  'PROPOSED DESIGN',
  'SIMULATED DEMO',
  'UNVERIFIED',
]);

export const INSTALLATION_STATUSES = Object.freeze([
  'Not started',
  'Planned',
  'Installed',
  'Tested',
  'Commissioned',
  'Requires verification',
]);

export const LOA_METADATA = Object.freeze({
  tenderNo: 'BSL-N-SNT-20-2026-27',
  loaDate: '02/11/2026',
  division: 'Central Railway, Bhusawal Division',
  stations: Object.freeze(['Devlali', 'Nashik Road', 'Odha', 'Kherwadi', 'Kasbe Sukene']),
  completionMonths: 6,
  melaFacilityNote:
    'Mela Tower at Nashik Road includes dedicated control communication & conference facilities for Kumbh Mela 2027 (tracked separately from station CCTV quantities).',
});

/**
 * LOA Schedule A quantities (all five stations together) for the materials the station plans count,
 * by Sch-A item: what the five stations' plans together may not exceed (cameras: exactly).
 */
export const LOA_QTY = Object.freeze({
  1: 550, // Full HD bullet IP camera
  2: 46, // Full HD dome IP camera
  3: 177, // Full HD P/T/Z IP camera
  5: 773, // Video management & recording licence (one per Full HD camera)
  6: 25, // AI video analytics server hardware
  7: 25, // AI video analytics server installation
  8: 773, // AI video analytics licence (one per Full HD camera)
  31: 88, // 4K UHD IP camera
  32: 88, // Face recognition licence
  33: 23, // Face recognition server
  13: 161, // Decorative octagonal GI pole 5 m
  18: 793, // 19" 9U wall-mount rack (JB)
  19: 849, // 8-port L2 managed PoE switch
  21: 754, // 12-port LIU
  23: 754, // LIU installation
  22: 9048, // SM optic fibre pigtails
  24: 9048, // Fusion splicing / termination
  25: 58200, // STP Cat-6E cable (m)
  26: 46560, // Laying data cable in 25 mm PVC conduit (m)
  27: 76400, // Aerial armoured OFC 6F (m)
  29: 74400, // PLB HDPE pipe 40/33 (m)
});

/** Sch-A items whose LOA quantity the five stations' plans must meet exactly (the cameras). */
export const LOA_EXACT = Object.freeze(new Set(['1', '2', '3', '31']));

/**
 * Difference between the LOA quantity and the five stations' planned total for a Sch-A item:
 * LOA − plan (0 = exactly as the LOA; more than 0 = LOA quantity still left; below 0 = over the LOA).
 * @param {string} schA
 * @param {number} total
 * @returns {number | null} null where the LOA has no quantity for the item
 */
export function loaDifference(schA, total) {
  const loa = LOA_QTY[schA];
  return loa == null ? null : loa - total;
}

/**
 * Combined 5-station Schedule A quantities from LOA LETTER DTD02112026.pdf.
 * Nashik Road allocations are shown alongside ONLY from verified survey plan data;
 * remaining combined quantities belong to Devlali, Odha, Kherwadi, Kasbe Sukene & tender reserve.
 * @param {ReturnType<import('./plan.js').buildPlan>} plan
 */
export function buildLoaComparison(plan) {
  const nkCat6 = plan.totals.cat6RegionSumM;
  const nkOfc = plan.totals.ofc.total;
  const nkJbs = plan.totals.jbs;
  const hd = plan.totals.all.B + plan.totals.all.D + plan.totals.all.P;

  const scheduleA = [
    { schA: '1', item: 'Full HD Bullet IP Cameras', combinedQty: 550, nkAllocatedQty: plan.totals.all.B, unit: 'Nos', basis: "Department's camera particulars (17-12-2026) + SNR additional" },
    { schA: '2', item: 'Full HD Dome IP Cameras', combinedQty: 46, nkAllocatedQty: plan.totals.all.D, unit: 'Nos', basis: "Department's camera particulars (17-12-2026) + SNR additional" },
    { schA: '3', item: 'Full HD PTZ IP Cameras', combinedQty: 177, nkAllocatedQty: plan.totals.all.P, unit: 'Nos', basis: "Department's camera particulars (17-12-2026) + SNR additional" },
    { schA: '31', item: '4K UHD IP Cameras (FRS, left object, crowd analytics)', combinedQty: 88, nkAllocatedQty: plan.totals.all.F, unit: 'Nos', basis: "Department's camera particulars (17-12-2026): FOBs 4, entrances 10, miscellaneous 10" },
    { schA: '13', item: '5-metre Octagonal GI Poles', combinedQty: 161, nkAllocatedQty: plan.totals.poles, unit: 'Nos', basis: "Department's camera particulars (17-12-2026) + SNR additional" },
    { schA: '18', item: '19-inch 9U wall-mount racks (JB)', combinedQty: 793, nkAllocatedQty: nkJbs, unit: 'Nos', basis: 'JBs drawn on the plan (up to 4 cameras each)' },
    { schA: '19', item: '8-port L2 managed PoE switches (accepted make DIGISOL 1510PL)', combinedQty: 849, nkAllocatedQty: nkJbs, unit: 'Nos', basis: '1 per JB' },
    { schA: '21', item: '12-port LIUs', combinedQty: 754, nkAllocatedQty: nkJbs, unit: 'Nos', basis: '1 per JB' },
    { schA: '25', item: 'CAT-6E networking cable', combinedQty: 58200, nkAllocatedQty: nkCat6, unit: 'm', basis: 'Calculated JB→Camera runs' },
    { schA: '27', item: 'Aerial armoured 6-core single-mode OFC', combinedQty: 76400, nkAllocatedQty: nkOfc, unit: 'm', basis: `${plan.totals.ofc.survey.toLocaleString('en-IN')} m survey + ${plan.totals.ofc.estimated.toLocaleString('en-IN')} m est.` },
    { schA: '29', item: 'PLB HDPE 40/33 duct', combinedQty: 74400, nkAllocatedQty: nkOfc, unit: 'm', basis: 'Matched to NK OFC routes' },
    { schA: '17', item: '19-inch 42U racks', combinedQty: 10, nkAllocatedQty: null, unit: 'Nos', basis: 'Control room allocation pending verification' },
    { schA: '4', item: 'Type-2 VMS Servers / NVR equipment', combinedQty: 26, nkAllocatedQty: null, unit: 'Nos', basis: 'Station-wise NVR allocation pending' },
    { schA: '5', item: 'Video Management & Recording Licences', combinedQty: 773, nkAllocatedQty: hd, unit: 'Nos', basis: '1 per Full HD camera (the 773 = 550 bullet + 46 dome + 177 PTZ)' },
    { schA: '6', item: 'AI Video Analytics Server Hardware', combinedQty: 25, nkAllocatedQty: AI_SERVERS.nashik, unit: 'Nos', basis: 'The 25 shared by the stations’ Full HD cameras' },
    { schA: '8', item: 'AI Video Analytics Licences', combinedQty: 773, nkAllocatedQty: hd, unit: 'Nos', basis: '1 per Full HD camera (the 773 = 550 bullet + 46 dome + 177 PTZ)' },
    { schA: '32', item: 'Face Recognition Licences', combinedQty: 88, nkAllocatedQty: plan.totals.all.F, unit: 'Nos', basis: '1 per planned 4K camera' },
    { schA: '33', item: 'Face Recognition Server Hardware', combinedQty: 23, nkAllocatedQty: frServers(plan.totals.all.F), unit: 'Nos', basis: 'The 23 shared by the stations’ 4K cameras (each server min. 8 cameras, LOA)' },
    { schA: '34', item: '4K-related external storage (min. 240 TB each)', combinedQty: 26, nkAllocatedQty: null, unit: 'Units', basis: 'Station-wise allocation pending' },
    { schA: '7', item: 'AI analytics server installation & commissioning', combinedQty: 25, nkAllocatedQty: AI_SERVERS.nashik, unit: 'Nos', basis: 'One per AI analytics server (Sch-A 6)' },
    { schA: '9', item: '65-inch UHD smart display (Sony)', combinedQty: 73, nkAllocatedQty: null, unit: 'Nos', basis: 'Station-wise allocation pending' },
    { schA: '10', item: 'Power cable 3C × 2.5 sq mm', combinedQty: 49600, nkAllocatedQty: null, unit: 'm', basis: 'Station-wise allocation pending' },
    { schA: '11', item: 'Laying power cable in 25 mm PVC conduit', combinedQty: 39680, nkAllocatedQty: null, unit: 'm', basis: 'Station-wise allocation pending' },
    { schA: '12', item: 'PC workstation with 4K 24-inch monitor & 500 VA UPS', combinedQty: 10, nkAllocatedQty: null, unit: 'Nos', basis: 'Station-wise allocation pending' },
    { schA: '14', item: 'Cable trench 1.0 m deep (normal soil)', combinedQty: 1500, nkAllocatedQty: null, unit: 'cum', basis: 'Route survey pending' },
    { schA: '15', item: 'Cable trench 1.2 m deep (hard soil)', combinedQty: 400, nkAllocatedQty: null, unit: 'cum', basis: 'Route survey pending' },
    { schA: '16', item: 'Portable 1 TB USB report storage', combinedQty: 20, nkAllocatedQty: null, unit: 'Nos', basis: 'Station-wise allocation pending' },
    { schA: '20', item: '4-port GSHDSL LAN extenders', combinedQty: 180, nkAllocatedQty: null, unit: 'Pair', basis: 'Station-wise allocation pending' },
    { schA: '22', item: 'SM optic fibre pigtails', combinedQty: 9048, nkAllocatedQty: nkJbs * 12, unit: 'Nos', basis: '12 per JB LIU (derived)' },
    { schA: '23', item: '12-port LIU installation', combinedQty: 754, nkAllocatedQty: nkJbs, unit: 'Nos', basis: '1 per JB' },
    { schA: '24', item: 'Fusion splicing / termination', combinedQty: 9048, nkAllocatedQty: nkJbs * 12, unit: 'Nos', basis: '12 per JB LIU (derived)' },
    { schA: '26', item: 'Laying CAT/OFC in 25 mm PVC conduit', combinedQty: 46560, nkAllocatedQty: nkCat6, unit: 'm', basis: 'Matched to NK CAT-6E runs' },
    { schA: '28', item: 'Road / platform cutting 300 × 300 mm', combinedQty: 5000, nkAllocatedQty: null, unit: 'm', basis: 'Route survey pending' },
    { schA: '30', item: 'Laying HDPE pipe (wall / trench)', combinedQty: 59520, nkAllocatedQty: null, unit: 'm', basis: 'Route survey pending' },
    { schA: '35', item: 'Layer-3 switch, 24 PoE + 8 × 10G SFP', combinedQty: 9, nkAllocatedQty: null, unit: 'Nos', basis: 'Station-wise allocation pending' },
    { schA: '39', item: 'L2 managed 24-port HQ LAN switch, 8 SFP', combinedQty: 100, nkAllocatedQty: null, unit: 'Nos', basis: 'Station-wise allocation pending' },
    { schA: '40', item: 'Body-worn camera (SANCHAR SBWC-01)', combinedQty: 40, nkAllocatedQty: null, unit: 'Nos', basis: 'Station-wise allocation pending' },
    { schA: '41', item: 'PTZ keyboard joystick (ONVIF)', combinedQty: 22, nkAllocatedQty: null, unit: 'Nos', basis: 'Station-wise allocation pending' },
    { schA: '43', item: 'Online 3 kVA UPS, 60 min backup', combinedQty: 3, nkAllocatedQty: null, unit: 'Nos', basis: 'Station-wise allocation pending' },
    { schA: '45', item: '55-inch display monitor', combinedQty: 20, nkAllocatedQty: null, unit: 'Nos', basis: 'Station-wise allocation pending' },
    { schA: '36', item: 'Wireless HDMI transmitter & receiver kit', combinedQty: 4, nkAllocatedQty: null, unit: 'Nos', basis: 'Station-wise allocation pending' },
    { schA: '37', item: 'Wireless laser pointer / slide changer', combinedQty: 4, nkAllocatedQty: null, unit: 'Nos', basis: 'Station-wise allocation pending' },
    { schA: '38', item: 'Portable data storage / programming device (Core i7, 16 GB, 512 GB SSD)', combinedQty: 5, nkAllocatedQty: null, unit: 'Nos', basis: 'Station-wise allocation pending' },
    { schA: '42', item: 'LAN cable tester & RJ45 crimping tool kit', combinedQty: 10, nkAllocatedQty: null, unit: 'Nos', basis: 'Station-wise allocation pending' },
    { schA: '44', item: 'Extension board / spike guard, 4 socket, 1.5 m, 6 A', combinedQty: 90, nkAllocatedQty: null, unit: 'Nos', basis: 'Station-wise allocation pending' },
  ]
    .sort((a, b) => Number(a.schA) - Number(b.schA))
    .map((row) => ({
    ...row,
    unallocatedCombinedQty:
      row.nkAllocatedQty == null ? row.combinedQty : Math.max(0, row.combinedQty - row.nkAllocatedQty),
  }));

  const scheduleBMelaTower = [
    { category: 'Core Routing & IP-MPLS', items: 'Label Edge Routers (LER), Label Switch Routers (LSR), IP-MPLS backbone', scope: 'Control comm & station backbone (verify allocation)' },
    { category: 'Racks & Termination', items: '42U racks, 9U racks, fibre patch cords, LIU/ODF termination', scope: 'Control Room & Mela Tower telecom room' },
    { category: 'GPON & Access', items: 'GPON OLT, ONT, optical splitters, field switches, PoE switches', scope: 'Station & Mela Tower access' },
    { category: 'Control & Consoles', items: 'Control communication servers, FXO/FXS gateways, control IP telephones, controller & test-room consoles', scope: 'Control Room & Test Room' },
    { category: 'Mela Tower Kumbh 2027', items: 'Maintenance workstations, displays, conference equipment, dedicated UPS & power', scope: 'Nashik Road Mela Tower (separate facility)' },
  ];

  return { metadata: LOA_METADATA, scheduleA, scheduleBMelaTower };
}

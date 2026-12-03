import { pointCat6RunM } from './cabling.js';

/**
 * End-to-end CCTV infrastructure traceability:
 * Camera → Mount/Bracket → Junction Box (9U) → CAT-6E Cable → 8-port PoE Switch (port)
 * → 12-port LIU → 6-core Armoured OFC Uplink → Control Room 42U Rack / Core Switch / VMS NVR.
 */

/**
 * Build the complete physical and logical connection chain for a camera point.
 * @param {ReturnType<import('./plan.js').buildPlan>} plan
 * @param {string} pointId
 */
export function tracePointChain(plan, pointId) {
  const point = plan.pointById[pointId];
  if (!point) return null;
  const jb = plan.jbById[point.jbId];
  const route = plan.routeById[point.routeId];
  if (!jb || !route) return null;

  // Determine switch port numbers (1..4) assigned to cameras in this JB
  let portCursor = 1;
  const cameraBindings = [];
  for (const pid of jb.pointIds) {
    const p = plan.pointById[pid];
    if (!p) continue;
    for (const cam of p.cameras) {
      cameraBindings.push({
        cameraId: cam.id,
        type: cam.type,
        pointId: p.id,
        switchPort: portCursor++,
        cableId: `C6-${jb.id}-${cam.id}`,
        cat6RunM: Math.round(pointCat6RunM(p, jb)),
      });
    }
  }

  const pointBindings = cameraBindings.filter((b) => b.pointId === point.id);

  return {
    pointId: point.id,
    zone: point.zone,
    mount: point.mount,
    jbId: jb.id,
    jbCoords: { x: jb.x, y: jb.y, underRoof: jb.underRoof, tap: jb.tap || null },
    switchId: `SW-${jb.id}`,
    switchModel: '8-port L2 Managed PoE Switch (2 SFP)',
    liuId: `LIU-${jb.id}`,
    liuModel: '12-port Rack-Mount LIU (12 pigtails / 12 splices)',
    routeId: route.id,
    routeName: route.name,
    routeLengthM: route.lengthM,
    routeBasis: route.basis,
    coreRackId: 'CR-42U-01',
    coreSwitchId: 'CR-CORE-L3-01',
    vmsServerId: 'CR-VMS-01',
    classification: point.src === 'S' ? 'APPROVED / SANCTIONED WORK' : 'PROPOSED DESIGN',
    installationStatus: 'Planned',
    pointBindings,
    jbAllBindings: cameraBindings,
    sparePorts: Math.max(0, 8 - jb.cameras),
  };
}

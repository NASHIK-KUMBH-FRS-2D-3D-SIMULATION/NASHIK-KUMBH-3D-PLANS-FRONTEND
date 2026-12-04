import { existsSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { SceneManager } from '../core/SceneManager.js';
import { MaterialManager } from '../visualization/MaterialManager.js';
import { LabelBuilder } from './LabelBuilder.js';
import { shelterProfile } from './helpers3d.js';
import { shelterSegments } from '../../../data/structures.js';
import { getAssetEntry } from '../assets/AssetRegistry.js';
import { HumanModelPool } from '../simulation/HumanModelPool.js';
import { buildCrowd } from '../simulation/CrowdSimulation.js';
import { buildTracks, BALLAST_TOP, SLEEPER_TOP } from './TrackBuilder.js';
import { buildPlatforms } from './PlatformBuilder.js';
import { buildGoodsSheds, buildParcelPassage } from './ShedBuilder.js';
import { buildFobs } from './FobBuilder.js';
import { buildTrains } from './TrainBuilder.js';
import { buildStationDetail } from './StationDetailBuilder.js';
import { buildStationIdentity } from './StationIdentityBuilder.js';
import { buildCameras } from './CameraBuilder.js';
import { spineLevels, trussDepthAt, underSteel } from './roofKit.js';

describe('3D builders smoke test', () => {
  it('builds tracks, shelters, trusses, boards, trains, humans, and cameras cleanly', () => {
    const sceneMgr = new SceneManager();
    const { scene, groups } = sceneMgr;
    const materials = new MaterialManager();
    const labels = new LabelBuilder(scene);
    const humans = new HumanModelPool(groups, null);
    const deps = { groups, materials, labels, humans };

    buildTracks(deps);
    buildPlatforms(deps);
    buildGoodsSheds(deps);
    buildParcelPassage(deps);
    const fobs = buildFobs(deps);
    const trains = buildTrains(deps);
    const detail = buildStationDetail(deps);
    const identity = buildStationIdentity(deps);
    const cams = buildCameras(deps);
    const crowd = buildCrowd({ ...deps, fobJourneys: fobs.journeys, humans });

    expect(BALLAST_TOP).toBeLessThan(SLEEPER_TOP);
    expect(BALLAST_TOP).toBeGreaterThan(SLEEPER_TOP - 0.05);
    expect(groups.rail.children.length).toBeGreaterThan(5);
    expect(groups.struct.children.length).toBeGreaterThan(20);
    expect(fobs.lifts.length).toBeGreaterThan(0);
    expect(cams.picks.length).toBeGreaterThan(0);
    expect(identity.zones.length).toBeGreaterThan(0);
    expect(crowd.count).toBeGreaterThan(20);

    // Tapered V-truss depth is deeper at the central valley than at the outer edge
    const seg = shelterSegments()[0];
    const pr = shelterProfile(seg);
    expect(trussDepthAt(pr, pr.zc)).toBeGreaterThan(trussDepthAt(pr, pr.zp0));
    expect(underSteel(pr, pr.zc)).toBe(spineLevels(pr).bottom);

    // Registered lifelike human GLBs exist locally in public/models/humans/
    for (const id of ['human_thanh', 'human_tham', 'human_tham_color']) {
      const entry = getAssetEntry(id);
      expect(entry).toBeTruthy();
      expect(existsSync(join(process.cwd(), 'public', entry.url))).toBe(true);
    }

    const camPos = new THREE.Vector3(0, 3, 90);
    humans.beginFrame();
    trains.update(10);
    crowd.update(0.016, camPos);
    detail.update(camPos, 10);
    humans.endFrame();

    humans.dispose();
    materials.dispose();
  });
});

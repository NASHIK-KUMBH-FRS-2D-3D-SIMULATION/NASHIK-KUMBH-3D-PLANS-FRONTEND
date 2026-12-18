import * as THREE from 'three';

const GROUP_NAMES = [
  'ground',
  // The town round the station (Nasik Road)
  'city',
  'rail',
  'struct',
  'mep',
  'fob',
  'cam',
  'fov',
  'ofc',
  'joints',
  'jb',
  'cat6',
  'people',
  'walk',
  'flow',
  'mark',
  'bim',
];

/**
 * Owns the single THREE.Scene and its logical layer groups.
 */
export class SceneManager {
  constructor() {
    this.scene = new THREE.Scene();
    // Plain white studio background; far track ends fade softly into it
    this.scene.background = new THREE.Color(0xffffff);
    this.scene.fog = new THREE.Fog(0xffffff, 1400, 4200);

    /** @type {Record<string, THREE.Group>} */
    this.groups = {};
    for (const name of GROUP_NAMES) {
      const grp = new THREE.Group();
      grp.name = name;
      this.scene.add(grp);
      this.groups[name] = grp;
    }
    this.groups.flow.visible = false;
  }

  /** Background and fog colour follow the theme in SkyManager.setTheme. */
  setTheme() {}
}

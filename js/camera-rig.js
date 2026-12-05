import * as THREE from 'three';

export const SECTION_Z_SPACING = 22;

/**
 * Designed intentional lateral & vertical keyframes (not random sine waves).
 * Each section sits at z = -i * 22.
 */
const LATERAL_OFFSETS = [
  { x: 0.0,  y: 0.0 },   // 0: Hero
  { x: -1.2, y: 0.45 },  // 1: About
  { x: 1.35, y: -0.35 }, // 2: Projects
  { x: -0.9, y: -0.5 },  // 3: Skills
  { x: 1.1,  y: 0.55 },  // 4: Hobbies
  { x: 0.0,  y: 0.2 },   // 5: Interlude
  { x: -1.4, y: 0.25 },  // 6: Education
  { x: 0.0,  y: 0.0 }    // 7: Contact
];

export function getSectionKeyframePosition(index) {
  const offset = LATERAL_OFFSETS[index] || { x: 0, y: 0 };
  return new THREE.Vector3(offset.x, offset.y, -index * SECTION_Z_SPACING);
}

/**
 * Keyframed Camera Rig
 * Interpolates both camera positions and lookAt targets along separate
 * CatmullRomCurve3 splines, sampling the SAME normalized t for both.
 */
export function createCameraRig(sectionCount, aspect) {
  const camera = new THREE.PerspectiveCamera(52, aspect, 0.1, 260);

  const posPoints = [];
  const lookAtPoints = [];

  for (let i = 0; i < sectionCount; i++) {
    const secPos = getSectionKeyframePosition(i);
    // Camera stops 11 units in front of the section plane
    posPoints.push(new THREE.Vector3(secPos.x * 0.85, secPos.y * 0.85, secPos.z + 11));
    lookAtPoints.push(new THREE.Vector3(secPos.x, secPos.y, secPos.z));
  }

  const posCurve = new THREE.CatmullRomCurve3(posPoints, false, 'catmullrom', 0.45);
  const lookAtCurve = new THREE.CatmullRomCurve3(lookAtPoints, false, 'catmullrom', 0.45);

  const tempPos = new THREE.Vector3();
  const tempLook = new THREE.Vector3();

  function update(t) {
    const clampedT = Math.min(Math.max(t, 0), 1);
    posCurve.getPointAt(clampedT, tempPos);
    lookAtCurve.getPointAt(clampedT, tempLook);
    camera.position.copy(tempPos);
    camera.lookAt(tempLook);
  }

  function resize(newAspect) {
    camera.aspect = newAspect;
    camera.updateProjectionMatrix();
  }

  return {
    camera,
    update,
    resize
  };
}

import * as THREE from 'three';
import { getSectionKeyframePosition } from './camera-rig.js';
import { resolveAsset } from './assets.js';

/**
 * Three.js Scene: Deep Diamine Green atmosphere, volumetric lights in
 * Pale Burnt Lake & Ochraceous Salmon, 900 botanical dust motes, and
 * frosted-emerald wireframe monolith frames.
 */
export function createSpatialScene(canvas, sectionCount, camera) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x11241B);
  scene.fog = new THREE.FogExp2(0x11241B, 0.018);

  // Lights: 1 AmbientLight(0x183326, 2.2), 3 PointLights in #BF8F93 and #E3A17D
  const ambientLight = new THREE.AmbientLight(0x183326, 2.2);
  scene.add(ambientLight);

  const pointLight1 = new THREE.PointLight(0xBF8F93, 28, 90);
  pointLight1.position.set(8, 5, -15);
  scene.add(pointLight1);

  const pointLight2 = new THREE.PointLight(0xE3A17D, 28, 95);
  pointLight2.position.set(-9, -4, -50);
  scene.add(pointLight2);

  const pointLight3 = new THREE.PointLight(0xBF8F93, 26, 95);
  pointLight3.position.set(6, 4, -95);
  scene.add(pointLight3);

  // Dust motes: 900 Points, 45% salmon / 40% lake / 15% parchment
  const dustCount = 900;
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(dustCount * 3);
  const dustColors = new Float32Array(dustCount * 3);

  const cSalmon = new THREE.Color(0xE3A17D);
  const cLake = new THREE.Color(0xBF8F93);
  const cParchment = new THREE.Color(0xF4EFE6);

  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 44;
    dustPos[i * 3 + 1] = (Math.random() - 0.5) * 28;
    dustPos[i * 3 + 2] = -Math.random() * (sectionCount * 22 + 24) + 16;

    const r = Math.random();
    const col = r < 0.45 ? cSalmon : r < 0.85 ? cLake : cParchment;
    dustColors[i * 3] = col.r;
    dustColors[i * 3 + 1] = col.g;
    dustColors[i * 3 + 2] = col.b;
  }

  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  dustGeo.setAttribute('color', new THREE.BufferAttribute(dustColors, 3));

  const dustMat = new THREE.PointsMaterial({
    size: 0.14,
    vertexColors: true,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  const dustPoints = new THREE.Points(dustGeo, dustMat);
  scene.add(dustPoints);

  // Ambient wireframe monolith frames at each section keyframe
  for (let i = 0; i < sectionCount; i++) {
    const pos = getSectionKeyframePosition(i);
    const frameGeo = new THREE.PlaneGeometry(14.5, 9.0);
    const edges = new THREE.EdgesGeometry(frameGeo);
    const lineMat = new THREE.LineBasicMaterial({
      color: i % 2 === 0 ? 0xBF8F93 : 0xE3A17D,
      transparent: true,
      opacity: 0.22
    });
    const frameWire = new THREE.LineSegments(edges, lineMat);
    frameWire.position.set(pos.x, pos.y, pos.z - 0.6);
    scene.add(frameWire);
  }

  // Ambient background flower plane attached to camera so it stays visible behind all monoliths
  let ambientMesh = null;
  let ambientTex = null;
  const loader = new THREE.TextureLoader();
  loader.load(resolveAsset('ambient-bg'), (texture) => {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    ambientTex = texture;

    const bgGeo = new THREE.PlaneGeometry(240, 150);
    const bgMat = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
      fog: false
    });
    ambientMesh = new THREE.Mesh(bgGeo, bgMat);
    ambientMesh.position.set(0, 0, -110);
    if (camera) {
      scene.add(camera);
      camera.add(ambientMesh);
    } else {
      scene.add(ambientMesh);
    }
  });

  function update(elapsed) {
    dustPoints.rotation.z = elapsed * 0.015;
    if (ambientMesh && ambientTex) {
      const pulse = 1.0 + Math.sin(elapsed * 0.22) * 0.04;
      ambientMesh.scale.set(pulse, pulse, 1);
      ambientTex.offset.x = elapsed * 0.006;
      ambientTex.offset.y = Math.sin(elapsed * 0.14) * 0.012;
    }
  }

  function resize() {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
  }

  return {
    renderer,
    scene,
    update,
    resize
  };
}

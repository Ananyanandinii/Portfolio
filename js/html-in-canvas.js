import * as THREE from 'three';
import { getSectionKeyframePosition } from './camera-rig.js';

let warnedOnce = false;

function warnOnce(reason) {
  if (!warnedOnce) {
    warnedOnce = true;
    console.warn(`[HTML-in-Canvas] Unsupported (${reason}); using CSS-3D fallback.`);
  }
}

/**
 * Full 4-part feature detection for Chrome HTML-in-Canvas:
 * 1. 'content' in HTMLCanvasElement.prototype
 * 2. typeof CanvasRenderingContext2D !== 'undefined'
 * 3. CanvasRenderingContext2D.prototype.drawImage accepts an HTMLElement
 * 4. WebGL2 context available on a scratch canvas with EXT_color_buffer_float
 *    or texElementSubImage2D path usable
 */
export function detectHtmlInCanvas(sampleSectionEl) {
  if (!('content' in HTMLCanvasElement.prototype)) {
    warnOnce("'content' missing on HTMLCanvasElement.prototype");
    return false;
  }

  if (typeof CanvasRenderingContext2D === 'undefined' ||
      typeof CanvasRenderingContext2D.prototype.drawImage !== 'function') {
    warnOnce('CanvasRenderingContext2D.drawImage unavailable');
    return false;
  }

  // Probe drawImage with an actual HTMLElement
  const scratch2D = document.createElement('canvas');
  scratch2D.width = 16;
  scratch2D.height = 16;
  scratch2D.setAttribute('content', 'drawable');
  const c2d = scratch2D.getContext('2d');
  if (!c2d) {
    warnOnce('2D context unavailable on scratch canvas');
    return false;
  }

  try {
    c2d.drawImage(sampleSectionEl, 0, 0);
  } catch (err) {
    warnOnce('c2d.drawImage(HTMLElement) rejected: ' + err.message);
    return false;
  }

  // Probe WebGL2 + EXT_color_buffer_float or texElementSubImage2D
  const scratchGL = document.createElement('canvas');
  const gl2 = scratchGL.getContext('webgl2');
  if (!gl2) {
    warnOnce('WebGL2 unavailable');
    return false;
  }

  const hasFloatExt = Boolean(gl2.getExtension('EXT_color_buffer_float'));
  const hasTexElement = typeof gl2.texElementSubImage2D === 'function';
  if (!hasFloatExt && !hasTexElement) {
    warnOnce('Neither EXT_color_buffer_float nor texElementSubImage2D available');
    return false;
  }

  return true;
}

/**
 * Binds each drawable <section> to a 2D source canvas -> THREE.CanvasTexture -> PlaneGeometry
 */
export function initHtmlInCanvas(scene, sections) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const bindings = [];

  sections.forEach((sectionEl, i) => {
    const w = Math.max(1, sectionEl.offsetWidth || 900);
    const h = Math.max(1, sectionEl.offsetHeight || 600);

    const srcCanvas = document.createElement('canvas');
    srcCanvas.setAttribute('content', 'drawable');
    srcCanvas.width = Math.round(w * dpr);
    srcCanvas.height = Math.round(h * dpr);

    const srcCtx = srcCanvas.getContext('2d');
    srcCtx.scale(dpr, dpr);

    const tex = new THREE.CanvasTexture(srcCanvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;

    const aspect = w / h;
    const planeHeight = 8.4;
    const planeWidth = planeHeight * aspect;

    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      side: THREE.DoubleSide
    });

    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(planeWidth, planeHeight), mat);
    const keyPos = getSectionKeyframePosition(i);
    mesh.position.copy(keyPos);
    scene.add(mesh);

    bindings.push({
      index: i,
      sectionEl,
      srcCanvas,
      srcCtx,
      tex,
      mesh
    });
  });

  let lastActiveFloat = -1;

  function update(activeFloat) {
    if (Math.abs(activeFloat - lastActiveFloat) < 1e-4) return;
    lastActiveFloat = activeFloat;

    for (const item of bindings) {
      // Skip drawImage if section is > 1.5 sections away for performance
      if (Math.abs(item.index - activeFloat) <= 1.5) {
        item.srcCtx.clearRect(0, 0, item.srcCanvas.width, item.srcCanvas.height);
        item.srcCtx.drawImage(item.sectionEl, 0, 0);
        item.tex.needsUpdate = true;
      }
    }
  }

  return { update };
}

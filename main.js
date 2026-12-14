import { createScrollDriver } from './js/scroll-driver.js';
import { createCameraRig } from './js/camera-rig.js';
import { createSpatialScene } from './js/scene.js';
import { detectHtmlInCanvas, initHtmlInCanvas } from './js/html-in-canvas.js';
import { updateMonolithSections } from './js/fallback-css3d.js';
import { initLiquidCursor } from './js/liquid-cursor.js';
import { initLockInProject } from './js/projects/lockin.js';
import { initCCatbotProject } from './js/projects/ccatbot.js';
import { initPTokenizerProject } from './js/projects/ptokenizer.js';
import { hydrateDomAssets } from './js/assets.js';

// 0. Resolve and hydrate all <img data-asset="..."> elements
hydrateDomAssets();

// 0b. Pre-bake lightweight 128x128 paper grain tile (avoids per-frame SVG feTurbulence filter cost)
const paperGrainEl = document.querySelector('.paper-grain');
if (paperGrainEl) {
  const grainCanvas = document.createElement('canvas');
  grainCanvas.width = 128;
  grainCanvas.height = 128;
  const gCtx = grainCanvas.getContext('2d');
  if (gCtx) {
    const imgData = gCtx.createImageData(128, 128);
    const buf = imgData.data;
    for (let i = 0; i < buf.length; i += 4) {
      const v = (Math.random() * 255) | 0;
      buf[i] = v;
      buf[i + 1] = v;
      buf[i + 2] = v;
      buf[i + 3] = 255;
    }
    gCtx.putImageData(imgData, 0, 0);
    paperGrainEl.style.backgroundImage = `url(${grainCanvas.toDataURL('image/png')})`;
    paperGrainEl.style.backgroundRepeat = 'repeat';
    paperGrainEl.style.backgroundSize = '128px 128px';
  }
}

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const spatialCanvas = document.getElementById('spatial-canvas');
const sections = Array.from(document.querySelectorAll('.monolith-section'));
const hudNodes = Array.from(document.querySelectorAll('.hud-node'));
const hudDepthReadout = document.getElementById('hud-depth-readout');
const hudProgressFill = document.getElementById('hud-progress-fill');
const activeSectionName = document.getElementById('active-section-name');

// 1. Initialize interactive project micro-previews (no-op if widgets are hidden/removed)
initLockInProject();
initCCatbotProject();
initPTokenizerProject();

// 1b. Ambient Background Music ("NewWorlds" by Jack Wall)
const bgMusic = document.getElementById('bg-music');
const musicBtn = document.getElementById('music-toggle-btn');
const musicNudge = document.getElementById('music-nudge');
if (bgMusic && musicBtn) {
  bgMusic.volume = 0.5;
  musicBtn.addEventListener('click', () => {
    if (bgMusic.paused) {
      bgMusic.play().then(() => {
        musicBtn.textContent = '⏸ Pause';
        musicBtn.classList.add('is-playing');
        if (musicNudge) musicNudge.classList.add('is-hidden');
      }).catch((err) => {
        console.warn('[Audio] Playback blocked:', err);
      });
    } else {
      bgMusic.pause();
      musicBtn.textContent = '♫ Play Music';
      musicBtn.classList.remove('is-playing');
      if (musicNudge) musicNudge.classList.remove('is-hidden');
    }
  });
}

// 2. Initialize Liquid Cursor WebGL Reveal (auto-skips if reduced-motion)
initLiquidCursor(prefersReducedMotion);

// 3. Scroll Driver
const scrollDriver = createScrollDriver();

// Quick-jump buttons (HUD + Hero CTAs + Brand mark)
document.querySelectorAll('[data-jump]').forEach((btn) => {
  btn.addEventListener('click', (e) => {
    const idx = Number(btn.getAttribute('data-jump'));
    if (prefersReducedMotion) {
      sections[idx]?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    e.preventDefault();
    scrollDriver.jumpToSection(idx, sections.length);
  });
});

// 4. 3D Spatial Flythrough & HTML-in-Canvas vs CSS-3D Fallback
if (!prefersReducedMotion && spatialCanvas && sections.length > 0) {
  const hicSupported = detectHtmlInCanvas(sections[0]);

  if (hicSupported) {
    document.body.classList.add('html-in-canvas-active');
  } else {
    document.body.classList.add('hic-unsupported');
  }

  const cameraRig = createCameraRig(
    sections.length,
    window.innerWidth / Math.max(window.innerHeight, 1)
  );
  const spatialScene = createSpatialScene(spatialCanvas, sections.length, cameraRig.camera);

  const hicController = hicSupported
    ? initHtmlInCanvas(spatialScene.scene, sections)
    : null;

  window.addEventListener('resize', () => {
    spatialScene.resize();
    cameraRig.resize(window.innerWidth / Math.max(window.innerHeight, 1));
  });

  let lastTime = performance.now();
  let lastRenderedT = -1;
  let lastNearestIndex = -1;
  let lastBgRender = 0;
  let rafId = 0;

  function tick(now) {
    if (document.hidden) {
      rafId = 0;
      return;
    }
    rafId = requestAnimationFrame(tick);

    const dt = Math.min(Math.max((now - lastTime) / 1000, 0.001), 0.1);
    lastTime = now;

    const currentT = scrollDriver.update(dt);
    const scrollChanged = Math.abs(currentT - lastRenderedT) > 1e-5;

    // Only update camera, monolith DOM transforms, and HUD when scroll progress changes
    if (scrollChanged) {
      lastRenderedT = currentT;
      const activeFloat = currentT * (sections.length - 1);

      cameraRig.update(currentT);

      if (hicController) {
        hicController.update(activeFloat);
      }
      const nearestIndex = updateMonolithSections(sections, activeFloat, !hicSupported);

      // Update HUD (compositor-only scaleX for progress bar)
      const zMeters = (-activeFloat * 22).toFixed(1);
      hudDepthReadout.textContent = `${zMeters}m`;
      hudProgressFill.style.transform = `scaleX(${currentT.toFixed(4)})`;

      if (nearestIndex !== lastNearestIndex) {
        lastNearestIndex = nearestIndex;
        hudNodes.forEach((node, i) => {
          node.classList.toggle('active', i === nearestIndex);
        });
        if (sections[nearestIndex]) {
          activeSectionName.textContent = sections[nearestIndex].dataset.name || '';
        }
      }
    }

    // Full 60fps while scrolling; throttle idle ambient background to ~30fps
    if (scrollChanged || now - lastBgRender >= 33) {
      lastBgRender = now;
      spatialScene.update(now * 0.001);
      spatialScene.renderer.render(spatialScene.scene, cameraRig.camera);
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !rafId) {
      lastTime = performance.now();
      rafId = requestAnimationFrame(tick);
    }
  });

  rafId = requestAnimationFrame(tick);
}

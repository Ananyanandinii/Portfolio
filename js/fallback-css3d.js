/**
 * Smoothstep helper matching GLSL smoothstep(edge0, edge1, x)
 */
export function smoothstep(edge0, edge1, x) {
  const t = Math.min(Math.max((x - edge0) / (edge1 - edge0), 0), 1);
  return t * t * (3 - 2 * t);
}

/**
 * CSS-3D translateZ fallback & active section interactivity sync.
 * When HIC is unsupported, transforms each monolith in CSS 3D perspective.
 * When HIC IS active, still manages active pointer-events & smoothstep opacity.
 */
export function updateMonolithSections(sections, activeFloat, useCss3DTransforms) {
  const nearestIndex = Math.round(activeFloat);

  for (let i = 0; i < sections.length; i++) {
    const sec = sections[i];
    const isActive = i === nearestIndex;

    if (useCss3DTransforms) {
      const delta = i - activeFloat;
      const closeness = 1 - Math.abs(delta);
      const opacity = smoothstep(0.5, 0.85, closeness);
      const visible = opacity > 0.005 && delta >= -0.85 && delta <= 1.35;

      const visStr = visible ? 'visible' : 'hidden';
      if (sec._lastVisible !== visStr) {
        sec.style.visibility = visStr;
        sec.style.willChange = visible ? 'transform, opacity' : 'auto';
        sec._lastVisible = visStr;
      }

      if (visible) {
        const opStr = opacity.toFixed(3);
        if (sec._lastOpacity !== opStr) {
          sec.style.opacity = opStr;
          sec._lastOpacity = opStr;
        }

        const translateY = delta * 35;
        const translateZ = -delta * 780;
        const rotateX = delta * 3.5;
        const tfStr = `translate3d(0, ${translateY.toFixed(1)}px, ${translateZ.toFixed(1)}px) rotateX(${rotateX.toFixed(2)}deg)`;
        if (sec._lastTransform !== tfStr) {
          sec.style.transform = tfStr;
          sec._lastTransform = tfStr;
        }
      } else if (sec._lastOpacity !== '0') {
        sec.style.opacity = '0';
        sec._lastOpacity = '0';
      }
    } else {
      // HIC mode: keep active DOM section interactive on top
      const opStr = isActive ? '1' : '0';
      const visStr = isActive ? 'visible' : 'hidden';
      if (sec._lastOpacity !== opStr) {
        sec.style.opacity = opStr;
        sec._lastOpacity = opStr;
      }
      if (sec._lastVisible !== visStr) {
        sec.style.visibility = visStr;
        sec._lastVisible = visStr;
      }
      if (sec._lastTransform !== 'none') {
        sec.style.transform = 'none';
        sec._lastTransform = 'none';
      }
    }

    if (sec._lastActive !== isActive) {
      sec.classList.toggle('is-active', isActive);
      sec._lastActive = isActive;
    }
  }

  return nearestIndex;
}

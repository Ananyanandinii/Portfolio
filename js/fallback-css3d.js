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

  sections.forEach((sec, i) => {
    const delta = i - activeFloat;
    const closeness = 1 - Math.abs(delta);
    const opacity = smoothstep(0.5, 0.85, closeness);

    if (useCss3DTransforms) {
      const translateY = delta * 35;
      const translateZ = -delta * 780;
      const rotateX = delta * 3.5;

      sec.style.opacity = opacity.toFixed(3);
      sec.style.transform = `translate3d(0, ${translateY.toFixed(1)}px, ${translateZ.toFixed(1)}px) rotateX(${rotateX.toFixed(2)}deg)`;
      sec.style.visibility = delta < -0.85 || delta > 1.35 ? 'hidden' : 'visible';
    } else {
      // HIC mode: keep active DOM section interactive on top
      sec.style.opacity = i === nearestIndex ? '1' : '0';
      sec.style.visibility = i === nearestIndex ? 'visible' : 'hidden';
      sec.style.transform = 'none';
    }

    sec.classList.toggle('is-active', i === nearestIndex);
  });

  return nearestIndex;
}

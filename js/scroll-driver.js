/**
 * Scroll Driver
 * Maps window scroll position to normalized progress t (0..1)
 * with frame-rate-independent exponential smoothing.
 */
export function createScrollDriver() {
  let targetT = 0;
  let currentT = 0;

  function readScroll() {
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    if (maxScroll <= 0) {
      targetT = 0;
      return;
    }
    targetT = Math.min(Math.max(window.scrollY / maxScroll, 0), 1);
  }

  window.addEventListener('scroll', readScroll, { passive: true });
  window.addEventListener('resize', readScroll, { passive: true });
  readScroll();
  currentT = targetT;

  function update(dt) {
    const diff = targetT - currentT;
    if (Math.abs(diff) < 0.0002) {
      currentT = targetT;
      return currentT;
    }
    const factor = 1 - Math.pow(0.92, Math.min(dt, 0.1) * 60);
    currentT += diff * factor;
    return currentT;
  }

  function jumpToSection(index, totalSections) {
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    const clamped = Math.min(Math.max(index, 0), totalSections - 1);
    const targetScroll = (clamped / Math.max(1, totalSections - 1)) * maxScroll;
    window.scrollTo({ top: targetScroll, behavior: 'smooth' });
  }

  return {
    update,
    jumpToSection,
    getCurrentT: () => currentT,
    getTargetT: () => targetT
  };
}

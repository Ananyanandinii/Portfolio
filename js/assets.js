/**
 * Asset Resolution & Hydration
 * Maps semantic data-asset keys to local /assets/ paths with SVG fallback.
 */
const ASSET_MAP = {
  'hero-1': '/assets/hero/hero-1.jpg',
  'hero-2': '/assets/hero/hero-2.jpg',
  'hero-3': '/assets/hero/hero-3.jpg',
  'hero-4': '/assets/hero/hero-4.jpg',
  'about-portrait': '/assets/about/portrait.jpg',
  'lockin-thumb': '/assets/projects/lockin/thumb.jpg',
  'lockin-banner': '/assets/projects/lockin/solaris-banner.png',
  'lockin-timer': '/assets/projects/lockin/timer.jpg',
  'querio-thumb': '/assets/projects/querio/thumb.jpg',
  'ccatbot-thumb': '/assets/projects/ccatbot/thumb.jpg',
  'ptokenizer-thumb': '/assets/projects/ptokenizer/thumb.jpg',
  'education-banner': '/assets/education/rishihood.jpg',
  'dps-banner': '/assets/education/dps-vasant-kunj.jpg',
  'reveal-1': '/assets/reveal/reveal-1.jpg',
  'ambient-bg': '/assets/bg/ambient-flowers.jpg'
};

export function resolveAsset(key) {
  return ASSET_MAP[key] || '';
}

function makePlaceholderSvg(label) {
  const safe = String(label || 'Asset').replace(/[<>&"']/g, '');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400">
    <rect width="600" height="400" fill="#183326"/>
    <rect x="16" y="16" width="568" height="368" fill="none" stroke="#BF8F93" stroke-opacity="0.35" stroke-dasharray="6 6"/>
    <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#E3A17D" font-family="monospace" font-size="18">${safe}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function hydrateDomAssets() {
  document.querySelectorAll('img[data-asset]').forEach((img) => {
    const key = img.getAttribute('data-asset');
    const url = resolveAsset(key);
    img.decoding = 'async';
    img.onerror = () => {
      img.onerror = null;
      img.src = makePlaceholderSvg(key);
    };
    if (url) {
      img.src = url;
    } else {
      img.src = makePlaceholderSvg(key);
    }
  });
}

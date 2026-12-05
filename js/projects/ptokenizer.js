/**
 * PTokenizer (Pokemonizer) Interactive Micro-Preview
 * Splits live input into color-coded elemental badges and renders
 * an SVG force-directed graph with consecutive dashed links,
 * a quadratic arc cross-link from first -> last, and circle nodes.
 */
export function initPTokenizerProject() {
  const ptokInput = document.getElementById('ptok-input');
  const ptokTokens = document.getElementById('ptok-tokens');
  const ptokGraph = document.getElementById('ptok-graph');

  if (!ptokInput || !ptokTokens || !ptokGraph) return;

  const ELEMENTS = [
    { cls: 'elem-green', type: 'Flora', color: '#4e8c6f' },
    { cls: 'elem-lake', type: 'Aether', color: '#BF8F93' },
    { cls: 'elem-salmon', type: 'Ember', color: '#E3A17D' }
  ];

  function renderTokenizer() {
    const raw = ptokInput.value.trim();
    const words = raw ? raw.split(/\s+/).slice(0, 8) : [];

    ptokTokens.innerHTML = '';
    ptokGraph.innerHTML = '';

    if (words.length === 0) return;

    const nodes = words.map((w, i) => {
      const el = ELEMENTS[(w.length + i) % ELEMENTS.length];
      const badge = document.createElement('span');
      badge.className = `ptok-badge ${el.cls}`;

      const wordSpan = document.createElement('span');
      wordSpan.textContent = w;

      const typeSpan = document.createElement('span');
      typeSpan.style.opacity = '0.6';
      typeSpan.style.fontSize = '0.55rem';
      typeSpan.textContent = `#${el.type}`;

      badge.appendChild(wordSpan);
      badge.appendChild(typeSpan);
      ptokTokens.appendChild(badge);

      const x = words.length === 1 ? 130 : 18 + (i / (words.length - 1)) * 224;
      const y = 31 + Math.sin(i * 1.7 + w.length) * 16;
      return { x, y, el };
    });

    // Dashed links between consecutive tokens
    for (let i = 0; i < nodes.length - 1; i++) {
      const a = nodes[i];
      const b = nodes[i + 1];
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', a.x);
      line.setAttribute('y1', a.y);
      line.setAttribute('x2', b.x);
      line.setAttribute('y2', b.y);
      line.setAttribute('stroke', i % 2 === 0 ? '#BF8F93' : '#E3A17D');
      line.setAttribute('stroke-width', '1.4');
      line.setAttribute('stroke-dasharray', '3 3');
      line.setAttribute('opacity', '0.75');
      ptokGraph.appendChild(line);
    }

    // Quadratic arc cross-link from first -> last
    if (nodes.length > 2) {
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      const arc = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      arc.setAttribute('d', `M ${first.x} ${first.y} Q 130 4 ${last.x} ${last.y}`);
      arc.setAttribute('fill', 'none');
      arc.setAttribute('stroke', 'rgba(227, 161, 125, 0.45)');
      arc.setAttribute('stroke-width', '1');
      ptokGraph.appendChild(arc);
    }

    // Circle nodes at each token
    nodes.forEach((n) => {
      const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      circle.setAttribute('cx', n.x);
      circle.setAttribute('cy', n.y);
      circle.setAttribute('r', '4.5');
      circle.setAttribute('fill', n.el.color);
      ptokGraph.appendChild(circle);
    });
  }

  ptokInput.addEventListener('input', renderTokenizer);
  renderTokenizer();
}

/**
 * LegalConnect CaseGraph Interactive Visualizer
 * 12 Node Types • 16 Edge Types • Evidentiary Gap Highlighter
 */

const NODE_COLORS = {
  MATTER: '#0B192C',
  PARTY: '#1E3E62',
  ADVOCATE: '#D4AF37',
  COURT_FORUM: '#475569',
  CLAIM: '#D97706',
  FACT: '#2563EB',
  EVIDENCE_DOCUMENT: '#059669',
  DOCUMENT_HASH: '#10B981',
  STATUTORY_SECTION: '#7C3AED',
  PRECEDENT_CITATION: '#0284C7',
  COURT_ORDER: '#0D9488',
  PROCEDURAL_DEADLINE: '#DC2626'
};

class CaseGraphVisualizer {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    this.nodes = [];
    this.edges = [];
  }

  render(graphData) {
    if (!this.container) return;
    this.nodes = graphData.nodes || [];
    this.edges = graphData.edges || [];

    const width = this.container.clientWidth || 800;
    const height = 380;

    // Check for evidentiary gaps (Claims lacking evidence)
    const claimNodes = this.nodes.filter(n => n.nodeType === 'CLAIM' || n.node_type === 'CLAIM');
    const substantiatedClaimIds = new Set(
      this.edges
        .filter(e => (e.edgeType || e.edge_type) === 'SUBSTANTIATED_BY')
        .map(e => e.sourceNodeId || e.source_node_id)
    );

    const hasGap = claimNodes.some(c => !substantiatedClaimIds.has(c.id));
    const gapAlertEl = document.getElementById('casegraphGapAlert');
    if (gapAlertEl) {
      gapAlertEl.style.display = hasGap ? 'flex' : 'none';
    }

    // Auto-layout positions in a circular or layered network
    const centerX = width / 2;
    const centerY = height / 2;
    const radius = Math.min(width, height) * 0.38;

    const positionedNodes = this.nodes.map((node, index) => {
      const angle = (index / Math.max(1, this.nodes.length)) * 2 * Math.PI;
      const x = centerX + radius * Math.cos(angle);
      const y = centerY + radius * Math.sin(angle);
      return { ...node, x, y };
    });

    // Create SVG markup
    let svgHtml = `
      <svg width="100%" height="100%" viewBox="0 0 ${width} ${height}" style="overflow: visible;">
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="22" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#64748B"/>
          </marker>
        </defs>
    `;

    // Render Edges
    for (const edge of this.edges) {
      const srcId = edge.sourceNodeId || edge.source_node_id;
      const tgtId = edge.targetNodeId || edge.target_node_id;
      const src = positionedNodes.find(n => n.id === srcId);
      const tgt = positionedNodes.find(n => n.id === tgtId);

      if (src && tgt) {
        const edgeType = edge.edgeType || edge.edge_type || 'CONNECTED_TO';
        svgHtml += `
          <g class="graph-edge">
            <line x1="${src.x}" y1="${src.y}" x2="${tgt.x}" y2="${tgt.y}" stroke="#334155" stroke-width="1.5" marker-end="url(#arrow)" />
            <text x="${(src.x + tgt.x) / 2}" y="${(src.y + tgt.y) / 2 - 4}" fill="#94A3B8" font-size="9" text-anchor="middle" font-family="monospace">
              ${edgeType}
            </text>
          </g>
        `;
      }
    }

    // Render Nodes
    for (const node of positionedNodes) {
      const type = node.nodeType || node.node_type || 'MATTER';
      const color = NODE_COLORS[type] || '#475569';
      const label = node.label || type;
      const isUnsubstantiated = type === 'CLAIM' && !substantiatedClaimIds.has(node.id);

      svgHtml += `
        <g class="graph-node" style="cursor: pointer;" onclick="window.casegraphVis.onNodeClick('${node.id}')">
          <circle cx="${node.x}" cy="${node.y}" r="${isUnsubstantiated ? 18 : 16}" fill="${color}" stroke="${isUnsubstantiated ? '#DC2626' : '#FFFFFF'}" stroke-width="${isUnsubstantiated ? 3 : 1.5}" />
          ${isUnsubstantiated ? `<circle cx="${node.x}" cy="${node.y}" r="23" fill="none" stroke="#DC2626" stroke-width="1" stroke-dasharray="3,3" opacity="0.8"/>` : ''}
          <text x="${node.x}" y="${node.y + 28}" fill="#E2E8F0" font-size="11" font-weight="600" text-anchor="middle">
            ${label.length > 20 ? label.slice(0, 18) + '...' : label}
          </text>
          <text x="${node.x}" y="${node.y + 39}" fill="#94A3B8" font-size="9" text-anchor="middle">
            [${type}]
          </text>
        </g>
      `;
    }

    svgHtml += `</svg>`;
    this.container.innerHTML = svgHtml;
  }

  onNodeClick(nodeId) {
    const node = this.nodes.find(n => n.id === nodeId);
    if (!node) return;
    const type = node.nodeType || node.node_type;
    const label = node.label;
    alert(`CaseGraph Node Inspector:\n\nType: ${type}\nLabel: ${label}\nID: ${node.id}`);
  }
}

window.CaseGraphVisualizer = CaseGraphVisualizer;

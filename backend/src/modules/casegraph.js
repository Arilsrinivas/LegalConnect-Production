/**
 * LegalConnect CaseGraph Persistent Knowledge Topology
 * 12 Node Types & 16 Edge Types • Graph Mutations • Evidentiary Gap Detector
 */

const { getDatabase } = require('../db');
const { recordAuditEvent } = require('../audit');

const NODE_TYPES = [
  'MATTER', 'PARTY', 'ADVOCATE', 'COURT_FORUM', 'CLAIM', 'FACT',
  'EVIDENCE_DOCUMENT', 'DOCUMENT_HASH', 'STATUTORY_SECTION',
  'PRECEDENT_CITATION', 'COURT_ORDER', 'PROCEDURAL_DEADLINE'
];

const EDGE_TYPES = [
  'BINDS_PARTY', 'REPRESENTED_BY', 'FILED_IN', 'HAS_CLAIM',
  'ASSERTED_BY', 'ASSERTED_AGAINST', 'SUBSTANTIATED_BY', 'HAS_HASH_DIGEST',
  'GOVERNED_BY', 'PRECEDENT_AUTHORITY', 'ISSUED_ORDER', 'NEXT_PROCEDURAL_STEP',
  'CALCULATES_DEADLINE', 'CONTRADICTS_FACT', 'CORROBORATES_FACT', 'TRANSITIONED_TO'
];

async function getCaseGraphTopology(req, res) {
  try {
    const { id } = req.params;
    const db = await getDatabase();

    const nodesRes = await db.query(
      `SELECT id, node_type as "type", label, properties FROM case_graph_nodes WHERE matter_id = $1;`,
      [id]
    );
    const edgesRes = await db.query(
      `SELECT id, source_node_id as "source", target_node_id as "target", edge_type as "type", properties 
       FROM case_graph_edges WHERE matter_id = $1;`,
      [id]
    );

    return res.status(200).json({
      matterId: id,
      nodes: nodesRes.rows,
      edges: edgesRes.rows
    });
  } catch (err) {
    return res.status(500).json({ code: 'CASEGRAPH_QUERY_FAILED', message: err.message });
  }
}

async function addNode(req, res) {
  try {
    const { id } = req.params;
    const { nodeType, label, properties = {} } = req.body;

    if (!NODE_TYPES.includes(nodeType)) {
      return res.status(400).json({ code: 'INVALID_NODE_TYPE', message: `nodeType must be one of: ${NODE_TYPES.join(', ')}` });
    }

    const db = await getDatabase();
    const result = await db.query(
      `INSERT INTO case_graph_nodes (matter_id, node_type, label, properties)
       VALUES ($1, $2, $3, $4)
       RETURNING id, node_type as "type", label, properties, created_at as "createdAt";`,
      [id, nodeType, label, JSON.stringify(properties)]
    );

    return res.status(201).json(result.rows[0]);
  } catch (err) {
    return res.status(500).json({ code: 'ADD_NODE_FAILED', message: err.message });
  }
}

async function addEdge(req, res) {
  try {
    const { id } = req.params;
    const { sourceNodeId, targetNodeId, edgeType, properties = {} } = req.body;

    if (!EDGE_TYPES.includes(edgeType)) {
      return res.status(400).json({ code: 'INVALID_EDGE_TYPE', message: `edgeType must be one of: ${EDGE_TYPES.join(', ')}` });
    }

    const db = await getDatabase();
    const result = await db.query(
      `INSERT INTO case_graph_edges (matter_id, source_node_id, target_node_id, edge_type, properties)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (source_node_id, target_node_id, edge_type) DO UPDATE SET properties = EXCLUDED.properties
       RETURNING id, source_node_id as "source", target_node_id as "target", edge_type as "type", properties;`,
      [id, sourceNodeId, targetNodeId, edgeType, JSON.stringify(properties)]
    );

    return res.status(201).json(result.rows[0]);
  } catch (err) {
    return res.status(500).json({ code: 'ADD_EDGE_FAILED', message: err.message });
  }
}

// Evidentiary Gap Detector
async function detectEvidentiaryGaps(matterId) {
  const db = await getDatabase();
  // Find all CLAIM nodes in this matter that lack a SUBSTANTIATED_BY edge to an EVIDENCE_DOCUMENT
  const query = `
    SELECT c.id as "claimId", c.label as "claimLabel"
    FROM case_graph_nodes c
    WHERE c.matter_id = $1 AND c.node_type = 'CLAIM'
    AND NOT EXISTS (
      SELECT 1 FROM case_graph_edges e
      JOIN case_graph_nodes doc ON e.target_node_id = doc.id
      WHERE e.source_node_id = c.id 
      AND e.edge_type = 'SUBSTANTIATED_BY' 
      AND doc.node_type = 'EVIDENCE_DOCUMENT'
    );
  `;
  const res = await db.query(query, [matterId]);
  return res.rows.map(r => ({
    claimId: r.claimId,
    claimLabel: r.claimLabel,
    gapStatus: 'UNSUBSTANTIATED',
    recommendation: `Upload supporting contract, bank statement, or electronic correspondence to substantiate claim "${r.claimLabel}".`
  }));
}

// Case Readiness Engine (0 - 100%)
async function calculateCaseReadiness(matterId) {
  const db = await getDatabase();
  const claimsCountRes = await db.query("SELECT COUNT(*) as count FROM case_graph_nodes WHERE matter_id = $1 AND node_type = 'CLAIM';", [matterId]);
  const claimsCount = parseInt(claimsCountRes.rows[0].count, 10);

  if (claimsCount === 0) return { score: 50, breakdown: 'Basic matter metadata initialized' };

  const gaps = await detectEvidentiaryGaps(matterId);
  const substantiatedCount = claimsCount - gaps.length;
  const score = Math.round((substantiatedCount / claimsCount) * 100);

  return {
    score,
    claimsCount,
    substantiatedCount,
    gapsCount: gaps.length,
    evidentiaryGaps: gaps
  };
}

module.exports = {
  NODE_TYPES,
  EDGE_TYPES,
  getCaseGraphTopology,
  addNode,
  addEdge,
  detectEvidentiaryGaps,
  calculateCaseReadiness
};
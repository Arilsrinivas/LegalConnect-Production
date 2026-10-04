/**
 * LegalConnect CaseGraph Persistent Knowledge Topology
 * 12 Node Types & 16 Edge Types • Graph Mutations • Evidentiary Gap Detector
 * Evidence Matrix • Case Readiness Engine • Next-Action Engine • Tasks & Deadlines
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
async function calculateCaseReadiness(arg, res) {
  if (res && typeof res.status === 'function') {
    return getCaseReadinessHandler(arg, res);
  }
  const matterId = typeof arg === 'string' ? arg : (arg && arg.params ? arg.params.id : null);
  const db = await getDatabase();
  const claimsCountRes = await db.query("SELECT COUNT(*) as count FROM case_graph_nodes WHERE matter_id = $1 AND node_type = 'CLAIM';", [matterId]);
  const claimsCount = parseInt(claimsCountRes.rows[0].count, 10);

  if (claimsCount === 0) {
    return {
      score: 50,
      readinessScore: 50,
      breakdown: 'Basic matter metadata initialized',
      missingEvidenceGaps: [],
      evidentiaryGaps: [],
      strengths: ['Initial intake captured and legal matter created']
    };
  }

  const gaps = await detectEvidentiaryGaps(matterId);
  const substantiatedCount = claimsCount - gaps.length;
  const score = Math.round((substantiatedCount / claimsCount) * 100);

  return {
    score,
    readinessScore: score,
    claimsCount,
    substantiatedCount,
    gapsCount: gaps.length,
    missingEvidenceGaps: gaps,
    evidentiaryGaps: gaps,
    strengths: substantiatedCount > 0
      ? ['Substantiated claims backed by electronic evidence records']
      : ['Matter workspace initialized with primary actionable claim']
  };
}

async function getCaseReadinessHandler(req, res) {
  try {
    const { id } = req.params;
    const readiness = await calculateCaseReadiness(id);
    return res.status(200).json(readiness);
  } catch (err) {
    return res.status(500).json({ code: 'READINESS_CHECK_FAILED', message: err.message });
  }
}

// Evidence Matrix Handler
async function getEvidenceMatrixHandler(req, res) {
  try {
    const { id } = req.params;
    const db = await getDatabase();

    const query = `
      SELECT 
        c.id as "claimId",
        c.label as "claimTitle",
        e_doc.id as "documentId",
        e_doc.file_name as "documentFileName",
        e_doc.classification as "documentClassification",
        h.sha256_hex as "sha256Hash",
        cert.certificate_number as "bsaCertificateNumber",
        s.label as "governingStatute"
      FROM case_graph_nodes c
      LEFT JOIN case_graph_edges e_sub ON c.id = e_sub.source_node_id AND e_sub.edge_type = 'SUBSTANTIATED_BY'
      LEFT JOIN case_graph_nodes n_doc ON e_sub.target_node_id = n_doc.id
      LEFT JOIN evidence_documents e_doc ON e_doc.matter_id = c.matter_id AND (e_doc.file_name ILIKE '%' || n_doc.label || '%' OR e_doc.id::text = n_doc.properties->>'documentId')
      LEFT JOIN document_hashes h ON e_doc.id = h.document_id
      LEFT JOIN bsa_certificates cert ON e_doc.id = cert.document_id
      LEFT JOIN case_graph_edges e_gov ON c.id = e_gov.source_node_id AND e_gov.edge_type = 'GOVERNED_BY'
      LEFT JOIN case_graph_nodes s ON e_gov.target_node_id = s.id
      WHERE c.matter_id = $1 AND c.node_type = 'CLAIM';
    `;
    const result = await db.query(query, [id]);

    const claimsMap = {};
    for (const row of result.rows) {
      if (!claimsMap[row.claimId]) {
        claimsMap[row.claimId] = {
          claimId: row.claimId,
          claimTitle: row.claimTitle,
          governingStatute: row.governingStatute || 'Not Linked',
          status: row.documentId ? 'SUBSTANTIATED' : 'EVIDENTIARY_GAP',
          evidence: []
        };
      }
      if (row.documentId) {
        claimsMap[row.claimId].evidence.push({
          documentId: row.documentId,
          fileName: row.documentFileName,
          classification: row.documentClassification,
          sha256Hash: row.sha256Hash,
          bsaCertificateNumber: row.bsaCertificateNumber
        });
      }
    }

    const matrix = Object.values(claimsMap);
    return res.status(200).json({
      matterId: id,
      matrix,
      claims: matrix
    });
  } catch (err) {
    return res.status(500).json({ code: 'EVIDENCE_MATRIX_FAILED', message: err.message });
  }
}

// Next-Action Engine
async function getNextActionsHandler(req, res) {
  try {
    const { id } = req.params;
    const db = await getDatabase();

    const mRes = await db.query('SELECT status, matter_type FROM matters WHERE id = $1', [id]);
    if (mRes.rows.length === 0) {
      return res.status(404).json({ code: 'MATTER_NOT_FOUND', message: 'Matter workspace not found' });
    }
    const matter = mRes.rows[0];

    const actions = [];
    const readiness = await calculateCaseReadiness(id);

    if (readiness.gapsCount > 0) {
      actions.push({
        actionCode: 'CURE_EVIDENTIARY_GAPS',
        priority: 'HIGH',
        title: 'Cure Evidentiary Gaps',
        description: `Upload primary documents for ${readiness.gapsCount} unsubstantiated claims to build court-admissible dossier.`,
        targetPhase: matter.status
      });
    }

    if (matter.status === 'SEEKER_CONSENTED') {
      actions.push({
        actionCode: 'MATCH_ADVOCATE',
        priority: 'HIGH',
        title: 'Schedule Consultation with Enrolled KSBC Advocate',
        description: 'Explore factual directory to match with verified advocate for pre-litigation notice dispatch.',
        targetPhase: 'ADVOCATE_MATCHED'
      });
    } else if (matter.status === 'ADVOCATE_MATCHED') {
      actions.push({
        actionCode: 'ISSUE_STATUTORY_DEMAND_NOTICE',
        priority: 'URGENT',
        title: 'Issue Statutory Demand Notice',
        description: 'Draft and dispatch written statutory notice via Registered Post A/D or Speed Post to trigger 15-day rectification window.',
        targetPhase: 'PRE_LITIGATION_NOTICE'
      });
    } else if (matter.status === 'PRE_LITIGATION_NOTICE') {
      actions.push({
        actionCode: 'PREPARE_COURT_PLEADINGS',
        priority: 'MEDIUM',
        title: 'Draft Formal Complaint / Plaint',
        description: 'Compile CaseGraph nodes, generate draft BSA Section 63 Schedule certificate, and file before designated court.',
        targetPhase: 'FILED_IN_COURT'
      });
    }

    return res.status(200).json({
      matterId: id,
      actions
    });
  } catch (err) {
    return res.status(500).json({ code: 'NEXT_ACTIONS_FAILED', message: err.message });
  }
}

// Tasks Management
async function createTask(req, res) {
  try {
    const { id } = req.params;
    const { title, description, assignedToUserId, priority = 'MEDIUM', dueDate } = req.body;
    const db = await getDatabase();

    const result = await db.query(
      `INSERT INTO matter_tasks (matter_id, title, description, assigned_to_user_id, created_by_user_id, priority, due_date)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, title, description, status, priority, due_date as "dueDate", created_at as "createdAt";`,
      [id, title, description, assignedToUserId || req.user.id, req.user.id, priority, dueDate || null]
    );

    return res.status(201).json(result.rows[0]);
  } catch (err) {
    return res.status(500).json({ code: 'CREATE_TASK_FAILED', message: err.message });
  }
}

async function listTasks(req, res) {
  try {
    const { id } = req.params;
    const db = await getDatabase();
    const result = await db.query(
      `SELECT t.id, t.title, t.description, t.status, t.priority, t.due_date as "dueDate", 
              t.created_at as "createdAt", u.full_name as "assignedToName"
       FROM matter_tasks t
       LEFT JOIN users u ON t.assigned_to_user_id = u.id
       WHERE t.matter_id = $1
       ORDER BY t.created_at DESC;`,
      [id]
    );
    return res.status(200).json(result.rows);
  } catch (err) {
    return res.status(500).json({ code: 'LIST_TASKS_FAILED', message: err.message });
  }
}

async function updateTaskStatus(req, res) {
  try {
    const { id, taskId } = req.params;
    const { status } = req.body;
    const db = await getDatabase();
    const completedAt = status === 'COMPLETED' ? new Date().toISOString() : null;

    const result = await db.query(
      `UPDATE matter_tasks 
       SET status = $1, completed_at = $2, updated_at = CURRENT_TIMESTAMP
       WHERE id::text = $3 AND matter_id::text = $4
       RETURNING id, title, status, completed_at as "completedAt";`,
      [status, completedAt, taskId, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ code: 'TASK_NOT_FOUND', message: 'Task not found in this matter workspace' });
    }

    return res.status(200).json(result.rows[0]);
  } catch (err) {
    return res.status(500).json({ code: 'UPDATE_TASK_FAILED', message: err.message });
  }
}

// Deadlines Management
async function createDeadline(req, res) {
  try {
    const { id } = req.params;
    const { title, statutoryBasis, deadlineDate, reminderDaysBefore = 7, notes } = req.body;
    const db = await getDatabase();

    const result = await db.query(
      `INSERT INTO matter_deadlines (matter_id, title, statutory_basis, deadline_date, reminder_days_before, notes)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, title, statutory_basis as "statutoryBasis", deadline_date as "deadlineDate", reminder_days_before as "reminderDaysBefore", status, created_at as "createdAt";`,
      [id, title, statutoryBasis, deadlineDate, reminderDaysBefore, notes || null]
    );

    return res.status(201).json(result.rows[0]);
  } catch (err) {
    return res.status(500).json({ code: 'CREATE_DEADLINE_FAILED', message: err.message });
  }
}

async function listDeadlines(req, res) {
  try {
    const { id } = req.params;
    const db = await getDatabase();
    const result = await db.query(
      `SELECT id, title, statutory_basis as "statutoryBasis", deadline_date as "deadlineDate", 
              reminder_days_before as "reminderDaysBefore", status, notes, created_at as "createdAt"
       FROM matter_deadlines
       WHERE matter_id = $1
       ORDER BY deadline_date ASC;`,
      [id]
    );
    return res.status(200).json(result.rows);
  } catch (err) {
    return res.status(500).json({ code: 'LIST_DEADLINES_FAILED', message: err.message });
  }
}

// Lawyer Instructions Management
async function recordLawyerInstruction(req, res) {
  try {
    const { id } = req.params;
    const { advocateUserId, scopeOfRepresentation, specificInstructions } = req.body;
    const db = await getDatabase();

    const result = await db.query(
      `INSERT INTO lawyer_instructions (matter_id, litigant_user_id, advocate_user_id, scope_of_representation, specific_instructions)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, scope_of_representation as "scopeOfRepresentation", specific_instructions as "specificInstructions", is_privileged as "isPrivileged", status, client_acknowledged_at as "clientAcknowledgedAt";`,
      [id, req.user.id, advocateUserId, scopeOfRepresentation, specificInstructions]
    );

    return res.status(201).json(result.rows[0]);
  } catch (err) {
    return res.status(500).json({ code: 'RECORD_INSTRUCTION_FAILED', message: err.message });
  }
}

async function listLawyerInstructions(req, res) {
  try {
    const { id } = req.params;
    const db = await getDatabase();
    const result = await db.query(
      `SELECT i.id, i.scope_of_representation as "scopeOfRepresentation", i.specific_instructions as "specificInstructions",
              i.is_privileged as "isPrivileged", i.status, i.client_acknowledged_at as "clientAcknowledgedAt",
              u_lit.full_name as "litigantName", u_adv.full_name as "advocateName"
       FROM lawyer_instructions i
       JOIN users u_lit ON i.litigant_user_id = u_lit.id
       JOIN users u_adv ON i.advocate_user_id = u_adv.id
       WHERE i.matter_id = $1
       ORDER BY i.client_acknowledged_at DESC;`,
      [id]
    );
    return res.status(200).json(result.rows);
  } catch (err) {
    return res.status(500).json({ code: 'LIST_INSTRUCTIONS_FAILED', message: err.message });
  }
}

async function signLawyerInstruction(req, res) {
  try {
    const { id, instructionId } = req.params;
    const db = await getDatabase();
    const result = await db.query(
      `UPDATE lawyer_instructions
       SET status = 'ACKNOWLEDGED', client_acknowledged_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND matter_id = $2
       RETURNING *;`,
      [instructionId, id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ code: 'INSTRUCTION_NOT_FOUND', message: 'Lawyer instruction record not found' });
    }
    return res.status(200).json({ message: 'Instruction acknowledged and signed by litigant', instruction: result.rows[0] });
  } catch (err) {
    return res.status(500).json({ code: 'SIGN_INSTRUCTION_FAILED', message: err.message });
  }
}

module.exports = {
  NODE_TYPES,
  EDGE_TYPES,
  getCaseGraphTopology,
  addNode,
  addEdge,
  detectEvidentiaryGaps,
  calculateCaseReadiness,
  getCaseReadinessHandler,
  calculateCaseReadinessHandler: getCaseReadinessHandler,
  getEvidenceMatrix: getEvidenceMatrixHandler,
  getEvidenceMatrixHandler,
  getNextActions: getNextActionsHandler,
  getNextActionsHandler,
  createTask,
  listTasks,
  updateTask: updateTaskStatus,
  updateTaskStatus,
  createDeadline,
  listDeadlines,
  recordLawyerInstruction,
  createLawyerInstruction: recordLawyerInstruction,
  listLawyerInstructions,
  signLawyerInstruction
};
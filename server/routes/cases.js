import express from 'express';
import { pool, withTransaction, logAudit } from '../db.js';

const router = express.Router();

function normalizeCaseStatus(rawStatus) {
  const upper = String(rawStatus || 'OPEN').trim().toUpperCase().replace(/\s+/g, '_');
  if (upper === 'UNDER_REVIEW' || upper === 'IN_PROGRESS') return 'UNDER_REVIEW';
  if (upper === 'CLOSED' || upper === 'RESOLVED') return 'CLOSED';
  return 'OPEN';
}

// GET /api/cases (UC6: Cases joined with case_entity & entity)
router.get('/', async (_req, res) => {
  try {
    const [cases] = await pool.query('SELECT * FROM audit_case ORDER BY case_id DESC');
    const [memberships] = await pool.query(`
      SELECT
        ce.case_id,
        e.entity_id,
        e.entity_type,
        e.name,
        e.risk_score,
        e.gst_number,
        e.phone,
        e.bank_account
      FROM case_entity ce
      JOIN entity e ON ce.entity_id = e.entity_id
      ORDER BY ce.case_id, e.entity_id
    `);

    const byCase = new Map();
    for (const row of memberships) {
      if (!byCase.has(row.case_id)) byCase.set(row.case_id, []);
      byCase.get(row.case_id).push(row);
    }

    const enriched = cases.map((c) => ({
      ...c,
      linkedEntities: byCase.get(c.case_id) || [],
    }));

    return res.json({ cases: enriched });
  } catch (err) {
    console.error('Fetch cases error:', err);
    return res.status(500).json({ error: 'Failed to fetch audit cases.' });
  }
});

// POST /api/cases
router.post('/', async (req, res) => {
  try {
    const body = req.body || {};
    const title = String(body.title || body.name || '').trim().slice(0, 150);
    if (!title) {
      return res.status(400).json({ error: 'Case title is required.' });
    }

    const caseId = String(body.case_id || body.id || `CASE-${Date.now()}`).slice(0, 32);
    const fraudType = String(body.fraud_type || body.type || 'Procurement Fraud').slice(0, 50);
    const status = normalizeCaseStatus(body.status);
    const maxAuditors = Math.max(1, Number(body.max_auditors || 2) || 2);
    const entityIds = Array.isArray(body.entityIds) ? body.entityIds : [];

    const createdCase = await withTransaction(async (conn) => {
      await conn.query(
        `INSERT INTO audit_case (case_id, title, fraud_type, status, max_auditors)
         VALUES (?, ?, ?, ?, ?)`,
        [caseId, title, fraudType, status, maxAuditors]
      );

      for (const rawEntityId of entityIds) {
        const entityId = String(rawEntityId);
        // Enforce 1 active case per entity (Report Section 3.3 / UC6)
        const [activeCheck] = await conn.query(
          `SELECT ac.case_id
           FROM case_entity ce
           JOIN audit_case ac ON ce.case_id = ac.case_id
           WHERE ce.entity_id = ? AND ac.status <> 'CLOSED' AND ac.case_id <> ?`,
          [entityId, caseId]
        );
        if (activeCheck.length > 0) {
          throw Object.assign(
            new Error(`Entity ${entityId} is already in active case ${activeCheck[0].case_id}.`),
            { statusCode: 409 }
          );
        }
        await conn.query(
          'INSERT IGNORE INTO case_entity (case_id, entity_id) VALUES (?, ?)',
          [caseId, entityId]
        );
      }

      await logAudit(conn, `CREATED CASE ${caseId}`, caseId);

      const [rows] = await conn.query('SELECT * FROM audit_case WHERE case_id = ?', [caseId]);
      return rows[0];
    });

    return res.status(201).json({ auditCase: createdCase });
  } catch (err) {
    if (err.statusCode === 409) {
      return res.status(409).json({ error: err.message });
    }
    console.error('Create case error:', err);
    return res.status(500).json({ error: err.sqlMessage || 'Failed to create audit case.' });
  }
});

// POST /api/cases/:caseId/entities (UC6: Enforce one active case per entity)
router.post('/:caseId/entities', async (req, res) => {
  try {
    const caseId = String(req.params.caseId);
    const entityId = String(req.body?.entityId || req.body?.entity_id || '').trim();
    if (!entityId) {
      return res.status(400).json({ error: 'entityId is required.' });
    }

    const [activeCases] = await pool.query(
      `SELECT ac.case_id, ac.title
       FROM case_entity ce
       JOIN audit_case ac ON ce.case_id = ac.case_id
       WHERE ce.entity_id = ? AND ac.status <> 'CLOSED'`,
      [entityId]
    );

    if (activeCases.length > 0) {
      return res.status(409).json({
        error: `Entity ${entityId} already belongs to active case ${activeCases[0].case_id} (${activeCases[0].title}). Close that case first.`,
      });
    }

    await pool.query('INSERT INTO case_entity (case_id, entity_id) VALUES (?, ?)', [
      caseId,
      entityId,
    ]);
    await logAudit(pool, `LINKED ${entityId} TO ${caseId}`, caseId);

    const [entityRows] = await pool.query('SELECT * FROM entity WHERE entity_id = ?', [entityId]);
    return res.status(201).json({ caseId, entity: entityRows[0] });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Entity is already assigned to this case.' });
    }
    console.error('Assign case entity error:', err);
    return res.status(500).json({ error: err.sqlMessage || 'Failed to assign entity to case.' });
  }
});

// PATCH /api/cases/:caseId/status
router.patch('/:caseId/status', async (req, res) => {
  try {
    const caseId = String(req.params.caseId);
    const nextStatus = normalizeCaseStatus(req.body?.status);
    await pool.query('UPDATE audit_case SET status = ? WHERE case_id = ?', [nextStatus, caseId]);
    await logAudit(pool, `CASE_${nextStatus} ${caseId}`, caseId);
    return res.json({ caseId, status: nextStatus });
  } catch (err) {
    console.error('Update case status error:', err);
    return res.status(500).json({ error: 'Failed to update case status.' });
  }
});

export default router;

import express from 'express';
import { pool, withTransaction, logAudit } from '../db.js';

const router = express.Router();

function makePairKey(a, b) {
  return [String(a), String(b)].sort().join('::');
}

function sanitizeLabel(rawLabel, fallback = 'AI_SUGGESTED') {
  const str = String(rawLabel || fallback).trim();
  return str.slice(0, 50) || fallback;
}

// GET /api/relationships (UC3: Active edges + label/status summary)
router.get('/', async (_req, res) => {
  try {
    const [relationships] = await pool.query(`
      SELECT r.*, s.name AS source_name, t.name AS target_name
      FROM relationship r
      JOIN entity s ON r.source_id = s.entity_id
      JOIN entity t ON r.target_id = t.entity_id
      WHERE r.status <> 'REJECTED'
      ORDER BY r.link_id
    `);
    const [summary] = await pool.query(`
      SELECT label, status, COUNT(*) AS total
      FROM relationship
      GROUP BY label, status
      ORDER BY label, status
    `);
    return res.json({ relationships, summary });
  } catch (err) {
    console.error('Fetch relationships error:', err);
    return res.status(500).json({ error: 'Failed to fetch relationships.' });
  }
});

// POST /api/relationships (Create a single manual or suggested link)
router.post('/', async (req, res) => {
  try {
    const body = req.body || {};
    const sourceId = String(body.source_id || body.source || '').trim();
    const targetId = String(body.target_id || body.target || '').trim();
    const status = String(body.status || (body.isSuggested ? 'SUGGESTED' : 'APPROVED')).toUpperCase();
    const label = sanitizeLabel(body.label, status === 'SUGGESTED' ? 'SUGGESTED' : 'APPROVED');
    const amount = body.amount ? Number(body.amount) : null;
    const linkId = String(body.link_id || body.id || `LNK-${Date.now()}`).slice(0, 32);

    if (!sourceId || !targetId || sourceId === targetId) {
      return res.status(400).json({ error: 'Valid distinct source_id and target_id are required.' });
    }

    await pool.query(
      `INSERT INTO relationship (link_id, source_id, target_id, label, status, amount)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         label = VALUES(label),
         status = VALUES(status),
         amount = COALESCE(VALUES(amount), amount)`,
      [linkId, sourceId, targetId, label, status, amount && amount > 0 ? amount : null]
    );

    await logAudit(pool, `${status} LINK ${linkId}`, linkId);
    const [rows] = await pool.query('SELECT * FROM relationship WHERE link_id = ?', [linkId]);
    return res.status(201).json({ relationship: rows[0] });
  } catch (err) {
    console.error('Save relationship error:', err);
    return res.status(500).json({ error: err.sqlMessage || 'Failed to save relationship.' });
  }
});

// POST /api/relationships/bulk-suggest (Persist AI-discovered suggested links, skipping existing/rejected pairs)
router.post('/bulk-suggest', async (req, res) => {
  try {
    const suggestions = Array.isArray(req.body?.suggestions) ? req.body.suggestions : [];
    if (suggestions.length === 0) {
      return res.json({ created: [] });
    }

    const [existingRows] = await pool.query(
      'SELECT source_id, target_id FROM relationship'
    );
    const existingPairs = new Set(
      existingRows.map((r) => makePairKey(r.source_id, r.target_id))
    );

    const created = [];
    for (let i = 0; i < suggestions.length; i++) {
      const sug = suggestions[i];
      const sourceId = String(sug.source_id || sug.source || '').trim();
      const targetId = String(sug.target_id || sug.target || '').trim();
      if (!sourceId || !targetId || sourceId === targetId) continue;

      const pairKey = makePairKey(sourceId, targetId);
      if (existingPairs.has(pairKey)) continue;

      const linkId = String(sug.link_id || sug.id || `LNK-AI-${Date.now()}-${i}`).slice(0, 32);
      const label = sanitizeLabel(sug.label, 'AI_SUGGESTED');
      const amount = sug.amount && Number(sug.amount) > 0 ? Number(sug.amount) : null;

      try {
        await pool.query(
          `INSERT INTO relationship (link_id, source_id, target_id, label, status, amount)
           VALUES (?, ?, ?, ?, 'SUGGESTED', ?)`,
          [linkId, sourceId, targetId, label, amount]
        );
        existingPairs.add(pairKey);
        await logAudit(pool, `AI_SUGGESTED ${linkId}`, linkId);
        created.push({
          link_id: linkId,
          source_id: sourceId,
          target_id: targetId,
          label,
          status: 'SUGGESTED',
          amount,
          reasoning: sug.reasoning || '',
        });
      } catch (insertErr) {
        console.warn('Skipped invalid AI suggestion:', sourceId, targetId, insertErr.message);
      }
    }

    return res.status(201).json({ created });
  } catch (err) {
    console.error('Bulk suggest error:', err);
    return res.status(500).json({ error: 'Failed to save AI suggested links.' });
  }
});

// PATCH /api/relationships/:linkId/approve (UC5: Atomic Transaction - approve link + bump both risk scores + audit_log)
router.patch('/:linkId/approve', async (req, res) => {
  const linkId = String(req.params.linkId);
  try {
    const result = await withTransaction(async (conn) => {
      const [rows] = await conn.query(
        'SELECT * FROM relationship WHERE link_id = ? FOR UPDATE',
        [linkId]
      );
      if (rows.length === 0) {
        return { notFound: true };
      }

      const rel = rows[0];
      if (rel.status !== 'SUGGESTED') {
        return { alreadyDecided: true, relationship: rel };
      }

      await conn.query(
        "UPDATE relationship SET status = 'APPROVED' WHERE link_id = ? AND status = 'SUGGESTED'",
        [linkId]
      );
      await conn.query(
        'UPDATE entity SET risk_score = LEAST(100, risk_score + 15) WHERE entity_id = ?',
        [rel.source_id]
      );
      await conn.query(
        'UPDATE entity SET risk_score = LEAST(100, risk_score + 15) WHERE entity_id = ?',
        [rel.target_id]
      );
      await logAudit(conn, `APPROVED ${linkId}`, linkId);

      const [updatedRel] = await conn.query('SELECT * FROM relationship WHERE link_id = ?', [linkId]);
      const [updatedEntities] = await conn.query(
        'SELECT entity_id, risk_score FROM entity WHERE entity_id IN (?, ?)',
        [rel.source_id, rel.target_id]
      );

      return {
        relationship: updatedRel[0],
        updatedEntities,
      };
    });

    if (result.notFound) {
      return res.status(404).json({ error: `Link ${linkId} not found.` });
    }
    if (result.alreadyDecided) {
      return res.status(409).json({ error: `Link ${linkId} was already decided (${result.relationship.status}).` });
    }

    return res.json(result);
  } catch (err) {
    console.error('Approve link transaction failed (rolled back):', err);
    return res.status(500).json({ error: 'Link approval transaction failed and was rolled back.' });
  }
});

// PATCH /api/relationships/:linkId/reject (Transactional rejection + audit_log)
router.patch('/:linkId/reject', async (req, res) => {
  const linkId = String(req.params.linkId);
  try {
    const result = await withTransaction(async (conn) => {
      const [updateRes] = await conn.query(
        "UPDATE relationship SET status = 'REJECTED' WHERE link_id = ? AND status = 'SUGGESTED'",
        [linkId]
      );
      if (updateRes.affectedRows === 0) {
        return { notPending: true };
      }
      await logAudit(conn, `REJECTED ${linkId}`, linkId);
      return { rejected: true, linkId };
    });

    if (result.notPending) {
      // Fallback: if a user deletes an approved edge via reject button, handle cleanly
      const [delRes] = await pool.query('DELETE FROM relationship WHERE link_id = ?', [linkId]);
      if (delRes.affectedRows > 0) {
        await logAudit(pool, `REMOVED ${linkId}`, linkId);
      }
      return res.json({ deleted: delRes.affectedRows > 0, linkId });
    }

    return res.json(result);
  } catch (err) {
    console.error('Reject link transaction failed:', err);
    return res.status(500).json({ error: 'Failed to reject link.' });
  }
});

// DELETE /api/relationships/:linkId
router.delete('/:linkId', async (req, res) => {
  try {
    const linkId = String(req.params.linkId);
    const [result] = await pool.query('DELETE FROM relationship WHERE link_id = ?', [linkId]);
    if (result.affectedRows > 0) {
      await logAudit(pool, `DELETED LINK ${linkId}`, linkId);
    }
    return res.json({ deleted: result.affectedRows > 0, linkId });
  } catch (err) {
    console.error('Delete relationship error:', err);
    return res.status(500).json({ error: 'Failed to delete relationship.' });
  }
});

export default router;

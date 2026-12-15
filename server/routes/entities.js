import express from 'express';
import { pool, logAudit } from '../db.js';

const router = express.Router();

function normalizeEntityType(rawType) {
  const upper = String(rawType || 'VENDOR').trim().toUpperCase();
  if (['EMPLOYEE', 'VENDOR', 'INVOICE', 'TXN', 'ACCOUNT'].includes(upper)) {
    return upper;
  }
  if (upper === 'TRANSACTION') return 'TXN';
  if (upper === 'BANK') return 'ACCOUNT';
  return 'VENDOR';
}

function parseNumericAmount(rawAmount) {
  if (rawAmount === null || rawAmount === undefined || rawAmount === '') return null;
  const cleaned = Number(String(rawAmount).replace(/[^0-9.]/g, ''));
  return Number.isFinite(cleaned) && cleaned > 0 ? cleaned : null;
}

// GET /api/entities (UC1: Entity Registry + Type Counts)
router.get('/', async (_req, res) => {
  try {
    const [entities] = await pool.query(
      'SELECT * FROM entity ORDER BY entity_type, entity_id'
    );
    const [counts] = await pool.query(
      'SELECT entity_type, COUNT(*) AS total FROM entity GROUP BY entity_type'
    );
    return res.json({ entities, counts });
  } catch (err) {
    console.error('Fetch entities error:', err);
    return res.status(500).json({ error: 'Failed to fetch entities from MySQL.' });
  }
});

// GET /api/entities/invoices/traceability (UC2: Self-join on 3 roles)
router.get('/invoices/traceability', async (_req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT
        i.entity_id AS invoice_id,
        i.name      AS invoice_name,
        i.amount,
        i.invoice_date,
        a.entity_id AS approver_id,
        a.name      AS approved_by,
        v.entity_id AS vendor_id,
        v.name      AS payable_to
      FROM entity i
      JOIN entity a ON i.approver_id = a.entity_id
      JOIN entity v ON i.vendor_id   = v.entity_id
      WHERE i.entity_type = 'INVOICE'
      ORDER BY i.entity_id
    `);
    return res.json({ invoices: rows });
  } catch (err) {
    console.error('Invoice traceability error:', err);
    return res.status(500).json({ error: 'Failed to run invoice traceability query.' });
  }
});

// POST /api/entities (UC1 & UC8: Insert entity with trg_invoice_check trigger)
router.post('/', async (req, res) => {
  try {
    const body = req.body || {};
    const entityId = String(body.entity_id || body.id || `ENT-${Date.now()}`).slice(0, 32);
    const entityType = normalizeEntityType(body.entity_type || body.type);
    const name = String(body.name || body.label || '').trim().slice(0, 150);

    if (!name) {
      return res.status(400).json({ error: 'Entity name cannot be blank.' });
    }

    const riskScore = Math.max(
      0,
      Math.min(100, Number(body.risk_score ?? body.riskScore ?? 0) || 0)
    );
    const amount = parseNumericAmount(body.amount);

    const payload = [
      entityId,
      entityType,
      name,
      riskScore,
      body.department || body.dept || null,
      body.role_title || body.role || null,
      body.category || body.status || null,
      body.gst_number || body.gst || null,
      body.phone || null,
      body.bank_account || body.bankAccount || null,
      amount,
      body.approver_id || null,
      body.vendor_id || null,
      body.invoice_date || body.date || null,
    ];

    await pool.query(
      `INSERT INTO entity (
        entity_id, entity_type, name, risk_score, department, role_title, category,
        gst_number, phone, bank_account, amount, approver_id, vendor_id, invoice_date
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        name = VALUES(name),
        risk_score = VALUES(risk_score),
        department = COALESCE(VALUES(department), department),
        role_title = COALESCE(VALUES(role_title), role_title),
        category = COALESCE(VALUES(category), category),
        gst_number = COALESCE(VALUES(gst_number), gst_number),
        phone = COALESCE(VALUES(phone), phone),
        bank_account = COALESCE(VALUES(bank_account), bank_account),
        amount = COALESCE(VALUES(amount), amount),
        approver_id = COALESCE(VALUES(approver_id), approver_id),
        vendor_id = COALESCE(VALUES(vendor_id), vendor_id),
        invoice_date = COALESCE(VALUES(invoice_date), invoice_date)`,
      payload
    );

    await logAudit(pool, `REGISTERED ${entityType} ${entityId}`, entityId);

    const [created] = await pool.query('SELECT * FROM entity WHERE entity_id = ?', [entityId]);
    return res.status(201).json({ entity: created[0] });
  } catch (err) {
    // UC8: Surface MySQL trigger SQLSTATE '45000' validation message cleanly
    if (err.sqlState === '45000' || err.errno === 1644) {
      return res.status(400).json({ error: err.sqlMessage });
    }
    console.error('Create entity error:', err);
    return res.status(500).json({ error: err.sqlMessage || 'Failed to save entity.' });
  }
});

// DELETE /api/entities/:id
router.delete('/:id', async (req, res) => {
  try {
    const entityId = String(req.params.id);
    const [result] = await pool.query('DELETE FROM entity WHERE entity_id = ?', [entityId]);
    if (result.affectedRows > 0) {
      await logAudit(pool, `DELETED ENTITY ${entityId}`, entityId);
    }
    return res.json({ deleted: result.affectedRows > 0, entityId });
  } catch (err) {
    console.error('Delete entity error:', err);
    return res.status(500).json({ error: 'Failed to delete entity.' });
  }
});

export default router;

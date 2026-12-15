import express from 'express';
import { pool } from '../db.js';

const router = express.Router();

// GET /api/analytics/shared-identifiers (UC4: Shared phone, GST, and bank account self-joins)
router.get('/shared-identifiers', async (_req, res) => {
  try {
    const [sharedPhones] = await pool.query(`
      SELECT
        e1.entity_id AS entity_1, e1.name AS name_1, e1.entity_type AS type_1,
        e2.entity_id AS entity_2, e2.name AS name_2, e2.entity_type AS type_2,
        e1.phone AS shared_phone
      FROM entity e1
      JOIN entity e2 ON e1.phone = e2.phone AND e1.entity_id < e2.entity_id
      WHERE e1.phone IS NOT NULL AND TRIM(e1.phone) <> ''
    `);

    const [sharedGstGroups] = await pool.query(`
      SELECT gst_number, COUNT(*) AS total
      FROM entity
      WHERE gst_number IS NOT NULL AND TRIM(gst_number) <> ''
      GROUP BY gst_number
      HAVING COUNT(*) > 1
    `);

    const [sharedGstPairs] = await pool.query(`
      SELECT
        e1.entity_id AS entity_1, e1.name AS name_1, e1.entity_type AS type_1,
        e2.entity_id AS entity_2, e2.name AS name_2, e2.entity_type AS type_2,
        e1.gst_number AS shared_gst
      FROM entity e1
      JOIN entity e2 ON e1.gst_number = e2.gst_number AND e1.entity_id < e2.entity_id
      WHERE e1.gst_number IS NOT NULL AND TRIM(e1.gst_number) <> ''
    `);

    const [sharedBankPairs] = await pool.query(`
      SELECT
        e1.entity_id AS entity_1, e1.name AS name_1, e1.entity_type AS type_1,
        e2.entity_id AS entity_2, e2.name AS name_2, e2.entity_type AS type_2,
        e1.bank_account AS shared_bank_account
      FROM entity e1
      JOIN entity e2 ON e1.bank_account = e2.bank_account AND e1.entity_id < e2.entity_id
      WHERE e1.bank_account IS NOT NULL AND TRIM(e1.bank_account) <> ''
    `);

    return res.json({
      sharedPhones,
      sharedGstGroups,
      sharedGstPairs,
      sharedBankPairs,
    });
  } catch (err) {
    console.error('Shared identifier query error:', err);
    return res.status(500).json({ error: 'Failed to run shared identifier detection.' });
  }
});

// GET /api/analytics/risk-ranking (UC7: Top 5 entities by risk_score)
router.get('/risk-ranking', async (_req, res) => {
  try {
    const [topEntities] = await pool.query(`
      SELECT entity_id, name, entity_type, risk_score
      FROM entity
      ORDER BY risk_score DESC, name
      LIMIT 5
    `);
    return res.json({ topEntities });
  } catch (err) {
    console.error('Risk ranking error:', err);
    return res.status(500).json({ error: 'Failed to fetch risk ranking.' });
  }
});

// GET /api/analytics/vendor-risk-report?threshold=60 (UC9: Stored Procedure sp_vendor_risk_report)
router.get('/vendor-risk-report', async (req, res) => {
  const threshold = Math.max(0, Math.min(100, Number(req.query.threshold || 60)));
  const conn = await pool.getConnection();
  try {
    const [procResults] = await conn.query('CALL sp_vendor_risk_report(?, @flagged)', [threshold]);
    const [outRows] = await conn.query('SELECT @flagged AS high_risk_vendors');

    const report = Array.isArray(procResults?.[0]) ? procResults[0] : [];
    const highRiskVendors = outRows?.[0]?.high_risk_vendors ?? 0;

    return res.json({ threshold, highRiskVendors, report });
  } catch (err) {
    console.error('Vendor risk report procedure error:', err);
    return res.status(500).json({ error: 'Failed to execute sp_vendor_risk_report.' });
  } finally {
    conn.release();
  }
});

export default router;

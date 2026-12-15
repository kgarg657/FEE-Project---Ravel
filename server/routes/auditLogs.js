import express from 'express';
import { pool } from '../db.js';

const router = express.Router();

// GET /api/audit-logs
router.get('/', async (req, res) => {
  try {
    const limit = Math.max(1, Math.min(100, Number(req.query.limit || 25)));
    const [logs] = await pool.query(
      'SELECT log_id, action, target_id, created_at FROM audit_log ORDER BY log_id DESC LIMIT ?',
      [limit]
    );
    return res.json({ logs });
  } catch (err) {
    console.error('Fetch audit logs error:', err);
    return res.status(500).json({ error: 'Failed to fetch audit logs.' });
  }
});

export default router;

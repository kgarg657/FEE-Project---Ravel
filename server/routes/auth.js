import express from 'express';
import bcrypt from 'bcryptjs';
import { pool, logAudit } from '../db.js';

const router = express.Router();
const VALID_ROLES = new Set(['Auditor', 'Senior Auditor', 'Admin']);

// POST /api/auth/signup
router.post('/signup', async (req, res) => {
  try {
    const {
      email,
      password,
      fullName,
      role = 'Auditor',
      auditorId,
      organizationName,
      industry = 'Financial Services',
    } = req.body || {};

    if (!email || !password || !fullName || !organizationName) {
      return res.status(400).json({ error: 'Full name, email, organization name, and password are required.' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const assignedRole = VALID_ROLES.has(role) ? role : 'Auditor';
    const finalAuditorId =
      auditorId && String(auditorId).trim()
        ? String(auditorId).trim().slice(0, 32)
        : `AUD-${Math.floor(1000 + Math.random() * 9000)}`;

    const [existing] = await pool.query(
      'SELECT auditor_id, email FROM auditor_account WHERE email = ? OR auditor_id = ?',
      [cleanEmail, finalAuditorId]
    );

    if (existing.length > 0) {
      const conflictEmail = existing.some((u) => u.email.toLowerCase() === cleanEmail);
      return res.status(409).json({
        error: conflictEmail
          ? 'An account with this institutional email already exists.'
          : 'This Auditor ID is already registered.',
      });
    }

    const passwordHash = await bcrypt.hash(String(password), 10);

    await pool.query(
      `INSERT INTO auditor_account
        (auditor_id, full_name, email, password_hash, role, organization_name, industry)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        finalAuditorId,
        String(fullName).trim(),
        cleanEmail,
        passwordHash,
        assignedRole,
        String(organizationName).trim(),
        String(industry).trim(),
      ]
    );

    await logAudit(pool, `SIGNUP ${finalAuditorId}`, finalAuditorId);

    return res.status(201).json({
      auditorId: finalAuditorId,
      email: cleanEmail,
      fullName: String(fullName).trim(),
      role: assignedRole,
      organizationName: String(organizationName).trim(),
      industry: String(industry).trim(),
    });
  } catch (err) {
    console.error('Signup error:', err);
    return res.status(500).json({ error: 'Failed to create auditor account.' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { identifier, password } = req.body || {};
    if (!identifier || !password) {
      return res.status(400).json({ error: 'Email / Auditor ID and password are required.' });
    }

    const cleanId = String(identifier).trim();
    const [rows] = await pool.query(
      'SELECT * FROM auditor_account WHERE LOWER(email) = LOWER(?) OR auditor_id = ? LIMIT 1',
      [cleanId, cleanId]
    );

    if (rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials. Account not found.' });
    }

    const user = rows[0];
    const isMatch = await bcrypt.compare(String(password), user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid credentials. Incorrect password.' });
    }

    await logAudit(pool, `LOGIN ${user.auditor_id}`, user.auditor_id);

    return res.json({
      auditorId: user.auditor_id,
      email: user.email,
      fullName: user.full_name,
      role: user.role,
      organizationName: user.organization_name,
      industry: user.industry,
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Authentication failed.' });
  }
});

// PATCH /api/auth/profile
router.patch('/profile', async (req, res) => {
  try {
    const { auditorId, fullName, email } = req.body || {};
    if (!auditorId) {
      return res.status(400).json({ error: 'auditorId is required.' });
    }

    const updates = [];
    const params = [];
    if (fullName && String(fullName).trim()) {
      updates.push('full_name = ?');
      params.push(String(fullName).trim());
    }
    if (email && String(email).trim()) {
      updates.push('email = ?');
      params.push(String(email).trim().toLowerCase());
    }
    if (updates.length === 0) {
      return res.status(400).json({ error: 'No profile fields provided to update.' });
    }

    params.push(String(auditorId).trim());
    await pool.query(
      `UPDATE auditor_account SET ${updates.join(', ')} WHERE auditor_id = ?`,
      params
    );
    await logAudit(pool, `UPDATED_PROFILE ${auditorId}`, auditorId);

    return res.json({ updated: true });
  } catch (err) {
    console.error('Profile update error:', err);
    return res.status(500).json({ error: err.sqlMessage || 'Failed to update profile.' });
  }
});

// PATCH /api/auth/password
router.patch('/password', async (req, res) => {
  try {
    const { auditorId, currentPassword, newPassword } = req.body || {};
    if (!auditorId || !currentPassword || !newPassword) {
      return res.status(400).json({ error: 'auditorId, currentPassword, and newPassword are required.' });
    }
    if (String(newPassword).length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters.' });
    }

    const [rows] = await pool.query(
      'SELECT password_hash FROM auditor_account WHERE auditor_id = ? LIMIT 1',
      [String(auditorId).trim()]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Auditor account not found.' });
    }

    const matches = await bcrypt.compare(String(currentPassword), rows[0].password_hash);
    if (!matches) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }

    const nextHash = await bcrypt.hash(String(newPassword), 10);
    await pool.query(
      'UPDATE auditor_account SET password_hash = ? WHERE auditor_id = ?',
      [nextHash, String(auditorId).trim()]
    );
    await logAudit(pool, `CHANGED_PASSWORD ${auditorId}`, auditorId);

    return res.json({ updated: true });
  } catch (err) {
    console.error('Password change error:', err);
    return res.status(500).json({ error: 'Failed to update password.' });
  }
});

// GET /api/auth/summary
router.get('/summary', async (_req, res) => {
  try {
    const [rows] = await pool.query('SELECT COUNT(*) AS totalAccounts FROM auditor_account');
    return res.json({ totalAccounts: rows[0]?.totalAccounts || 0 });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch account summary.' });
  }
});

export default router;

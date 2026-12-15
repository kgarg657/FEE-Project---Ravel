import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

import { pool } from './db.js';
import authRoutes from './routes/auth.js';
import entitiesRoutes from './routes/entities.js';
import relationshipsRoutes from './routes/relationships.js';
import casesRoutes from './routes/cases.js';
import analyticsRoutes from './routes/analytics.js';
import auditLogsRoutes from './routes/auditLogs.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '.env') });

const app = express();
const PORT = Number(process.env.PORT || 5000);

app.use(
  cors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
    credentials: true,
  })
);
app.use(express.json());

// Health check verifying MySQL connectivity
app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    return res.json({ status: 'ok', database: 'mysql', dbName: process.env.DB_NAME || 'ravel_db_2' });
  } catch (err) {
    return res.status(503).json({
      status: 'error',
      database: 'mysql',
      message: err.message,
    });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/entities', entitiesRoutes);
app.use('/api/relationships', relationshipsRoutes);
app.use('/api/cases', casesRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/audit-logs', auditLogsRoutes);

app.listen(PORT, () => {
  console.log(`Ravel Node.js + MySQL API running on http://localhost:${PORT}`);
});

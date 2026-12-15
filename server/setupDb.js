import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '.env') });

/**
 * Split a SQL script that may contain `DELIMITER $$` blocks into executable statements.
 */
function parseSqlWithDelimiters(sqlText) {
  const statements = [];
  let delimiter = ';';
  let buffer = '';

  const lines = sqlText.split(/\r?\n/);
  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('--')) continue;

    const delimMatch = trimmed.match(/^DELIMITER\s+(\S+)$/i);
    if (delimMatch) {
      delimiter = delimMatch[1];
      continue;
    }

    buffer += rawLine + '\n';

    while (true) {
      const idx = buffer.indexOf(delimiter);
      if (idx === -1) break;
      const stmt = buffer.slice(0, idx).trim();
      buffer = buffer.slice(idx + delimiter.length);
      if (stmt) statements.push(stmt);
    }
  }

  const tail = buffer.trim();
  if (tail) statements.push(tail);
  return statements;
}

async function runSetup() {
  const dbName = (process.env.DB_NAME || 'ravel_db_2').replace(/[^a-zA-Z0-9_]/g, '') || 'ravel_db_2';
  const password =
    process.env.DB_PASSWORD === 'YOUR_MYSQL_PASSWORD' || process.env.DB_PASSWORD === 'YOUR_MYSQL_'
      ? ''
      : (process.env.DB_PASSWORD || '');

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password,
    multipleStatements: false,
    allowPublicKeyRetrieval: true,
  });

  try {
    console.log(`Connected to MySQL. Applying schema.sql to database "${dbName}"...`);
    const schemaSql = fs
      .readFileSync(path.join(__dirname, 'sql', 'schema.sql'), 'utf8')
      .replace(/\b(ravel_db_2|ravel_audit_db|ravel_db)\b/g, dbName);
    for (const stmt of parseSqlWithDelimiters(schemaSql)) {
      await connection.query(stmt);
    }

    console.log(`Applying seed.sql to database "${dbName}"...`);
    const seedSql = fs
      .readFileSync(path.join(__dirname, 'sql', 'seed.sql'), 'utf8')
      .replace(/\b(ravel_db_2|ravel_audit_db|ravel_db)\b/g, dbName);
    for (const stmt of parseSqlWithDelimiters(seedSql)) {
      await connection.query(stmt);
    }

    // Seed a default demo auditor if auditor_account is empty
    const [existingUsers] = await connection.query('SELECT COUNT(*) AS cnt FROM auditor_account');
    if (existingUsers[0].cnt === 0) {
      const hash = await bcrypt.hash('password123', 10);
      await connection.query(
        `INSERT INTO auditor_account (auditor_id, full_name, email, password_hash, role, organization_name, industry)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        ['AUD-1001', 'J. Doe', 'auditor@ravel.io', hash, 'Senior Auditor', 'Ravel Forensics', 'Financial Services']
      );
      await connection.query(
        'INSERT INTO audit_log (action, target_id) VALUES (?, ?)',
        ['SEEDED_DEMO_AUDITOR', 'AUD-1001']
      );
      console.log('Seeded default auditor (auditor@ravel.io / AUD-1001 / password123).');
    }

    console.log(`Database setup complete (${dbName} ready).`);
  } finally {
    await connection.end();
  }
}

runSetup().catch((err) => {
  console.error('Database setup failed:', err.message);
  process.exit(1);
});

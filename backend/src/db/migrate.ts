import fs from 'fs';
import path from 'path';
import { pool } from './pool';

async function migrate() {
  const schemaPath = path.resolve(__dirname, 'schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf-8');
  console.log('[Migrate] Applying database schema from', schemaPath);
  await pool.query(sql);
  console.log('[Migrate] Schema applied successfully.');
}

migrate()
  .catch((err) => {
    console.error('[Migrate] Failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });

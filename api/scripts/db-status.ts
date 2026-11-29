import { Pool } from 'pg';
import * as dotenv from 'dotenv';
import * as path from 'path';
import * as fs from 'fs';

dotenv.config({ path: path.join(__dirname, '../.env') });

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function main() {
  const client = await pool.connect();
  try {
    const tablesRes = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
        AND table_type = 'BASE TABLE'
        AND table_name NOT LIKE '_prisma%'
      ORDER BY table_name ASC;
    `);

    const tableNames = tablesRes.rows.map((r: any) => r.table_name);
    const summary: { [key: string]: number } = {};
    const fullData: { [key: string]: any[] } = {};

    for (const table of tableNames) {
      const countRes = await client.query(`SELECT count(*)::int as total FROM "${table}"`);
      const total = countRes.rows[0].total;
      summary[table] = total;

      if (total > 0) {
        const rowsRes = await client.query(`SELECT * FROM "${table}"`);
        fullData[table] = rowsRes.rows.map((row: any) => {
          const sanitized = { ...row };
          if (sanitized.password_hash) sanitized.password_hash = '[HASH_OCULTO]';
          return sanitized;
        });
      } else {
        fullData[table] = [];
      }
    }

    const output = {
      summary,
      tables: fullData,
    };

    fs.writeFileSync(path.join(__dirname, '../../db_status.json'), JSON.stringify(output, null, 2), 'utf-8');
    console.log('Successfully wrote db_status.json with', tableNames.length, 'tables.');
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch(err => {
  console.error('Error connecting to database:', err);
  process.exit(1);
});

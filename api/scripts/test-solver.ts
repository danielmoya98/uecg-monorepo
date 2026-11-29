import { Pool } from 'pg';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.join(__dirname, '../.env') });

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function solve() {
  const client = await pool.connect();
  try {
    const crRes = await client.query(`SELECT id, level, grade, section, base_room_id FROM classrooms ORDER BY level, grade, section`);
    const classrooms = crRes.rows;

    const subRes = await client.query(`SELECT id, name, code, level FROM subjects`);
    const subjects = subRes.rows;

    const teaRes = await client.query(`SELECT id, email, full_name FROM users WHERE role_id = (SELECT id FROM roles WHERE name = 'DOCENTE')`);
    const teachers = teaRes.rows;

    const cpRes = await client.query(`SELECT id, name, "order", "isBreak" FROM class_periods WHERE "isBreak" = false ORDER BY "order" ASC`);
    const periods = cpRes.rows;

    const spRes = await client.query(`SELECT id, name, type FROM physical_spaces WHERE type = 'CANCHA' LIMIT 1`);
    const canchaId = spRes.rows[0]?.id;

    console.log(`Loaded: ${classrooms.length} classrooms, ${subjects.length} subjects, ${teachers.length} teachers, ${periods.length} periods.`);

    // Let's print out all teachers so we see exact names and emails
    console.log('Teachers available:');
    teachers.forEach(t => console.log(` - ${t.email} (${t.full_name})`));

  } finally {
    client.release();
    await pool.end();
  }
}

solve();

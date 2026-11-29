const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function main() {
  const q = `
    SELECT 
      c.level,
      c.grade,
      c.section,
      ps.name as base_room,
      count(e.id)::int as enrolled_students
    FROM classrooms c
    LEFT JOIN physical_spaces ps ON ps.id = c.base_room_id
    LEFT JOIN "Enrollment" e ON e."classroomId" = c.id
    GROUP BY c.level, c.grade, c.section, ps.name, c.id
    ORDER BY c.level, c.grade, c.section;
  `;
  const res = await pool.query(q);
  console.log('\n📊 ESTUDIANTES MATRICULADOS POR CURSO EN GESTIÓN 2026:');
  console.table(res.rows);

  // Totales generales
  const totalsQ = `
    SELECT 
      (SELECT count(*) FROM "Student") as total_students,
      (SELECT count(*) FROM "Guardian") as total_guardians,
      (SELECT count(*) FROM student_guardians) as total_student_guardians,
      (SELECT count(*) FROM "Enrollment") as total_enrollments,
      (SELECT count(*) FROM "RudeRecord") as total_rudes;
  `;
  const totals = await pool.query(totalsQ);
  console.log('\n📈 TOTALES GLOBALES EN BASE DE DATOS:');
  console.table(totals.rows);

  // Muestra de hermanos (familias con más de 1 estudiante)
  const siblingsQ = `
    SELECT 
      g."lastNamePaterno" || ' ' || COALESCE(g."lastNameMaterno", '') as familia,
      g.names as tutor,
      count(sg."studentId")::int as num_hijos,
      string_agg(s.names || ' (' || c.grade || ' ' || c.section || ' ' || c.level || ')', ', ') as hijos
    FROM "Guardian" g
    JOIN student_guardians sg ON sg."guardianId" = g.id
    JOIN "Student" s ON s.id = sg."studentId"
    JOIN "Enrollment" e ON e."studentId" = s.id
    JOIN classrooms c ON c.id = e."classroomId"
    GROUP BY g.id, g."lastNamePaterno", g."lastNameMaterno", g.names
    HAVING count(sg."studentId") > 1
    ORDER BY num_hijos DESC, familia ASC
    LIMIT 10;
  `;
  const sibRes = await pool.query(siblingsQ);
  console.log('\n👨‍👩‍👧‍👦 MUESTRA DE FAMILIAS CON HERMANOS (TOP 10):');
  console.table(sibRes.rows);

  await pool.end();
}

main().catch(console.error);

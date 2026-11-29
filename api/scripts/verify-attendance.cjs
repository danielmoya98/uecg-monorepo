const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function main() {
  console.log('\n📊 VERIFICACIÓN DE ASISTENCIAS EN BASE DE DATOS:');

  // 1. Resumen por estado y método
  const res1 = await pool.query(`
    SELECT 
      status,
      method,
      count(*)::int as total,
      round(count(*) * 100.0 / sum(count(*)) over(), 2) as porcentaje
    FROM attendance_records
    GROUP BY status, method
    ORDER BY total DESC;
  `);
  console.table(res1.rows);

  // 2. Conteo de Citaciones por Precedente de Falta
  const res2 = await pool.query(`
    SELECT 
      reason,
      count(*)::int as total_citaciones,
      location,
      status
    FROM parent_citations
    GROUP BY reason, location, status;
  `);
  console.log('\n📜 CITACIONES DE REGENCIA EMITIDAS:');
  console.table(res2.rows);

  // 3. Muestra de Citaciones con Estudiante y Tutor
  const res3 = await pool.query(`
    SELECT 
      pc.citation_number,
      s.names || ' ' || s."lastNamePaterno" as estudiante,
      c.grade || ' ' || c.section || ' ' || c.level as curso,
      g.names || ' ' || g."lastNamePaterno" as tutor,
      pc.title,
      to_char(pc.scheduled_date, 'YYYY-MM-DD HH24:MI') as fecha_programada
    FROM parent_citations pc
    JOIN "Student" s ON s.id = pc.student_id
    JOIN "Enrollment" e ON e."studentId" = s.id
    JOIN classrooms c ON c.id = e."classroomId"
    LEFT JOIN "Guardian" g ON g.id = pc.guardian_id
    ORDER BY pc.citation_number
    LIMIT 6;
  `);
  console.log('\n🔍 MUESTRA DE CITACIONES POR PRECEDENTE DE FALTAS:');
  console.table(res3.rows);

  // 4. Muestra de Licencias Médicas Aprobadas
  const res4 = await pool.query(`
    SELECT 
      s.names || ' ' || s."lastNamePaterno" as estudiante,
      c.grade || ' ' || c.section || ' ' || c.level as curso,
      aj.reason,
      aj.start_date,
      aj.end_date,
      aj.status
    FROM attendance_justifications aj
    JOIN "Enrollment" e ON e.id = aj.enrollment_id
    JOIN "Student" s ON s.id = e."studentId"
    JOIN classrooms c ON c.id = e."classroomId"
    LIMIT 5;
  `);
  console.log('\n🏥 MUESTRA DE LICENCIAS MÉDICAS APROBADAS:');
  console.table(res4.rows);

  await pool.end();
}

main().catch(console.error);

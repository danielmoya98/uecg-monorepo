const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function main() {
  console.log('\n📊 VERIFICACIÓN DE CALIFICACIONES EN BASE DE DATOS:');

  // 1. Conteo por trimestre y estado
  const res1 = await pool.query(`
    SELECT 
      t.name as trimestre,
      g.status,
      count(g.id)::int as total_notas,
      round(avg(g.final_score), 2) as promedio_general,
      min(g.final_score) as nota_minima,
      max(g.final_score) as nota_maxima
    FROM grades g
    JOIN trimesters t ON t.id = g.trimester_id
    GROUP BY t.name, t."order", g.status
    ORDER BY t."order";
  `);
  console.table(res1.rows);

  // 2. Conteo de Aprobados vs Reprobados por Trimestre
  const res2 = await pool.query(`
    SELECT 
      t.name as trimestre,
      count(CASE WHEN g.final_score >= 51 THEN 1 END)::int as notas_aprobadas,
      count(CASE WHEN g.final_score < 51 THEN 1 END)::int as notas_reprobadas,
      count(CASE WHEN g.recovery_score IS NOT NULL THEN 1 END)::int as rindieron_reforzamiento
    FROM grades g
    JOIN trimesters t ON t.id = g.trimester_id
    GROUP BY t.name, t."order"
    ORDER BY t."order";
  `);
  console.log('\n📈 DESGLOSE DE APROBACIÓN Y REFORZAMIENTO:');
  console.table(res2.rows);

  // 3. Muestra de boletín de un estudiante excelente y uno en riesgo
  const sampleQ = `
    SELECT 
      s.names || ' ' || s."lastNamePaterno" as estudiante,
      c.grade || ' ' || c.section || ' ' || c.level as curso,
      sub.name as materia,
      t.name as trimestre,
      g.score_ser as ser_10,
      g.score_saber as saber_45,
      g.score_hacer as hacer_40,
      g.score_auto as auto_5,
      g.total_score as total_100,
      g.recovery_score as reforzamiento,
      g.final_score as nota_final
    FROM grades g
    JOIN "Enrollment" e ON e.id = g.enrollment_id
    JOIN "Student" s ON s.id = e."studentId"
    JOIN classrooms c ON c.id = e."classroomId"
    JOIN teacher_assignments ta ON ta.id = g.teacher_assignment_id
    JOIN subjects sub ON sub.id = ta.subject_id
    JOIN trimesters t ON t.id = g.trimester_id
    WHERE s."lastNamePaterno" IN ('Mamani', 'Quispe', 'Flores')
      AND sub.code IN ('MAT-SEC', 'FIS-SEC', 'LIT-SEC', 'MAT-PRI')
    ORDER BY s.names, sub.name, t."order"
    LIMIT 10;
  `;
  const sampleRes = await pool.query(sampleQ);
  console.log('\n🔍 MUESTRA DE DETALLE DE NOTAS LEY 070:');
  console.table(sampleRes.rows);

  await pool.end();
}

main().catch(console.error);

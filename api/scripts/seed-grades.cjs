const { Pool } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

async function main() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    console.log('🚀 Iniciando Siembra de Calificaciones Oficiales Ley 070 (T1 y T2)...');

    // 1. Obtener Trimestres T1 y T2
    const triRes = await client.query(
      `SELECT id, name, "order" FROM trimesters WHERE "order" IN (1, 2) ORDER BY "order" ASC;`
    );
    if (triRes.rows.length < 2) throw new Error('No se encontraron los dos primeros trimestres');
    const t1 = triRes.rows.find(t => t.order === 1);
    const t2 = triRes.rows.find(t => t.order === 2);

    // 2. Obtener Asignaciones Docentes por Aula
    const taRes = await client.query(`
      SELECT 
        ta.id as assignment_id,
        ta.classroom_id,
        ta.teacher_id,
        s.name as subject_name,
        s.code as subject_code,
        c.level,
        c.grade,
        c.section
      FROM teacher_assignments ta
      JOIN subjects s ON s.id = ta.subject_id
      JOIN classrooms c ON c.id = ta.classroom_id
      ORDER BY c.level, c.grade, c.section, s.name;
    `);

    // Mapear por classroom_id
    const assignmentsByClassroom = {};
    for (const row of taRes.rows) {
      if (!assignmentsByClassroom[row.classroom_id]) {
        assignmentsByClassroom[row.classroom_id] = [];
      }
      assignmentsByClassroom[row.classroom_id].push(row);
    }

    // 3. Obtener Todas las Inscripciones de la Gestión 2026
    const enRes = await client.query(`
      SELECT 
        e.id as enrollment_id,
        e."classroomId",
        s.id as student_id,
        s.names,
        s."lastNamePaterno",
        c.level,
        c.grade,
        c.section
      FROM "Enrollment" e
      JOIN "Student" s ON s.id = e."studentId"
      JOIN classrooms c ON c.id = e."classroomId"
      ORDER BY c.level, c.grade, c.section, s."lastNamePaterno", s.names;
    `);

    console.log(`📋 Total estudiantes matriculados encontrados: ${enRes.rows.length}`);

    // 4. Asignar Perfil Académico a cada estudiante (distribución realista)
    // 0: EXCELENTE (15%) -> Promedio 88-98
    // 1: BUENO (45%) -> Promedio 70-85
    // 2: REGULAR (25%) -> Promedio 55-68
    // 3: EN_RIESGO_REFORZAMIENTO (8%) -> Cae en 1-2 materias a 38-48, pero aprueba en reforzamiento (51)
    // 4: REPROBADO_REAL (7%) -> Reprueba 1 o 2 materias críticas (< 51)
    const gradesToInsert = [];
    let studentCounter = 0;

    let stats = {
      t1Total: 0,
      t2Total: 0,
      excelentes: 0,
      buenos: 0,
      regulares: 0,
      reforzamiento: 0,
      reprobados: 0
    };

    for (const student of enRes.rows) {
      studentCounter++;
      const mod = studentCounter % 100;
      let profile = 'BUENO';
      if (mod < 15) {
        profile = 'EXCELENTE';
        stats.excelentes++;
      } else if (mod < 60) {
        profile = 'BUENO';
        stats.buenos++;
      } else if (mod < 85) {
        profile = 'REGULAR';
        stats.regulares++;
      } else if (mod < 93) {
        profile = 'EN_RIESGO_REFORZAMIENTO';
        stats.reforzamiento++;
      } else {
        profile = 'REPROBADO_REAL';
        stats.reprobados++;
      }

      const assignments = assignmentsByClassroom[student.classroomId] || [];
      if (assignments.length === 0) {
        throw new Error(`Aula sin asignaciones docentes: ${student.classroomId}`);
      }

      // Generar notas para T1 y T2
      for (const trimester of [t1, t2]) {
        const isT2 = (trimester.order === 2);

        for (const assign of assignments) {
          // Materias tradicionalmente más exigentes (filtro) en secundaria
          const isDifficultSubject = ['MAT-SEC', 'FIS-SEC', 'QUI-SEC', 'LIT-SEC'].includes(assign.subject_code);

          let ser = 0;
          let saber = 0;
          let hacer = 0;
          let auto = 0;
          let recoveryScore = null;

          if (profile === 'EXCELENTE') {
            ser = randomInt(9, 10);
            saber = randomInt(39, 44);
            hacer = randomInt(35, 39);
            auto = 5;
          } else if (profile === 'BUENO') {
            ser = randomInt(8, 9);
            saber = randomInt(30, 38);
            hacer = randomInt(28, 34);
            auto = randomInt(4, 5);
          } else if (profile === 'REGULAR') {
            ser = randomInt(7, 8);
            saber = randomInt(23, 28);
            hacer = randomInt(22, 27);
            auto = randomInt(3, 4);
          } else if (profile === 'EN_RIESGO_REFORZAMIENTO') {
            if (isDifficultSubject) {
              // Calificación baja inicial que va a reforzamiento
              ser = randomInt(6, 7);
              saber = randomInt(16, 20);
              hacer = randomInt(15, 18);
              auto = randomInt(2, 3);
              const prelim = ser + saber + hacer + auto;
              // Aprueba mediante prueba de reforzamiento
              recoveryScore = randomInt(51, 56);
            } else {
              ser = randomInt(7, 8);
              saber = randomInt(24, 27);
              hacer = randomInt(22, 25);
              auto = randomInt(3, 4);
            }
          } else if (profile === 'REPROBADO_REAL') {
            if (isDifficultSubject || assign.subject_code === 'MAT-PRI') {
              // Reprueba en esta materia
              ser = randomInt(5, 7);
              saber = randomInt(14, 18);
              hacer = randomInt(12, 17);
              auto = randomInt(2, 3);
              // Si rinde recuperación no le alcanza o no se presentó
              if (studentCounter % 2 === 0) {
                recoveryScore = randomInt(42, 48); // Insuficiente
              } else {
                recoveryScore = null;
              }
            } else {
              ser = randomInt(7, 8);
              saber = randomInt(23, 26);
              hacer = randomInt(21, 24);
              auto = randomInt(3, 4);
            }
          }

          // Variación natural entre T1 y T2
          if (isT2) {
            if (profile === 'BUENO' || profile === 'REGULAR') {
              const delta = randomInt(-3, 3);
              saber = clamp(saber + Math.floor(delta / 2), 0, 45);
              hacer = clamp(hacer + Math.ceil(delta / 2), 0, 40);
            }
          }

          // Ajustes y sumas estrictas según los topes del Ministerio
          ser = clamp(ser, 0, 10);
          saber = clamp(saber, 0, 45);
          hacer = clamp(hacer, 0, 40);
          auto = clamp(auto, 0, 5);

          const totalScore = ser + saber + hacer + auto;
          // finalScore: si hay recuperación válida >= 51, la nota legal es 51 (o recoveryScore si el reglamento lo asigna)
          let finalScore = totalScore;
          if (recoveryScore !== null) {
            finalScore = recoveryScore >= 51 ? 51 : Math.max(totalScore, recoveryScore);
          }

          gradesToInsert.push({
            enrollmentId: student.enrollment_id,
            teacherAssignmentId: assign.assignment_id,
            trimesterId: trimester.id,
            scoreSer: ser,
            scoreSaber: saber,
            scoreHacer: hacer,
            scoreAuto: auto,
            totalScore: totalScore,
            recoveryScore: recoveryScore,
            finalScore: finalScore,
            status: 'LOCKED',
            teacherId: assign.teacher_id
          });

          if (trimester.order === 1) stats.t1Total++;
          else stats.t2Total++;
        }
      }
    }

    console.log(`📊 Total casilleros de calificación calculados: ${gradesToInsert.length}`);
    console.log(`   - 1er Trimestre: ${stats.t1Total} notas`);
    console.log(`   - 2do Trimestre: ${stats.t2Total} notas`);
    console.log(`👥 Distribución de Perfiles:`);
    console.log(`   - Excelentes:    ${stats.excelentes} estudiantes`);
    console.log(`   - Buenos:        ${stats.buenos} estudiantes`);
    console.log(`   - Regulares:     ${stats.regulares} estudiantes`);
    console.log(`   - Reforzamiento: ${stats.reforzamiento} estudiantes`);
    console.log(`   - Reprobados:    ${stats.reprobados} estudiantes`);

    // 5. Inserción Masiva por Lotes (Batch de 500 registros)
    console.log('💾 Insertando en la tabla "grades"...');
    const BATCH_SIZE = 500;
    for (let i = 0; i < gradesToInsert.length; i += BATCH_SIZE) {
      const batch = gradesToInsert.slice(i, i + BATCH_SIZE);
      const values = [];
      const params = [];
      let paramIdx = 1;

      for (const g of batch) {
        values.push(`(
          gen_random_uuid(),
          $${paramIdx++}, $${paramIdx++}, $${paramIdx++},
          $${paramIdx++}, $${paramIdx++}, $${paramIdx++}, $${paramIdx++},
          $${paramIdx++}, $${paramIdx++}, $${paramIdx++},
          'LOCKED', $${paramIdx++}, NOW()
        )`);
        params.push(
          g.enrollmentId,
          g.teacherAssignmentId,
          g.trimesterId,
          g.scoreSer,
          g.scoreSaber,
          g.scoreHacer,
          g.scoreAuto,
          g.totalScore,
          g.recoveryScore,
          g.finalScore,
          g.teacherId
        );
      }

      const insertQuery = `
        INSERT INTO grades (
          id, enrollment_id, teacher_assignment_id, trimester_id,
          score_ser, score_saber, score_hacer, score_auto,
          total_score, recovery_score, final_score,
          status, last_modified_by_id, last_modified_at
        ) VALUES ${values.join(', ')};
      `;

      await client.query(insertQuery, params);
      process.stdout.write(`   Insertados ${Math.min(i + BATCH_SIZE, gradesToInsert.length)} / ${gradesToInsert.length} registros...\r`);
    }

    await client.query('COMMIT');
    console.log('\n\n========================================================');
    console.log('🎉 INSERCIÓN DE CALIFICACIONES COMPLETADA CON ÉXITO');
    console.log('========================================================');
    console.log(`📝 Total Calificaciones Registradas: ${gradesToInsert.length}`);
    console.log(`🔒 Estado:                          LOCKED (1er y 2do Trimestre cerrados)`);
    console.log('========================================================\n');

  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Error durante la inserción de calificaciones:', err);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

main();

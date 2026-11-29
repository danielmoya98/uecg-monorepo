const { Pool } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

function randomChoice(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Generador de días hábiles (Lunes a Viernes) excluyendo feriados y receso invernal
function getSchoolDays() {
  const holidays = [
    '2026-03-23', // Día del Mar
    '2026-05-01', // Día del Trabajo
    '2026-05-25', // Gesta Libertaria Chuquisaca
    '2026-08-06'  // Independencia de Bolivia
  ];

  // Receso invernal oficial de 2 semanas en Sucre
  const isWinterBreak = (dStr) => {
    return dStr >= '2026-07-06' && dStr <= '2026-07-17';
  };

  const daysT1 = [];
  const daysT2 = [];

  // T1: 2026-02-02 al 2026-04-30
  let curr = new Date('2026-02-02T12:00:00.000Z');
  const endT1 = new Date('2026-04-30T12:00:00.000Z');
  while (curr <= endT1) {
    const dayOfWeek = curr.getUTCDay(); // 1=Lun, ..., 5=Vie
    const dStr = curr.toISOString().split('T')[0];
    if (dayOfWeek >= 1 && dayOfWeek <= 5 && !holidays.includes(dStr)) {
      daysT1.push({ dateStr: dStr, dayOfWeek, trimester: 1 });
    }
    curr.setUTCDate(curr.getUTCDate() + 1);
  }

  // T2: 2026-05-04 al 2026-08-31
  curr = new Date('2026-05-04T12:00:00.000Z');
  const endT2 = new Date('2026-08-31T12:00:00.000Z');
  while (curr <= endT2) {
    const dayOfWeek = curr.getUTCDay();
    const dStr = curr.toISOString().split('T')[0];
    if (dayOfWeek >= 1 && dayOfWeek <= 5 && !holidays.includes(dStr) && !isWinterBreak(dStr)) {
      daysT2.push({ dateStr: dStr, dayOfWeek, trimester: 2 });
    }
    curr.setUTCDate(curr.getUTCDate() + 1);
  }

  return { daysT1, daysT2, allDays: [...daysT1, ...daysT2] };
}

async function main() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    console.log('🚀 Iniciando Siembra de Asistencias Oficiales (T1 y T2)...');

    // 1. Obtener Regente y Secretaria
    const regRes = await client.query(`
      SELECT u.id, u.full_name FROM users u
      JOIN roles r ON r.id = u.role_id
      WHERE r.name = 'REGENTE' LIMIT 1;
    `);
    const regente = regRes.rows[0];
    if (!regente) throw new Error('Regente no encontrado');

    const secRes = await client.query(`
      SELECT u.id, u.full_name FROM users u
      JOIN roles r ON r.id = u.role_id
      WHERE r.name = 'SECRETARIA' LIMIT 1;
    `);
    const secretaria = secRes.rows[0];

    // 2. Obtener 1er Periodo de Clase (Periodo de Control de Entrada)
    const cpRes = await client.query(`SELECT id, name FROM class_periods WHERE "order" = 1 LIMIT 1;`);
    const period1 = cpRes.rows[0];
    if (!period1) throw new Error('1er Periodo no encontrado');

    // 3. Mapear Asignación Docente del 1er Periodo para cada Curso y Día
    // dayOfWeek: 1 = Lunes, ..., 5 = Viernes
    const slotRes = await client.query(`
      SELECT ss.classroom_id, ss."dayOfWeek", ss.teacher_assignment_id
      FROM schedule_slots ss
      WHERE ss.class_period_id = $1;
    `, [period1.id]);

    const period1AssignmentMap = {}; // key: `${classroomId}_${dayOfWeek}` -> teacherAssignmentId
    for (const row of slotRes.rows) {
      period1AssignmentMap[`${row.classroom_id}_${row.dayOfWeek}`] = row.teacher_assignment_id;
    }

    // 4. Obtener Estudiantes e Inscripciones con sus Tutores
    const stuRes = await client.query(`
      SELECT 
        e.id as enrollment_id,
        e."classroomId",
        s.id as student_id,
        s.names,
        s."lastNamePaterno",
        s."lastNameMaterno",
        c.level,
        c.grade,
        c.section,
        sg."guardianId" as guardian_id
      FROM "Enrollment" e
      JOIN "Student" s ON s.id = e."studentId"
      JOIN classrooms c ON c.id = e."classroomId"
      LEFT JOIN student_guardians sg ON sg."studentId" = s.id
      ORDER BY c.level, c.grade, c.section, s."lastNamePaterno", s.names;
    `);

    // Agrupar tutores por estudiante (tomar el primer tutor)
    const studentsMap = new Map();
    for (const r of stuRes.rows) {
      if (!studentsMap.has(r.enrollment_id)) {
        studentsMap.set(r.enrollment_id, {
          ...r,
          guardian_id: r.guardian_id
        });
      }
    }
    const students = Array.from(studentsMap.values());
    console.log(`📋 Total estudiantes activos: ${students.length}`);

    // 5. Generar Días Escolares
    const { daysT1, daysT2, allDays } = getSchoolDays();
    console.log(`📅 Días lectivos generados: ${daysT1.length} en T1 + ${daysT2.length} en T2 = ${allDays.length} días hábiles.`);

    // 6. Asignar Perfiles de Asistencia
    // 0: EJEMPLAR (~70%, 253 estudiantes) -> 97%-100% asistencia, 0-2 atrasos
    // 1: REGULAR_ATRASOS (~18%, 65 estudiantes) -> 88%-94% asistencia, 5-8 atrasos
    // 2: PRECEDENTE_T1 (4%, 14 estudiantes) -> Acumula 5-7 faltas en T1 (genera citación), mejora en T2
    // 3: PRECEDENTE_T2 (4%, 14 estudiantes) -> Normal en T1, acumula 5-8 faltas en T2 (invierno/genera citación)
    // 4: LICENCIA_MEDICA (~4%, 15 estudiantes) -> Bloque de 3 a 5 días con justificación médica
    const profiles = {};
    let studentIndex = 0;
    const stats = { ejemplar: 0, regular: 0, precT1: 0, precT2: 0, licencia: 0 };

    for (const s of students) {
      studentIndex++;
      const mod = studentIndex % 100;
      let prof = 'EJEMPLAR';
      if (mod < 70) {
        prof = 'EJEMPLAR';
        stats.ejemplar++;
      } else if (mod < 88) {
        prof = 'REGULAR_ATRASOS';
        stats.regular++;
      } else if (mod < 92) {
        prof = 'PRECEDENTE_T1';
        stats.precT1++;
      } else if (mod < 96) {
        prof = 'PRECEDENTE_T2';
        stats.precT2++;
      } else {
        prof = 'LICENCIA_MEDICA';
        stats.licencia++;
      }
      profiles[s.enrollment_id] = prof;
    }

    console.log('👥 Perfiles de Asistencia Asignados:');
    console.log(`   - Ejemplares:               ${stats.ejemplar}`);
    console.log(`   - Regulares con Atrasos:    ${stats.regular}`);
    console.log(`   - Precedente en 1er Trim:   ${stats.precT1}`);
    console.log(`   - Precedente en 2do Trim:   ${stats.precT2}`);
    console.log(`   - Con Licencia Médica:      ${stats.licencia}`);

    // 7. Crear Licencias Médicas en "attendance_justifications"
    console.log('🏥 Creando Justificaciones / Licencias Médicas...');
    const justificationMap = {}; // key: `${enrollmentId}_${dateStr}` -> justificationId
    let justCount = 0;

    const medicalReasons = [
      'Infección respiratoria aguda (IRA) y resfrío común con fiebre.',
      'Bronquitis estacional por bajas temperaturas y reposo médico domiciliario.',
      'Faringoamigdalitis aguda certificada por Centro de Salud Molle Molle.',
      'Gastroenteritis aguda certificada por Hospital Santa Bárbara.',
      'Contusión leve en miembro inferior con reposo prescrito.'
    ];

    for (const s of students) {
      if (profiles[s.enrollment_id] === 'LICENCIA_MEDICA') {
        justCount++;
        // Asignar en invierno (junio o mayo)
        const startDayIndex = randomInt(70, 95);
        const duration = randomInt(3, 5);
        const startDay = allDays[startDayIndex];
        const endDay = allDays[startDayIndex + duration - 1];

        const justInsert = await client.query(`
          INSERT INTO attendance_justifications (
            id, enrollment_id, start_date, end_date, reason, document_url, status, approved_by_id, created_at, updated_at
          ) VALUES (
            gen_random_uuid(), $1, $2, $3, $4, $5, 'APPROVED', $6, NOW(), NOW()
          ) RETURNING id;
        `, [
          s.enrollment_id,
          startDay.dateStr,
          endDay.dateStr,
          randomChoice(medicalReasons),
          `/documents/certificados_medicos/justificacion_${justCount}.pdf`,
          secretaria ? secretaria.id : regente.id
        ]);

        const justId = justInsert.rows[0].id;
        for (let d = startDayIndex; d < startDayIndex + duration; d++) {
          if (allDays[d]) {
            justificationMap[`${s.enrollment_id}_${allDays[d].dateStr}`] = {
              id: justId,
              reason: 'Licencia médica aprobada por Secretaría'
            };
          }
        }
      }
    }
    console.log(`✅ Justificaciones médicas creadas: ${justCount}`);

    // 8. Crear Citaciones a Padres por Precedente de Faltas
    console.log('📜 Creando Citaciones por Precedente de Falta (REPEATED_ABSENCES)...');
    let citationSeq = 100;
    let citationCount = 0;

    // Helper para crear citación
    const createCitation = async (student, trimester, scheduledDate) => {
      citationSeq++;
      citationCount++;
      const citNumber = `CIT-2026-${String(citationSeq).padStart(4, '0')}`;
      await client.query(`
        INSERT INTO parent_citations (
          id, citation_number, student_id, guardian_id, issued_by_id,
          reason, title, description, scheduled_date, location,
          status, created_at, updated_at
        ) VALUES (
          gen_random_uuid(), $1, $2, $3, $4,
          'REPEATED_ABSENCES', $5, $6, $7, 'Regencia / Inspectoría General',
          'PENDING', NOW(), NOW()
        );
      `, [
        citNumber,
        student.student_id,
        student.guardian_id,
        regente.id,
        `Citación por Reincidencia de Inasistencias (${trimester}° Trimestre)`,
        `Se cita al señor(a) tutor(a) del estudiante ${student.names} ${student.lastNamePaterno} debido a la acumulación de más de 5 faltas injustificadas continuas y discontinuas registradas en el ${trimester}° Trimestre. Es imperativo coordinar el plan de regularización y seguimiento de permanencia escolar.`,
        new Date(`${scheduledDate}T08:30:00.000Z`)
      ]);
    };

    // 9. Generar los registros de Asistencia
    console.log('📝 Generando Casilleros de Asistencia...');
    const recordsToInsert = [];
    let absCount = 0;
    let lateCount = 0;
    let presCount = 0;
    let excCount = 0;

    for (const s of students) {
      const prof = profiles[s.enrollment_id];

      // Determinar días específicos de falta para los que tienen precedentes
      const t1AbsenceDays = new Set();
      const t2AbsenceDays = new Set();

      if (prof === 'PRECEDENTE_T1') {
        // 6 a 8 faltas en T1, incluyendo un bloque consecutivo de 3 días
        const clusterStart = randomInt(15, 30);
        t1AbsenceDays.add(daysT1[clusterStart].dateStr);
        t1AbsenceDays.add(daysT1[clusterStart + 1].dateStr);
        t1AbsenceDays.add(daysT1[clusterStart + 2].dateStr);
        t1AbsenceDays.add(daysT1[randomInt(35, 45)].dateStr);
        t1AbsenceDays.add(daysT1[randomInt(48, 55)].dateStr);
        t1AbsenceDays.add(daysT1[randomInt(5, 12)].dateStr);

        // Generar la citación de Regencia a fines de marzo / abril
        await createCitation(s, 1, '2026-04-10');
      }

      if (prof === 'PRECEDENTE_T2') {
        // 6 a 8 faltas en T2 (época de frío invernal / junio - agosto)
        const clusterStart = randomInt(20, 35);
        t2AbsenceDays.add(daysT2[clusterStart].dateStr);
        t2AbsenceDays.add(daysT2[clusterStart + 1].dateStr);
        t2AbsenceDays.add(daysT2[clusterStart + 2].dateStr);
        t2AbsenceDays.add(daysT2[randomInt(40, 50)].dateStr);
        t2AbsenceDays.add(daysT2[randomInt(52, 60)].dateStr);
        t2AbsenceDays.add(daysT2[randomInt(5, 15)].dateStr);

        // Generar la citación de Regencia en julio / agosto
        await createCitation(s, 2, '2026-08-14');
      }

      for (const d of allDays) {
        let status = 'PRESENT';
        let justificationId = null;
        let justificationText = null;

        // 1. ¿Tiene licencia médica registrada?
        const just = justificationMap[`${s.enrollment_id}_${d.dateStr}`];
        if (just) {
          status = 'EXCUSED';
          justificationId = just.id;
          justificationText = just.reason;
          excCount++;
        }
        // 2. ¿Es día de falta por precedente en T1?
        else if (d.trimester === 1 && t1AbsenceDays.has(d.dateStr)) {
          status = 'ABSENT';
          absCount++;
        }
        // 3. ¿Es día de falta por precedente en T2?
        else if (d.trimester === 2 && t2AbsenceDays.has(d.dateStr)) {
          status = 'ABSENT';
          absCount++;
        }
        // 4. Perfiles regulares / atrasos
        else if (prof === 'REGULAR_ATRASOS') {
          const rand = Math.random();
          if (rand < 0.10) {
            status = 'LATE';
            lateCount++;
          } else if (rand < 0.13) {
            status = 'ABSENT';
            absCount++;
          } else {
            status = 'PRESENT';
            presCount++;
          }
        }
        // 5. Perfil ejemplar
        else {
          const rand = Math.random();
          if (rand < 0.02) {
            status = 'LATE';
            lateCount++;
          } else {
            status = 'PRESENT';
            presCount++;
          }
        }

        // Buscar el teacherAssignmentId de este curso y día
        const taId = period1AssignmentMap[`${s.classroomId}_${d.dayOfWeek}`] || null;

        // Horario y Método
        const method = (Math.random() < 0.75) ? 'QR' : 'MANUAL';
        let checkTime = '07:52:00';
        if (status === 'LATE') {
          checkTime = `08:${randomInt(12, 28)}:00`;
        }

        recordsToInsert.push({
          enrollmentId: s.enrollment_id,
          classPeriodId: period1.id,
          date: d.dateStr,
          status: status,
          method: method,
          timestamp: `${d.dateStr}T${checkTime}Z`,
          markedById: regente.id,
          justificationId: justificationId,
          justification: justificationText,
          teacherAssignmentId: taId
        });
      }
    }

    console.log(`📊 Total Registros de Asistencia preparados: ${recordsToInsert.length}`);
    console.log(`   - PRESENT (A tiempo):  ${presCount}`);
    console.log(`   - LATE (Atrasos):      ${lateCount}`);
    console.log(`   - ABSENT (Faltas):     ${absCount}`);
    console.log(`   - EXCUSED (Licencias): ${excCount}`);
    console.log(`📜 Total Citaciones Emitidas:     ${citationCount}`);

    // 10. Inserción Masiva por Lotes (Batch de 1,000)
    console.log('💾 Insertando en la tabla "attendance_records"...');
    const BATCH_SIZE = 1000;
    for (let i = 0; i < recordsToInsert.length; i += BATCH_SIZE) {
      const batch = recordsToInsert.slice(i, i + BATCH_SIZE);
      const values = [];
      const params = [];
      let pIdx = 1;

      for (const r of batch) {
        values.push(`(
          gen_random_uuid(),
          $${pIdx++}, $${pIdx++}, $${pIdx++},
          $${pIdx++}, $${pIdx++}, $${pIdx++},
          $${pIdx++}, $${pIdx++}, $${pIdx++}, $${pIdx++},
          NOW(), NOW()
        )`);
        params.push(
          r.enrollmentId,
          r.classPeriodId,
          r.date,
          r.status,
          r.method,
          r.timestamp,
          r.markedById,
          r.justification,
          r.justificationId,
          r.teacherAssignmentId
        );
      }

      const q = `
        INSERT INTO attendance_records (
          id, enrollment_id, class_period_id, date,
          status, method, timestamp,
          marked_by_id, justification, justification_id, teacher_assignment_id,
          created_at, updated_at
        ) VALUES ${values.join(', ')};
      `;

      await client.query(q, params);
      process.stdout.write(`   Insertados ${Math.min(i + BATCH_SIZE, recordsToInsert.length)} / ${recordsToInsert.length} registros...\r`);
    }

    await client.query('COMMIT');
    console.log('\n\n========================================================');
    console.log('🎉 INSERCIÓN DE ASISTENCIAS Y PRECEDENTES COMPLETADA');
    console.log('========================================================');
    console.log(`📝 Total Registros de Asistencia:   ${recordsToInsert.length}`);
    console.log(`🏥 Total Licencias Médicas (Formal): ${justCount}`);
    console.log(`📜 Total Citaciones a Padres:       ${citationCount}`);
    console.log('========================================================\n');

  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Error durante la inserción de asistencias:', err);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

main();

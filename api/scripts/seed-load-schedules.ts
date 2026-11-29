import 'dotenv/config';
import { Pool } from 'pg';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.join(__dirname, '../.env') });

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function main() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    console.log('🚀 Iniciando Carga Horaria y Gestión de Horarios...');

    // 1. Obtener Cursos
    const crRes = await client.query(`
      SELECT id, level, grade, section, base_room_id 
      FROM classrooms 
      ORDER BY level, grade, section;
    `);
    const classrooms = crRes.rows;
    const getClassroom = (lvl: string, grd: string, sec: string) => {
      const found = classrooms.find(c => c.level === lvl && c.grade === grd && c.section === sec);
      if (!found) throw new Error(`Classroom not found: ${lvl} ${grd} ${sec}`);
      return found;
    };

    // 2. Obtener Materias
    const subRes = await client.query(`SELECT id, name, code, level FROM subjects;`);
    const subjects = subRes.rows;
    const getSubject = (code: string) => {
      const found = subjects.find(s => s.code === code);
      if (!found) throw new Error(`Subject not found with code: ${code}`);
      return found;
    };

    // 3. Obtener Docentes
    const teaRes = await client.query(`
      SELECT id, full_name, email 
      FROM users 
      WHERE email IN (
        'julio.ponce@uecg.edu.bo', 'nancy.vallejos@uecg.edu.bo', 'fredy.arancibia@uecg.edu.bo',
        'delia.rivera@uecg.edu.bo', 'edith.gonzalez@uecg.edu.bo', 'rosa.ortiz@uecg.edu.bo',
        'doris.quispe@uecg.edu.bo', 'maribel.cardenas@uecg.edu.bo', 'diego.arancibia@uecg.edu.bo',
        'raul.borja@uecg.edu.bo', 'sharil.beizaga@uecg.edu.bo', 'magali.cuba@uecg.edu.bo',
        'rudy.mancilla@uecg.edu.bo', 'ivan.mendez@uecg.edu.bo', 'carimel.flores@uecg.edu.bo'
      );
    `);
    const teachers = teaRes.rows;
    const getTeacher = (email: string) => {
      const found = teachers.find(t => t.email === email);
      if (!found) throw new Error(`Teacher not found with email: ${email}`);
      return found;
    };

    // 4. Obtener Periodos
    const cpRes = await client.query(`
      SELECT id, name, "order", "isBreak" 
      FROM class_periods 
      WHERE "isBreak" = false 
      ORDER BY "order" ASC;
    `);
    const periods = cpRes.rows; // 8 periodos pedagógicos (order 1, 2, 4, 5, 7, 8, 9, 10)
    if (periods.length !== 8) {
      throw new Error(`Expected 8 non-break class periods, found ${periods.length}`);
    }
    const getPeriod = (pNum: number) => {
      if (pNum < 1 || pNum > 8) throw new Error(`Invalid period number: ${pNum}`);
      return periods[pNum - 1]; // 0-based
    };

    // 5. Espacio Cancha
    const spRes = await client.query(`SELECT id FROM physical_spaces WHERE type = 'CANCHA' LIMIT 1;`);
    const canchaId = spRes.rows[0]?.id;

    // ========================================================
    // A) DEFINICIÓN DE ASIGNACIONES (TEACHER ASSIGNMENTS)
    // ========================================================
    console.log('📌 Creando asignaciones de materias por curso...');

    const assignmentsToInsert: {
      classroomId: string;
      subjectId: string;
      teacherId: string;
    }[] = [];

    // Helper para Primaria
    const addPrimariaAssignments = (grade: string, tutorEmail: string) => {
      const cr = getClassroom('PRIMARIA', grade, 'A');
      const tutor = getTeacher(tutorEmail);
      const ivan = getTeacher('ivan.mendez@uecg.edu.bo');
      const rudy = getTeacher('rudy.mancilla@uecg.edu.bo');

      // Troncales con el tutor
      const troncales = ['VER-PRI', 'LIT-PRI', 'SOC-PRI', 'ART-PRI', 'CNA-PRI', 'MAT-PRI', 'TEC-PRI'];
      for (const t of troncales) {
        assignmentsToInsert.push({ classroomId: cr.id, subjectId: getSubject(t).id, teacherId: tutor.id });
      }
      // Especialidades
      assignmentsToInsert.push({ classroomId: cr.id, subjectId: getSubject('EFI-PRI').id, teacherId: ivan.id });
      assignmentsToInsert.push({ classroomId: cr.id, subjectId: getSubject('MUS-PRI').id, teacherId: rudy.id });
    };

    addPrimariaAssignments('PRIMERO', 'julio.ponce@uecg.edu.bo');
    addPrimariaAssignments('SEGUNDO', 'nancy.vallejos@uecg.edu.bo');
    addPrimariaAssignments('TERCERO', 'fredy.arancibia@uecg.edu.bo');
    addPrimariaAssignments('CUARTO', 'delia.rivera@uecg.edu.bo');
    addPrimariaAssignments('QUINTO', 'edith.gonzalez@uecg.edu.bo');
    addPrimariaAssignments('SEXTO', 'rosa.ortiz@uecg.edu.bo');

    // Helper para Secundaria
    const addSecundariaAssignment = (grd: string, sec: string, subCode: string, teaEmail: string) => {
      const cr = getClassroom('SECUNDARIA', grd, sec);
      const tea = getTeacher(teaEmail);
      const sub = getSubject(subCode);
      assignmentsToInsert.push({ classroomId: cr.id, subjectId: sub.id, teacherId: tea.id });
    };

    // 1RO A SECUNDARIA
    addSecundariaAssignment('PRIMERO', 'A', 'TEC-SEC', 'diego.arancibia@uecg.edu.bo');
    addSecundariaAssignment('PRIMERO', 'A', 'FIL-SEC', 'raul.borja@uecg.edu.bo');
    addSecundariaAssignment('PRIMERO', 'A', 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo');
    addSecundariaAssignment('PRIMERO', 'A', 'VER-SEC', 'magali.cuba@uecg.edu.bo');
    addSecundariaAssignment('PRIMERO', 'A', 'SOC-SEC', 'diego.arancibia@uecg.edu.bo');
    addSecundariaAssignment('PRIMERO', 'A', 'MAT-SEC', 'doris.quispe@uecg.edu.bo');
    addSecundariaAssignment('PRIMERO', 'A', 'ART-SEC', 'rudy.mancilla@uecg.edu.bo');
    addSecundariaAssignment('PRIMERO', 'A', 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo');
    addSecundariaAssignment('PRIMERO', 'A', 'ING-SEC', 'raul.borja@uecg.edu.bo');
    addSecundariaAssignment('PRIMERO', 'A', 'EFI-SEC', 'ivan.mendez@uecg.edu.bo');
    addSecundariaAssignment('PRIMERO', 'A', 'MUS-SEC', 'sharil.beizaga@uecg.edu.bo');

    // 1RO B SECUNDARIA
    addSecundariaAssignment('PRIMERO', 'B', 'VER-SEC', 'magali.cuba@uecg.edu.bo');
    addSecundariaAssignment('PRIMERO', 'B', 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo');
    addSecundariaAssignment('PRIMERO', 'B', 'MAT-SEC', 'doris.quispe@uecg.edu.bo');
    addSecundariaAssignment('PRIMERO', 'B', 'TEC-SEC', 'sharil.beizaga@uecg.edu.bo');
    addSecundariaAssignment('PRIMERO', 'B', 'ING-SEC', 'raul.borja@uecg.edu.bo');
    addSecundariaAssignment('PRIMERO', 'B', 'FIL-SEC', 'raul.borja@uecg.edu.bo');
    addSecundariaAssignment('PRIMERO', 'B', 'SOC-SEC', 'diego.arancibia@uecg.edu.bo');
    addSecundariaAssignment('PRIMERO', 'B', 'MUS-SEC', 'sharil.beizaga@uecg.edu.bo');
    addSecundariaAssignment('PRIMERO', 'B', 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo');
    addSecundariaAssignment('PRIMERO', 'B', 'ART-SEC', 'rudy.mancilla@uecg.edu.bo');
    addSecundariaAssignment('PRIMERO', 'B', 'EFI-SEC', 'ivan.mendez@uecg.edu.bo');

    // 2DO A SECUNDARIA
    addSecundariaAssignment('SEGUNDO', 'A', 'ING-SEC', 'raul.borja@uecg.edu.bo');
    addSecundariaAssignment('SEGUNDO', 'A', 'MUS-SEC', 'rudy.mancilla@uecg.edu.bo');
    addSecundariaAssignment('SEGUNDO', 'A', 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo');
    addSecundariaAssignment('SEGUNDO', 'A', 'VER-SEC', 'doris.quispe@uecg.edu.bo');
    addSecundariaAssignment('SEGUNDO', 'A', 'EFI-SEC', 'ivan.mendez@uecg.edu.bo');
    addSecundariaAssignment('SEGUNDO', 'A', 'MAT-SEC', 'doris.quispe@uecg.edu.bo');
    addSecundariaAssignment('SEGUNDO', 'A', 'SOC-SEC', 'diego.arancibia@uecg.edu.bo');
    addSecundariaAssignment('SEGUNDO', 'A', 'TEC-SEC', 'rudy.mancilla@uecg.edu.bo');
    addSecundariaAssignment('SEGUNDO', 'A', 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo');
    addSecundariaAssignment('SEGUNDO', 'A', 'ART-SEC', 'rudy.mancilla@uecg.edu.bo');
    addSecundariaAssignment('SEGUNDO', 'A', 'FIL-SEC', 'raul.borja@uecg.edu.bo');

    // 3RO A SECUNDARIA
    addSecundariaAssignment('TERCERO', 'A', 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo');
    addSecundariaAssignment('TERCERO', 'A', 'EFI-SEC', 'ivan.mendez@uecg.edu.bo');
    addSecundariaAssignment('TERCERO', 'A', 'ING-SEC', 'raul.borja@uecg.edu.bo');
    addSecundariaAssignment('TERCERO', 'A', 'FIS-SEC', 'fredy.arancibia@uecg.edu.bo');
    addSecundariaAssignment('TERCERO', 'A', 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo');
    addSecundariaAssignment('TERCERO', 'A', 'MAT-SEC', 'doris.quispe@uecg.edu.bo');
    addSecundariaAssignment('TERCERO', 'A', 'MUS-SEC', 'rudy.mancilla@uecg.edu.bo');
    addSecundariaAssignment('TERCERO', 'A', 'VER-SEC', 'magali.cuba@uecg.edu.bo');
    addSecundariaAssignment('TERCERO', 'A', 'ART-SEC', 'rudy.mancilla@uecg.edu.bo');
    addSecundariaAssignment('TERCERO', 'A', 'SOC-SEC', 'diego.arancibia@uecg.edu.bo');
    addSecundariaAssignment('TERCERO', 'A', 'FIL-SEC', 'raul.borja@uecg.edu.bo');
    addSecundariaAssignment('TERCERO', 'A', 'QUI-SEC', 'fredy.arancibia@uecg.edu.bo');

    // 4TO A SECUNDARIA
    addSecundariaAssignment('CUARTO', 'A', 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo');
    addSecundariaAssignment('CUARTO', 'A', 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo');
    addSecundariaAssignment('CUARTO', 'A', 'ART-SEC', 'rudy.mancilla@uecg.edu.bo');
    addSecundariaAssignment('CUARTO', 'A', 'SOC-SEC', 'diego.arancibia@uecg.edu.bo');
    addSecundariaAssignment('CUARTO', 'A', 'ING-SEC', 'raul.borja@uecg.edu.bo');
    addSecundariaAssignment('CUARTO', 'A', 'QUI-SEC', 'fredy.arancibia@uecg.edu.bo');
    addSecundariaAssignment('CUARTO', 'A', 'MAT-SEC', 'doris.quispe@uecg.edu.bo');
    addSecundariaAssignment('CUARTO', 'A', 'EFI-SEC', 'ivan.mendez@uecg.edu.bo');
    addSecundariaAssignment('CUARTO', 'A', 'MUS-SEC', 'rudy.mancilla@uecg.edu.bo');
    addSecundariaAssignment('CUARTO', 'A', 'VER-SEC', 'magali.cuba@uecg.edu.bo');
    addSecundariaAssignment('CUARTO', 'A', 'FIL-SEC', 'raul.borja@uecg.edu.bo');
    addSecundariaAssignment('CUARTO', 'A', 'FIS-SEC', 'fredy.arancibia@uecg.edu.bo');

    // 5TO A SECUNDARIA
    addSecundariaAssignment('QUINTO', 'A', 'MAT-SEC', 'doris.quispe@uecg.edu.bo');
    addSecundariaAssignment('QUINTO', 'A', 'SOC-SEC', 'diego.arancibia@uecg.edu.bo');
    addSecundariaAssignment('QUINTO', 'A', 'MUS-SEC', 'rudy.mancilla@uecg.edu.bo');
    addSecundariaAssignment('QUINTO', 'A', 'ART-SEC', 'rudy.mancilla@uecg.edu.bo');
    addSecundariaAssignment('QUINTO', 'A', 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo');
    addSecundariaAssignment('QUINTO', 'A', 'FIL-SEC', 'raul.borja@uecg.edu.bo');
    addSecundariaAssignment('QUINTO', 'A', 'EFI-SEC', 'ivan.mendez@uecg.edu.bo');
    addSecundariaAssignment('QUINTO', 'A', 'VER-SEC', 'magali.cuba@uecg.edu.bo');
    addSecundariaAssignment('QUINTO', 'A', 'FIS-SEC', 'fredy.arancibia@uecg.edu.bo');
    addSecundariaAssignment('QUINTO', 'A', 'ING-SEC', 'raul.borja@uecg.edu.bo');
    addSecundariaAssignment('QUINTO', 'A', 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo');
    addSecundariaAssignment('QUINTO', 'A', 'QUI-SEC', 'fredy.arancibia@uecg.edu.bo');

    // Insertar Teacher Assignments
    const assignmentMap = new Map<string, string>(); // key: classroomId_subjectId -> assignmentId
    for (const a of assignmentsToInsert) {
      const insRes = await client.query(`
        INSERT INTO teacher_assignments (id, classroom_id, subject_id, teacher_id, created_at, updated_at)
        VALUES (gen_random_uuid(), $1, $2, $3, NOW(), NOW())
        ON CONFLICT (classroom_id, subject_id) DO UPDATE SET
          teacher_id = EXCLUDED.teacher_id,
          updated_at = NOW()
        RETURNING id;
      `, [a.classroomId, a.subjectId, a.teacherId]);
      assignmentMap.set(`${a.classroomId}_${a.subjectId}`, insRes.rows[0].id);
    }
    console.log(`✅ ${assignmentMap.size} Asignaciones de Materia registradas.`);

    // ========================================================
    // B) CONSTRUCCIÓN DE LA MALLA HORARIA (SCHEDULE SLOTS)
    // ========================================================
    console.log('📌 Generando la Malla Horaria validada para Primaria y Secundaria...');

    interface SlotInput {
      classroomId: string;
      subjectCode: string;
      teacherEmail: string;
      dayOfWeek: number; // 1 = Lunes, ..., 5 = Viernes
      periodNum: number; // 1 a 8
      isCancha?: boolean;
    }

    const rawSlots: SlotInput[] = [];

    // Helper para agregar slot
    const addSlot = (lvl: string, grd: string, sec: string, subCode: string, teaEmail: string, day: number, pNum: number, isCancha = false) => {
      const cr = getClassroom(lvl, grd, sec);
      rawSlots.push({
        classroomId: cr.id,
        subjectCode: subCode,
        teacherEmail: teaEmail,
        dayOfWeek: day,
        periodNum: pNum,
        isCancha: isCancha || subCode.startsWith('EFI'),
      });
    };

    // ----------------------------------------------------
    // PRIMARIA: 6 periodos diarios (1 a 6)
    // ----------------------------------------------------
    const primariaGrades = [
      { grd: 'PRIMERO', email: 'julio.ponce@uecg.edu.bo', efiDay: 4, efiP: 5, musDay: 5, musP: 5 },
      { grd: 'SEGUNDO', email: 'nancy.vallejos@uecg.edu.bo', efiDay: 4, efiP: 6, musDay: 5, musP: 1 },
      { grd: 'TERCERO', email: 'fredy.arancibia@uecg.edu.bo', efiDay: 1, efiP: 3, musDay: 1, musP: 1 },
      { grd: 'CUARTO',  email: 'delia.rivera@uecg.edu.bo',    efiDay: 1, efiP: 1, musDay: 1, musP: 5 },
      { grd: 'QUINTO',  email: 'edith.gonzalez@uecg.edu.bo',  efiDay: 2, efiP: 3, musDay: 1, musP: 3 },
      { grd: 'SEXTO',   email: 'rosa.ortiz@uecg.edu.bo',      efiDay: 1, efiP: 5, musDay: 5, musP: 3 },
    ];

    for (const pg of primariaGrades) {
      // 5 días x 6 periodos = 30 periodos
      for (let day = 1; day <= 5; day++) {
        for (let p = 1; p <= 6; p++) {
          // Ed. Física (2 periodos consecutivos)
          if (day === pg.efiDay && (p === pg.efiP || p === pg.efiP + 1)) {
            addSlot('PRIMARIA', pg.grd, 'A', 'EFI-PRI', 'ivan.mendez@uecg.edu.bo', day, p, true);
          }
          // Música (2 periodos consecutivos)
          else if (day === pg.musDay && (p === pg.musP || p === pg.musP + 1)) {
            addSlot('PRIMARIA', pg.grd, 'A', 'MUS-PRI', 'rudy.mancilla@uecg.edu.bo', day, p);
          }
          // Troncales con el maestro titular
          else {
            let code = 'LIT-PRI';
            if (day === 2 || (day === 3 && p >= 3)) code = 'MAT-PRI';
            else if (day === 4 && p <= 2) code = 'SOC-PRI';
            else if (day === 4 && p <= 4) code = 'CNA-PRI';
            else if (day === 5 && p >= 4) code = 'ART-PRI';
            else if (day === 1 && p <= 2) code = 'VER-PRI';
            addSlot('PRIMARIA', pg.grd, 'A', code, pg.email, day, p);
          }
        }
      }
    }

    // ----------------------------------------------------
    // SECUNDARIA: Mapeo exacto de las fotos (con los 3 desfasajes resueltos)
    // ----------------------------------------------------

    // 1RO A
    // Lunes
    addSlot('SECUNDARIA', 'PRIMERO', 'A', 'TEC-SEC', 'diego.arancibia@uecg.edu.bo', 1, 1);
    addSlot('SECUNDARIA', 'PRIMERO', 'A', 'TEC-SEC', 'diego.arancibia@uecg.edu.bo', 1, 2);
    addSlot('SECUNDARIA', 'PRIMERO', 'A', 'ART-SEC', 'rudy.mancilla@uecg.edu.bo', 1, 3);
    addSlot('SECUNDARIA', 'PRIMERO', 'A', 'ART-SEC', 'rudy.mancilla@uecg.edu.bo', 1, 4);
    addSlot('SECUNDARIA', 'PRIMERO', 'A', 'ING-SEC', 'raul.borja@uecg.edu.bo', 1, 5);
    addSlot('SECUNDARIA', 'PRIMERO', 'A', 'ING-SEC', 'raul.borja@uecg.edu.bo', 1, 6);
    addSlot('SECUNDARIA', 'PRIMERO', 'A', 'EFI-SEC', 'ivan.mendez@uecg.edu.bo', 1, 7, true);
    addSlot('SECUNDARIA', 'PRIMERO', 'A', 'EFI-SEC', 'ivan.mendez@uecg.edu.bo', 1, 8, true);
    // Martes
    addSlot('SECUNDARIA', 'PRIMERO', 'A', 'FIL-SEC', 'raul.borja@uecg.edu.bo', 2, 1);
    addSlot('SECUNDARIA', 'PRIMERO', 'A', 'FIL-SEC', 'raul.borja@uecg.edu.bo', 2, 2);
    addSlot('SECUNDARIA', 'PRIMERO', 'A', 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo', 2, 3);
    addSlot('SECUNDARIA', 'PRIMERO', 'A', 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo', 2, 4);
    addSlot('SECUNDARIA', 'PRIMERO', 'A', 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo', 2, 5);
    addSlot('SECUNDARIA', 'PRIMERO', 'A', 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo', 2, 6);
    // Miercoles
    addSlot('SECUNDARIA', 'PRIMERO', 'A', 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo', 3, 1);
    addSlot('SECUNDARIA', 'PRIMERO', 'A', 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo', 3, 2);
    addSlot('SECUNDARIA', 'PRIMERO', 'A', 'MAT-SEC', 'doris.quispe@uecg.edu.bo', 3, 3);
    addSlot('SECUNDARIA', 'PRIMERO', 'A', 'MAT-SEC', 'doris.quispe@uecg.edu.bo', 3, 4);
    addSlot('SECUNDARIA', 'PRIMERO', 'A', 'SOC-SEC', 'diego.arancibia@uecg.edu.bo', 3, 5);
    addSlot('SECUNDARIA', 'PRIMERO', 'A', 'SOC-SEC', 'diego.arancibia@uecg.edu.bo', 3, 6);
    addSlot('SECUNDARIA', 'PRIMERO', 'A', 'MUS-SEC', 'sharil.beizaga@uecg.edu.bo', 3, 7);
    addSlot('SECUNDARIA', 'PRIMERO', 'A', 'MUS-SEC', 'sharil.beizaga@uecg.edu.bo', 3, 8);
    // Jueves
    addSlot('SECUNDARIA', 'PRIMERO', 'A', 'VER-SEC', 'magali.cuba@uecg.edu.bo', 4, 1);
    addSlot('SECUNDARIA', 'PRIMERO', 'A', 'VER-SEC', 'magali.cuba@uecg.edu.bo', 4, 2);
    addSlot('SECUNDARIA', 'PRIMERO', 'A', 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo', 4, 3);
    addSlot('SECUNDARIA', 'PRIMERO', 'A', 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo', 4, 4);
    addSlot('SECUNDARIA', 'PRIMERO', 'A', 'TEC-SEC', 'diego.arancibia@uecg.edu.bo', 4, 5);
    addSlot('SECUNDARIA', 'PRIMERO', 'A', 'TEC-SEC', 'diego.arancibia@uecg.edu.bo', 4, 6);
    // Viernes
    addSlot('SECUNDARIA', 'PRIMERO', 'A', 'SOC-SEC', 'diego.arancibia@uecg.edu.bo', 5, 1);
    addSlot('SECUNDARIA', 'PRIMERO', 'A', 'MAT-SEC', 'doris.quispe@uecg.edu.bo', 5, 2);
    addSlot('SECUNDARIA', 'PRIMERO', 'A', 'MAT-SEC', 'doris.quispe@uecg.edu.bo', 5, 3);
    addSlot('SECUNDARIA', 'PRIMERO', 'A', 'MAT-SEC', 'doris.quispe@uecg.edu.bo', 5, 4);
    addSlot('SECUNDARIA', 'PRIMERO', 'A', 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo', 5, 5);
    addSlot('SECUNDARIA', 'PRIMERO', 'A', 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo', 5, 6);

    // 1RO B
    // Lunes
    addSlot('SECUNDARIA', 'PRIMERO', 'B', 'VER-SEC', 'magali.cuba@uecg.edu.bo', 1, 1);
    addSlot('SECUNDARIA', 'PRIMERO', 'B', 'VER-SEC', 'magali.cuba@uecg.edu.bo', 1, 2);
    addSlot('SECUNDARIA', 'PRIMERO', 'B', 'ING-SEC', 'raul.borja@uecg.edu.bo', 1, 3);
    addSlot('SECUNDARIA', 'PRIMERO', 'B', 'ING-SEC', 'raul.borja@uecg.edu.bo', 1, 4);
    addSlot('SECUNDARIA', 'PRIMERO', 'B', 'TEC-SEC', 'sharil.beizaga@uecg.edu.bo', 1, 5);
    addSlot('SECUNDARIA', 'PRIMERO', 'B', 'TEC-SEC', 'sharil.beizaga@uecg.edu.bo', 1, 6);
    // Martes
    addSlot('SECUNDARIA', 'PRIMERO', 'B', 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo', 2, 1);
    addSlot('SECUNDARIA', 'PRIMERO', 'B', 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo', 2, 2);
    addSlot('SECUNDARIA', 'PRIMERO', 'B', 'FIL-SEC', 'raul.borja@uecg.edu.bo', 2, 3);
    addSlot('SECUNDARIA', 'PRIMERO', 'B', 'FIL-SEC', 'raul.borja@uecg.edu.bo', 2, 4);
    addSlot('SECUNDARIA', 'PRIMERO', 'B', 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo', 2, 5);
    addSlot('SECUNDARIA', 'PRIMERO', 'B', 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo', 2, 6);
    addSlot('SECUNDARIA', 'PRIMERO', 'B', 'SOC-SEC', 'diego.arancibia@uecg.edu.bo', 2, 7);
    addSlot('SECUNDARIA', 'PRIMERO', 'B', 'SOC-SEC', 'diego.arancibia@uecg.edu.bo', 2, 8);
    // Miercoles
    addSlot('SECUNDARIA', 'PRIMERO', 'B', 'MAT-SEC', 'doris.quispe@uecg.edu.bo', 3, 1);
    addSlot('SECUNDARIA', 'PRIMERO', 'B', 'MAT-SEC', 'doris.quispe@uecg.edu.bo', 3, 2);
    addSlot('SECUNDARIA', 'PRIMERO', 'B', 'SOC-SEC', 'diego.arancibia@uecg.edu.bo', 3, 3);
    addSlot('SECUNDARIA', 'PRIMERO', 'B', 'SOC-SEC', 'diego.arancibia@uecg.edu.bo', 3, 4);
    addSlot('SECUNDARIA', 'PRIMERO', 'B', 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo', 3, 5);
    addSlot('SECUNDARIA', 'PRIMERO', 'B', 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo', 3, 6);
    // Jueves
    addSlot('SECUNDARIA', 'PRIMERO', 'B', 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo', 4, 1);
    addSlot('SECUNDARIA', 'PRIMERO', 'B', 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo', 4, 2);
    addSlot('SECUNDARIA', 'PRIMERO', 'B', 'MUS-SEC', 'sharil.beizaga@uecg.edu.bo', 4, 3);
    addSlot('SECUNDARIA', 'PRIMERO', 'B', 'MUS-SEC', 'sharil.beizaga@uecg.edu.bo', 4, 4);
    addSlot('SECUNDARIA', 'PRIMERO', 'B', 'ART-SEC', 'rudy.mancilla@uecg.edu.bo', 4, 5);
    addSlot('SECUNDARIA', 'PRIMERO', 'B', 'ART-SEC', 'rudy.mancilla@uecg.edu.bo', 4, 6);
    addSlot('SECUNDARIA', 'PRIMERO', 'B', 'EFI-SEC', 'ivan.mendez@uecg.edu.bo', 4, 7, true);
    addSlot('SECUNDARIA', 'PRIMERO', 'B', 'EFI-SEC', 'ivan.mendez@uecg.edu.bo', 4, 8, true);
    // Viernes
    addSlot('SECUNDARIA', 'PRIMERO', 'B', 'TEC-SEC', 'sharil.beizaga@uecg.edu.bo', 5, 1);
    addSlot('SECUNDARIA', 'PRIMERO', 'B', 'TEC-SEC', 'sharil.beizaga@uecg.edu.bo', 5, 2);
    addSlot('SECUNDARIA', 'PRIMERO', 'B', 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo', 5, 3);
    addSlot('SECUNDARIA', 'PRIMERO', 'B', 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo', 5, 4);
    addSlot('SECUNDARIA', 'PRIMERO', 'B', 'MAT-SEC', 'doris.quispe@uecg.edu.bo', 5, 5);
    addSlot('SECUNDARIA', 'PRIMERO', 'B', 'MAT-SEC', 'doris.quispe@uecg.edu.bo', 5, 6);

    // 2DO A
    // Lunes
    addSlot('SECUNDARIA', 'SEGUNDO', 'A', 'ING-SEC', 'raul.borja@uecg.edu.bo', 1, 1);
    addSlot('SECUNDARIA', 'SEGUNDO', 'A', 'ING-SEC', 'raul.borja@uecg.edu.bo', 1, 2);
    addSlot('SECUNDARIA', 'SEGUNDO', 'A', 'MAT-SEC', 'doris.quispe@uecg.edu.bo', 1, 3);
    addSlot('SECUNDARIA', 'SEGUNDO', 'A', 'MAT-SEC', 'doris.quispe@uecg.edu.bo', 1, 4);
    addSlot('SECUNDARIA', 'SEGUNDO', 'A', 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo', 1, 5);
    addSlot('SECUNDARIA', 'SEGUNDO', 'A', 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo', 1, 6);
    // Martes
    addSlot('SECUNDARIA', 'SEGUNDO', 'A', 'MUS-SEC', 'rudy.mancilla@uecg.edu.bo', 2, 1);
    addSlot('SECUNDARIA', 'SEGUNDO', 'A', 'MUS-SEC', 'rudy.mancilla@uecg.edu.bo', 2, 2);
    addSlot('SECUNDARIA', 'SEGUNDO', 'A', 'SOC-SEC', 'diego.arancibia@uecg.edu.bo', 2, 3);
    addSlot('SECUNDARIA', 'SEGUNDO', 'A', 'TEC-SEC', 'rudy.mancilla@uecg.edu.bo', 2, 4);
    addSlot('SECUNDARIA', 'SEGUNDO', 'A', 'ART-SEC', 'rudy.mancilla@uecg.edu.bo', 2, 5);
    addSlot('SECUNDARIA', 'SEGUNDO', 'A', 'FIL-SEC', 'raul.borja@uecg.edu.bo', 2, 6);
    // Miercoles
    addSlot('SECUNDARIA', 'SEGUNDO', 'A', 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo', 3, 1);
    addSlot('SECUNDARIA', 'SEGUNDO', 'A', 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo', 3, 2);
    addSlot('SECUNDARIA', 'SEGUNDO', 'A', 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo', 3, 3);
    addSlot('SECUNDARIA', 'SEGUNDO', 'A', 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo', 3, 4);
    addSlot('SECUNDARIA', 'SEGUNDO', 'A', 'MAT-SEC', 'doris.quispe@uecg.edu.bo', 3, 5);
    addSlot('SECUNDARIA', 'SEGUNDO', 'A', 'MAT-SEC', 'doris.quispe@uecg.edu.bo', 3, 6);
    // Jueves: Resolución de Choque 3 (Rudy Mancilla P6 -> pasa a P2)
    addSlot('SECUNDARIA', 'SEGUNDO', 'A', 'VER-SEC', 'doris.quispe@uecg.edu.bo', 4, 1);
    addSlot('SECUNDARIA', 'SEGUNDO', 'A', 'TEC-SEC', 'rudy.mancilla@uecg.edu.bo', 4, 2); // Resuelto
    addSlot('SECUNDARIA', 'SEGUNDO', 'A', 'SOC-SEC', 'diego.arancibia@uecg.edu.bo', 4, 3);
    addSlot('SECUNDARIA', 'SEGUNDO', 'A', 'SOC-SEC', 'diego.arancibia@uecg.edu.bo', 4, 4);
    addSlot('SECUNDARIA', 'SEGUNDO', 'A', 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo', 4, 5);
    addSlot('SECUNDARIA', 'SEGUNDO', 'A', 'VER-SEC', 'doris.quispe@uecg.edu.bo', 4, 6); // Intercambiado con P2
    // Viernes
    addSlot('SECUNDARIA', 'SEGUNDO', 'A', 'EFI-SEC', 'ivan.mendez@uecg.edu.bo', 5, 1, true);
    addSlot('SECUNDARIA', 'SEGUNDO', 'A', 'EFI-SEC', 'ivan.mendez@uecg.edu.bo', 5, 2, true);
    addSlot('SECUNDARIA', 'SEGUNDO', 'A', 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo', 5, 3);
    addSlot('SECUNDARIA', 'SEGUNDO', 'A', 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo', 5, 4);
    addSlot('SECUNDARIA', 'SEGUNDO', 'A', 'ART-SEC', 'rudy.mancilla@uecg.edu.bo', 5, 5);
    addSlot('SECUNDARIA', 'SEGUNDO', 'A', 'ART-SEC', 'rudy.mancilla@uecg.edu.bo', 5, 6);

    // 3RO A
    // Lunes
    addSlot('SECUNDARIA', 'TERCERO', 'A', 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo', 1, 1);
    addSlot('SECUNDARIA', 'TERCERO', 'A', 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo', 1, 2);
    addSlot('SECUNDARIA', 'TERCERO', 'A', 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo', 1, 3);
    addSlot('SECUNDARIA', 'TERCERO', 'A', 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo', 1, 4);
    addSlot('SECUNDARIA', 'TERCERO', 'A', 'MAT-SEC', 'doris.quispe@uecg.edu.bo', 1, 5);
    addSlot('SECUNDARIA', 'TERCERO', 'A', 'MAT-SEC', 'doris.quispe@uecg.edu.bo', 1, 6);
    addSlot('SECUNDARIA', 'TERCERO', 'A', 'MAT-SEC', 'doris.quispe@uecg.edu.bo', 1, 7);
    addSlot('SECUNDARIA', 'TERCERO', 'A', 'MAT-SEC', 'doris.quispe@uecg.edu.bo', 1, 8);
    // Martes: Resolución de Choque 1 (Maribel Cárdenas P6 -> pasa a P5 y Diego a P6)
    addSlot('SECUNDARIA', 'TERCERO', 'A', 'EFI-SEC', 'ivan.mendez@uecg.edu.bo', 2, 1, true);
    addSlot('SECUNDARIA', 'TERCERO', 'A', 'EFI-SEC', 'ivan.mendez@uecg.edu.bo', 2, 2, true);
    addSlot('SECUNDARIA', 'TERCERO', 'A', 'MAT-SEC', 'doris.quispe@uecg.edu.bo', 2, 3);
    addSlot('SECUNDARIA', 'TERCERO', 'A', 'MAT-SEC', 'doris.quispe@uecg.edu.bo', 2, 4);
    addSlot('SECUNDARIA', 'TERCERO', 'A', 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo', 2, 5); // Resuelto
    addSlot('SECUNDARIA', 'TERCERO', 'A', 'SOC-SEC', 'diego.arancibia@uecg.edu.bo', 2, 6);  // Resuelto
    // Miercoles: Resolución de Choque 2 (Raúl Borja P6 -> pasa a P4 y Rudy P4 a P6)
    addSlot('SECUNDARIA', 'TERCERO', 'A', 'ING-SEC', 'raul.borja@uecg.edu.bo', 3, 1);
    addSlot('SECUNDARIA', 'TERCERO', 'A', 'ING-SEC', 'raul.borja@uecg.edu.bo', 3, 2);
    addSlot('SECUNDARIA', 'TERCERO', 'A', 'MUS-SEC', 'rudy.mancilla@uecg.edu.bo', 3, 3);
    addSlot('SECUNDARIA', 'TERCERO', 'A', 'FIL-SEC', 'raul.borja@uecg.edu.bo', 3, 4);      // Resuelto
    addSlot('SECUNDARIA', 'TERCERO', 'A', 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo', 3, 5);
    addSlot('SECUNDARIA', 'TERCERO', 'A', 'MUS-SEC', 'rudy.mancilla@uecg.edu.bo', 3, 6);  // Resuelto
    // Jueves
    addSlot('SECUNDARIA', 'TERCERO', 'A', 'FIS-SEC', 'fredy.arancibia@uecg.edu.bo', 4, 1);
    addSlot('SECUNDARIA', 'TERCERO', 'A', 'FIS-SEC', 'fredy.arancibia@uecg.edu.bo', 4, 2);
    addSlot('SECUNDARIA', 'TERCERO', 'A', 'VER-SEC', 'magali.cuba@uecg.edu.bo', 4, 3);
    addSlot('SECUNDARIA', 'TERCERO', 'A', 'VER-SEC', 'magali.cuba@uecg.edu.bo', 4, 4);
    addSlot('SECUNDARIA', 'TERCERO', 'A', 'QUI-SEC', 'fredy.arancibia@uecg.edu.bo', 4, 5);
    addSlot('SECUNDARIA', 'TERCERO', 'A', 'QUI-SEC', 'fredy.arancibia@uecg.edu.bo', 4, 6);
    // Viernes
    addSlot('SECUNDARIA', 'TERCERO', 'A', 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo', 5, 1);
    addSlot('SECUNDARIA', 'TERCERO', 'A', 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo', 5, 2);
    addSlot('SECUNDARIA', 'TERCERO', 'A', 'ART-SEC', 'rudy.mancilla@uecg.edu.bo', 5, 3);
    addSlot('SECUNDARIA', 'TERCERO', 'A', 'ART-SEC', 'rudy.mancilla@uecg.edu.bo', 5, 4);
    addSlot('SECUNDARIA', 'TERCERO', 'A', 'SOC-SEC', 'diego.arancibia@uecg.edu.bo', 5, 5);
    addSlot('SECUNDARIA', 'TERCERO', 'A', 'SOC-SEC', 'diego.arancibia@uecg.edu.bo', 5, 6);

    // 4TO A
    // Lunes
    addSlot('SECUNDARIA', 'CUARTO', 'A', 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo', 1, 1);
    addSlot('SECUNDARIA', 'CUARTO', 'A', 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo', 1, 2);
    addSlot('SECUNDARIA', 'CUARTO', 'A', 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo', 1, 3);
    addSlot('SECUNDARIA', 'CUARTO', 'A', 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo', 1, 4);
    addSlot('SECUNDARIA', 'CUARTO', 'A', 'SOC-SEC', 'diego.arancibia@uecg.edu.bo', 1, 5);
    addSlot('SECUNDARIA', 'CUARTO', 'A', 'SOC-SEC', 'diego.arancibia@uecg.edu.bo', 1, 6);
    // Martes
    addSlot('SECUNDARIA', 'CUARTO', 'A', 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo', 2, 1);
    addSlot('SECUNDARIA', 'CUARTO', 'A', 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo', 2, 2);
    addSlot('SECUNDARIA', 'CUARTO', 'A', 'QUI-SEC', 'fredy.arancibia@uecg.edu.bo', 2, 3);
    addSlot('SECUNDARIA', 'CUARTO', 'A', 'QUI-SEC', 'fredy.arancibia@uecg.edu.bo', 2, 4);
    addSlot('SECUNDARIA', 'CUARTO', 'A', 'MAT-SEC', 'doris.quispe@uecg.edu.bo', 2, 5);
    addSlot('SECUNDARIA', 'CUARTO', 'A', 'MAT-SEC', 'doris.quispe@uecg.edu.bo', 2, 6);
    addSlot('SECUNDARIA', 'CUARTO', 'A', 'MAT-SEC', 'doris.quispe@uecg.edu.bo', 2, 7);
    addSlot('SECUNDARIA', 'CUARTO', 'A', 'MAT-SEC', 'doris.quispe@uecg.edu.bo', 2, 8);
    // Miercoles
    addSlot('SECUNDARIA', 'CUARTO', 'A', 'ART-SEC', 'rudy.mancilla@uecg.edu.bo', 3, 1);
    addSlot('SECUNDARIA', 'CUARTO', 'A', 'ART-SEC', 'rudy.mancilla@uecg.edu.bo', 3, 2);
    addSlot('SECUNDARIA', 'CUARTO', 'A', 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo', 3, 3);
    addSlot('SECUNDARIA', 'CUARTO', 'A', 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo', 3, 4);
    addSlot('SECUNDARIA', 'CUARTO', 'A', 'MUS-SEC', 'rudy.mancilla@uecg.edu.bo', 3, 5);
    addSlot('SECUNDARIA', 'CUARTO', 'A', 'MUS-SEC', 'rudy.mancilla@uecg.edu.bo', 3, 6);
    // Jueves
    addSlot('SECUNDARIA', 'CUARTO', 'A', 'SOC-SEC', 'diego.arancibia@uecg.edu.bo', 4, 1);
    addSlot('SECUNDARIA', 'CUARTO', 'A', 'SOC-SEC', 'diego.arancibia@uecg.edu.bo', 4, 2);
    addSlot('SECUNDARIA', 'CUARTO', 'A', 'MAT-SEC', 'doris.quispe@uecg.edu.bo', 4, 3);
    addSlot('SECUNDARIA', 'CUARTO', 'A', 'MAT-SEC', 'doris.quispe@uecg.edu.bo', 4, 4);
    addSlot('SECUNDARIA', 'CUARTO', 'A', 'VER-SEC', 'magali.cuba@uecg.edu.bo', 4, 5);
    addSlot('SECUNDARIA', 'CUARTO', 'A', 'VER-SEC', 'magali.cuba@uecg.edu.bo', 4, 6);
    addSlot('SECUNDARIA', 'CUARTO', 'A', 'FIS-SEC', 'fredy.arancibia@uecg.edu.bo', 4, 7);
    addSlot('SECUNDARIA', 'CUARTO', 'A', 'FIS-SEC', 'fredy.arancibia@uecg.edu.bo', 4, 8);
    // Viernes
    addSlot('SECUNDARIA', 'CUARTO', 'A', 'ING-SEC', 'raul.borja@uecg.edu.bo', 5, 1);
    addSlot('SECUNDARIA', 'CUARTO', 'A', 'ING-SEC', 'raul.borja@uecg.edu.bo', 5, 2);
    addSlot('SECUNDARIA', 'CUARTO', 'A', 'EFI-SEC', 'ivan.mendez@uecg.edu.bo', 5, 3, true);
    addSlot('SECUNDARIA', 'CUARTO', 'A', 'EFI-SEC', 'ivan.mendez@uecg.edu.bo', 5, 4, true);
    addSlot('SECUNDARIA', 'CUARTO', 'A', 'FIL-SEC', 'raul.borja@uecg.edu.bo', 5, 5);
    addSlot('SECUNDARIA', 'CUARTO', 'A', 'FIL-SEC', 'raul.borja@uecg.edu.bo', 5, 6);

    // 5TO A
    // Lunes
    addSlot('SECUNDARIA', 'QUINTO', 'A', 'MAT-SEC', 'doris.quispe@uecg.edu.bo', 1, 1);
    addSlot('SECUNDARIA', 'QUINTO', 'A', 'MAT-SEC', 'doris.quispe@uecg.edu.bo', 1, 2);
    addSlot('SECUNDARIA', 'QUINTO', 'A', 'SOC-SEC', 'diego.arancibia@uecg.edu.bo', 1, 3);
    addSlot('SECUNDARIA', 'QUINTO', 'A', 'SOC-SEC', 'diego.arancibia@uecg.edu.bo', 1, 4);
    addSlot('SECUNDARIA', 'QUINTO', 'A', 'VER-SEC', 'magali.cuba@uecg.edu.bo', 1, 5);
    addSlot('SECUNDARIA', 'QUINTO', 'A', 'VER-SEC', 'magali.cuba@uecg.edu.bo', 1, 6);
    addSlot('SECUNDARIA', 'QUINTO', 'A', 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo', 1, 7);
    addSlot('SECUNDARIA', 'QUINTO', 'A', 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo', 1, 8);
    // Martes
    addSlot('SECUNDARIA', 'QUINTO', 'A', 'SOC-SEC', 'diego.arancibia@uecg.edu.bo', 2, 1);
    addSlot('SECUNDARIA', 'QUINTO', 'A', 'SOC-SEC', 'diego.arancibia@uecg.edu.bo', 2, 2);
    addSlot('SECUNDARIA', 'QUINTO', 'A', 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo', 2, 3);
    addSlot('SECUNDARIA', 'QUINTO', 'A', 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo', 2, 4);
    addSlot('SECUNDARIA', 'QUINTO', 'A', 'FIS-SEC', 'fredy.arancibia@uecg.edu.bo', 2, 5);
    addSlot('SECUNDARIA', 'QUINTO', 'A', 'FIS-SEC', 'fredy.arancibia@uecg.edu.bo', 2, 6);
    addSlot('SECUNDARIA', 'QUINTO', 'A', 'QUI-SEC', 'fredy.arancibia@uecg.edu.bo', 2, 7);
    addSlot('SECUNDARIA', 'QUINTO', 'A', 'QUI-SEC', 'fredy.arancibia@uecg.edu.bo', 2, 8);
    // Miercoles
    addSlot('SECUNDARIA', 'QUINTO', 'A', 'SOC-SEC', 'diego.arancibia@uecg.edu.bo', 3, 1);
    addSlot('SECUNDARIA', 'QUINTO', 'A', 'SOC-SEC', 'diego.arancibia@uecg.edu.bo', 3, 2);
    addSlot('SECUNDARIA', 'QUINTO', 'A', 'FIL-SEC', 'raul.borja@uecg.edu.bo', 3, 3);
    addSlot('SECUNDARIA', 'QUINTO', 'A', 'FIL-SEC', 'raul.borja@uecg.edu.bo', 3, 4);
    addSlot('SECUNDARIA', 'QUINTO', 'A', 'ING-SEC', 'raul.borja@uecg.edu.bo', 3, 5);
    addSlot('SECUNDARIA', 'QUINTO', 'A', 'ING-SEC', 'raul.borja@uecg.edu.bo', 3, 6);
    // Jueves
    addSlot('SECUNDARIA', 'QUINTO', 'A', 'MUS-SEC', 'rudy.mancilla@uecg.edu.bo', 4, 1);
    addSlot('SECUNDARIA', 'QUINTO', 'A', 'MUS-SEC', 'rudy.mancilla@uecg.edu.bo', 4, 2);
    addSlot('SECUNDARIA', 'QUINTO', 'A', 'EFI-SEC', 'ivan.mendez@uecg.edu.bo', 4, 3, true);
    addSlot('SECUNDARIA', 'QUINTO', 'A', 'EFI-SEC', 'ivan.mendez@uecg.edu.bo', 4, 4, true);
    addSlot('SECUNDARIA', 'QUINTO', 'A', 'MAT-SEC', 'doris.quispe@uecg.edu.bo', 4, 5);
    addSlot('SECUNDARIA', 'QUINTO', 'A', 'MAT-SEC', 'doris.quispe@uecg.edu.bo', 4, 6);
    addSlot('SECUNDARIA', 'QUINTO', 'A', 'MAT-SEC', 'doris.quispe@uecg.edu.bo', 4, 7);
    addSlot('SECUNDARIA', 'QUINTO', 'A', 'MAT-SEC', 'doris.quispe@uecg.edu.bo', 4, 8);
    // Viernes
    addSlot('SECUNDARIA', 'QUINTO', 'A', 'ART-SEC', 'rudy.mancilla@uecg.edu.bo', 5, 1);
    addSlot('SECUNDARIA', 'QUINTO', 'A', 'ART-SEC', 'rudy.mancilla@uecg.edu.bo', 5, 2);
    addSlot('SECUNDARIA', 'QUINTO', 'A', 'SOC-SEC', 'diego.arancibia@uecg.edu.bo', 5, 3);
    addSlot('SECUNDARIA', 'QUINTO', 'A', 'SOC-SEC', 'diego.arancibia@uecg.edu.bo', 5, 4);
    addSlot('SECUNDARIA', 'QUINTO', 'A', 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo', 5, 5);
    addSlot('SECUNDARIA', 'QUINTO', 'A', 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo', 5, 6);
    addSlot('SECUNDARIA', 'QUINTO', 'A', 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo', 5, 7);
    addSlot('SECUNDARIA', 'QUINTO', 'A', 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo', 5, 8);

    console.log(`🔍 Total de bloques calculados para validación: ${rawSlots.length}`);

    // ========================================================
    // C) MATRIZ DE VALIDACIÓN DE CHOQUES EN MEMORIA
    // ========================================================
    const teacherMap = new Map<string, string>(); // D_P_teacherId -> desc
    const classroomMap = new Map<string, string>(); // D_P_classroomId -> desc
    const spaceMap = new Map<string, string>(); // D_P_spaceId -> desc
    let conflicts = 0;

    for (const slot of rawSlots) {
      const tea = getTeacher(slot.teacherEmail);
      const cr = classrooms.find(c => c.id === slot.classroomId)!;
      const period = getPeriod(slot.periodNum);
      const spaceId = slot.isCancha ? canchaId : cr.base_room_id;

      // 1. Conflicto de Docente
      const teaKey = `D${slot.dayOfWeek}_P${period.id}_T${tea.id}`;
      if (teacherMap.has(teaKey)) {
        console.error(`🚨 CHOQUE DOCENTE: ${tea.full_name} el día ${slot.dayOfWeek}, periodo ${slot.periodNum} ya asignado a ${teacherMap.get(teaKey)}`);
        conflicts++;
      } else {
        teacherMap.set(teaKey, `${cr.level} ${cr.grade} ${cr.section} (${slot.subjectCode})`);
      }

      // 2. Conflicto de Aula / Curso
      const crKey = `D${slot.dayOfWeek}_P${period.id}_C${cr.id}`;
      if (classroomMap.has(crKey)) {
        console.error(`🚨 CHOQUE AULA/CURSO: ${cr.level} ${cr.grade} ${cr.section} el día ${slot.dayOfWeek}, periodo ${slot.periodNum} ya tiene ${classroomMap.get(crKey)}`);
        conflicts++;
      } else {
        classroomMap.set(crKey, `${slot.subjectCode} (${tea.full_name})`);
      }

      // 3. Conflicto de Espacio Físico (Cancha u otros si aplica)
      if (spaceId) {
        const spKey = `D${slot.dayOfWeek}_P${period.id}_S${spaceId}`;
        if (spaceMap.has(spKey)) {
          console.error(`🚨 CHOQUE ESPACIO FÍSICO: Espacio ${spaceId} el día ${slot.dayOfWeek}, periodo ${slot.periodNum} ya ocupado por ${spaceMap.get(spKey)}`);
          conflicts++;
        } else {
          spaceMap.set(spKey, `${cr.level} ${cr.grade} ${cr.section}`);
        }
      }
    }

    if (conflicts > 0) {
      throw new Error(`❌ Se detectaron ${conflicts} choques horarios. Operación abortada.`);
    }

    console.log('✅ VALIDACIÓN SATISFACTORIA: 0 CHOQUES DETECTADOS (Docentes, Cursos y Cancha 100% libres de cruces).');

    // ========================================================
    // D) INSERCIÓN ATÓMICA EN BASE DE DATOS (SCHEDULE SLOTS)
    // ========================================================
    console.log('💾 Insertando bloques horarios en la base de datos...');
    await client.query('DELETE FROM schedule_slots;');

    let insertedSlotsCount = 0;
    for (const slot of rawSlots) {
      const tea = getTeacher(slot.teacherEmail);
      const cr = classrooms.find(c => c.id === slot.classroomId)!;
      const sub = getSubject(slot.subjectCode);
      const period = getPeriod(slot.periodNum);
      const assignmentId = assignmentMap.get(`${cr.id}_${sub.id}`);
      if (!assignmentId) throw new Error(`Missing assignment for ${cr.id} ${sub.id}`);
      const spaceId = slot.isCancha ? canchaId : cr.base_room_id;

      await client.query(`
        INSERT INTO schedule_slots (
          id, "dayOfWeek", class_period_id, teacher_assignment_id,
          classroom_id, teacher_id, physical_space_id
        ) VALUES (
          gen_random_uuid(), $1, $2, $3, $4, $5, $6
        );
      `, [
        slot.dayOfWeek,
        period.id,
        assignmentId,
        cr.id,
        tea.id,
        spaceId
      ]);
      insertedSlotsCount++;
    }

    await client.query('COMMIT');
    console.log(`🎉 ÉXITO TOTAL: ${insertedSlotsCount} bloques de horario insertados y consolidados.`);

  } catch (e) {
    await client.query('ROLLBACK');
    console.error('❌ Error en el proceso:', e);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

main();

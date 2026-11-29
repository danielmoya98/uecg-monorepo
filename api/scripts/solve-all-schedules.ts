import { Pool } from 'pg';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.join(__dirname, '../.env') });

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

interface Slot {
  curso: string;
  dia: number;
  p: number;
  subCode: string;
  teaEmail: string;
  isCancha: boolean;
}

async function run() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    console.log('🚀 Iniciando Carga Horaria y Malla Horaria validada (0 choques)...');

    // 1. Obtener Cursos
    const crRes = await client.query(`SELECT id, level, grade, section, base_room_id FROM classrooms;`);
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
    const teaRes = await client.query(`SELECT id, full_name, email FROM users WHERE role_id = (SELECT id FROM roles WHERE name = 'DOCENTE');`);
    const teachers = teaRes.rows;
    const getTeacher = (email: string) => {
      const found = teachers.find(t => t.email === email);
      if (!found) throw new Error(`Teacher not found with email: ${email}`);
      return found;
    };

    // 4. Obtener Periodos (no recreos)
    const cpRes = await client.query(`SELECT id, name, "order", "isBreak" FROM class_periods WHERE "isBreak" = false ORDER BY "order" ASC;`);
    const periods = cpRes.rows;
    const getPeriod = (pNum: number) => {
      if (pNum < 1 || pNum > 8) throw new Error(`Invalid period: ${pNum}`);
      return periods[pNum - 1];
    };

    // 5. Espacio Cancha
    const spRes = await client.query(`SELECT id FROM physical_spaces WHERE type = 'CANCHA' LIMIT 1;`);
    const canchaId = spRes.rows[0]?.id;

    const slots: Slot[] = [];
    const add = (curso: string, dia: number, p: number, subCode: string, teaEmail: string, isCancha = false) => {
      slots.push({ curso, dia, p, subCode, teaEmail, isCancha });
    };

    // ==========================================
    // 1. SECUNDARIA (1A, 1B, 2A, 3A, 4A, 5A)
    // ==========================================

    // 1RO A
    add('1A_SEC', 1, 1, 'TEC-SEC', 'diego.arancibia@uecg.edu.bo');
    add('1A_SEC', 1, 2, 'TEC-SEC', 'diego.arancibia@uecg.edu.bo');
    add('1A_SEC', 1, 3, 'ART-SEC', 'rudy.mancilla@uecg.edu.bo');
    add('1A_SEC', 1, 4, 'ART-SEC', 'rudy.mancilla@uecg.edu.bo');
    add('1A_SEC', 1, 5, 'ING-SEC', 'raul.borja@uecg.edu.bo');
    add('1A_SEC', 1, 6, 'ING-SEC', 'raul.borja@uecg.edu.bo');
    add('1A_SEC', 1, 7, 'EFI-SEC', 'ivan.mendez@uecg.edu.bo', true);
    add('1A_SEC', 1, 8, 'EFI-SEC', 'ivan.mendez@uecg.edu.bo', true);
    add('1A_SEC', 2, 1, 'FIL-SEC', 'raul.borja@uecg.edu.bo');
    add('1A_SEC', 2, 2, 'FIL-SEC', 'raul.borja@uecg.edu.bo');
    add('1A_SEC', 2, 3, 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo');
    add('1A_SEC', 2, 4, 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo');
    add('1A_SEC', 2, 5, 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo');
    add('1A_SEC', 2, 6, 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo');
    add('1A_SEC', 3, 1, 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo');
    add('1A_SEC', 3, 2, 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo');
    add('1A_SEC', 3, 3, 'MAT-SEC', 'doris.quispe@uecg.edu.bo');
    add('1A_SEC', 3, 4, 'MAT-SEC', 'doris.quispe@uecg.edu.bo');
    add('1A_SEC', 3, 5, 'SOC-SEC', 'diego.arancibia@uecg.edu.bo');
    add('1A_SEC', 3, 6, 'SOC-SEC', 'diego.arancibia@uecg.edu.bo');
    add('1A_SEC', 3, 7, 'MUS-SEC', 'sharil.beizaga@uecg.edu.bo');
    add('1A_SEC', 3, 8, 'MUS-SEC', 'sharil.beizaga@uecg.edu.bo');
    add('1A_SEC', 4, 1, 'VER-SEC', 'magali.cuba@uecg.edu.bo');
    add('1A_SEC', 4, 2, 'VER-SEC', 'magali.cuba@uecg.edu.bo');
    add('1A_SEC', 4, 3, 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo');
    add('1A_SEC', 4, 4, 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo');
    add('1A_SEC', 4, 5, 'TEC-SEC', 'diego.arancibia@uecg.edu.bo');
    add('1A_SEC', 4, 6, 'TEC-SEC', 'diego.arancibia@uecg.edu.bo');
    add('1A_SEC', 5, 1, 'SOC-SEC', 'diego.arancibia@uecg.edu.bo');
    add('1A_SEC', 5, 2, 'MAT-SEC', 'doris.quispe@uecg.edu.bo');
    add('1A_SEC', 5, 3, 'MAT-SEC', 'doris.quispe@uecg.edu.bo');
    add('1A_SEC', 5, 4, 'MAT-SEC', 'doris.quispe@uecg.edu.bo');
    add('1A_SEC', 5, 5, 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo');
    add('1A_SEC', 5, 6, 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo');

    // 1RO B
    add('1B_SEC', 1, 1, 'VER-SEC', 'magali.cuba@uecg.edu.bo');
    add('1B_SEC', 1, 2, 'VER-SEC', 'magali.cuba@uecg.edu.bo');
    add('1B_SEC', 1, 3, 'ING-SEC', 'raul.borja@uecg.edu.bo');
    add('1B_SEC', 1, 4, 'ING-SEC', 'raul.borja@uecg.edu.bo');
    add('1B_SEC', 1, 5, 'TEC-SEC', 'sharil.beizaga@uecg.edu.bo');
    add('1B_SEC', 1, 6, 'TEC-SEC', 'sharil.beizaga@uecg.edu.bo');
    add('1B_SEC', 2, 1, 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo');
    add('1B_SEC', 2, 2, 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo');
    add('1B_SEC', 2, 3, 'FIL-SEC', 'raul.borja@uecg.edu.bo');
    add('1B_SEC', 2, 4, 'FIL-SEC', 'raul.borja@uecg.edu.bo');
    add('1B_SEC', 2, 5, 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo');
    add('1B_SEC', 2, 6, 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo');
    add('1B_SEC', 2, 7, 'SOC-SEC', 'diego.arancibia@uecg.edu.bo');
    add('1B_SEC', 2, 8, 'SOC-SEC', 'diego.arancibia@uecg.edu.bo');
    add('1B_SEC', 3, 1, 'MAT-SEC', 'doris.quispe@uecg.edu.bo');
    add('1B_SEC', 3, 2, 'MAT-SEC', 'doris.quispe@uecg.edu.bo');
    add('1B_SEC', 3, 3, 'SOC-SEC', 'diego.arancibia@uecg.edu.bo');
    add('1B_SEC', 3, 4, 'SOC-SEC', 'diego.arancibia@uecg.edu.bo');
    add('1B_SEC', 3, 5, 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo');
    add('1B_SEC', 3, 6, 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo');
    add('1B_SEC', 4, 1, 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo');
    add('1B_SEC', 4, 2, 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo');
    add('1B_SEC', 4, 3, 'MUS-SEC', 'sharil.beizaga@uecg.edu.bo');
    add('1B_SEC', 4, 4, 'MUS-SEC', 'sharil.beizaga@uecg.edu.bo');
    add('1B_SEC', 4, 5, 'ART-SEC', 'rudy.mancilla@uecg.edu.bo');
    add('1B_SEC', 4, 6, 'ART-SEC', 'rudy.mancilla@uecg.edu.bo');
    add('1B_SEC', 4, 7, 'EFI-SEC', 'ivan.mendez@uecg.edu.bo', true);
    add('1B_SEC', 4, 8, 'EFI-SEC', 'ivan.mendez@uecg.edu.bo', true);
    add('1B_SEC', 5, 1, 'TEC-SEC', 'sharil.beizaga@uecg.edu.bo');
    add('1B_SEC', 5, 2, 'TEC-SEC', 'sharil.beizaga@uecg.edu.bo');
    add('1B_SEC', 5, 3, 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo');
    add('1B_SEC', 5, 4, 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo');
    add('1B_SEC', 5, 5, 'MAT-SEC', 'doris.quispe@uecg.edu.bo');
    add('1B_SEC', 5, 6, 'MAT-SEC', 'doris.quispe@uecg.edu.bo');

    // 2DO A
    add('2A_SEC', 1, 1, 'ING-SEC', 'raul.borja@uecg.edu.bo');
    add('2A_SEC', 1, 2, 'ING-SEC', 'raul.borja@uecg.edu.bo');
    add('2A_SEC', 1, 3, 'MAT-SEC', 'doris.quispe@uecg.edu.bo');
    add('2A_SEC', 1, 4, 'MAT-SEC', 'doris.quispe@uecg.edu.bo');
    add('2A_SEC', 1, 5, 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo');
    add('2A_SEC', 1, 6, 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo');
    add('2A_SEC', 2, 1, 'MUS-SEC', 'rudy.mancilla@uecg.edu.bo');
    add('2A_SEC', 2, 2, 'MUS-SEC', 'rudy.mancilla@uecg.edu.bo');
    add('2A_SEC', 2, 3, 'SOC-SEC', 'diego.arancibia@uecg.edu.bo');
    add('2A_SEC', 2, 4, 'TEC-SEC', 'diego.arancibia@uecg.edu.bo');
    add('2A_SEC', 2, 5, 'ART-SEC', 'rudy.mancilla@uecg.edu.bo');
    add('2A_SEC', 2, 6, 'FIL-SEC', 'raul.borja@uecg.edu.bo');
    add('2A_SEC', 3, 1, 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo');
    add('2A_SEC', 3, 2, 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo');
    add('2A_SEC', 3, 3, 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo');
    add('2A_SEC', 3, 4, 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo');
    add('2A_SEC', 3, 5, 'MAT-SEC', 'doris.quispe@uecg.edu.bo');
    add('2A_SEC', 3, 6, 'MAT-SEC', 'doris.quispe@uecg.edu.bo');
    add('2A_SEC', 4, 1, 'VER-SEC', 'doris.quispe@uecg.edu.bo');
    add('2A_SEC', 4, 2, 'VER-SEC', 'doris.quispe@uecg.edu.bo');
    add('2A_SEC', 4, 3, 'SOC-SEC', 'diego.arancibia@uecg.edu.bo');
    add('2A_SEC', 4, 4, 'SOC-SEC', 'diego.arancibia@uecg.edu.bo');
    add('2A_SEC', 4, 5, 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo');
    add('2A_SEC', 4, 6, 'TEC-SEC', 'sharil.beizaga@uecg.edu.bo');
    add('2A_SEC', 5, 1, 'EFI-SEC', 'ivan.mendez@uecg.edu.bo', true);
    add('2A_SEC', 5, 2, 'EFI-SEC', 'ivan.mendez@uecg.edu.bo', true);
    add('2A_SEC', 5, 3, 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo');
    add('2A_SEC', 5, 4, 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo');
    add('2A_SEC', 5, 5, 'ART-SEC', 'rudy.mancilla@uecg.edu.bo');
    add('2A_SEC', 5, 6, 'ART-SEC', 'rudy.mancilla@uecg.edu.bo');

    // 3RO A
    add('3A_SEC', 1, 1, 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo');
    add('3A_SEC', 1, 2, 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo');
    add('3A_SEC', 1, 3, 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo');
    add('3A_SEC', 1, 4, 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo');
    add('3A_SEC', 1, 5, 'MAT-SEC', 'doris.quispe@uecg.edu.bo');
    add('3A_SEC', 1, 6, 'MAT-SEC', 'doris.quispe@uecg.edu.bo');
    add('3A_SEC', 1, 7, 'MAT-SEC', 'doris.quispe@uecg.edu.bo');
    add('3A_SEC', 1, 8, 'MAT-SEC', 'doris.quispe@uecg.edu.bo');
    add('3A_SEC', 2, 1, 'EFI-SEC', 'ivan.mendez@uecg.edu.bo', true);
    add('3A_SEC', 2, 2, 'EFI-SEC', 'ivan.mendez@uecg.edu.bo', true);
    add('3A_SEC', 2, 3, 'MAT-SEC', 'doris.quispe@uecg.edu.bo');
    add('3A_SEC', 2, 4, 'MAT-SEC', 'doris.quispe@uecg.edu.bo');
    add('3A_SEC', 2, 5, 'SOC-SEC', 'diego.arancibia@uecg.edu.bo');
    add('3A_SEC', 2, 6, 'SOC-SEC', 'diego.arancibia@uecg.edu.bo');
    add('3A_SEC', 3, 1, 'ING-SEC', 'raul.borja@uecg.edu.bo');
    add('3A_SEC', 3, 2, 'ING-SEC', 'raul.borja@uecg.edu.bo');
    add('3A_SEC', 3, 3, 'MUS-SEC', 'rudy.mancilla@uecg.edu.bo');
    add('3A_SEC', 3, 4, 'MUS-SEC', 'rudy.mancilla@uecg.edu.bo');
    add('3A_SEC', 3, 5, 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo');
    add('3A_SEC', 3, 6, 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo');
    add('3A_SEC', 4, 1, 'FIS-SEC', 'fredy.arancibia@uecg.edu.bo');
    add('3A_SEC', 4, 2, 'FIS-SEC', 'fredy.arancibia@uecg.edu.bo');
    add('3A_SEC', 4, 3, 'VER-SEC', 'magali.cuba@uecg.edu.bo');
    add('3A_SEC', 4, 4, 'VER-SEC', 'magali.cuba@uecg.edu.bo');
    add('3A_SEC', 4, 5, 'QUI-SEC', 'fredy.arancibia@uecg.edu.bo');
    add('3A_SEC', 4, 6, 'QUI-SEC', 'fredy.arancibia@uecg.edu.bo');
    add('3A_SEC', 5, 1, 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo');
    add('3A_SEC', 5, 2, 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo');
    add('3A_SEC', 5, 3, 'ART-SEC', 'rudy.mancilla@uecg.edu.bo');
    add('3A_SEC', 5, 4, 'ART-SEC', 'rudy.mancilla@uecg.edu.bo');
    add('3A_SEC', 5, 5, 'SOC-SEC', 'diego.arancibia@uecg.edu.bo');
    add('3A_SEC', 5, 6, 'SOC-SEC', 'diego.arancibia@uecg.edu.bo');

    // 4TO A
    add('4A_SEC', 1, 1, 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo');
    add('4A_SEC', 1, 2, 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo');
    add('4A_SEC', 1, 3, 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo');
    add('4A_SEC', 1, 4, 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo');
    add('4A_SEC', 1, 5, 'SOC-SEC', 'diego.arancibia@uecg.edu.bo');
    add('4A_SEC', 1, 6, 'SOC-SEC', 'diego.arancibia@uecg.edu.bo');
    add('4A_SEC', 2, 1, 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo');
    add('4A_SEC', 2, 2, 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo');
    add('4A_SEC', 2, 3, 'QUI-SEC', 'fredy.arancibia@uecg.edu.bo');
    add('4A_SEC', 2, 4, 'QUI-SEC', 'fredy.arancibia@uecg.edu.bo');
    add('4A_SEC', 2, 5, 'MAT-SEC', 'doris.quispe@uecg.edu.bo');
    add('4A_SEC', 2, 6, 'MAT-SEC', 'doris.quispe@uecg.edu.bo');
    add('4A_SEC', 2, 7, 'MAT-SEC', 'doris.quispe@uecg.edu.bo');
    add('4A_SEC', 2, 8, 'MAT-SEC', 'doris.quispe@uecg.edu.bo');
    add('4A_SEC', 3, 1, 'ART-SEC', 'rudy.mancilla@uecg.edu.bo');
    add('4A_SEC', 3, 2, 'ART-SEC', 'rudy.mancilla@uecg.edu.bo');
    add('4A_SEC', 3, 3, 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo');
    add('4A_SEC', 3, 4, 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo');
    add('4A_SEC', 3, 5, 'MUS-SEC', 'rudy.mancilla@uecg.edu.bo');
    add('4A_SEC', 3, 6, 'MUS-SEC', 'rudy.mancilla@uecg.edu.bo');
    add('4A_SEC', 4, 1, 'SOC-SEC', 'diego.arancibia@uecg.edu.bo');
    add('4A_SEC', 4, 2, 'SOC-SEC', 'diego.arancibia@uecg.edu.bo');
    add('4A_SEC', 4, 3, 'MAT-SEC', 'doris.quispe@uecg.edu.bo');
    add('4A_SEC', 4, 4, 'MAT-SEC', 'doris.quispe@uecg.edu.bo');
    add('4A_SEC', 4, 5, 'VER-SEC', 'magali.cuba@uecg.edu.bo');
    add('4A_SEC', 4, 6, 'VER-SEC', 'magali.cuba@uecg.edu.bo');
    add('4A_SEC', 4, 7, 'FIS-SEC', 'fredy.arancibia@uecg.edu.bo');
    add('4A_SEC', 4, 8, 'FIS-SEC', 'fredy.arancibia@uecg.edu.bo');
    add('4A_SEC', 5, 1, 'ING-SEC', 'raul.borja@uecg.edu.bo');
    add('4A_SEC', 5, 2, 'ING-SEC', 'raul.borja@uecg.edu.bo');
    add('4A_SEC', 5, 3, 'EFI-SEC', 'ivan.mendez@uecg.edu.bo', true);
    add('4A_SEC', 5, 4, 'EFI-SEC', 'ivan.mendez@uecg.edu.bo', true);
    add('4A_SEC', 5, 5, 'FIL-SEC', 'raul.borja@uecg.edu.bo');
    add('4A_SEC', 5, 6, 'FIL-SEC', 'raul.borja@uecg.edu.bo');

    // 5TO A
    add('5A_SEC', 1, 1, 'MAT-SEC', 'doris.quispe@uecg.edu.bo');
    add('5A_SEC', 1, 2, 'MAT-SEC', 'doris.quispe@uecg.edu.bo');
    add('5A_SEC', 1, 3, 'SOC-SEC', 'diego.arancibia@uecg.edu.bo');
    add('5A_SEC', 1, 4, 'SOC-SEC', 'diego.arancibia@uecg.edu.bo');
    add('5A_SEC', 1, 5, 'VER-SEC', 'magali.cuba@uecg.edu.bo');
    add('5A_SEC', 1, 6, 'VER-SEC', 'magali.cuba@uecg.edu.bo');
    add('5A_SEC', 1, 7, 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo');
    add('5A_SEC', 1, 8, 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo');
    add('5A_SEC', 2, 1, 'SOC-SEC', 'diego.arancibia@uecg.edu.bo');
    add('5A_SEC', 2, 2, 'SOC-SEC', 'diego.arancibia@uecg.edu.bo');
    add('5A_SEC', 2, 3, 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo');
    add('5A_SEC', 2, 4, 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo');
    add('5A_SEC', 2, 5, 'FIS-SEC', 'fredy.arancibia@uecg.edu.bo');
    add('5A_SEC', 2, 6, 'FIS-SEC', 'fredy.arancibia@uecg.edu.bo');
    add('5A_SEC', 2, 7, 'QUI-SEC', 'fredy.arancibia@uecg.edu.bo');
    add('5A_SEC', 2, 8, 'QUI-SEC', 'fredy.arancibia@uecg.edu.bo');
    add('5A_SEC', 3, 1, 'SOC-SEC', 'diego.arancibia@uecg.edu.bo');
    add('5A_SEC', 3, 2, 'SOC-SEC', 'diego.arancibia@uecg.edu.bo');
    add('5A_SEC', 3, 3, 'FIL-SEC', 'raul.borja@uecg.edu.bo');
    add('5A_SEC', 3, 4, 'FIL-SEC', 'raul.borja@uecg.edu.bo');
    add('5A_SEC', 3, 5, 'ING-SEC', 'raul.borja@uecg.edu.bo');
    add('5A_SEC', 3, 6, 'ING-SEC', 'raul.borja@uecg.edu.bo');
    add('5A_SEC', 4, 1, 'MUS-SEC', 'rudy.mancilla@uecg.edu.bo');
    add('5A_SEC', 4, 2, 'MUS-SEC', 'rudy.mancilla@uecg.edu.bo');
    add('5A_SEC', 4, 3, 'EFI-SEC', 'ivan.mendez@uecg.edu.bo', true);
    add('5A_SEC', 4, 4, 'EFI-SEC', 'ivan.mendez@uecg.edu.bo', true);
    add('5A_SEC', 4, 5, 'MAT-SEC', 'doris.quispe@uecg.edu.bo');
    add('5A_SEC', 4, 6, 'MAT-SEC', 'doris.quispe@uecg.edu.bo');
    add('5A_SEC', 4, 7, 'MAT-SEC', 'doris.quispe@uecg.edu.bo');
    add('5A_SEC', 4, 8, 'MAT-SEC', 'doris.quispe@uecg.edu.bo');
    add('5A_SEC', 5, 1, 'ART-SEC', 'rudy.mancilla@uecg.edu.bo');
    add('5A_SEC', 5, 2, 'ART-SEC', 'rudy.mancilla@uecg.edu.bo');
    add('5A_SEC', 5, 3, 'SOC-SEC', 'diego.arancibia@uecg.edu.bo');
    add('5A_SEC', 5, 4, 'SOC-SEC', 'diego.arancibia@uecg.edu.bo');
    add('5A_SEC', 5, 5, 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo');
    add('5A_SEC', 5, 6, 'BIO-SEC', 'sharil.beizaga@uecg.edu.bo');
    add('5A_SEC', 5, 7, 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo');
    add('5A_SEC', 5, 8, 'LIT-SEC', 'maribel.cardenas@uecg.edu.bo');

    // ==========================================
    // 2. PRIMARIA (1° a 6°)
    // ==========================================
    const primData = [
      { c: '1_PRI', tutor: 'julio.ponce@uecg.edu.bo', efiD: 1, efiP: 1, musD: 3, musP: 1 },
      { c: '2_PRI', tutor: 'nancy.vallejos@uecg.edu.bo', efiD: 1, efiP: 3, musD: 3, musP: 3 },
      { c: '3_PRI', tutor: 'fredy.arancibia@uecg.edu.bo', efiD: 2, efiP: 3, musD: 2, musP: 5 },
      { c: '4_PRI', tutor: 'delia.rivera@uecg.edu.bo',    efiD: 3, efiP: 3, musD: 4, musP: 1 },
      { c: '5_PRI', tutor: 'edith.gonzalez@uecg.edu.bo',  efiD: 3, efiP: 5, musD: 4, musP: 3 },
      { c: '6_PRI', tutor: 'rosa.ortiz@uecg.edu.bo',      efiD: 1, efiP: 5, musD: 5, musP: 1 },
    ];

    for (const pd of primData) {
      for (let d = 1; d <= 5; d++) {
        for (let p = 1; p <= 6; p++) {
          if (d === pd.efiD && (p === pd.efiP || p === pd.efiP + 1)) {
            add(pd.c, d, p, 'EFI-PRI', 'ivan.mendez@uecg.edu.bo', true);
          } else if (d === pd.musD && (p === pd.musP || p === pd.musP + 1)) {
            add(pd.c, d, p, 'MUS-PRI', 'jhony.echalar@uecg.edu.bo', false);
          } else if (pd.c === '3_PRI' && d === 4 && (p <= 2 || p >= 5)) {
            const supportTea = p <= 2 ? 'carimel.flores@uecg.edu.bo' : 'andres.vera@uecg.edu.bo';
            const code = p <= 2 ? 'VER-PRI' : 'ART-PRI';
            add(pd.c, d, p, code, supportTea, false);
          } else {
            let code = 'LIT-PRI';
            if (d === 2) code = 'MAT-PRI';
            else if (d === 3 && p >= 3) code = 'CNA-PRI';
            else if (d === 4 && p >= 3) code = 'SOC-PRI';
            else if (d === 5 && p >= 3) code = 'ART-PRI';
            else if (d === 1 && p <= 2) code = 'VER-PRI';
            else if (d === 5 && p <= 2) code = 'TEC-PRI';
            add(pd.c, d, p, code, pd.tutor, false);
          }
        }
      }
    }

    console.log(`🔍 Total de bloques calculados para validación: ${slots.length}`);

    // Pre-validación
    const tMap = new Map();
    const cMap = new Map();
    const sMap = new Map();
    let clashes = 0;

    for (const s of slots) {
      const tKey = `D${s.dia}_P${s.p}_${s.teaEmail}`;
      if (tMap.has(tKey)) {
        console.error(`🚨 CHOQUE DOCENTE: ${s.teaEmail} en D${s.dia} P${s.p}`);
        clashes++;
      } else tMap.set(tKey, s);

      const cKey = `D${s.dia}_P${s.p}_${s.curso}`;
      if (cMap.has(cKey)) {
        console.error(`🚨 CHOQUE CURSO: ${s.curso} en D${s.dia} P${s.p}`);
        clashes++;
      } else cMap.set(cKey, s);

      if (s.isCancha) {
        const sKey = `D${s.dia}_P${s.p}_CANCHA`;
        if (sMap.has(sKey)) {
          console.error(`🚨 CHOQUE CANCHA en D${s.dia} P${s.p}`);
          clashes++;
        } else sMap.set(sKey, s);
      }
    }

    if (clashes > 0) throw new Error(`Se detectaron ${clashes} choques.`);
    console.log('✅ VALIDACIÓN PERFECTA: 0 CHOQUES EN LA MATRIZ.');

    // ==========================================
    // 3. INSERCIÓN DE TEACHER ASSIGNMENTS
    // ==========================================
    console.log('📌 Insertando Asignaciones Docentes (Teacher Assignments)...');
    const assignmentKeyMap = new Map<string, string>(); // `classroomId_subjectId` -> id

    // Extraer asignaciones únicas necesarias a partir de los slots
    const uniqueAssignments = new Map<string, { crId: string; subId: string; teaId: string }>();
    for (const s of slots) {
      let cr: any;
      if (s.curso.endsWith('_SEC')) {
        const parts = s.curso.replace('_SEC', '');
        const gradeStr = parts === '1A' ? 'PRIMERO' : parts === '1B' ? 'PRIMERO' : parts === '2A' ? 'SEGUNDO' : parts === '3A' ? 'TERCERO' : parts === '4A' ? 'CUARTO' : 'QUINTO';
        const secStr = parts.endsWith('B') ? 'B' : 'A';
        cr = getClassroom('SECUNDARIA', gradeStr, secStr);
      } else {
        const num = s.curso.split('_')[0];
        const gradeStr = num === '1' ? 'PRIMERO' : num === '2' ? 'SEGUNDO' : num === '3' ? 'TERCERO' : num === '4' ? 'CUARTO' : num === '5' ? 'QUINTO' : 'SEXTO';
        cr = getClassroom('PRIMARIA', gradeStr, 'A');
      }
      const sub = getSubject(s.subCode);
      const tea = getTeacher(s.teaEmail);
      const key = `${cr.id}_${sub.id}`;
      uniqueAssignments.set(key, { crId: cr.id, subId: sub.id, teaId: tea.id });
    }

    for (const [key, val] of uniqueAssignments.entries()) {
      const insRes = await client.query(`
        INSERT INTO teacher_assignments (id, classroom_id, subject_id, teacher_id, created_at, updated_at)
        VALUES (gen_random_uuid(), $1, $2, $3, NOW(), NOW())
        ON CONFLICT (classroom_id, subject_id) DO UPDATE SET
          teacher_id = EXCLUDED.teacher_id,
          updated_at = NOW()
        RETURNING id;
      `, [val.crId, val.subId, val.teaId]);
      assignmentKeyMap.set(key, insRes.rows[0].id);
    }
    console.log(`✅ ${assignmentKeyMap.size} Asignaciones de Materia consolidadas.`);

    // ==========================================
    // 4. INSERCIÓN DE SCHEDULE SLOTS
    // ==========================================
    console.log('📌 Insertando Malla Horaria (Schedule Slots)...');
    await client.query('DELETE FROM schedule_slots;');

    let slotCount = 0;
    for (const s of slots) {
      let cr: any;
      if (s.curso.endsWith('_SEC')) {
        const parts = s.curso.replace('_SEC', '');
        const gradeStr = parts === '1A' ? 'PRIMERO' : parts === '1B' ? 'PRIMERO' : parts === '2A' ? 'SEGUNDO' : parts === '3A' ? 'TERCERO' : parts === '4A' ? 'CUARTO' : 'QUINTO';
        const secStr = parts.endsWith('B') ? 'B' : 'A';
        cr = getClassroom('SECUNDARIA', gradeStr, secStr);
      } else {
        const num = s.curso.split('_')[0];
        const gradeStr = num === '1' ? 'PRIMERO' : num === '2' ? 'SEGUNDO' : num === '3' ? 'TERCERO' : num === '4' ? 'CUARTO' : num === '5' ? 'QUINTO' : 'SEXTO';
        cr = getClassroom('PRIMARIA', gradeStr, 'A');
      }
      const sub = getSubject(s.subCode);
      const tea = getTeacher(s.teaEmail);
      const period = getPeriod(s.p);
      const assignmentId = assignmentKeyMap.get(`${cr.id}_${sub.id}`);
      if (!assignmentId) throw new Error(`Missing assignment for ${cr.id} ${sub.id}`);
      const spaceId = s.isCancha ? canchaId : cr.base_room_id;

      await client.query(`
        INSERT INTO schedule_slots (
          id, "dayOfWeek", class_period_id, teacher_assignment_id,
          classroom_id, teacher_id, physical_space_id
        ) VALUES (
          gen_random_uuid(), $1, $2, $3, $4, $5, $6
        );
      `, [s.dia, period.id, assignmentId, cr.id, tea.id, spaceId]);
      slotCount++;
    }

    await client.query('COMMIT');
    console.log(`🎉 ÉXITO TOTAL: ${slotCount} bloques de horario insertados y consolidados sin errores.`);

  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Error en el proceso:', err);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

run();

const { Pool } = require('pg');
const crypto = require('crypto');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// Cryptographic helpers
const secret = process.env.ENCRYPTION_KEY || '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
const encKey = crypto.createHash('sha256').update(secret).digest();

function encryptField(text) {
  if (!text) return null;
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-cbc', encKey, iv);
  let encrypted = cipher.update(String(text), 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return `${iv.toString('hex')}:${encrypted}`;
}

function blindIndex(text) {
  if (!text) return null;
  return crypto.createHmac('sha256', encKey).update(String(text).toLowerCase().trim()).digest('hex');
}

// Data pools
const PATERNO_POOL = [
  'Mamani', 'Quispe', 'Flores', 'Choque', 'Morales', 'Mendoza', 'Tapia', 'Gutierrez',
  'Rojas', 'Lopez', 'Vargas', 'Ramos', 'Fernandez', 'Gonzales', 'Alvarez', 'Torrez',
  'Cruz', 'Condori', 'Huanca', 'Chumacero', 'Arancibia', 'Cardozo', 'Barrientos',
  'Villarpando', 'Calvimontes', 'Bejarano', 'Carballo', 'Cardenas', 'Encinas', 'Escalante',
  'Ibañez', 'Lazcano', 'Medrano', 'Mercado', 'Montero', 'Montellano', 'Navia', 'Orellana',
  'Ordoñez', 'Pacheco', 'Paredes', 'Peñaranda', 'Quiroga', 'Rejas', 'Salinas', 'Sandoval',
  'Soliz', 'Tellez', 'Terrazas', 'Trujillo', 'Ugarte', 'Urquizu', 'Valdivia', 'Vallejos',
  'Velasquez', 'Villagomez', 'Zambrana', 'Zeballos', 'Zurita', 'Aramayo', 'Aguilar',
  'Balderrama', 'Camacho', 'Delgadillo', 'Espinoza', 'Fuentes', 'Guzman', 'Heredia'
];

const MATERNO_POOL = [
  'Arias', 'Benitez', 'Castillo', 'Duran', 'Espinosa', 'Franco', 'Galarza', 'Herrera',
  'Justiniano', 'Lara', 'Molina', 'Nogales', 'Ochoa', 'Pinto', 'Quintana', 'Rivera',
  'Serrano', 'Toledo', 'Vaca', 'Yañez', 'Zenteno', 'Aponte', 'Beltran', 'Cabrera',
  'Daza', 'Echalar', 'Gomez', 'Hinojosa', 'Iriarte', 'Jimenez', 'Lozano', 'Montaño',
  'Nieto', 'Ortiz', 'Paz', 'Quinteros', 'Rios', 'Siles', 'Torrico', 'Valda'
];

const MALE_NAMES_POOL = [
  'Mateo', 'Lucas', 'Santiago', 'Thiago', 'Benjamin', 'Dylan', 'Matias', 'Joaquin',
  'Alejandro', 'Gabriel', 'Samuel', 'Rodrigo', 'Diego', 'David', 'Sebastian', 'Leonardo',
  'Adrian', 'Carlos', 'Andres', 'Daniel', 'Nicolas', 'Angel', 'Maximiliano', 'Alvaro',
  'Kevin', 'Fernando', 'Cristian', 'Brayan', 'Jhoel', 'Jhonatan', 'Alex', 'Marco',
  'Ronald', 'Miguel', 'Ariel', 'Erick', 'Javier', 'Hugo', 'Fabian', 'Marcelo',
  'Josue', 'Iker', 'Gael', 'Gonzalo', 'Ramiro', 'Mauricio', 'Gustavo', 'Pablo'
];

const FEMALE_NAMES_POOL = [
  'Sofia', 'Valentina', 'Isabella', 'Camila', 'Luciana', 'Martina', 'Maria Jose',
  'Valeria', 'Victoria', 'Abigail', 'Emily', 'Adriana', 'Natalia', 'Romina', 'Andrea',
  'Genesis', 'Nicole', 'Daniela', 'Sara', 'Antonella', 'Paula', 'Mariana', 'Laura',
  'Gabriela', 'Jimena', 'Carolina', 'Paola', 'Fabiola', 'Dayana', 'Nayeli', 'Carla',
  'Jessica', 'Pamela', 'Tatiana', 'Roxana', 'Maribel', 'Wendy', 'Miriam', 'Evelyn',
  'Vanessa', 'Belén', 'Noelia', 'Lucía', 'Julieta', 'Renata', 'Cecilia', 'Ana Paula'
];

const PARENT_MALE_NAMES = [
  'Carlos', 'Juan', 'Pedro', 'Luis', 'Jorge', 'Roberto', 'Marcelo', 'Gonzalo', 'Mario',
  'Walter', 'Rene', 'Freddy', 'Hugo', 'Hernan', 'Ramiro', 'Edgar', 'Oscar', 'Jaime',
  'Ruben', 'Victor', 'Alfonso', 'Rolando', 'Armando', 'Boris', 'Felix', 'Santos'
];

const PARENT_FEMALE_NAMES = [
  'Maria', 'Ana', 'Carmen', 'Rosa', 'Juana', 'Teresa', 'Sonia', 'Patricia', 'Gloria',
  'Bertha', 'Silvia', 'Elizabeth', 'Martha', 'Nancy', 'Lidia', 'Gladys', 'Miriam',
  'Roxana', 'Norma', 'Elena', 'Beatriz', 'Alicia', 'Yolanda', 'Dora', 'Vilma', 'Nelly'
];

const OCCUPATIONS = [
  'Comerciante Minorista', 'Albañil Independiente', 'Chofer de Transporte Público',
  'Empleada del Hogar', 'Enfermera', 'Secretaria Administrativa', 'Profesor de Primaria',
  'Contador General', 'Mecánico Automotriz', 'Empleado Público', 'Ingeniero Civil',
  'Médico General', 'Abogado Independiente', 'Electricista', 'Panadero Artesanal',
  'Costurera Confeccionista', 'Odontóloga', 'Técnico en Computación', 'Cocinero'
];

const EDUCATION_LEVELS = [
  'Secundaria Completa', 'Licenciatura Universitaria', 'Técnico Superior',
  'Secundaria Incompleta', 'Técnico Medio', 'Primaria Completa'
];

const SUCRE_STREETS = [
  'Av. Evo Morales', 'Calle Calvo', 'Calle Dalence', 'Calle Grau', 'Calle Arenales',
  'Calle Loa', 'Av. Jaime Mendoza', 'Calle Bustillos', 'Calle San Alberto', 'Calle Colón',
  'Av. Hernando Siles', 'Calle Destacamento 111', 'Calle Urcullo', 'Calle Padilla',
  'Calle Junín', 'Calle La Paz', 'Calle Avaroa', 'Calle Camargo', 'Calle Tarapacá',
  'Av. Las Américas', 'Calle Regimiento Campos', 'Calle Potosí', 'Calle Olañeta',
  'Calle Estudiante', 'Calle Nicolás Ortiz', 'Calle España', 'Calle Ravelo',
  'Av. Germán Mendoza', 'Calle Aniceto Arce', 'Calle Kilómetro 7'
];

const SUCRE_ZONES = [
  'Zona Molle Molle', 'Barrio San Roque', 'Zona Mesa Verde', 'Zona Alto Delicias',
  'Zona Central', 'Barrio Petrolero', 'Zona Aranjuez', 'Barrio Santa Bárbara',
  'Zona Garcilazo', 'Zona Senac', 'Barrio Obrero', 'Zona San Juanillo',
  'Zona Villa Armonía', 'Barrio Lourdes', 'Zona El Tejar'
];

const HEALTH_CENTERS = [
  'Centro de Salud Molle Molle', 'Hospital Santa Bárbara', 'Centro de Salud San Roque',
  'Centro de Salud Villa Armonía', 'Hospital Gineco Obstétrico', 'Hospital San Pedro Claver'
];

function randomChoice(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

let ciCounter = 10582000;
function nextCI() {
  ciCounter += randomInt(1, 15);
  return String(ciCounter);
}

let rudeSeq = 1000;
function nextRude(birthYear) {
  rudeSeq++;
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const l = letters[rudeSeq % letters.length];
  return `80730145${birthYear}${String(rudeSeq).padStart(4, '0')}${l}`;
}

async function main() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    console.log('🚀 Iniciando Generación de 361 Estudiantes, Familias y Fichas RUDE...');

    // 1. Obtener Gestión Académica 2026
    const ayRes = await client.query(`SELECT id FROM academic_years WHERE year = 2026 LIMIT 1;`);
    if (!ayRes.rows.length) throw new Error('Gestión 2026 no encontrada');
    const academicYearId = ayRes.rows[0].id;

    // 2. Obtener las 12 aulas
    const crRes = await client.query(`SELECT id, level, grade, section FROM classrooms ORDER BY level, grade, section;`);
    const classrooms = crRes.rows;
    const findRoom = (level, grade, section) => {
      const r = classrooms.find(c => c.level === level && c.grade === grade && c.section === section);
      if (!r) throw new Error(`Aula no encontrada: ${level} ${grade} ${section}`);
      return r.id;
    };

    // Estructura oficial requerida de los 12 cursos
    const quotaDefinitions = [
      { level: 'PRIMARIA', grade: 'PRIMERO', section: 'A', count: 33, birthYear: 2019, code: '1P' },
      { level: 'PRIMARIA', grade: 'SEGUNDO', section: 'A', count: 32, birthYear: 2018, code: '2P' },
      { level: 'PRIMARIA', grade: 'TERCERO', section: 'A', count: 32, birthYear: 2017, code: '3P' },
      { level: 'PRIMARIA', grade: 'CUARTO', section: 'A', count: 33, birthYear: 2016, code: '4P' },
      { level: 'PRIMARIA', grade: 'QUINTO', section: 'A', count: 33, birthYear: 2015, code: '5P' },
      { level: 'PRIMARIA', grade: 'SEXTO', section: 'A', count: 32, birthYear: 2014, code: '6P' },
      { level: 'SECUNDARIA', grade: 'PRIMERO', section: 'A', count: 20, birthYear: 2013, code: '1SA' },
      { level: 'SECUNDARIA', grade: 'PRIMERO', section: 'B', count: 19, birthYear: 2013, code: '1SB' },
      { level: 'SECUNDARIA', grade: 'SEGUNDO', section: 'A', count: 30, birthYear: 2012, code: '2S' },
      { level: 'SECUNDARIA', grade: 'TERCERO', section: 'A', count: 37, birthYear: 2011, code: '3S' },
      { level: 'SECUNDARIA', grade: 'CUARTO', section: 'A', count: 27, birthYear: 2010, code: '4S' },
      { level: 'SECUNDARIA', grade: 'QUINTO', section: 'A', count: 33, birthYear: 2009, code: '5S' }
    ];

    const courseSlots = {};
    for (const q of quotaDefinitions) {
      courseSlots[q.code] = [];
      const roomId = findRoom(q.level, q.grade, q.section);
      for (let i = 0; i < q.count; i++) {
        courseSlots[q.code].push({
          roomId,
          level: q.level,
          grade: q.grade,
          section: q.section,
          birthYear: q.birthYear,
          courseCode: q.code
        });
      }
    }

    // 3. Crear Familias
    // - 12 familias de 3 hermanos = 36 slots
    // - 65 familias de 2 hermanos = 130 slots
    // - 195 familias de 1 hijo = 195 slots
    // Total = 361 slots
    console.log('👨‍👩‍👧‍👦 [1/4] Creando asignación familiar y de hermanos...');

    const families = [];

    // Helper para tomar un slot de un curso
    const pickSlot = (courseCode) => {
      const list = courseSlots[courseCode];
      if (!list || list.length === 0) {
        // Si ya no quedan en ese curso, buscar en el que tenga más disponibles
        const sorted = Object.keys(courseSlots).sort((a, b) => courseSlots[b].length - courseSlots[a].length);
        return courseSlots[sorted[0]].pop();
      }
      return list.pop();
    };

    // 3.1 Familias de 3 hermanos (12 familias)
    const tripletsPlan = [
      ['1P', '4P', '2S'],
      ['1P', '5P', '3S'],
      ['2P', '6P', '4S'],
      ['2P', '5P', '5S'],
      ['3P', '6P', '3S'],
      ['1P', '3P', '1SA'],
      ['4P', '1SB', '5S'],
      ['2P', '4P', '1SB'],
      ['3P', '5P', '2S'],
      ['5P', '1SA', '4S'],
      ['6P', '2S', '5S'],
      ['4P', '6P', '3S']
    ];

    for (const t of tripletsPlan) {
      families.push({
        numChildren: 3,
        slots: [pickSlot(t[0]), pickSlot(t[1]), pickSlot(t[2])]
      });
    }

    // 3.2 Familias de 2 hermanos (65 familias)
    // Incluir gemelos en 1SA y 1SB
    families.push({
      numChildren: 2,
      isTwins: true,
      slots: [pickSlot('1SA'), pickSlot('1SB')]
    });

    for (let i = 0; i < 64; i++) {
      // Elegir dos cursos que aún tengan cupo
      const availableCourses = Object.keys(courseSlots).filter(c => courseSlots[c].length > 0);
      availableCourses.sort((a, b) => courseSlots[b].length - courseSlots[a].length);
      const c1 = availableCourses[0];
      const c2 = availableCourses[1] || availableCourses[0];
      families.push({
        numChildren: 2,
        slots: [pickSlot(c1), pickSlot(c2)]
      });
    }

    // 3.3 Familias de 1 hijo (195 restantes)
    while (true) {
      const availableCourses = Object.keys(courseSlots).filter(c => courseSlots[c].length > 0);
      if (availableCourses.length === 0) break;
      const c = availableCourses[0];
      families.push({
        numChildren: 1,
        slots: [pickSlot(c)]
      });
    }

    console.log(`✅ Total familias planificadas: ${families.length}`);
    const totalStudentsPlanned = families.reduce((acc, f) => acc + f.slots.length, 0);
    console.log(`✅ Total estudiantes planificados: ${totalStudentsPlanned} (esperado: 361)`);
    if (totalStudentsPlanned !== 361) {
      throw new Error(`Error en planificación de cupos: ${totalStudentsPlanned} != 361`);
    }

    // 4. Inserción de Familias, Tutores, Estudiantes, RUDE e Inscripciones
    console.log('💾 [2/4] Insertando Guardianes, Estudiantes, Inscripciones y Fichas RUDE en BD...');

    let studentIndex = 0;
    let guardianCount = 0;
    let studentCount = 0;
    let enrollmentCount = 0;
    let rudeCount = 0;

    for (let fIdx = 0; fIdx < families.length; fIdx++) {
      const fam = families[fIdx];
      const paterno = PATERNO_POOL[fIdx % PATERNO_POOL.length];
      const materno = MATERNO_POOL[(fIdx * 7) % MATERNO_POOL.length];
      const street = SUCRE_STREETS[fIdx % SUCRE_STREETS.length];
      const houseNum = String(randomInt(12, 850));
      const zone = SUCRE_ZONES[fIdx % SUCRE_ZONES.length];
      const familyPhoneNum = `+591 ${randomChoice(['7', '6'])}${randomInt(1000000, 9999999)}`;
      const encryptedFamilyPhone = encryptField(familyPhoneNum);

      // Crear Guardián Principal (Padre o Madre)
      const guardianIsFather = (fIdx % 2 === 0);
      const guardianNames = guardianIsFather ? randomChoice(PARENT_MALE_NAMES) : randomChoice(PARENT_FEMALE_NAMES);
      const guardianPaterno = guardianIsFather ? paterno : materno;
      const guardianMaterno = randomChoice(MATERNO_POOL);
      const guardianCiNum = nextCI();
      const guardianRel = guardianIsFather ? 'PADRE' : 'MADRE';

      const guardianInsertRes = await client.query(
        `INSERT INTO "Guardian" (
          id, ci, complement, expedition, "lastNamePaterno", "lastNameMaterno", names,
          occupation, "educationLevel", phone, language, "birthDate", "jobTitle", institution, ci_hash
        ) VALUES (
          gen_random_uuid(), $1, null, 'CH', $2, $3, $4,
          $5, $6, $7, 'Castellano', $8, $9, $10, $11
        ) RETURNING id;`,
        [
          encryptField(guardianCiNum),
          guardianPaterno,
          guardianMaterno,
          guardianNames,
          randomChoice(OCCUPATIONS),
          randomChoice(EDUCATION_LEVELS),
          encryptedFamilyPhone,
          new Date(`${randomInt(1975, 1990)}-${String(randomInt(1, 12)).padStart(2, '0')}-${String(randomInt(1, 28)).padStart(2, '0')}`),
          null,
          null,
          blindIndex(guardianCiNum)
        ]
      );
      const primaryGuardianId = guardianInsertRes.rows[0].id;
      guardianCount++;

      // Segundo guardián para el 40% de las familias
      let secondaryGuardianId = null;
      let secondaryRel = guardianIsFather ? 'MADRE' : 'PADRE';
      if (fIdx % 5 < 2) {
        const secNames = guardianIsFather ? randomChoice(PARENT_FEMALE_NAMES) : randomChoice(PARENT_MALE_NAMES);
        const secPaterno = guardianIsFather ? materno : randomChoice(PATERNO_POOL);
        const secMaterno = randomChoice(MATERNO_POOL);
        const secCiNum = nextCI();
        const secInsert = await client.query(
          `INSERT INTO "Guardian" (
            id, ci, complement, expedition, "lastNamePaterno", "lastNameMaterno", names,
            occupation, "educationLevel", phone, language, "birthDate", "jobTitle", institution, ci_hash
          ) VALUES (
            gen_random_uuid(), $1, null, 'CH', $2, $3, $4,
            $5, $6, $7, 'Castellano', $8, null, null, $9
          ) RETURNING id;`,
          [
            encryptField(secCiNum),
            secPaterno,
            secMaterno,
            secNames,
            randomChoice(OCCUPATIONS),
            randomChoice(EDUCATION_LEVELS),
            encryptedFamilyPhone,
            new Date(`${randomInt(1976, 1992)}-${String(randomInt(1, 12)).padStart(2, '0')}-${String(randomInt(1, 28)).padStart(2, '0')}`),
            blindIndex(secCiNum)
          ]
        );
        secondaryGuardianId = secInsert.rows[0].id;
        guardianCount++;
      }

      // Procesar cada hijo de esta familia
      for (let cIdx = 0; cIdx < fam.slots.length; cIdx++) {
        studentIndex++;
        const slot = fam.slots[cIdx];
        const isMale = (studentIndex % 2 === 0);
        const studentGender = isMale ? 'MASCULINO' : 'FEMENINO';
        const studentFirstName = isMale ? randomChoice(MALE_NAMES_POOL) : randomChoice(FEMALE_NAMES_POOL);

        // Fecha de nacimiento coherente con el año del curso
        let bMonth = randomInt(1, 12);
        let bDay = randomInt(1, 28);
        if (fam.isTwins && cIdx === 1) {
          // Gemelos: mismo día de nacimiento
          bMonth = 4;
          bDay = 15;
        }
        const birthDate = new Date(`${slot.birthYear}-${String(bMonth).padStart(2, '0')}-${String(bDay).padStart(2, '0')}`);

        const studentCiNum = nextCI();
        const rudeCode = nextRude(slot.birthYear);

        // 4.1 Insertar Estudiante
        const studentRes = await client.query(
          `INSERT INTO "Student" (
            id, "rudeCode", "documentType", ci, complement, expedition,
            "lastNamePaterno", "lastNameMaterno", names, gender, "birthDate",
            "birthCountry", "birthDepartment", "birthProvince", "birthLocality",
            "certOficialia", "certLibro", "certPartida", "certFolio",
            "hasDisability", "learningDisabilityStatus", "learningDisabilityTypes", "learningSupportLocation",
            "hasExtraordinaryTalent", "talentSpecifics", "talentModality",
            qr_token_version, has_active_qr, ci_hash, allows_autonomous_departure,
            "createdAt", "updatedAt"
          ) VALUES (
            gen_random_uuid(), $1, 'CI', $2, null, 'CH',
            $3, $4, $5, $6, $7,
            'BOLIVIA', 'CHUQUISACA', 'OROPEZA', 'SUCRE',
            $8, $9, $10, $11,
            false, 'NO', '{}', '{}',
            false, '{}', '{}',
            1, true, $12, $13,
            NOW(), NOW()
          ) RETURNING id;`,
          [
            rudeCode,
            encryptField(studentCiNum),
            paterno,
            materno,
            studentFirstName,
            studentGender,
            birthDate,
            String(randomInt(100, 999)),
            String(randomInt(1, 50)),
            String(randomInt(1, 200)),
            String(randomInt(1, 100)),
            blindIndex(studentCiNum),
            slot.level === 'SECUNDARIA' && (slot.grade === 'CUARTO' || slot.grade === 'QUINTO') // Solo 4to y 5to sec tienen retiro autónomo permitido
          ]
        );
        const studentId = studentRes.rows[0].id;
        studentCount++;

        // 4.2 Relacionar con Guardián(es)
        await client.query(
          `INSERT INTO student_guardians ("studentId", "guardianId", relationship, can_pick_up, pickup_notes)
           VALUES ($1, $2, $3, true, null);`,
          [studentId, primaryGuardianId, guardianRel]
        );
        if (secondaryGuardianId) {
          await client.query(
            `INSERT INTO student_guardians ("studentId", "guardianId", relationship, can_pick_up, pickup_notes)
             VALUES ($1, $2, $3, true, null);`,
            [studentId, secondaryGuardianId, secondaryRel]
          );
        }

        // 4.3 Crear Inscripción 2026
        // Estado: Mayoría INSCRITO, unos 14 en REVISION_SIE para pruebas de auditoría
        const enrollStatus = (studentIndex % 25 === 0) ? 'REVISION_SIE' : 'INSCRITO';
        // Tipo: 1° Primaria es NUEVO, otros ANTIGUO salvo algunos TRASPASO
        let enrollType = 'ANTIGUO';
        if (slot.courseCode === '1P') {
          enrollType = 'NUEVO';
        } else if (studentIndex % 18 === 0) {
          enrollType = 'TRASPASO';
        }

        const enrollRes = await client.query(
          `INSERT INTO "Enrollment" (
            id, "studentId", "classroomId", "academicYearId",
            "enrollmentType", status, date,
            received_documents, rude_update_count, promotion_status
          ) VALUES (
            gen_random_uuid(), $1, $2, $3,
            $4, $5, '2026-02-02 08:30:00',
            $6, 0, 'PENDING'
          ) RETURNING id;`,
          [
            studentId,
            slot.roomId,
            academicYearId,
            enrollType,
            enrollStatus,
            JSON.stringify({ certNacimiento: true, carnetIdentidad: true, libretaAnterior: enrollType !== 'NUEVO' })
          ]
        );
        const enrollmentId = enrollRes.rows[0].id;
        enrollmentCount++;

        // 4.4 Crear Ficha RUDE Completa
        const hasWater = true;
        const hasElectricity = true;
        const hasSewage = (studentIndex % 10 !== 0); // 90% alcantarillado
        const isQuechuaNative = (studentIndex % 7 === 0);
        const nativeLang = isQuechuaNative ? 'Quechua' : 'Castellano';
        const frequentLangs = isQuechuaNative ? ['Castellano', 'Quechua'] : ['Castellano'];
        const healthCenter = randomChoice(HEALTH_CENTERS);
        const transport = (zone === 'Zona Molle Molle' || zone === 'Zona Alto Delicias') ? 'A pie' : 'Micro / Minibús';
        const transportDuration = (transport === 'A pie') ? '10 a 20 minutos' : '20 a 30 minutos';

        await client.query(
          `INSERT INTO "RudeRecord" (
            id, "enrollmentId", department, province, municipality, locality, zone, street, "houseNumber",
            phone, cellphone, "nativeLanguage", "frequentLanguages", "culturalIdentity",
            "medicalVisits", "nearestHealthCenter", "healthCareLocations", "healthCenterVisits", "healthInsurance",
            water, bathroom, sewage, electricity, garbage, "housingType",
            "internetAccess", "internetFrequency", "didWork", "workType", "workShift", "workFrequency",
            "gotPaid", "workedMonths", "transportType", "transportTime", "abandonedLastYear", "abandonReasons", "livesWith"
          ) VALUES (
            gen_random_uuid(), $1, 'CHUQUISACA', 'OROPEZA', 'SUCRE', 'SUCRE', $2, $3, $4,
            $5, $5, $6, $7, 'Quechua',
            '1 a 2 veces al año', true, ARRAY[$8]::text[], '1 a 2 veces al año', true,
            $9, true, $10, $11, true, 'Casa Propia / Familiar',
            ARRAY['En casa (WiFi)', 'Teléfono Celular']::text[], 'Diario', 'NO', null, '{}', null,
            null, '{}', $12, $13, false, '{}', 'Padre y Madre'
          );`,
          [
            enrollmentId,
            zone,
            street,
            houseNum,
            familyPhoneNum,
            nativeLang,
            frequentLangs,
            healthCenter,
            hasWater,
            hasSewage,
            hasElectricity,
            transport,
            transportDuration
          ]
        );
        rudeCount++;
      }
    }

    await client.query('COMMIT');
    console.log('\n========================================================');
    console.log('🎉 SIEMBRA DE ESTUDIANTES COMPLETADA CON ÉXITO');
    console.log('========================================================');
    console.log(`👨‍👩‍👧‍👦 Total Familias Creadas:       ${families.length}`);
    console.log(`🛡️  Total Guardianes / Tutores:    ${guardianCount}`);
    console.log(`🎓 Total Estudiantes:              ${studentCount} (Objetivo: 361)`);
    console.log(`📝 Total Inscripciones 2026:      ${enrollmentCount}`);
    console.log(`📄 Total Formularios RUDE:        ${rudeCount}`);
    console.log('========================================================\n');

  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Error durante la siembra de estudiantes:', err);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

main();

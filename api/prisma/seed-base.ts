import 'dotenv/config';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import {
  PrismaClient,
  Shift,
  EducationLevel,
  SchoolGrade,
  DependencyType,
  Department,
  SchedulingMode,
  TrimesterName,
  SpaceType,
} from './generated/client';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { SystemPermissions } from '../src/auth/constants/permissions.constant';

const connectionString =
  process.env.DATABASE_URL ||
  'postgresql://postgres:POSTGRES@localhost:5432/uecg_db?schema=public';
const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

// ==========================================
// HELPERS CRIPTOGRÁFICOS PII
// ==========================================
const secret =
  process.env.ENCRYPTION_KEY ||
  '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
const encKey = crypto.createHash('sha256').update(secret).digest();

function encryptField(text: string): string {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-cbc', encKey, iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return `${iv.toString('hex')}:${encrypted}`;
}

function blindIndex(text: string): string {
  return crypto
    .createHmac('sha256', encKey)
    .update(text.toLowerCase().trim())
    .digest('hex');
}

export async function seedBasePlatform() {
  console.log('========================================================================');
  console.log('🏛️  UECG PLATFORM - SIEMBRA DE ESTRUCTURA BASE INSTITUCIONAL (2026)');
  console.log('========================================================================\n');

  // ==========================================
  // 1. SINCRONIZACIÓN DE PERMISOS ABAC
  // ==========================================
  console.log('📋 [1/8] Sincronizando Catálogo de Permisos ABAC...');
  const permissionStrings = Object.values(SystemPermissions);
  for (const permStr of permissionStrings) {
    const parts = permStr.split(':');
    const action = `${parts[0]}:${parts[1]}`;
    const subject = parts[2];
    await prisma.permission.upsert({
      where: { action_subject: { action, subject } },
      update: {},
      create: {
        action,
        subject,
        description: `Permitir ${action} sobre ${subject}`,
      },
    });
  }

  const allDbPermissions = await prisma.permission.findMany();
  const getPermIds = (reqList: string[]) =>
    allDbPermissions
      .filter((p) => reqList.includes(`${p.action}:${p.subject}`))
      .map((p) => p.id);

  // ==========================================
  // 2. CREACIÓN Y BLINDAJE DE ROLES
  // ==========================================
  console.log('🛡️ [2/8] Configurando Roles del Sistema...');
  const rolesConfig = [
    {
      name: 'SUPER_ADMIN',
      description: 'Acceso total y configuración de infraestructura (Root)',
      perms: allDbPermissions.map((p) => p.id),
    },
    {
      name: 'DIRECTOR',
      description: 'Gestión institucional, académica y pedagógica del establecimiento',
      perms: getPermIds([
        SystemPermissions.MANAGE_ALL_ACADEMIC_YEAR,
        SystemPermissions.READ_ALL_DASHBOARD,
        SystemPermissions.READ_ALL_STUDENT,
        SystemPermissions.UPDATE_ALL_STUDENT,
        SystemPermissions.READ_ALL_ENROLLMENT,
        SystemPermissions.WRITE_ANY_ENROLLMENT,
        SystemPermissions.READ_ALL_ATTENDANCE,
        SystemPermissions.MANAGE_ALL_ATTENDANCE,
        SystemPermissions.READ_ALL_GRADE,
        SystemPermissions.MANAGE_ALL_TIMETABLE,
        SystemPermissions.CREATE_ANY_IDENTITY,
        SystemPermissions.MANAGE_ALL_CLASSROOM,
        SystemPermissions.MANAGE_ALL_SUBJECT,
        SystemPermissions.MANAGE_ALL_TEACHER_ASSIGNMENT,
        SystemPermissions.MANAGE_ALL_PHYSICAL_SPACE,
        SystemPermissions.MANAGE_ALL_USER,
        SystemPermissions.MANAGE_ALL_INSTITUTION,
        SystemPermissions.READ_ALL_AUDIT,
      ]),
    },
    {
      name: 'SECRETARIA',
      description: 'Secretaría Académica y Kárdex (Inscripciones, RUDE, Certificados, Carnets)',
      perms: getPermIds([
        SystemPermissions.READ_ALL_DASHBOARD,
        SystemPermissions.READ_ALL_STUDENT,
        SystemPermissions.UPDATE_ALL_STUDENT,
        SystemPermissions.READ_ALL_ENROLLMENT,
        SystemPermissions.WRITE_ANY_ENROLLMENT,
        SystemPermissions.CREATE_ANY_IDENTITY,
        SystemPermissions.READ_ALL_GRADE,
      ]),
    },
    {
      name: 'REGENTE',
      description: 'Regencia y Control Disciplinario (Asistencias, Atrasos, Licencias, Citaciones)',
      perms: getPermIds([
        SystemPermissions.READ_ALL_DASHBOARD,
        SystemPermissions.READ_ALL_STUDENT,
        SystemPermissions.READ_ALL_ATTENDANCE,
        SystemPermissions.MANAGE_ALL_ATTENDANCE,
        SystemPermissions.MANAGE_ALL_DISCIPLINE,
        SystemPermissions.READ_ALL_DISCIPLINE,
        SystemPermissions.MANAGE_ALL_CITATION,
        SystemPermissions.READ_ALL_CITATION,
      ]),
    },
    {
      name: 'DOCENTE',
      description: 'Cuerpo Docente (Registro de Asistencia, Cuaderno Pedagógico, Notas Ley 070)',
      perms: getPermIds([
        SystemPermissions.READ_OWN_DASHBOARD,
        SystemPermissions.READ_OWN_STUDENT,
        SystemPermissions.READ_OWN_ENROLLMENT,
        SystemPermissions.CREATE_OWN_ATTENDANCE,
        SystemPermissions.UPDATE_OWN_GRADE,
        SystemPermissions.READ_OWN_TIMETABLE,
      ]),
    },
    {
      name: 'ESTUDIANTE',
      description: 'Estudiante Regular (Consulta de Calificaciones, Boletines, Horarios)',
      perms: getPermIds([
        SystemPermissions.READ_OWN_STUDENT,
        SystemPermissions.READ_OWN_GRADE,
        SystemPermissions.READ_OWN_TIMETABLE,
      ]),
    },
    {
      name: 'PADRE',
      description: 'Padre de Familia o Tutor Legal (App Móvil y Seguimiento Escolar)',
      perms: getPermIds([SystemPermissions.READ_OWN_GUARDIAN]),
    },
  ];

  const dbRoles: Record<string, any> = {};
  for (const rc of rolesConfig) {
    const role = await prisma.role.upsert({
      where: { name: rc.name },
      update: { description: rc.description },
      create: { name: rc.name, description: rc.description },
    });
    dbRoles[rc.name] = role;

    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
    if (rc.perms.length > 0) {
      await prisma.rolePermission.createMany({
        data: rc.perms.map((pId) => ({ roleId: role.id, permissionId: pId })),
      });
    }
  }

  // ==========================================
  // 3. USUARIOS ADMINISTRATIVOS Y DIRECTORA
  // ==========================================
  console.log('👤 [3/8] Sembrando Cuentas Administrativas y Docentes...');
  const defaultPasswordHash = await bcrypt.hash('docente123', 10);
  const adminPasswordHash = await bcrypt.hash('admin123', 10);

  // 3.1 SUPERADMIN (Preservado / Asegurado)
  const superadmin = await prisma.user.upsert({
    where: { email: 'superadmin@uecg.edu.bo' },
    update: {
      fullName: 'Carlos Daniel Moya Julio',
      roleId: dbRoles['SUPER_ADMIN'].id,
      status: 'ACTIVE',
    },
    create: {
      email: 'superadmin@uecg.edu.bo',
      fullName: 'Carlos Daniel Moya Julio',
      password: adminPasswordHash,
      roleId: dbRoles['SUPER_ADMIN'].id,
      status: 'ACTIVE',
      requiresPasswordChange: false,
      ci: encryptField('10000001'),
      ciHash: blindIndex('10000001'),
      phone: encryptField('+591 71234500'),
    },
  });

  // 3.2 DIRECTORA JULIETA POLO
  const directora = await prisma.user.upsert({
    where: { email: 'julieta.polo@uecg.edu.bo' },
    update: {
      fullName: 'Lic. Julieta Polo Arcienega',
      roleId: dbRoles['DIRECTOR'].id,
      status: 'ACTIVE',
    },
    create: {
      email: 'julieta.polo@uecg.edu.bo',
      fullName: 'Lic. Julieta Polo Arcienega',
      password: adminPasswordHash,
      roleId: dbRoles['DIRECTOR'].id,
      status: 'ACTIVE',
      requiresPasswordChange: false,
      ci: encryptField('16572110'),
      ciHash: blindIndex('16572110'),
      phone: encryptField('+591 71234501'),
      address: encryptField('Av. Venezuela Nro. 450, Sucre'),
      specialty: 'Gestión Educativa y Administración Escolar',
    },
  });

  // 3.3 SECRETARÍA Y REGENCIA
  const secretaria = await prisma.user.upsert({
    where: { email: 'secretaria@uecg.edu.bo' },
    update: { roleId: dbRoles['SECRETARIA'].id },
    create: {
      email: 'secretaria@uecg.edu.bo',
      fullName: 'Lic. Carmen Rosa Arce Daza',
      password: adminPasswordHash,
      roleId: dbRoles['SECRETARIA'].id,
      status: 'ACTIVE',
      requiresPasswordChange: false,
      ci: encryptField('16572111'),
      ciHash: blindIndex('16572111'),
      phone: encryptField('+591 71234502'),
      address: encryptField('Calle Destacamento 111 Nro. 320, Sucre'),
    },
  });

  const regente = await prisma.user.upsert({
    where: { email: 'regente@uecg.edu.bo' },
    update: { roleId: dbRoles['REGENTE'].id },
    create: {
      email: 'regente@uecg.edu.bo',
      fullName: 'Prof. Roberto Flores Mendez',
      password: adminPasswordHash,
      roleId: dbRoles['REGENTE'].id,
      status: 'ACTIVE',
      requiresPasswordChange: false,
      ci: encryptField('16572112'),
      ciHash: blindIndex('16572112'),
      phone: encryptField('+591 71234503'),
      address: encryptField('Calle Junín Nro. 512, Sucre'),
    },
  });

  // 3.4 PLANTEL DOCENTE
  const docentesData = [
    // PRIMARIA
    { email: 'julio.ponce@uecg.edu.bo', name: 'Julio André Ponce', ci: '16572120', phone: '+591 71234520', spec: 'Educación Primaria Comunitaria Vocacional' },
    { email: 'nancy.vallejos@uecg.edu.bo', name: 'Nancy Vallejos', ci: '16572121', phone: '+591 71234521', spec: 'Educación Primaria Comunitaria Vocacional' },
    { email: 'fredy.arancibia@uecg.edu.bo', name: 'Fredy Arancibia', ci: '16572122', phone: '+591 71234522', spec: 'Educación Primaria / Ciencias Exactas' },
    { email: 'delia.rivera@uecg.edu.bo', name: 'Delia Rivera', ci: '16572123', phone: '+591 71234523', spec: 'Educación Primaria Comunitaria Vocacional' },
    { email: 'edith.gonzalez@uecg.edu.bo', name: 'Edith González', ci: '16572124', phone: '+591 71234524', spec: 'Educación Primaria Comunitaria Vocacional' },
    { email: 'rosa.ortiz@uecg.edu.bo', name: 'Rosa Ortiz', ci: '16572125', phone: '+591 71234525', spec: 'Educación Primaria Comunitaria Vocacional' },
    // SECUNDARIA
    { email: 'doris.quispe@uecg.edu.bo', name: 'Doris Quispe', ci: '16572126', phone: '+591 71234526', spec: 'Matemática' },
    { email: 'maribel.cardenas@uecg.edu.bo', name: 'Maribel Cárdenas', ci: '16572127', phone: '+591 71234527', spec: 'Comunicación y Lenguajes' },
    { email: 'diego.arancibia@uecg.edu.bo', name: 'Diego Arancibia', ci: '16572128', phone: '+591 71234528', spec: 'Ciencias Sociales' },
    { email: 'raul.borja@uecg.edu.bo', name: 'Raúl Borja', ci: '16572129', phone: '+591 71234529', spec: 'Lengua Extranjera (Inglés) / Filosofía' },
    { email: 'sharil.beizaga@uecg.edu.bo', name: 'Sharil Beizaga', ci: '16572130', phone: '+591 71234530', spec: 'Biología - Geografía' },
    { email: 'magali.cuba@uecg.edu.bo', name: 'Magali Cuba', ci: '16572131', phone: '+591 71234531', spec: 'Valores, Espiritualidad y Religiones' },
    { email: 'rudy.mancilla@uecg.edu.bo', name: 'Rudy Mancilla', ci: '16572132', phone: '+591 71234532', spec: 'Artes Plásticas y Visuales / Educación Musical' },
    { email: 'ivan.mendez@uecg.edu.bo', name: 'Iván Rodolfo Méndez', ci: '16572133', phone: '+591 71234533', spec: 'Educación Física y Deportes' },
    // PERSONAL DE APOYO
    { email: 'carimel.flores@uecg.edu.bo', name: 'Carimel Flores', ci: '16572134', phone: '+591 71234534', spec: 'Docente de Apoyo Pedagógico' },
    { email: 'jhony.echalar@uecg.edu.bo', name: 'Jhony Echalar', ci: '16572135', phone: '+591 71234535', spec: 'Docente de Apoyo Técnico' },
    { email: 'andres.vera@uecg.edu.bo', name: 'Andrés Vera', ci: '16572136', phone: '+591 71234536', spec: 'Docente de Apoyo Institucional' },
  ];

  const dbTeachers: Record<string, any> = {};
  for (const doc of docentesData) {
    const user = await prisma.user.upsert({
      where: { email: doc.email },
      update: {
        fullName: doc.name,
        roleId: dbRoles['DOCENTE'].id,
        status: 'ACTIVE',
      },
      create: {
        email: doc.email,
        fullName: doc.name,
        password: defaultPasswordHash,
        roleId: dbRoles['DOCENTE'].id,
        status: 'ACTIVE',
        requiresPasswordChange: false,
        ci: encryptField(doc.ci),
        ciHash: blindIndex(doc.ci),
        phone: encryptField(doc.phone),
        specialty: doc.spec,
      },
    });
    dbTeachers[doc.name] = user;
  }

  // ==========================================
  // 4. INSTITUCIÓN EDUCATIVA
  // ==========================================
  console.log('🏛️  [4/8] Registrando Datos Institucionales de la UECG...');
  const institution = await prisma.institution.upsert({
    where: { rueCode: '80730145' },
    update: {
      directorId: directora.id,
      shifts: [Shift.MANANA],
      levels: [EducationLevel.PRIMARIA, EducationLevel.SECUNDARIA],
      schedulingMode: SchedulingMode.FIXED_BASE,
      winterScheduleEnabled: true,
      winterScheduleDelayMinutes: 60,
    },
    create: {
      rueCode: '80730145',
      name: 'Unidad Educativa "Ernesto Che Guevara"',
      dependencyType: DependencyType.FISCAL,
      department: Department.CHUQUISACA,
      municipality: 'SUCRE',
      district: 'SUCRE 1',
      address: 'Zona Molle Molle, Av. Evo Morales N° 123',
      phone: '4-6451234',
      email: 'contacto@uecg.edu.bo',
      foundedYear: 2022,
      shifts: [Shift.MANANA],
      levels: [EducationLevel.PRIMARIA, EducationLevel.SECUNDARIA],
      directorId: directora.id,
      schedulingMode: SchedulingMode.FIXED_BASE,
      enableDigitalRudeUpdates: true,
      maxRudeUpdatesPerYear: 2,
      enableQrAttendance: true,
      enableBiometricAttendance: false,
      lateToleranceMinutes: 10,
      absentToleranceMinutes: 20,
      winterScheduleEnabled: true,
      winterScheduleDelayMinutes: 60,
      motto: 'Por una educación transformadora y de excelencia',
    },
  });

  // Vincular usuarios a la institución
  await prisma.user.updateMany({
    where: { institutionId: null },
    data: { institutionId: institution.id },
  });

  // ==========================================
  // 5. GESTIÓN ACADÉMICA, TRIMESTRES Y FERIADOS
  // ==========================================
  console.log('📅 [5/8] Creando Gestión Académica 2026, Trimestres y Feriados...');
  let academicYear = await prisma.academicYear.findFirst({ where: { year: 2026 } });
  if (!academicYear) {
    academicYear = await prisma.academicYear.create({
      data: {
        year: 2026,
        name: 'Gestión Académica 2026',
        startDate: new Date('2026-02-02T00:00:00.000Z'),
        endDate: new Date('2026-11-30T23:59:59.000Z'),
        status: 'ACTIVE',
      },
    });
  }

  // Trimestres
  await prisma.trimester.deleteMany({ where: { academicYearId: academicYear.id } });
  const trimestresData = [
    { name: TrimesterName.PRIMER_TRIMESTRE, order: 1, start: '2026-02-02', end: '2026-05-02', isOpen: false },
    { name: TrimesterName.SEGUNDO_TRIMESTRE, order: 2, start: '2026-05-03', end: '2026-08-31', isOpen: false },
    { name: TrimesterName.TERCER_TRIMESTRE, order: 3, start: '2026-09-01', end: '2026-11-30', isOpen: true },
  ];
  for (const t of trimestresData) {
    await prisma.trimester.create({
      data: {
        academicYearId: academicYear.id,
        name: t.name,
        order: t.order,
        startDate: new Date(`${t.start}T00:00:00.000Z`),
        endDate: new Date(`${t.end}T23:59:59.000Z`),
        isOpen: t.isOpen,
      },
    });
  }

  // Feriados oficiales
  await prisma.holiday.deleteMany({ where: { academicYearId: academicYear.id } });
  const holidaysData = [
    { name: 'Día del Mar', date: '2026-03-23' },
    { name: 'Día del Trabajo', date: '2026-05-01' },
    { name: 'Gesta Libertaria de Chuquisaca', date: '2026-05-25' },
    { name: 'Día de la Independencia de Bolivia', date: '2026-08-06' },
  ];
  for (const h of holidaysData) {
    await prisma.holiday.create({
      data: {
        academicYearId: academicYear.id,
        name: h.name,
        date: new Date(`${h.date}T00:00:00.000Z`),
        isRecurring: false,
      },
    });
  }

  // ==========================================
  // 6. PERIODOS DE CLASE (CAMPANAS Y RECREOS)
  // ==========================================
  console.log('⏰ [6/8] Configurando Periodos Escolares (Horario Regular 40m e Invierno 30m)...');
  await prisma.classPeriod.deleteMany();
  const periodsConfig = [
    { name: '1er Periodo', startTime: '08:00', endTime: '08:40', isBreak: false, order: 1 },
    { name: '2do Periodo', startTime: '08:40', endTime: '09:20', isBreak: false, order: 2 },
    { name: '1er Recreo', startTime: '09:20', endTime: '09:35', isBreak: true, order: 3 },
    { name: '3er Periodo', startTime: '09:35', endTime: '10:15', isBreak: false, order: 4 },
    { name: '4to Periodo', startTime: '10:15', endTime: '10:55', isBreak: false, order: 5 },
    { name: '2do Recreo', startTime: '10:55', endTime: '11:10', isBreak: true, order: 6 },
    { name: '5to Periodo', startTime: '11:10', endTime: '11:50', isBreak: false, order: 7 },
    { name: '6to Periodo', startTime: '11:50', endTime: '12:30', isBreak: false, order: 8 },
    { name: '7mo Periodo', startTime: '12:30', endTime: '13:10', isBreak: false, order: 9 },
    { name: '8vo Periodo', startTime: '13:10', endTime: '13:50', isBreak: false, order: 10 },
  ];
  for (const p of periodsConfig) {
    await prisma.classPeriod.create({
      data: {
        name: p.name,
        startTime: p.startTime,
        endTime: p.endTime,
        shift: Shift.MANANA,
        isBreak: p.isBreak,
        order: p.order,
        isActive: true,
      },
    });
  }

  // ==========================================
  // 7. ESPACIOS FÍSICOS (AULAS Y CANCHA)
  // ==========================================
  console.log('🏢 [7/8] Creando Espacios Físicos (12 Aulas Base + Cancha Polifuncional)...');
  await prisma.physicalSpace.deleteMany();
  const spacesData = [
    // Primaria
    { name: 'Aula Primero A - Primaria', type: SpaceType.SALON, cap: 35, building: 'Bloque Primaria', floor: 'Planta Baja' },
    { name: 'Aula Segundo A - Primaria', type: SpaceType.SALON, cap: 35, building: 'Bloque Primaria', floor: 'Planta Baja' },
    { name: 'Aula Tercero A - Primaria', type: SpaceType.SALON, cap: 35, building: 'Bloque Primaria', floor: 'Planta Baja' },
    { name: 'Aula Cuarto A - Primaria', type: SpaceType.SALON, cap: 35, building: 'Bloque Primaria', floor: 'Piso 1' },
    { name: 'Aula Quinto A - Primaria', type: SpaceType.SALON, cap: 35, building: 'Bloque Primaria', floor: 'Piso 1' },
    { name: 'Aula Sexto A - Primaria', type: SpaceType.SALON, cap: 35, building: 'Bloque Primaria', floor: 'Piso 1' },
    // Secundaria
    { name: 'Aula Primero A - Secundaria', type: SpaceType.SALON, cap: 30, building: 'Bloque Secundaria', floor: 'Planta Baja' },
    { name: 'Aula Primero B - Secundaria', type: SpaceType.SALON, cap: 30, building: 'Bloque Secundaria', floor: 'Planta Baja' },
    { name: 'Aula Segundo A - Secundaria', type: SpaceType.SALON, cap: 35, building: 'Bloque Secundaria', floor: 'Planta Baja' },
    { name: 'Aula Tercero A - Secundaria', type: SpaceType.SALON, cap: 40, building: 'Bloque Secundaria', floor: 'Piso 1' },
    { name: 'Aula Cuarto A - Secundaria', type: SpaceType.SALON, cap: 35, building: 'Bloque Secundaria', floor: 'Piso 1' },
    { name: 'Aula Quinto A - Secundaria', type: SpaceType.SALON, cap: 35, building: 'Bloque Secundaria', floor: 'Piso 1' },
    // Cancha
    { name: 'Cancha Polifuncional', type: SpaceType.CANCHA, cap: 300, building: 'Área Deportiva', floor: 'Exterior' },
  ];

  const dbSpaces: Record<string, any> = {};
  for (const s of spacesData) {
    const space = await prisma.physicalSpace.create({
      data: {
        name: s.name,
        type: s.type,
        capacity: s.cap,
        building: s.building,
        floor: s.floor,
        isActive: true,
      },
    });
    dbSpaces[s.name] = space;
  }

  // ==========================================
  // 8. ASIGNATURAS SEGÚN LEY 070 Y AULAS/CURSOS
  // ==========================================
  console.log('📚 [8/8] Registrando Malla Curricular y Cursos con Profesores Guías...');
  await prisma.subject.deleteMany();
  const subjectsData = [
    // PRIMARIA
    { name: 'Religión', code: 'VER-PRI', level: EducationLevel.PRIMARIA, area: 'Cosmos y Pensamiento' },
    { name: 'Lenguaje', code: 'LIT-PRI', level: EducationLevel.PRIMARIA, area: 'Comunidad y Sociedad' },
    { name: 'Ciencias Sociales', code: 'SOC-PRI', level: EducationLevel.PRIMARIA, area: 'Comunidad y Sociedad' },
    { name: 'Artes Plásticas', code: 'ART-PRI', level: EducationLevel.PRIMARIA, area: 'Comunidad y Sociedad' },
    { name: 'Educación Musical', code: 'MUS-PRI', level: EducationLevel.PRIMARIA, area: 'Comunidad y Sociedad' },
    { name: 'Educación Física y Deportes', code: 'EFI-PRI', level: EducationLevel.PRIMARIA, area: 'Comunidad y Sociedad', space: SpaceType.CANCHA },
    { name: 'Ciencias Naturales', code: 'CNA-PRI', level: EducationLevel.PRIMARIA, area: 'Vida, Tierra y Territorio' },
    { name: 'Matemática', code: 'MAT-PRI', level: EducationLevel.PRIMARIA, area: 'Ciencia, Tecnología y Producción' },
    { name: 'Técnica Tecnológica', code: 'TEC-PRI', level: EducationLevel.PRIMARIA, area: 'Ciencia, Tecnología y Producción' },
    // SECUNDARIA
    { name: 'Valores, Espiritualidad y Religiones', code: 'VER-SEC', level: EducationLevel.SECUNDARIA, area: 'Cosmos y Pensamiento' },
    { name: 'Cosmovisiones, Filosofía y Psicología', code: 'FIL-SEC', level: EducationLevel.SECUNDARIA, area: 'Cosmos y Pensamiento' },
    { name: 'Comunicación y Lenguajes', code: 'LIT-SEC', level: EducationLevel.SECUNDARIA, area: 'Comunidad y Sociedad' },
    { name: 'Lengua Extranjera', code: 'ING-SEC', level: EducationLevel.SECUNDARIA, area: 'Comunidad y Sociedad' },
    { name: 'Ciencias Sociales', code: 'SOC-SEC', level: EducationLevel.SECUNDARIA, area: 'Comunidad y Sociedad' },
    { name: 'Artes Plásticas y Visuales', code: 'ART-SEC', level: EducationLevel.SECUNDARIA, area: 'Comunidad y Sociedad' },
    { name: 'Educación Musical', code: 'MUS-SEC', level: EducationLevel.SECUNDARIA, area: 'Comunidad y Sociedad' },
    { name: 'Educación Física y Deportes', code: 'EFI-SEC', level: EducationLevel.SECUNDARIA, area: 'Comunidad y Sociedad', space: SpaceType.CANCHA },
    { name: 'Biología - Geografía', code: 'BIO-SEC', level: EducationLevel.SECUNDARIA, area: 'Vida, Tierra y Territorio' },
    { name: 'Física', code: 'FIS-SEC', level: EducationLevel.SECUNDARIA, area: 'Vida, Tierra y Territorio' },
    { name: 'Química', code: 'QUI-SEC', level: EducationLevel.SECUNDARIA, area: 'Vida, Tierra y Territorio' },
    { name: 'Matemática', code: 'MAT-SEC', level: EducationLevel.SECUNDARIA, area: 'Ciencia, Tecnología y Producción' },
    { name: 'Técnica Tecnológica', code: 'TEC-SEC', level: EducationLevel.SECUNDARIA, area: 'Ciencia, Tecnología y Producción' },
  ];

  for (const s of subjectsData) {
    await prisma.subject.create({
      data: {
        name: s.name,
        code: s.code,
        level: s.level,
        area: s.area,
        requiresSpecialSpace: !!s.space,
        allowedSpaceType: s.space || null,
        isActive: true,
      },
    });
  }

  // 12 CURSOS Y SUS GUÍAS DESIGNADOS
  await prisma.classroom.deleteMany();
  const classroomsConfig = [
    // Primaria
    { level: EducationLevel.PRIMARIA, grade: SchoolGrade.PRIMERO, section: 'A', cap: 33, advisor: 'Julio André Ponce', space: 'Aula Primero A - Primaria' },
    { level: EducationLevel.PRIMARIA, grade: SchoolGrade.SEGUNDO, section: 'A', cap: 32, advisor: 'Nancy Vallejos', space: 'Aula Segundo A - Primaria' },
    { level: EducationLevel.PRIMARIA, grade: SchoolGrade.TERCERO, section: 'A', cap: 32, advisor: 'Fredy Arancibia', space: 'Aula Tercero A - Primaria' },
    { level: EducationLevel.PRIMARIA, grade: SchoolGrade.CUARTO, section: 'A', cap: 33, advisor: 'Delia Rivera', space: 'Aula Cuarto A - Primaria' },
    { level: EducationLevel.PRIMARIA, grade: SchoolGrade.QUINTO, section: 'A', cap: 33, advisor: 'Edith González', space: 'Aula Quinto A - Primaria' },
    { level: EducationLevel.PRIMARIA, grade: SchoolGrade.SEXTO, section: 'A', cap: 32, advisor: 'Rosa Ortiz', space: 'Aula Sexto A - Primaria' },
    // Secundaria
    { level: EducationLevel.SECUNDARIA, grade: SchoolGrade.PRIMERO, section: 'A', cap: 20, advisor: 'Diego Arancibia', space: 'Aula Primero A - Secundaria' },
    { level: EducationLevel.SECUNDARIA, grade: SchoolGrade.PRIMERO, section: 'B', cap: 19, advisor: 'Sharil Beizaga', space: 'Aula Primero B - Secundaria' },
    { level: EducationLevel.SECUNDARIA, grade: SchoolGrade.SEGUNDO, section: 'A', cap: 30, advisor: 'Maribel Cárdenas', space: 'Aula Segundo A - Secundaria' },
    { level: EducationLevel.SECUNDARIA, grade: SchoolGrade.TERCERO, section: 'A', cap: 37, advisor: 'Raúl Borja', space: 'Aula Tercero A - Secundaria' },
    { level: EducationLevel.SECUNDARIA, grade: SchoolGrade.CUARTO, section: 'A', cap: 27, advisor: 'Doris Quispe', space: 'Aula Cuarto A - Secundaria' },
    { level: EducationLevel.SECUNDARIA, grade: SchoolGrade.QUINTO, section: 'A', cap: 33, advisor: 'Magali Cuba', space: 'Aula Quinto A - Secundaria' },
  ];

  for (const c of classroomsConfig) {
    const advisorUser = dbTeachers[c.advisor];
    const baseSpace = dbSpaces[c.space];
    await prisma.classroom.create({
      data: {
        academicYearId: academicYear.id,
        level: c.level,
        shift: Shift.MANANA,
        grade: c.grade,
        section: c.section,
        capacity: c.cap,
        advisorId: advisorUser ? advisorUser.id : null,
        baseRoomId: baseSpace ? baseSpace.id : null,
      },
    });
  }

  console.log('\n========================================================================');
  console.log('✅ ESTRUCTURA BASE DE LA UECG CREADA Y LISTA AL 100%');
  console.log('========================================================================\n');
}

if (require.main === module) {
  seedBasePlatform()
    .catch((e) => {
      console.error(e);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}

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
  Gender,
  EnrollmentType,
  EnrollmentStatus,
  AttendanceStatus,
  AttendanceMethod,
  TrimesterName,
  GradeStatus,
  AssessmentDimension,
  DisciplinaryFaultType,
  DisciplinarySanctionStatus,
  CitationReason,
  CitationStatus,
  TemporaryPassStatus,
  DepartureType,
  UpdateRequestStatus,
  SystemNotificationType,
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
// HELPERS CRIPTOGRÁFICOS (COMPATIBILIDAD CON ENCRYPTION SERVICE)
// ==========================================
const secret =
  process.env.ENCRYPTION_KEY ||
  process.env.JWT_SECRET ||
  'uecg-school-platform-encryption-salt-2026';
const encKey = crypto.createHash('sha256').update(secret).digest();

function encryptField(text: string): string {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-gcm', encKey, iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');
  return `${iv.toString('hex')}:${authTag}:${encrypted}`;
}

function blindIndex(text: string): string {
  return crypto
    .createHmac('sha256', encKey)
    .update(text.toLowerCase().trim())
    .digest('hex');
}

async function main() {
  console.log('========================================================================');
  console.log('🌱 UECG PLATFORM - SIEMBRA MAESTRA DE DATOS PARA TODOS LOS MÓDULOS');
  console.log('========================================================================\n');

  // ==========================================
  // 1. SINCRONIZACIÓN DE PERMISOS ABAC
  // ==========================================
  console.log('📋 [1/14] Sincronizando Catálogo de Permisos ABAC...');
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
  console.log('🛡️ [2/14] Configurando Roles del Sistema...');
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
  // 3. USUARIOS DEL SISTEMA (ADMINISTRADORES, DIRECTORA, DOCENTES, PADRES)
  // ==========================================
  console.log('👤 [3/14] Sembrando Cuentas de Personal y Accesos...');
  
  const superadminHash = await bcrypt.hash('admin123', 10);
  const julietaHash = await bcrypt.hash('asdqwe98', 10);
  const adminHash = await bcrypt.hash('admin123', 10);
  const docenteHash = await bcrypt.hash('docente123', 10);
  const padreHash = await bcrypt.hash('padre123', 10);

  // 3.1 SUPERADMIN
  const superadminUser = await prisma.user.upsert({
    where: { email: 'superadmin@uecg.edu.bo' },
    update: {
      password: superadminHash,
      roleId: dbRoles['SUPER_ADMIN'].id,
      status: 'ACTIVE',
      requiresPasswordChange: false,
    },
    create: {
      email: 'superadmin@uecg.edu.bo',
      fullName: 'Super Administrador SIE UECG',
      password: superadminHash,
      roleId: dbRoles['SUPER_ADMIN'].id,
      status: 'ACTIVE',
      requiresPasswordChange: false,
      ci: encryptField('10000001'),
      ciHash: blindIndex('10000001'),
      phone: encryptField('+591 71234500'),
    },
  });

  // 3.2 DIRECTORA JULIETA POLO
  const directoraUser = await prisma.user.upsert({
    where: { email: 'julieta.polo@uecg.edu.bo' },
    update: {
      password: julietaHash,
      roleId: dbRoles['DIRECTOR'].id,
      status: 'ACTIVE',
      requiresPasswordChange: false,
    },
    create: {
      email: 'julieta.polo@uecg.edu.bo',
      fullName: 'Lic. Julieta Polo Arcienega',
      password: julietaHash,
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

  // 3.3 PERSONAL DE SECRETARÍA Y REGENCIA
  const secretariaUser = await prisma.user.upsert({
    where: { email: 'secretaria@uecg.edu.bo' },
    update: {
      password: adminHash,
      roleId: dbRoles['SECRETARIA'].id,
      status: 'ACTIVE',
      requiresPasswordChange: false,
    },
    create: {
      email: 'secretaria@uecg.edu.bo',
      fullName: 'Lic. Carmen Rosa Arce Daza',
      password: adminHash,
      roleId: dbRoles['SECRETARIA'].id,
      status: 'ACTIVE',
      requiresPasswordChange: false,
      ci: encryptField('10000002'),
      ciHash: blindIndex('10000002'),
      phone: encryptField('+591 71234502'),
      specialty: 'Secretaría Académica y Kárdex',
    },
  });

  const regenteUser = await prisma.user.upsert({
    where: { email: 'regente@uecg.edu.bo' },
    update: {
      password: adminHash,
      roleId: dbRoles['REGENTE'].id,
      status: 'ACTIVE',
      requiresPasswordChange: false,
    },
    create: {
      email: 'regente@uecg.edu.bo',
      fullName: 'Prof. Roberto Flores Mendez',
      password: adminHash,
      roleId: dbRoles['REGENTE'].id,
      status: 'ACTIVE',
      requiresPasswordChange: false,
      ci: encryptField('10000003'),
      ciHash: blindIndex('10000003'),
      phone: encryptField('+591 71234503'),
      specialty: 'Regencia y Control Disciplinario',
    },
  });

  // 3.4 PLANTEL DOCENTE
  const docentesData = [
    {
      email: 'carlos.mendoza@uecg.edu.bo',
      fullName: 'Prof. Carlos Mendoza Tapia',
      ci: '10000004',
      specialty: 'Matemáticas y Física',
    },
    {
      email: 'elena.gutierrez@uecg.edu.bo',
      fullName: 'Profa. Elena Gutiérrez Rios',
      ci: '10000005',
      specialty: 'Lenguaje y Literatura',
    },
    {
      email: 'marco.quispe@uecg.edu.bo',
      fullName: 'Prof. Marco Antonio Quispe Colque',
      ci: '10000006',
      specialty: 'Ciencias Naturales y Biología',
    },
    {
      email: 'sofia.torrico@uecg.edu.bo',
      fullName: 'Profa. Sofía Torrico Salazar',
      ci: '10000007',
      specialty: 'Ciencias Sociales e Historia',
    },
  ];

  const dbDocentes: Record<string, any> = {};
  for (const d of docentesData) {
    const user = await prisma.user.upsert({
      where: { email: d.email },
      update: {
        password: docenteHash,
        roleId: dbRoles['DOCENTE'].id,
        status: 'ACTIVE',
        requiresPasswordChange: false,
        specialty: d.specialty,
      },
      create: {
        email: d.email,
        fullName: d.fullName,
        password: docenteHash,
        roleId: dbRoles['DOCENTE'].id,
        status: 'ACTIVE',
        requiresPasswordChange: false,
        ci: encryptField(d.ci),
        ciHash: blindIndex(d.ci),
        specialty: d.specialty,
        phone: encryptField('+591 7123451' + d.ci.slice(-1)),
      },
    });
    dbDocentes[d.email] = user;
  }

  // ==========================================
  // 4. INSTITUCIÓN EDUCATIVA (RUE / SIE OFICIAL)
  // ==========================================
  console.log('🏛️ [4/14] Sembrando Institución Educativa UECG...');
  const existingInst = await prisma.institution.findFirst();
  let institution: any;
  if (existingInst) {
    institution = await prisma.institution.update({
      where: { id: existingInst.id },
      data: {
        rueCode: '80730145',
        name: 'Unidad Educativa Colegio Che Guevara',
        directorId: directoraUser.id,
        schedulingMode: SchedulingMode.FIXED_BASE,
        shifts: [Shift.MANANA],
        levels: [EducationLevel.SECUNDARIA],
        lateToleranceMinutes: 10,
        absentToleranceMinutes: 20,
        enableQrAttendance: true,
        enableDigitalRudeUpdates: true,
        winterScheduleEnabled: false,
        winterScheduleDelayMinutes: 30,
      },
    });
  } else {
    institution = await prisma.institution.create({
      data: {
        rueCode: '80730145',
        name: 'Unidad Educativa Colegio Che Guevara',
        dependencyType: DependencyType.FISCAL,
        department: Department.CHUQUISACA,
        municipality: 'Sucre',
        district: 'Distrito Educativo Sucre 1',
        address: 'Calle Destacamento 111 Nro. 320, Zona Central',
        phone: '+591 4 6451234',
        email: 'direccion@uecg.edu.bo',
        foundedYear: 1985,
        motto: 'Estudio, Disciplina y Superación',
        directorId: directoraUser.id,
        schedulingMode: SchedulingMode.FIXED_BASE,
        shifts: [Shift.MANANA],
        levels: [EducationLevel.SECUNDARIA],
        lateToleranceMinutes: 10,
        absentToleranceMinutes: 20,
        enableQrAttendance: true,
        enableDigitalRudeUpdates: true,
      },
    });
  }

  // Vincular personal a la institución
  await prisma.user.updateMany({
    where: {
      id: {
        in: [
          directoraUser.id,
          secretariaUser.id,
          regenteUser.id,
          ...Object.values(dbDocentes).map((u: any) => u.id),
        ],
      },
    },
    data: { institutionId: institution.id },
  });

  // ==========================================
  // 5. ESPACIOS FÍSICOS (INFRAESTRUCTURA)
  // ==========================================
  console.log('🏫 [5/14] Sembrando Espacios Físicos e Infraestructura...');
  const spacesData = [
    {
      name: 'Aula 101 - Pabellón A',
      type: SpaceType.SALON,
      capacity: 35,
      building: 'Bloque Central',
      floor: 'Piso 1',
    },
    {
      name: 'Aula 102 - Pabellón A',
      type: SpaceType.SALON,
      capacity: 35,
      building: 'Bloque Central',
      floor: 'Piso 1',
    },
    {
      name: 'Laboratorio de Computación e Informática',
      type: SpaceType.LABORATORIO,
      capacity: 40,
      building: 'Bloque Tecnológico',
      floor: 'Piso 2',
    },
    {
      name: 'Laboratorio de Física y Química',
      type: SpaceType.LABORATORIO,
      capacity: 30,
      building: 'Bloque Científico',
      floor: 'Piso 1',
    },
    {
      name: 'Coliseo Polideportivo UECG',
      type: SpaceType.CANCHA,
      capacity: 300,
      building: 'Área Recreativa',
      floor: 'Planta Baja',
    },
    {
      name: 'Auditorio Ernesto Che Guevara',
      type: SpaceType.AUDITORIO,
      capacity: 180,
      building: 'Bloque Cultural',
      floor: 'Planta Baja',
    },
  ];

  const dbSpaces: Record<string, any> = {};
  for (const s of spacesData) {
    const existing = await prisma.physicalSpace.findFirst({
      where: { name: s.name },
    });
    if (existing) {
      dbSpaces[s.name] = existing;
    } else {
      const created = await prisma.physicalSpace.create({ data: s });
      dbSpaces[s.name] = created;
    }
  }

  // ==========================================
  // 6. GESTIÓN ESCOLAR (2026), TRIMESTRES Y PERIODOS
  // ==========================================
  console.log('📅 [6/14] Sembrando Gestión Escolar 2026, Trimestres y Periodos...');
  const academicYear = await prisma.academicYear.upsert({
    where: { year: 2026 },
    update: {
      name: 'Gestión Académica 2026',
      startDate: new Date('2026-02-02T00:00:00.000Z'),
      endDate: new Date('2026-11-30T00:00:00.000Z'),
      status: 'ACTIVE',
    },
    create: {
      year: 2026,
      name: 'Gestión Académica 2026',
      startDate: new Date('2026-02-02T00:00:00.000Z'),
      endDate: new Date('2026-11-30T00:00:00.000Z'),
      status: 'ACTIVE',
    },
  });

  // 6.1 Trimestres
  const t1 = await prisma.trimester.upsert({
    where: {
      academicYearId_name: {
        academicYearId: academicYear.id,
        name: TrimesterName.PRIMER_TRIMESTRE,
      },
    },
    update: { isOpen: false, order: 1 },
    create: {
      academicYearId: academicYear.id,
      name: TrimesterName.PRIMER_TRIMESTRE,
      order: 1,
      startDate: new Date('2026-02-02T00:00:00.000Z'),
      endDate: new Date('2026-05-15T00:00:00.000Z'),
      isOpen: false, // Cerrado
    },
  });

  const t2 = await prisma.trimester.upsert({
    where: {
      academicYearId_name: {
        academicYearId: academicYear.id,
        name: TrimesterName.SEGUNDO_TRIMESTRE,
      },
    },
    update: { isOpen: true, order: 2 },
    create: {
      academicYearId: academicYear.id,
      name: TrimesterName.SEGUNDO_TRIMESTRE,
      order: 2,
      startDate: new Date('2026-05-18T00:00:00.000Z'),
      endDate: new Date('2026-08-28T00:00:00.000Z'),
      isOpen: true, // Actualmente Abierto
    },
  });

  const t3 = await prisma.trimester.upsert({
    where: {
      academicYearId_name: {
        academicYearId: academicYear.id,
        name: TrimesterName.TERCER_TRIMESTRE,
      },
    },
    update: { isOpen: false, order: 3 },
    create: {
      academicYearId: academicYear.id,
      name: TrimesterName.TERCER_TRIMESTRE,
      order: 3,
      startDate: new Date('2026-08-31T00:00:00.000Z'),
      endDate: new Date('2026-11-27T00:00:00.000Z'),
      isOpen: false, // Futuro
    },
  });

  // 6.2 Periodos de Clase Turno Mañana
  const periodsConfig = [
    { name: '1er Periodo', startTime: '08:00', endTime: '08:45', isBreak: false, order: 1 },
    { name: '2do Periodo', startTime: '08:45', endTime: '09:30', isBreak: false, order: 2 },
    { name: 'Recreo de la Mañana', startTime: '09:30', endTime: '09:50', isBreak: true, order: 3 },
    { name: '3er Periodo', startTime: '09:50', endTime: '10:35', isBreak: false, order: 4 },
    { name: '4to Periodo', startTime: '10:35', endTime: '11:20', isBreak: false, order: 5 },
    { name: '5to Periodo', startTime: '11:25', endTime: '12:10', isBreak: false, order: 6 },
  ];

  const dbPeriods: Record<number, any> = {};
  for (const pc of periodsConfig) {
    const period = await prisma.classPeriod.upsert({
      where: { shift_order: { shift: Shift.MANANA, order: pc.order } },
      update: {
        name: pc.name,
        startTime: pc.startTime,
        endTime: pc.endTime,
        isBreak: pc.isBreak,
      },
      create: {
        shift: Shift.MANANA,
        order: pc.order,
        name: pc.name,
        startTime: pc.startTime,
        endTime: pc.endTime,
        isBreak: pc.isBreak,
        isActive: true,
      },
    });
    dbPeriods[pc.order] = period;
  }

  // 6.3 Feriados Oficiales
  const holidays = [
    { name: 'Día del Mar', date: new Date('2026-03-23T00:00:00.000Z') },
    { name: 'Día del Trabajo', date: new Date('2026-05-01T00:00:00.000Z') },
    { name: 'Gesta Libertaria de Chuquisaca', date: new Date('2026-05-25T00:00:00.000Z') },
  ];
  for (const h of holidays) {
    await prisma.holiday.upsert({
      where: { date_academicYearId: { date: h.date, academicYearId: academicYear.id } },
      update: { name: h.name },
      create: { name: h.name, date: h.date, academicYearId: academicYear.id },
    });
  }

  // ==========================================
  // 7. ASIGNATURAS / MATERIAS (CURRÍCULO BOLIVIANO)
  // ==========================================
  console.log('📚 [7/14] Sembrando Asignaturas Oficiales de Secundaria...');
  const subjectsData = [
    { name: 'Matemáticas', code: 'MAT-SEC', level: EducationLevel.SECUNDARIA, area: 'Ciencia, Tecnología y Producción' },
    { name: 'Lenguaje y Comunicación', code: 'LEN-SEC', level: EducationLevel.SECUNDARIA, area: 'Comunidad y Sociedad' },
    { name: 'Biología y Geografía', code: 'BIO-SEC', level: EducationLevel.SECUNDARIA, area: 'Vida, Tierra y Territorio' },
    { name: 'Física y Química', code: 'FQ-SEC', level: EducationLevel.SECUNDARIA, area: 'Ciencia, Tecnología y Producción' },
    { name: 'Ciencias Sociales e Historia', code: 'SOC-SEC', level: EducationLevel.SECUNDARIA, area: 'Comunidad y Sociedad' },
    { name: 'Educación Física y Deportes', code: 'EF-SEC', level: EducationLevel.SECUNDARIA, area: 'Comunidad y Sociedad' },
  ];

  const dbSubjects: Record<string, any> = {};
  for (const sub of subjectsData) {
    const s = await prisma.subject.upsert({
      where: { name_level: { name: sub.name, level: sub.level } },
      update: { code: sub.code, area: sub.area, isActive: true },
      create: {
        name: sub.name,
        code: sub.code,
        level: sub.level,
        area: sub.area,
        isActive: true,
      },
    });
    dbSubjects[sub.name] = s;
  }

  // ==========================================
  // 8. CURSOS Y PARALELOS (AULAS LÓGICAS)
  // ==========================================
  console.log('🏛️ [8/14] Configurando Aulas y Paralelos (1ro A y 2do A)...');
  
  // 1ro de Secundaria 'A'
  const classroom1A = await prisma.classroom.upsert({
    where: {
      academicYearId_level_grade_section_shift: {
        academicYearId: academicYear.id,
        level: EducationLevel.SECUNDARIA,
        grade: SchoolGrade.PRIMERO,
        section: 'A',
        shift: Shift.MANANA,
      },
    },
    update: {
      capacity: 35,
      advisorId: dbDocentes['carlos.mendoza@uecg.edu.bo'].id,
      baseRoomId: dbSpaces['Aula 101 - Pabellón A']?.id,
    },
    create: {
      academicYearId: academicYear.id,
      level: EducationLevel.SECUNDARIA,
      grade: SchoolGrade.PRIMERO,
      section: 'A',
      shift: Shift.MANANA,
      capacity: 35,
      advisorId: dbDocentes['carlos.mendoza@uecg.edu.bo'].id,
      baseRoomId: dbSpaces['Aula 101 - Pabellón A']?.id,
    },
  });

  // 2do de Secundaria 'A'
  const classroom2A = await prisma.classroom.upsert({
    where: {
      academicYearId_level_grade_section_shift: {
        academicYearId: academicYear.id,
        level: EducationLevel.SECUNDARIA,
        grade: SchoolGrade.SEGUNDO,
        section: 'A',
        shift: Shift.MANANA,
      },
    },
    update: {
      capacity: 35,
      advisorId: dbDocentes['elena.gutierrez@uecg.edu.bo'].id,
      baseRoomId: dbSpaces['Aula 102 - Pabellón A']?.id,
    },
    create: {
      academicYearId: academicYear.id,
      level: EducationLevel.SECUNDARIA,
      grade: SchoolGrade.SEGUNDO,
      section: 'A',
      shift: Shift.MANANA,
      capacity: 35,
      advisorId: dbDocentes['elena.gutierrez@uecg.edu.bo'].id,
      baseRoomId: dbSpaces['Aula 102 - Pabellón A']?.id,
    },
  });

  // ==========================================
  // 9. ASIGNACIÓN DOCENTE Y CARGA HORARIA
  // ==========================================
  console.log('👨‍🏫 [9/14] Asignando Materias a Docentes y Horarios...');
  
  const assignmentsConfig = [
    { classroomId: classroom1A.id, subjectId: dbSubjects['Matemáticas'].id, teacherId: dbDocentes['carlos.mendoza@uecg.edu.bo'].id, key: '1A_MAT' },
    { classroomId: classroom1A.id, subjectId: dbSubjects['Lenguaje y Comunicación'].id, teacherId: dbDocentes['elena.gutierrez@uecg.edu.bo'].id, key: '1A_LEN' },
    { classroomId: classroom1A.id, subjectId: dbSubjects['Biología y Geografía'].id, teacherId: dbDocentes['marco.quispe@uecg.edu.bo'].id, key: '1A_BIO' },
    { classroomId: classroom1A.id, subjectId: dbSubjects['Ciencias Sociales e Historia'].id, teacherId: dbDocentes['sofia.torrico@uecg.edu.bo'].id, key: '1A_SOC' },
    { classroomId: classroom2A.id, subjectId: dbSubjects['Matemáticas'].id, teacherId: dbDocentes['carlos.mendoza@uecg.edu.bo'].id, key: '2A_MAT' },
    { classroomId: classroom2A.id, subjectId: dbSubjects['Lenguaje y Comunicación'].id, teacherId: dbDocentes['elena.gutierrez@uecg.edu.bo'].id, key: '2A_LEN' },
  ];

  const dbAssignments: Record<string, any> = {};
  for (const ac of assignmentsConfig) {
    const assign = await prisma.teacherAssignment.upsert({
      where: { classroomId_subjectId: { classroomId: ac.classroomId, subjectId: ac.subjectId } },
      update: { teacherId: ac.teacherId },
      create: {
        classroomId: ac.classroomId,
        subjectId: ac.subjectId,
        teacherId: ac.teacherId,
      },
    });
    dbAssignments[ac.key] = assign;
  }

  // Horarios de clase (ScheduleSlots)
  const scheduleConfig = [
    // Lunes en 1ro A: 1er Periodo Matemáticas, 2do Periodo Lenguaje
    { dayOfWeek: 1, classPeriodId: dbPeriods[1].id, assignment: dbAssignments['1A_MAT'], classroomId: classroom1A.id },
    { dayOfWeek: 1, classPeriodId: dbPeriods[2].id, assignment: dbAssignments['1A_LEN'], classroomId: classroom1A.id },
    // Martes en 1ro A: 1er Periodo Biología, 2do Periodo Sociales
    { dayOfWeek: 2, classPeriodId: dbPeriods[1].id, assignment: dbAssignments['1A_BIO'], classroomId: classroom1A.id },
    { dayOfWeek: 2, classPeriodId: dbPeriods[2].id, assignment: dbAssignments['1A_SOC'], classroomId: classroom1A.id },
    // Miércoles en 2do A: 1er Periodo Matemáticas, 2do Periodo Lenguaje
    { dayOfWeek: 3, classPeriodId: dbPeriods[1].id, assignment: dbAssignments['2A_MAT'], classroomId: classroom2A.id },
    { dayOfWeek: 3, classPeriodId: dbPeriods[2].id, assignment: dbAssignments['2A_LEN'], classroomId: classroom2A.id },
  ];

  for (const sc of scheduleConfig) {
    await prisma.scheduleSlot.upsert({
      where: {
        classroomId_dayOfWeek_classPeriodId: {
          classroomId: sc.classroomId,
          dayOfWeek: sc.dayOfWeek,
          classPeriodId: sc.classPeriodId,
        },
      },
      update: {
        teacherAssignmentId: sc.assignment.id,
        teacherId: sc.assignment.teacherId,
      },
      create: {
        dayOfWeek: sc.dayOfWeek,
        classPeriodId: sc.classPeriodId,
        teacherAssignmentId: sc.assignment.id,
        classroomId: sc.classroomId,
        teacherId: sc.assignment.teacherId,
        academicYearId: academicYear.id,
      },
    });
  }

  // ==========================================
  // 10. PADRES Y TUTORES (APP MÓVIL)
  // ==========================================
  console.log('👨‍👩‍👦 [10/14] Sembrando Padres de Familia y Tutores Legales...');
  
  // Padre 1: Juan Pérez
  const guardian1 = await prisma.guardian.upsert({
    where: { ciHash: blindIndex('10000008') },
    update: { names: 'Juan', lastNamePaterno: 'Pérez', lastNameMaterno: 'Morales' },
    create: {
      names: 'Juan',
      lastNamePaterno: 'Pérez',
      lastNameMaterno: 'Morales',
      ci: encryptField('10000008'),
      ciHash: blindIndex('10000008'),
      phone: encryptField('+591 71234508'),
      occupation: 'Ingeniero Civil',
      institution: 'Constructora del Sur',
    },
  });

  const padreUser1 = await prisma.user.upsert({
    where: { email: 'juan.perez@padres.uecg.edu.bo' },
    update: {
      password: padreHash,
      roleId: dbRoles['PADRE'].id,
      guardianId: guardian1.id,
      status: 'ACTIVE',
      requiresPasswordChange: false,
    },
    create: {
      email: 'juan.perez@padres.uecg.edu.bo',
      fullName: 'Juan Pérez Morales',
      password: padreHash,
      roleId: dbRoles['PADRE'].id,
      guardianId: guardian1.id,
      status: 'ACTIVE',
      requiresPasswordChange: false,
      ci: encryptField('10000008'),
      ciHash: blindIndex('10000008'),
      phone: encryptField('+591 71234508'),
    },
  });

  // Padre 2: María López
  const guardian2 = await prisma.guardian.upsert({
    where: { ciHash: blindIndex('10000009') },
    update: { names: 'María', lastNamePaterno: 'López', lastNameMaterno: 'Daza' },
    create: {
      names: 'María',
      lastNamePaterno: 'López',
      lastNameMaterno: 'Daza',
      ci: encryptField('10000009'),
      ciHash: blindIndex('10000009'),
      phone: encryptField('+591 71234509'),
      occupation: 'Abogada',
      institution: 'Bufete Jurídico Capital',
    },
  });

  const padreUser2 = await prisma.user.upsert({
    where: { email: 'maria.lopez@padres.uecg.edu.bo' },
    update: {
      password: padreHash,
      roleId: dbRoles['PADRE'].id,
      guardianId: guardian2.id,
      status: 'ACTIVE',
      requiresPasswordChange: false,
    },
    create: {
      email: 'maria.lopez@padres.uecg.edu.bo',
      fullName: 'María López Daza',
      password: padreHash,
      roleId: dbRoles['PADRE'].id,
      guardianId: guardian2.id,
      status: 'ACTIVE',
      requiresPasswordChange: false,
      ci: encryptField('10000009'),
      ciHash: blindIndex('10000009'),
      phone: encryptField('+591 71234509'),
    },
  });

  // ==========================================
  // 11. ESTUDIANTES, FORMULARIO RUDE E INSCRIPCIONES
  // ==========================================
  console.log('🎒 [11/14] Sembrando Estudiantes, RUDE e Inscripciones Oficiales...');
  
  const studentsRaw = [
    {
      rudeCode: '807301452026001',
      ci: '12001001',
      names: 'Mateo',
      lastNamePaterno: 'Pérez',
      lastNameMaterno: 'López',
      gender: Gender.MASCULINO,
      birthDate: new Date('2012-04-12T00:00:00.000Z'),
      classroomId: classroom1A.id,
      guardian: guardian1,
      relationship: 'PADRE',
    },
    {
      rudeCode: '807301452026002',
      ci: '12001002',
      names: 'Lucía Nicole',
      lastNamePaterno: 'Quispe',
      lastNameMaterno: 'Morales',
      gender: Gender.FEMENINO,
      birthDate: new Date('2012-06-25T00:00:00.000Z'),
      classroomId: classroom1A.id,
      guardian: guardian1,
      relationship: 'TUTOR',
    },
    {
      rudeCode: '807301452026003',
      ci: '12001003',
      names: 'Alejandro Sebastián',
      lastNamePaterno: 'Torrico',
      lastNameMaterno: 'Arce',
      gender: Gender.MASCULINO,
      birthDate: new Date('2012-08-14T00:00:00.000Z'),
      classroomId: classroom1A.id,
      guardian: guardian2,
      relationship: 'MADRE',
    },
    {
      rudeCode: '807301452026004',
      ci: '12001004',
      names: 'Camila Victoria',
      lastNamePaterno: 'Mendoza',
      lastNameMaterno: 'Ríos',
      gender: Gender.FEMENINO,
      birthDate: new Date('2011-03-10T00:00:00.000Z'),
      classroomId: classroom2A.id,
      guardian: guardian2,
      relationship: 'MADRE',
    },
    {
      rudeCode: '807301452026005',
      ci: '12001005',
      names: 'Diego Armando',
      lastNamePaterno: 'Flores',
      lastNameMaterno: 'Tapia',
      gender: Gender.MASCULINO,
      birthDate: new Date('2011-11-05T00:00:00.000Z'),
      classroomId: classroom2A.id,
      guardian: guardian1,
      relationship: 'TUTOR',
    },
  ];

  const dbStudents: any[] = [];
  const dbEnrollments: any[] = [];

  for (const s of studentsRaw) {
    const student = await prisma.student.upsert({
      where: { rudeCode: s.rudeCode },
      update: {
        names: s.names,
        lastNamePaterno: s.lastNamePaterno,
        lastNameMaterno: s.lastNameMaterno,
        gender: s.gender,
        hasActiveQr: true,
      },
      create: {
        rudeCode: s.rudeCode,
        ci: encryptField(s.ci),
        ciHash: blindIndex(s.ci),
        names: s.names,
        lastNamePaterno: s.lastNamePaterno,
        lastNameMaterno: s.lastNameMaterno,
        gender: s.gender,
        birthDate: s.birthDate,
        birthCountry: 'BOLIVIA',
        birthDepartment: 'CHUQUISACA',
        birthProvince: 'OROPEZA',
        birthLocality: 'SUCRE',
        hasActiveQr: true,
      },
    });
    dbStudents.push(student);

    // Relación Estudiante - Tutor
    await prisma.studentGuardian.upsert({
      where: { studentId_guardianId: { studentId: student.id, guardianId: s.guardian.id } },
      update: { relationship: s.relationship, canPickUp: true },
      create: {
        studentId: student.id,
        guardianId: s.guardian.id,
        relationship: s.relationship,
        canPickUp: true,
      },
    });

    // Inscripción
    const enrollment = await prisma.enrollment.upsert({
      where: { studentId_academicYearId: { studentId: student.id, academicYearId: academicYear.id } },
      update: { classroomId: s.classroomId, status: EnrollmentStatus.INSCRITO },
      create: {
        studentId: student.id,
        academicYearId: academicYear.id,
        classroomId: s.classroomId,
        enrollmentType: EnrollmentType.ANTIGUO,
        status: EnrollmentStatus.INSCRITO,
      },
    });
    dbEnrollments.push(enrollment);

    // RUDE
    await prisma.rudeRecord.upsert({
      where: { enrollmentId: enrollment.id },
      update: {},
      create: {
        enrollmentId: enrollment.id,
        department: 'CHUQUISACA',
        province: 'OROPEZA',
        municipality: 'SUCRE',
        zone: 'ZONA CENTRAL',
        street: 'CALLE CALVO',
        houseNumber: '215',
        nativeLanguage: 'CASTELLANO',
        frequentLanguages: ['CASTELLANO', 'QUECHUA'],
        water: true,
        electricity: true,
        sewage: true,
        internetAccess: ['DOMICILIO', 'MOVIL'],
      },
    });
  }

  // ==========================================
  // 12. ASISTENCIA Y JUSTIFICACIONES
  // ==========================================
  console.log('⏱️ [12/14] Sembrando Asistencias Semanales y Justificaciones Médicas...');
  
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Registro de Asistencia: Alumno 1 (Mateo) -> Presente hoy en 1er periodo
  await prisma.attendanceRecord.upsert({
    where: {
      enrollmentId_classPeriodId_date: {
        enrollmentId: dbEnrollments[0].id,
        classPeriodId: dbPeriods[1].id,
        date: today,
      },
    },
    update: { status: AttendanceStatus.PRESENT, method: AttendanceMethod.MANUAL },
    create: {
      enrollmentId: dbEnrollments[0].id,
      classPeriodId: dbPeriods[1].id,
      date: today,
      status: AttendanceStatus.PRESENT,
      method: AttendanceMethod.MANUAL,
      markedById: dbDocentes['carlos.mendoza@uecg.edu.bo'].id,
      teacherAssignmentId: dbAssignments['1A_MAT'].id,
    },
  });

  // Alumno 2 (Lucía) -> Atraso en 1er periodo
  await prisma.attendanceRecord.upsert({
    where: {
      enrollmentId_classPeriodId_date: {
        enrollmentId: dbEnrollments[1].id,
        classPeriodId: dbPeriods[1].id,
        date: today,
      },
    },
    update: { status: AttendanceStatus.LATE, method: AttendanceMethod.QR },
    create: {
      enrollmentId: dbEnrollments[1].id,
      classPeriodId: dbPeriods[1].id,
      date: today,
      status: AttendanceStatus.LATE,
      method: AttendanceMethod.QR,
      markedById: regenteUser.id,
      teacherAssignmentId: dbAssignments['1A_MAT'].id,
    },
  });

  // Alumno 3 (Alejandro) -> Licencia Médica con Justificación
  const justification = await prisma.attendanceJustification.create({
    data: {
      enrollmentId: dbEnrollments[2].id,
      startDate: today,
      endDate: today,
      reason: 'Cita médica odontológica programada en Seguro Social Universitario',
      approvedById: secretariaUser.id,
      status: 'APPROVED',
    },
  });

  await prisma.attendanceRecord.upsert({
    where: {
      enrollmentId_classPeriodId_date: {
        enrollmentId: dbEnrollments[2].id,
        classPeriodId: dbPeriods[1].id,
        date: today,
      },
    },
    update: { status: AttendanceStatus.EXCUSED, justificationId: justification.id },
    create: {
      enrollmentId: dbEnrollments[2].id,
      classPeriodId: dbPeriods[1].id,
      date: today,
      status: AttendanceStatus.EXCUSED,
      method: AttendanceMethod.MANUAL,
      markedById: secretariaUser.id,
      teacherAssignmentId: dbAssignments['1A_MAT'].id,
      justificationId: justification.id,
    },
  });

  // ==========================================
  // 13. EVALUACIÓN CONTINUA, CALIFICACIONES Y CHANGE REQUEST
  // ==========================================
  console.log('📊 [13/14] Sembrando Calificaciones Ley 070 y Solicitudes de Descongelamiento...');

  // 13.1 Calificaciones Cerradas 1er Trimestre (T1)
  // Alumno 1 en Matemáticas: 85 pts (Aprobado)
  await prisma.grade.upsert({
    where: {
      enrollmentId_teacherAssignmentId_trimesterId: {
        enrollmentId: dbEnrollments[0].id,
        teacherAssignmentId: dbAssignments['1A_MAT'].id,
        trimesterId: t1.id,
      },
    },
    update: {
      scoreSer: 9,
      scoreSaber: 38,
      scoreHacer: 34,
      scoreAuto: 4,
      totalScore: 85,
      finalScore: 85,
      status: GradeStatus.PUBLISHED,
    },
    create: {
      enrollmentId: dbEnrollments[0].id,
      teacherAssignmentId: dbAssignments['1A_MAT'].id,
      trimesterId: t1.id,
      scoreSer: 9,
      scoreSaber: 38,
      scoreHacer: 34,
      scoreAuto: 4,
      totalScore: 85,
      finalScore: 85,
      status: GradeStatus.PUBLISHED,
      lastModifiedById: dbDocentes['carlos.mendoza@uecg.edu.bo'].id,
    },
  });

  // Alumno 2 en Matemáticas: 45 pts con reforzamiento 55 -> finalScore 55
  await prisma.grade.upsert({
    where: {
      enrollmentId_teacherAssignmentId_trimesterId: {
        enrollmentId: dbEnrollments[1].id,
        teacherAssignmentId: dbAssignments['1A_MAT'].id,
        trimesterId: t1.id,
      },
    },
    update: {
      scoreSer: 6,
      scoreSaber: 20,
      scoreHacer: 16,
      scoreAuto: 3,
      totalScore: 45,
      recoveryScore: 55,
      finalScore: 55,
      status: GradeStatus.PUBLISHED,
    },
    create: {
      enrollmentId: dbEnrollments[1].id,
      teacherAssignmentId: dbAssignments['1A_MAT'].id,
      trimesterId: t1.id,
      scoreSer: 6,
      scoreSaber: 20,
      scoreHacer: 16,
      scoreAuto: 3,
      totalScore: 45,
      recoveryScore: 55,
      finalScore: 55,
      status: GradeStatus.PUBLISHED,
      lastModifiedById: dbDocentes['carlos.mendoza@uecg.edu.bo'].id,
    },
  });

  // 13.2 Actividades de Evaluación Continua 2do Trimestre (T2 - Abierto)
  const itemSaber = await prisma.continuousAssessmentItem.create({
    data: {
      teacherAssignmentId: dbAssignments['1A_MAT'].id,
      trimesterId: t2.id,
      dimension: AssessmentDimension.SABER,
      title: 'Examen de Diagnóstico y Álgebra Elemental',
      description: 'Prueba escrita individual sobre operaciones algebraicas',
      maxScore: 45,
      activityDate: new Date('2026-06-10T00:00:00.000Z'),
    },
  });

  const itemHacer = await prisma.continuousAssessmentItem.create({
    data: {
      teacherAssignmentId: dbAssignments['1A_MAT'].id,
      trimesterId: t2.id,
      dimension: AssessmentDimension.HACER,
      title: 'Resolución de Práctica Grupal en Aula',
      description: 'Taller participativo de problemas aplicados',
      maxScore: 40,
      activityDate: new Date('2026-06-18T00:00:00.000Z'),
    },
  });

  // Puntajes de evaluación continua
  await prisma.continuousAssessmentScore.upsert({
    where: { itemId_enrollmentId: { itemId: itemSaber.id, enrollmentId: dbEnrollments[0].id } },
    update: { score: 42 },
    create: { itemId: itemSaber.id, enrollmentId: dbEnrollments[0].id, score: 42 },
  });

  await prisma.continuousAssessmentScore.upsert({
    where: { itemId_enrollmentId: { itemId: itemHacer.id, enrollmentId: dbEnrollments[0].id } },
    update: { score: 38 },
    create: { itemId: itemHacer.id, enrollmentId: dbEnrollments[0].id, score: 38 },
  });

  // Grade Borrador T2 para Mateo
  const gradeT2 = await prisma.grade.upsert({
    where: {
      enrollmentId_teacherAssignmentId_trimesterId: {
        enrollmentId: dbEnrollments[0].id,
        teacherAssignmentId: dbAssignments['1A_MAT'].id,
        trimesterId: t2.id,
      },
    },
    update: {
      scoreSer: 9,
      scoreSaber: 42,
      scoreHacer: 38,
      scoreAuto: 5,
      totalScore: 94,
      finalScore: 94,
      status: GradeStatus.DRAFT,
    },
    create: {
      enrollmentId: dbEnrollments[0].id,
      teacherAssignmentId: dbAssignments['1A_MAT'].id,
      trimesterId: t2.id,
      scoreSer: 9,
      scoreSaber: 42,
      scoreHacer: 38,
      scoreAuto: 5,
      totalScore: 94,
      finalScore: 94,
      status: GradeStatus.DRAFT,
      lastModifiedById: dbDocentes['carlos.mendoza@uecg.edu.bo'].id,
    },
  });

  // Solicitud de Cambio de Nota (Descongelamiento / GradeChangeRequest)
  // Profesor Mendoza solicita rectificación en T1 para Lucía Quispe
  const gradeT1Lucia = await prisma.grade.findUnique({
    where: {
      enrollmentId_teacherAssignmentId_trimesterId: {
        enrollmentId: dbEnrollments[1].id,
        teacherAssignmentId: dbAssignments['1A_MAT'].id,
        trimesterId: t1.id,
      },
    },
  });

  if (gradeT1Lucia) {
    const existingReq = await prisma.gradeChangeRequest.findFirst({
      where: { gradeId: gradeT1Lucia.id, status: UpdateRequestStatus.PENDING },
    });
    if (!existingReq) {
      await prisma.gradeChangeRequest.create({
        data: {
          gradeId: gradeT1Lucia.id,
          requestedById: dbDocentes['carlos.mendoza@uecg.edu.bo'].id,
          reason: 'Error involuntario de transcripción en la dimensión SABER: el estudiante obtuvo 35 puntos en su examen recuperatorio verificado.',
          proposedSer: 6,
          proposedSaber: 35,
          proposedHacer: 16,
          proposedAuto: 3,
          status: UpdateRequestStatus.PENDING,
        },
      });
    }
  }

  // ==========================================
  // 14. DISCIPLINA, RETIRO SEGURO Y NOTIFICACIONES
  // ==========================================
  console.log('🛡️ [14/14] Sembrando Kárdex Disciplinario, Pases QR y Notificaciones...');

  // 14.1 Kárdex Disciplinario
  const discRecord = await prisma.disciplinaryRecord.create({
    data: {
      studentId: dbStudents[2].id, // Alejandro Torrico
      reportedById: regenteUser.id,
      academicYearId: academicYear.id,
      faultType: DisciplinaryFaultType.LEVE,
      title: 'Incumplimiento Reiterado de Uniforme Reglamentario',
      description: 'El estudiante asiste por tercera vez en la semana sin el suéter oficial de la institución durante formación.',
      location: 'Patio Central',
      sanction: 'Amonestación verbal y registro preventivo en kárdex.',
      sanctionStatus: DisciplinarySanctionStatus.ACTIVE,
    },
  });

  // 14.2 Citación a Tutor
  await prisma.parentCitation.upsert({
    where: { citationNumber: 'CIT-2026-0001' },
    update: {},
    create: {
      citationNumber: 'CIT-2026-0001',
      studentId: dbStudents[2].id,
      guardianId: guardian2.id,
      issuedById: regenteUser.id,
      disciplinaryRecordId: discRecord.id,
      reason: CitationReason.DISCIPLINARY,
      title: 'Citación por Compromiso de Uniforme y Disciplina',
      description: 'Se requiere la presencia de la madre de familia para firma de compromiso de cumplimiento del reglamento interno.',
      scheduledDate: new Date('2026-10-15T10:00:00.000Z'),
      location: 'Oficina de Regencia General',
      status: CitationStatus.PENDING,
    },
  });

  // 14.3 Pase de Retiro Temporal QR
  const pickupPass = await prisma.temporaryPickupPass.upsert({
    where: { qrToken: 'QR-PASS-UECG-2026-MATEO' },
    update: {},
    create: {
      studentId: dbStudents[0].id, // Mateo Pérez
      requestedByGuardianId: guardian1.id,
      authorizedPersonName: 'Andrea Morales Pérez',
      authorizedPersonCi: '6543210',
      relationship: 'TÍA',
      validDate: today,
      validUntil: new Date(today.getTime() + 8 * 3600 * 1000),
      qrToken: 'QR-PASS-UECG-2026-MATEO',
      status: TemporaryPassStatus.ACTIVE,
      notes: 'Autorizada para retirar al estudiante al finalizar el segundo periodo.',
    },
  });

  // 14.4 Salida Registrada por Regencia
  await prisma.studentDeparture.create({
    data: {
      studentId: dbStudents[0].id,
      departureType: DepartureType.TEMPORARY_PASS,
      pickedUpByName: 'Andrea Morales Pérez',
      pickedUpByCi: '6543210',
      relationship: 'TÍA',
      temporaryPassId: pickupPass.id,
      verifiedById: regenteUser.id,
      notes: 'Pase QR verificado e identidad contrastada con cédula.',
    },
  });

  // 14.5 Solicitud de Actualización RUDE en Cuarentena
  const existingUpdateReq = await prisma.dataUpdateRequest.findFirst({
    where: { enrollmentId: dbEnrollments[0].id, status: UpdateRequestStatus.PENDING },
  });
  if (!existingUpdateReq) {
    await prisma.dataUpdateRequest.create({
      data: {
        enrollmentId: dbEnrollments[0].id,
        status: UpdateRequestStatus.PENDING,
        proposedData: {
          phone: '+591 79998877',
          zone: 'Zona San Roque',
          street: 'Calle Cochabamba Nro. 55',
        },
        previousSnapshot: {
          phone: '+591 71234508',
          zone: 'Zona Central',
          street: 'Calle Calvo Nro. 215',
        },
      },
    });
  }

  // 14.6 Notificaciones del Sistema
  const notificationsSeed = [
    {
      userId: directoraUser.id,
      type: SystemNotificationType.WARNING,
      title: 'Nueva Solicitud de Descongelamiento de Nota',
      message: 'El Prof. Carlos Mendoza ha solicitado la rectificación de nota del 1er Trimestre para Lucía Quispe.',
      link: '/grades/change-requests',
    },
    {
      userId: dbDocentes['carlos.mendoza@uecg.edu.bo'].id,
      type: SystemNotificationType.INFO,
      title: 'Cierre Próximo del 2do Trimestre',
      message: 'Recuerde consolidar sus calificaciones continuas antes del 28 de agosto.',
      link: '/grades',
    },
    {
      userId: padreUser1.id,
      type: SystemNotificationType.SUCCESS,
      title: 'Pase Temporal de Salida Autorizado',
      message: 'Su solicitud de retiro para Mateo Pérez ha sido procesada correctamente.',
      link: '/departures',
    },
  ];

  for (const notif of notificationsSeed) {
    await prisma.notification.create({ data: notif });
  }

  // 14.7 Log de Auditoría
  await prisma.auditLog.create({
    data: {
      userId: superadminUser.id,
      method: 'POST',
      route: '/api/v1/system/seed',
      statusCode: 201,
      ipAddress: '127.0.0.1',
      userAgent: 'UECG-SeedRunner/2026',
    },
  });

  console.log('\n========================================================================');
  console.log('🎉 SEMILLA MAESTRA PLANTADA EXITOSAMENTE');
  console.log('========================================================================');
  console.log('🔑 Credenciales de Acceso Verificadas:');
  console.log('  1. SUPERADMIN:');
  console.log('     - Email: superadmin@uecg.edu.bo');
  console.log('     - Pass:  admin123');
  console.log('  2. DIRECTORA GENERAL:');
  console.log('     - Email: julieta.polo@uecg.edu.bo');
  console.log('     - Pass:  asdqwe98');
  console.log('  3. PERSONAL ADMINISTRATIVO:');
  console.log('     - Secretaría: secretaria@uecg.edu.bo / admin123');
  console.log('     - Regencia:   regente@uecg.edu.bo / admin123');
  console.log('  4. PLANTEL DOCENTE:');
  console.log('     - Matemáticas: carlos.mendoza@uecg.edu.bo / docente123');
  console.log('     - Lenguaje:    elena.gutierrez@uecg.edu.bo / docente123');
  console.log('     - Biología:    marco.quispe@uecg.edu.bo / docente123');
  console.log('     - Sociales:    sofia.torrico@uecg.edu.bo / docente123');
  console.log('  5. PADRES DE FAMILIA:');
  console.log('     - Padre: juan.perez@padres.uecg.edu.bo / padre123');
  console.log('     - Madre: maria.lopez@padres.uecg.edu.bo / padre123');
  console.log('========================================================================\n');
}

main()
  .catch((e) => {
    console.error('❌ Error ejecutando la semilla:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });

/**
 * Cuentas dedicadas para las pruebas de integración reales de la app móvil.
 *
 * Crea (o actualiza) usuarios `it.<rol>@uecg.test` vinculados a datos reales de la
 * base local, sin tocar las cuentas existentes ni sus contraseñas:
 *   - it.portero     → PORTERO
 *   - it.padre       → PADRE, vinculado a un tutor (sin cuenta) de un alumno de secundaria
 *   - it.estudiante  → ESTUDIANTE, vinculado a ese alumno
 *   - it.docente     → DOCENTE, con asignaciones en materias libres del curso del alumno
 *   - it.director    → DIRECTOR (verifica la pantalla «usa el panel web»)
 *
 * Escribe `mobile/integration_test/it_env.json` (ignorado por git) con la URL de la API
 * y la contraseña generada, para `flutter test --dart-define-from-file`.
 *
 * Uso:
 *   npx tsx scripts/seed-it-users.ts          # crear/actualizar
 *   npx tsx scripts/seed-it-users.ts --clean  # eliminar todo lo de IT
 *
 * Solo para entornos locales: se niega a ejecutarse con NODE_ENV=production.
 */
import 'dotenv/config';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../prisma/generated/client';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

const IT_DOMAIN = '@uecg.test';
const IT_MARK = '[IT]';
const ENV_FILE = path.join(__dirname, '../../mobile/integration_test/it_env.json');

if (process.env.NODE_ENV === 'production') {
  console.error('seed-it-users: no se ejecuta en producción.');
  process.exit(1);
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

async function role(name: string) {
  const r = await prisma.role.findUnique({ where: { name } });
  if (!r) throw new Error(`Rol ${name} no existe: ejecuta el seed base primero.`);
  return r;
}

async function clean() {
  const users = await prisma.user.findMany({
    where: { email: { endsWith: IT_DOMAIN } },
    select: { id: true, guardianId: true },
  });
  const ids = users.map((u) => u.id);
  const guardianIds = users.map((u) => u.guardianId).filter((g): g is string => !!g);

  await prisma.$transaction([
    prisma.studentDeparture.deleteMany({ where: { verifiedById: { in: ids } } }),
    prisma.hallwayCheckLog.deleteMany({ where: { inspectorId: { in: ids } } }),
    prisma.temporaryPickupPass.deleteMany({ where: { requestedByGuardianId: { in: guardianIds }, notes: { contains: IT_MARK } } }),
    prisma.gradeExtensionRequest.deleteMany({ where: { teacherId: { in: ids } } }),
    prisma.gradeSubmissionExtension.deleteMany({ where: { OR: [{ teacherId: { in: ids } }, { grantedById: { in: ids } }] } }),
    prisma.parentCitation.deleteMany({ where: { issuedById: { in: ids } } }),
    prisma.disciplinaryRecord.deleteMany({ where: { reportedById: { in: ids } } }),
    prisma.noticeBroadcast.deleteMany({ where: { senderId: { in: ids } } }),
    prisma.gradeChangeRequest.deleteMany({ where: { grade: { teacherAssignment: { teacherId: { in: ids } } } } }),
    prisma.gradeAudit.deleteMany({ where: { grade: { teacherAssignment: { teacherId: { in: ids } } } } }),
    prisma.continuousAssessmentItem.deleteMany({ where: { teacherAssignment: { teacherId: { in: ids } } } }),
    prisma.attendanceJustification.deleteMany({ where: { reason: { contains: IT_MARK } } }),
    prisma.grade.deleteMany({ where: { teacherAssignment: { teacherId: { in: ids } } } }),
    prisma.scheduleSlot.deleteMany({ where: { teacherAssignment: { teacherId: { in: ids } } } }),
    prisma.teacherAssignment.deleteMany({ where: { teacherId: { in: ids } } }),
    prisma.notification.deleteMany({ where: { userId: { in: ids } } }),
    prisma.userSession.deleteMany({ where: { userId: { in: ids } } }),
    prisma.auditLog.deleteMany({ where: { userId: { in: ids } } }),
    prisma.user.deleteMany({ where: { id: { in: ids } } }),
  ]);
  if (fs.existsSync(ENV_FILE)) fs.unlinkSync(ENV_FILE);
  console.log(`Eliminadas ${ids.length} cuentas IT y sus registros.`);
}

async function upsertUser(email: string, fullName: string, roleName: string, hash: string, extra: Record<string, unknown> = {}) {
  const r = await role(roleName);
  const institution = await prisma.institution.findFirst({ select: { id: true } });
  const data = {
    fullName,
    roleId: r.id,
    password: hash,
    status: 'ACTIVE' as const,
    requiresPasswordChange: false,
    failedLoginAttempts: 0,
    lockoutUntil: null,
    institutionId: institution?.id ?? null,
    ...extra,
  };
  return prisma.user.upsert({ where: { email }, update: data, create: { email, ...data } });
}

async function seed() {
  const password = `It-${crypto.randomBytes(9).toString('base64url')}9`;
  const hash = await bcrypt.hash(password, 10);

  const year = await prisma.academicYear.findFirst({ where: { status: 'ACTIVE' } });
  if (!year) throw new Error('No hay gestión académica activa.');

  // Alumno de secundaria inscrito, sin cuenta, con un tutor sin cuenta que pueda recogerlo.
  // Si ya existe la cuenta IT del alumno se reutiliza el mismo (ejecución idempotente).
  const existingStudent = await prisma.user.findUnique({ where: { email: `it.estudiante${IT_DOMAIN}` } });
  const student = await prisma.enrollment.findFirst({
    where: existingStudent?.studentId
      ? { academicYearId: year.id, studentId: existingStudent.studentId }
      : {
          academicYearId: year.id,
          classroom: { level: 'SECUNDARIA' },
          student: { user: null, guardians: { some: { canPickUp: true, guardian: { user: null } } } },
        },
    include: { classroom: true, student: { include: { guardians: { include: { guardian: { include: { user: true } } } } } } },
    orderBy: { date: 'asc' },
  });
  if (!student) throw new Error('No se encontró un alumno de secundaria apto para las pruebas.');

  const link =
    student.student.guardians.find((g) => g.guardian.user?.email === `it.padre${IT_DOMAIN}`) ??
    student.student.guardians.find((g) => g.canPickUp && !g.guardian.user);
  if (!link) throw new Error('El alumno elegido no tiene tutor disponible.');

  // El portero necesita un carnet QR vigente del alumno.
  await prisma.student.update({ where: { id: student.studentId }, data: { hasActiveQr: true } });

  await upsertUser(`it.portero${IT_DOMAIN}`, 'IT Portero Pruebas', 'PORTERO', hash);
  await upsertUser(`it.director${IT_DOMAIN}`, 'IT Director Pruebas', 'DIRECTOR', hash);
  await upsertUser(`it.estudiante${IT_DOMAIN}`, 'IT Estudiante Pruebas', 'ESTUDIANTE', hash, { studentId: student.studentId });
  await upsertUser(`it.padre${IT_DOMAIN}`, 'IT Tutor Pruebas', 'PADRE', hash, { guardianId: link.guardianId });
  const teacher = await upsertUser(`it.docente${IT_DOMAIN}`, 'IT Docente Pruebas', 'DOCENTE', hash, { specialty: 'Pruebas' });

  // Asignaciones del docente en materias libres del curso del alumno (si no tiene ya).
  const own = await prisma.teacherAssignment.count({ where: { teacherId: teacher.id } });
  if (own === 0) {
    const taken = await prisma.teacherAssignment.findMany({
      where: { classroomId: student.classroomId },
      select: { subjectId: true },
    });
    const free = await prisma.subject.findMany({
      where: { level: student.classroom.level, id: { notIn: taken.map((t) => t.subjectId) } },
      take: 2,
    });
    if (free.length === 0) throw new Error('El curso del alumno no tiene materias libres para el docente IT.');
    for (const s of free) {
      await prisma.teacherAssignment.create({
        data: { teacherId: teacher.id, classroomId: student.classroomId, subjectId: s.id },
      });
    }
  }

  // Nota en un trimestre CERRADO para probar la solicitud de cambio de nota.
  const closed = await prisma.trimester.findFirst({
    where: { academicYearId: year.id, isOpen: false },
    orderBy: { order: 'desc' },
  });
  // Una nota por cada materia del docente: la prueba usa la primera que
  // devuelve la API, cuyo orden no es el de los ids.
  const assignments = closed
    ? await prisma.teacherAssignment.findMany({ where: { teacherId: teacher.id } })
    : [];
  for (const assignment of assignments) {
    await prisma.grade.upsert({
      where: {
        enrollmentId_teacherAssignmentId_trimesterId: {
          enrollmentId: student.id,
          teacherAssignmentId: assignment.id,
          trimesterId: closed!.id,
        },
      },
      update: {},
      create: {
        enrollmentId: student.id,
        teacherAssignmentId: assignment.id,
        trimesterId: closed!.id,
        scoreSer: 8,
        scoreSaber: 30,
        scoreHacer: 28,
        scoreAuto: 4,
        totalScore: 70,
        finalScore: 70,
        status: 'PUBLISHED',
      },
    });
  }

  const env = {
    API_URL: process.env.IT_API_URL || `http://127.0.0.1:${process.env.PORT || 4000}/api/v1`,
    IT_PASSWORD: password,
    IT_DOMAIN,
  };
  fs.mkdirSync(path.dirname(ENV_FILE), { recursive: true });
  fs.writeFileSync(ENV_FILE, JSON.stringify(env, null, 2));

  console.log('Cuentas IT listas:');
  console.log(`  alumno: ${student.student.names} · ${student.classroom.grade} "${student.classroom.section}" ${student.classroom.level}`);
  console.log(`  tutor vinculado (${link.relationship})`);
  console.log(`  credenciales en ${path.relative(process.cwd(), ENV_FILE)}`);
}

(process.argv.includes('--clean') ? clean() : seed())
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });

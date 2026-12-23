import type { Qa, Session } from './harness';

export const YEAR = new Date().getFullYear();
/** Fecha de hoy en Bolivia (AAAA-MM-DD). */
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/La_Paz' }).format(new Date());

let ci = 9_100_000;
export const nextCi = () => String(ci++);

/** Primer arranque real: la Directora registra el colegio desde el asistente. */
export async function firstSetup(qa: Qa) {
  await qa.must(null, 'POST', '/auth/setup-initial-director', {
    email: 'direccion@qa.test',
    fullName: 'Prueba Direccion',
    password: qa.password,
    rueCode: '80480300',
    institutionName: 'Colegio de Prueba',
    dependencyType: 'FISCAL',
    department: 'CHUQUISACA',
    municipality: 'Sucre',
    district: 'Sucre',
    address: 'Av. de Prueba s/n',
    shifts: ['MANANA', 'TARDE'],
    levels: ['PRIMARIA', 'SECUNDARIA'],
    lateToleranceMinutes: 10,
    absentToleranceMinutes: 30,
  });
  return {
    director: await qa.session('direccion@qa.test'),
    superAdmin: await qa.account('SUPER_ADMIN', 'superadmin@qa.test'),
  };
}

export const studentForm = (classroomId: string, names: string, extra: object = {}) => ({
  classroomId,
  enrollmentType: 'NUEVO',
  documentType: 'CI',
  names,
  lastNamePaterno: 'Prueba',
  gender: 'MASCULINO',
  birthDate: '2012-05-10',
  birthCountry: 'BOLIVIA',
  ci: nextCi(),
  ...extra,
});

/** Alta por el panel y primer ingreso con cambio de clave obligatorio, como en la vida real. */
export async function newTeacher(qa: Qa, by: Session, name: string): Promise<Session> {
  const email = `${name.toLowerCase()}@qa.test`;
  await qa.must(by, 'POST', '/users', { fullName: `Docente ${name}`, email, passwordRaw: 'Temporal-1', role: 'DOCENTE' });
  const first = await qa.login(email, 'Temporal-1');
  await qa.must(null, 'POST', '/auth/setup-password', { setupToken: first.data.setupToken, newPassword: qa.password });
  return qa.session(email);
}

export type School = Awaited<ReturnType<typeof buildSchool>>;

/** Un colegio chico y completo, armado con pedidos a la API por `by`. */
export async function buildSchool(qa: Qa, by: Session) {
  const post = (url: string, body: object) => qa.must(by, 'POST', url, body);
  const roomA = await post('/physical-spaces', { name: 'Aula 1', type: 'SALON', capacity: 35 });
  const roomB = await post('/physical-spaces', { name: 'Aula 2', type: 'SALON', capacity: 35 });
  const court = await post('/physical-spaces', { name: 'Cancha', type: 'CANCHA' });
  const year = await post('/academic-years', {
    year: YEAR,
    name: `Gestión ${YEAR}`,
    startDate: `${YEAR}-01-01`,
    endDate: `${YEAR}-12-31`,
    status: 'ACTIVE',
    gradingMode: 'DIRECT_SHEET',
  });
  const terms = await qa.prisma.trimester.findMany({ where: { academicYearId: year.id }, orderBy: { order: 'asc' } });
  await qa.must(by, 'PATCH', `/trimesters/${terms[0].id}`, { isOpen: true });

  const math = await post('/subjects', { name: 'Matemática', code: 'MAT', level: 'SECUNDARIA' });
  const sport = await post('/subjects', { name: 'Educación Física', code: 'EFI', level: 'SECUNDARIA', requiresSpecialSpace: true, allowedSpaceType: 'CANCHA' });

  const classroom = (section: string, baseRoomId: string | null) =>
    post('/classrooms', { academicYearId: year.id, level: 'SECUNDARIA', shift: 'MANANA', grade: 'PRIMERO', section, capacity: 35, baseRoomId });
  const courseA = await classroom('A', roomA.id);
  const courseB = await classroom('B', roomB.id);

  const period = (name: string, startTime: string, endTime: string, order: number, more: object = {}) =>
    post('/class-periods', { name, startTime, endTime, shift: 'MANANA', isBreak: false, order, ...more });
  const p1 = await period('1.er periodo', '08:00', '08:40', 1);
  const p2 = await period('2.º periodo', '08:40', '09:20', 2);
  const recess = await period('Recreo', '09:20', '09:40', 3, { isBreak: true });
  const afternoon = await period('Tarde 1', '14:00', '14:40', 1, { shift: 'TARDE' });

  const teacher = await newTeacher(qa, by, 'Ana');
  const otherTeacher = await newTeacher(qa, by, 'Beto');
  const assign = (classroomId: string, subjectId: string, teacherId: string) =>
    post('/teacher-assignments', { classroomId, subjectId, teacherId });
  const mathA = await assign(courseA.id, math.id, teacher.id);
  const mathB = await assign(courseB.id, math.id, teacher.id);
  const sportB = await assign(courseB.id, sport.id, otherTeacher.id);

  const guardianCi = nextCi();
  const enroll = async (classroomId: string, names: string, extra: object = {}) => {
    const form = studentForm(classroomId, names, extra);
    const e = await post('/enrollments', form);
    await qa.must(by, 'PATCH', `/enrollments/${e.id}`, { status: 'INSCRITO', rudeCode: `8048030020${form.ci}` });
    return { id: e.id as string, studentId: e.studentId as string, ci: form.ci };
  };
  const good = await enroll(courseA.id, 'Aprobado', {
    guardians: [{ relationship: 'MADRE', ci: guardianCi, names: 'Tutora', lastNamePaterno: 'Prueba', phone: '70000001' }],
  });
  const weak = await enroll(courseA.id, 'Reprobado');
  const other = await enroll(courseB.id, 'Ajeno');

  return { year, terms, math, sport, roomA, roomB, court, courseA, courseB, p1, p2, recess, afternoon, teacher, otherTeacher, mathA, mathB, sportB, good, weak, other, guardianCi };
}

/** Coloca una materia en el horario. */
export const slot = (s: School, a: { id: string; classroomId: string; teacherId: string }, periodId: string, dayOfWeek = 1, physicalSpaceId?: string) => ({
  dayOfWeek,
  classPeriodId: periodId,
  teacherAssignmentId: a.id,
  classroomId: a.classroomId,
  teacherId: a.teacherId,
  ...(physicalSpaceId ? { physicalSpaceId } : {}),
});

/** Nota de un trimestre con cada dimensión en su lugar: Ser 10, Saber 45, Hacer 40, Autoevaluación 5. */
export const grade = (s: School, enrollmentId: string, term: number, scores: object) => ({
  enrollmentId,
  teacherAssignmentId: s.mathA.id,
  trimesterId: s.terms[term].id,
  ...scores,
});

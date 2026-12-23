/**
 * Certificación del rol Director: arma un colegio completo solo con su sesión, comprueba
 * que llega a sus módulos y que no pasa las fronteras (roles, sesiones ajenas, Super Admin).
 *
 * Son pedidos reales a la API sobre una base temporal: ver scripts/qa/harness.ts.
 *
 *   npm run qa:certify:director
 */
import { certify, type Session } from './qa/harness';
import { YEAR, buildSchool, firstSetup, grade, slot, studentForm } from './qa/school';

void certify('UECG · CERTIFICACIÓN DEL ROL DIRECTOR', async (qa) => {
  const { director: dir, superAdmin } = await firstSetup(qa);
  const get = (url: string, who: Session | null = dir) => qa.http(who, 'GET', url);
  const post = (url: string, body?: unknown, who: Session | null = dir) => qa.http(who, 'POST', url, body);
  const patch = (url: string, body: unknown, who: Session = dir) => qa.http(who, 'PATCH', url, body);
  const del = (url: string) => qa.http(dir, 'DELETE', url);
  const { prisma } = qa;

  qa.section('[Colegio completo] Dirección lo arma sola, sin Super Admin');
  const s = await buildSchool(qa, dir);
  const counts = await Promise.all([prisma.classroom.count(), prisma.subject.count(), prisma.classPeriod.count(), prisma.teacherAssignment.count(), prisma.enrollment.count()]);
  qa.check('Gestión, espacios, materias, cursos, horario, docentes e inscripciones', counts.join() === '2,2,4,3,3', `${counts[0]} cursos, ${counts[1]} materias, ${counts[2]} periodos, ${counts[3]} asignaciones, ${counts[4]} inscritos`);

  // Cada módulo del menú de Dirección abre con su sesión.
  const pages: [string, string][] = [
    ['Panel de inicio', '/dashboard/global'],
    ['Gestiones', '/academic-years'],
    ['Cursos', `/classrooms?academicYearId=${s.year.id}`],
    ['Materias', '/subjects'],
    ['Espacios físicos', '/physical-spaces'],
    ['Asignación docente', '/teacher-assignments'],
    ['Horarios', `/timetables/classroom/${s.courseA.id}`],
    ['Estudiantes e inscripciones', '/enrollments'],
    ['Actualizaciones RUDE', '/data-updates/pending'],
    ['Carnets', `/identity/qr/${s.good.studentId}`],
    ['Asistencia', '/attendance/today-summary'],
    ['Notas', `/grades/assignment/${s.mathA.id}/trimester/${s.terms[0].id}`],
    ['Prórrogas de notas', '/grades/extensions'],
    ['Disciplina', '/discipline/records'],
    ['Citaciones', '/discipline/citations'],
    ['Libretas', `/reports/bulletin/${s.good.id}`],
    ['Cierre de gestión', '/annual-closure/wizard'],
    ['Personal', '/users'],
    ['Auditoría', '/audit'],
    ['Sitio web', '/website'],
    ['Indicadores para la Distrital', '/district-indicators'],
  ];
  for (const [name, url] of pages) {
    qa.section(`[Acceso] ${name}`);
    await qa.accepts('Dirección entra', () => get(url));
  }

  qa.section('[Facultades de Dirección]');
  await qa.accepts('Coloca clases en el horario', () => post('/timetables/slot', slot(s, s.mathA, s.p1.id)));
  await qa.rejects('El sistema le avisa un choque de docente', 409, () => post('/timetables/slot', slot(s, s.mathB, s.p1.id)), /Choque de Docente/);
  await qa.must(dir, 'PATCH', `/classrooms/${s.courseB.id}`, { capacity: 10 });
  for (let i = 0; i < 9; i++) await qa.must(dir, 'POST', '/enrollments', studentForm(s.courseB.id, `Cupo ${i}`));
  await qa.rejects('Tampoco Dirección pasa el cupo de un curso', 400, () => post('/enrollments', studentForm(s.courseB.id, 'Extra')), /cupos/);
  await qa.must(dir, 'PATCH', `/trimesters/${s.terms[1].id}`, { isOpen: true });
  const late = () => qa.http(s.teacher, 'PUT', '/grades', grade(s, s.good.id, 0, { scoreSer: 8, scoreSaber: 40, scoreHacer: 30, scoreAuto: 5 }));
  await qa.rejects('Trimestre cerrado: el docente no puede cargar notas', 403, late, /cerrado/);
  await qa.accepts('Dirección le da una prórroga', () => post('/grades/extensions', {
    teacherId: s.teacher.id, trimesterId: s.terms[0].id, reason: 'Prórroga de prueba para la certificación', expiresAt: new Date(Date.now() + 2 * 86_400_000).toISOString(),
  }));
  await qa.accepts('Con la prórroga, el docente carga la nota', late, (d) => d.finalScore === 83);
  await qa.accepts('Restablece la clave de un docente', () => post(`/users/${s.otherTeacher.id}/reset-password`), async () => (await prisma.user.findUniqueOrThrow({ where: { id: s.otherTeacher.id } })).requiresPasswordChange);

  qa.section('[Fronteras] Lo que Dirección no puede hacer');
  await qa.rejects('No ve el panel técnico de Super Admin', 403, () => get('/dashboard/root'));
  await qa.rejects('No ve la matriz de roles', 403, () => get('/roles'));
  const directorRole = await prisma.role.findUniqueOrThrow({ where: { name: 'DIRECTOR' } });
  await qa.rejects('No se da permisos a sí misma', 403, () => patch(`/roles/${directorRole.id}/permissions`, { permissionIds: [] }));
  await qa.rejects('No crea un Super Admin', 403, () => post('/users', { fullName: 'Intento Escalar', email: 'escalar@qa.test', passwordRaw: 'Temporal-1', role: 'SUPER_ADMIN' }), /administrativos/);
  await qa.rejects('No asciende a un docente a Super Admin', 403, () => patch(`/users/${s.teacher.id}`, { role: 'SUPER_ADMIN' }), /administrativos/);
  await qa.rejects('No da de baja a Super Admin', 403, () => del(`/users/${superAdmin.id}`), /Jerarquía/);
  await qa.rejects('No le restablece la clave a Super Admin', 403, () => post(`/users/${superAdmin.id}/reset-password`), /Jerarquía/);
  await qa.rejects('No ve las sesiones de todos', 403, () => get('/admin/sessions'));

  qa.section('[Fronteras] Lo que los demás no pueden hacer');
  await qa.rejects('Un docente no crea gestiones', 403, () => post('/academic-years', {
    year: YEAR + 1, name: 'Intento', startDate: `${YEAR + 1}-01-01`, endDate: `${YEAR + 1}-12-31`, gradingMode: 'DIRECT_SHEET',
  }, s.teacher));
  await qa.rejects('Un docente no abre trimestres', 403, () => patch(`/trimesters/${s.terms[2].id}`, { isOpen: true }, s.teacher));
  await qa.must(null, 'POST', '/auth/register-guardian', { ci: s.guardianCi, password: qa.password });
  const guardianUser = await prisma.user.findFirstOrThrow({ where: { guardianId: { not: null } } });
  const guardian = await qa.session(guardianUser.email);
  await qa.accepts('Una madre ve la asistencia de su hijo', () => get(`/guardians/students/${s.good.studentId}/attendance-summary`, guardian));
  await qa.rejects('Una madre no ve a un estudiante que no es su hijo', 403, () => get(`/guardians/students/${s.other.studentId}/attendance-summary`, guardian));
  await qa.rejects('Una madre no ve la lista de inscritos', 403, () => get('/enrollments', guardian));
});

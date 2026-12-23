/**
 * Certificación de los 21 módulos (como Super Admin y con los demás roles donde corresponde).
 *
 * Cada caso es un pedido real a la API y compara lo que respondió, o lo que quedó en la
 * base, con lo esperado. Corre sobre una base temporal: ver scripts/qa/harness.ts.
 *
 *   npm run qa:certify:21-modules
 */
import * as xlsx from 'xlsx';
import { certify } from './qa/harness';
import { YEAR, buildSchool, firstSetup, grade, nextCi, slot, studentForm, today } from './qa/school';

void certify('UECG · CERTIFICACIÓN DE LOS 21 MÓDULOS', async (qa) => {
  const { superAdmin: root, director } = await firstSetup(qa);
  const s = await buildSchool(qa, root);
  const { prisma } = qa;
  const get = (url: string, who: typeof root | null = root) => qa.http(who, 'GET', url);
  const post = (url: string, body?: unknown, who: typeof root | null = root) => qa.http(who, 'POST', url, body);
  const patch = (url: string, body: unknown, who: typeof root = root) => qa.http(who, 'PATCH', url, body);
  const put = (url: string, body: unknown, who: typeof root = root) => qa.http(who, 'PUT', url, body);
  const del = (url: string, who: typeof root = root) => qa.http(who, 'DELETE', url);

  // ── 1 ──
  qa.section('[1/21] Roles y permisos');
  const role = await qa.accepts('Crea un rol personalizado', () => post('/roles', { name: 'BIBLIOTECA', description: 'Rol de prueba' }));
  const readStudents = await prisma.permission.findFirstOrThrow({ where: { action: 'read:all', subject: 'Student' } });
  await qa.accepts('Cambia los permisos del rol', () => patch(`/roles/${role?.id}/permissions`, { permissionIds: [readStudents.id] }),
    async () => (await prisma.rolePermission.count({ where: { roleId: role.id } })) === 1);
  const directorRole = await prisma.role.findUniqueOrThrow({ where: { name: 'DIRECTOR' } });
  await qa.rejects('No borra un rol fundacional', 400, () => del(`/roles/${directorRole.id}`), /fundacional/);
  await prisma.user.create({ data: { email: 'biblioteca@qa.test', fullName: 'Prueba Biblioteca', password: 'x', roleId: role.id } });
  await qa.rejects('No borra un rol con personas asignadas', 400, () => del(`/roles/${role.id}`), /asignados/);
  await prisma.user.delete({ where: { email: 'biblioteca@qa.test' } });
  await qa.accepts('Borra un rol personalizado sin personas', () => del(`/roles/${role.id}`), async () => !(await prisma.role.findUnique({ where: { id: role.id } })));

  // ── 2 ──
  qa.section('[2/21] Cuentas de personal');
  await qa.accepts('Crea una cuenta con la clave cifrada', () => post('/users', { fullName: 'Docente Caro', email: 'caro@qa.test', passwordRaw: 'Temporal-1', role: 'DOCENTE' }),
    async () => {
      const u = await prisma.user.findUnique({ where: { email: 'caro@qa.test' } });
      return !!u && u.password.startsWith('$2') && u.requiresPasswordChange;
    });
  const caro = await prisma.user.findUniqueOrThrow({ where: { email: 'caro@qa.test' } });
  await qa.rejects('No repite un correo', 409, () => post('/users', { fullName: 'Docente Doble', email: 'caro@qa.test', passwordRaw: 'Temporal-1', role: 'DOCENTE' }), /registrado/);
  await qa.accepts('Primer ingreso: obliga a cambiar la clave', () => qa.login('caro@qa.test', 'Temporal-1'), (d) => d.status === 'SETUP_REQUIRED' && !d.accessToken);
  for (let i = 0; i < 5; i++) await qa.login('caro@qa.test', 'incorrecta');
  await qa.rejects('Bloquea la cuenta tras 5 claves equivocadas', 403, () => qa.login('caro@qa.test', 'Temporal-1'), /bloqueada/);
  await qa.must(root, 'DELETE', `/users/${s.otherTeacher.id}`);
  await qa.rejects('Dar de baja corta la sesión abierta', 401, () => get('/timetables/my-schedule', s.otherTeacher));
  await qa.rejects('Una cuenta de baja no ingresa', 403, () => qa.login('beto@qa.test'), /desactivada/);
  await qa.must(root, 'PATCH', `/users/${s.otherTeacher.id}/reactivate`);
  s.otherTeacher = await qa.session('beto@qa.test');

  await qa.must(root, 'POST', '/users', { fullName: 'Docente Dora', email: 'Dora@QA.test', passwordRaw: 'Temporal-1', role: 'DOCENTE' });
  await qa.accepts('Un correo escrito con mayúsculas también puede ingresar', () => qa.login('Dora@QA.test', 'Temporal-1'));

  // ── 3 ──
  qa.section('[3/21] Auditoría');
  await new Promise((r) => setTimeout(r, 300));
  const logs = await qa.accepts('Lo hecho queda en la bitácora', () => get('/audit?limit=50'), (d) => d.length > 10);
  await qa.rejects('La bitácora no se puede borrar', 404, () => del(`/audit/${logs?.[0]?.id}`));
  await qa.rejects('Un docente no la ve', 403, () => get('/audit', s.teacher));

  // ── 4 ──
  qa.section('[4/21] Configuración institucional');
  const school = await prisma.institution.findFirstOrThrow();
  await qa.accepts('Cambia los datos del colegio', () => patch(`/institutions/${school.id}`, { address: 'Av. Nueva 123' }), async () => (await prisma.institution.findFirstOrThrow()).address === 'Av. Nueva 123');
  await qa.rejects('No registra un segundo colegio', 403, () => post('/auth/setup-initial-director', {
    email: 'otra@qa.test', fullName: 'Otra Direccion', password: qa.password, rueCode: '80480301', institutionName: 'Otro Colegio', dependencyType: 'FISCAL',
    department: 'CHUQUISACA', municipality: 'Sucre', district: 'Sucre', address: 'Calle 1 s/n', shifts: ['MANANA'], levels: ['PRIMARIA'],
  }, null), /ya se encuentra registrado/);
  await qa.rejects('La tolerancia de falta no puede ser menor a la de atraso', 400, () => patch('/institutions/attendance-settings', { lateToleranceMinutes: 20, absentToleranceMinutes: 5 }), /menor/);
  await qa.accepts('Sitio web: guarda la sección Inscripciones y la landing la recibe', () => put('/website/admissions', {
    year: YEAR + 1, opens: `${YEAR + 1}-01-11`, closes: `${YEAR + 1}-01-29`, requirements: [{ title: 'Nuevos', text: 'Certificado de nacimiento' }], steps: [],
  }), async () => (await get('/public/website', null)).data.admissions.requirements[0].title === 'Nuevos');
  const milestone = (year: string, title: string) => ({ year, title, text: 'Hito de prueba' });
  await qa.accepts('Sitio web: la línea de tiempo se publica ordenada por año', () => put('/website/history', { items: [milestone('2026', 'Después'), milestone('2022', 'Antes')] }),
    async () => (await get('/public/website', null)).data.history.items[0].title === 'Antes');
  await qa.accepts('Estado del sistema: base de datos y colas responden', () => get('/health', null), (d) => d.status === 'UP');

  // ── 5 ──
  qa.section('[5/21] Perfil y sesiones');
  await qa.rejects('Cambiar la clave exige la actual', 400, () => post('/users/profile/change-password', { currentPassword: 'equivocada', newPassword: 'Otra-clave-1' }, s.teacher), /actual es incorrecta/);
  await qa.session('ana@qa.test');
  await qa.accepts('Cierra las demás sesiones', () => del('/auth/sessions/other', s.teacher), async () => (await prisma.userSession.count({ where: { userId: s.teacher.id } })) === 1);
  await qa.rejects('Sin sesión no hay datos', 401, () => get('/enrollments', null));

  // ── 6 ──
  qa.section('[6/21] Gestiones y trimestres');
  const nextYear = { name: `Gestión ${YEAR + 1}`, year: YEAR + 1, startDate: `${YEAR + 1}-01-01`, endDate: `${YEAR + 1}-12-31`, gradingMode: 'DIRECT_SHEET' };
  await qa.rejects('Rechaza fechas invertidas', 400, () => post('/academic-years', { ...nextYear, startDate: nextYear.endDate, endDate: nextYear.startDate }), /menor/);
  await qa.rejects('No repite una gestión', 409, () => post('/academic-years', { ...nextYear, year: YEAR }), /ya está registrada/);
  await qa.rejects('No activa otra gestión mientras la actual no pueda cerrarse', 409, () => post('/academic-years', { ...nextYear, status: 'ACTIVE' }), /clausurarse/);
  const planned = await qa.accepts('Crea la siguiente en planificación, con sus 3 trimestres', () => post('/academic-years', nextYear), async (d) => (await prisma.trimester.count({ where: { academicYearId: d.id } })) === 3);
  const plannedTerm = await prisma.trimester.findFirstOrThrow({ where: { academicYearId: planned?.id } });
  await qa.rejects('No abre un trimestre de una gestión sin activar', 400, () => patch(`/trimesters/${plannedTerm.id}`, { isOpen: true }), /ACTIVE/);
  await qa.accepts('Abrir un trimestre cierra el anterior', () => patch(`/trimesters/${s.terms[1].id}`, { isOpen: true }),
    async () => (await prisma.trimester.count({ where: { academicYearId: s.year.id, isOpen: true } })) === 1);
  await qa.must(root, 'PATCH', `/trimesters/${s.terms[0].id}`, { isOpen: true });

  // ── 7 ──
  qa.section('[7/21] Cursos y paralelos');
  const course = { academicYearId: s.year.id, level: 'SECUNDARIA', shift: 'MANANA', grade: 'PRIMERO', section: 'C', capacity: 35 };
  const full = await qa.accepts('Crea un paralelo', () => post('/classrooms', course));
  await qa.rejects('No repite el mismo paralelo', 409, () => post('/classrooms', course));
  await qa.accepts('Asigna asesor de curso', () => patch(`/classrooms/${full?.id}`, { advisorId: s.teacher.id }), async () => (await prisma.classroom.findUniqueOrThrow({ where: { id: full.id } })).advisorId === s.teacher.id);
  await qa.rejects('No borra un paralelo con estudiantes', 409, () => del(`/classrooms/${s.courseA.id}`), /dependencias/);

  // ── 8 ──
  qa.section('[8/21] Materias');
  const subject = await qa.accepts('Crea una materia', () => post('/subjects', { name: 'Física', code: 'FIS', level: 'SECUNDARIA' }));
  await qa.rejects('No repite la materia en el nivel', 409, () => post('/subjects', { name: 'Física', code: 'FI2', level: 'SECUNDARIA' }), /ya existe/);
  await qa.accepts('Marca que necesita un espacio especial', () => patch(`/subjects/${subject?.id}`, { requiresSpecialSpace: true, allowedSpaceType: 'LABORATORIO' }), async () => (await prisma.subject.findUniqueOrThrow({ where: { id: subject.id } })).requiresSpecialSpace);
  await qa.rejects('No borra una materia con docentes asignados', 409, () => del(`/subjects/${s.math.id}`), /asignada/);

  // ── 9 ──
  qa.section('[9/21] Espacios físicos');
  const lab = await qa.accepts('Crea un laboratorio', () => post('/physical-spaces', { name: 'Laboratorio', type: 'LABORATORIO', capacity: 30 }));
  await qa.rejects('No repite el nombre', 409, () => post('/physical-spaces', { name: 'Laboratorio', type: 'LABORATORIO' }), /Ya existe/);
  await qa.accepts('Desactiva un espacio', () => patch(`/physical-spaces/${lab?.id}`, { isActive: false }), async () => !(await prisma.physicalSpace.findUniqueOrThrow({ where: { id: lab.id } })).isActive);
  await qa.rejects('No borra el aula de un curso', 409, () => del(`/physical-spaces/${s.roomA.id}`), /asignado/);

  // ── 10 ──
  qa.section('[10/21] Asignación docente');
  await qa.rejects('Una materia tiene un solo docente por curso', 409, () => post('/teacher-assignments', { classroomId: s.courseA.id, subjectId: s.math.id, teacherId: s.otherTeacher.id }), /ya tiene un docente/);
  await qa.rejects('Solo se asigna a docentes', 400, () => post('/teacher-assignments', { classroomId: full.id, subjectId: s.math.id, teacherId: director.id }), /DOCENTE/);
  const primary = await qa.must(root, 'POST', '/subjects', { name: 'Lenguaje', code: 'LEN', level: 'PRIMARIA' });
  await qa.rejects('La materia debe ser del nivel del curso', 400, () => post('/teacher-assignments', { classroomId: full.id, subjectId: primary.id, teacherId: s.teacher.id }), /nivel/);

  // ── 11 ──
  qa.section('[11/21] Horarios');
  await qa.accepts('Coloca una clase', () => post('/timetables/slot', slot(s, s.mathA, s.p1.id)));
  await qa.rejects('Choque de docente: dos cursos a la misma hora', 409, () => post('/timetables/slot', slot(s, s.mathB, s.p1.id)), /Choque de Docente/);
  await qa.must(root, 'POST', '/timetables/slot', slot(s, s.sportB, s.p2.id, 1, s.court.id));
  const sportC = await qa.must(root, 'POST', '/teacher-assignments', { classroomId: full.id, subjectId: s.sport.id, teacherId: s.teacher.id });
  await qa.rejects('Choque de espacio: dos cursos en la cancha', 409, () => post('/timetables/slot', slot(s, sportC, s.p2.id, 1, s.court.id)), /Choque de Espacio/);
  await qa.rejects('No hay clases en el recreo', 400, () => post('/timetables/slot', slot(s, s.mathA, s.recess.id)), /recreo/);
  await qa.rejects('Un curso de la mañana no va en la tarde', 409, () => post('/timetables/slot', slot(s, s.mathA, s.afternoon.id)), /turno/);

  // ── 12 ──
  qa.section('[12/21] Estudiantes');
  const stored = await prisma.student.findUniqueOrThrow({ where: { id: s.good.studentId } });
  qa.check('El C.I. se guarda cifrado', !!stored.ci && !stored.ci.includes(s.good.ci) && !!stored.ciHash, 'En la base no aparece el número');
  await qa.accepts('Busca por C.I. con el índice ciego', () => get(`/enrollments?search=${s.good.ci}`), (d) => d.length === 1 && d[0].id === s.good.id);
  const pending = await qa.must(root, 'POST', '/enrollments', studentForm(s.courseA.id, 'Repetido'));
  const rude = (await prisma.student.findUniqueOrThrow({ where: { id: s.good.studentId } })).rudeCode;
  await qa.rejects('Dos estudiantes no comparten código RUDE', 409, () => patch(`/enrollments/${pending.id}`, { status: 'INSCRITO', rudeCode: rude }));
  await qa.accepts('Borra una inscripción en trámite', () => del(`/enrollments/${pending.id}`));

  // ── 13 ──
  qa.section('[13/21] Importación desde Excel');
  const sheet = (rows: object[]) => {
    const book = xlsx.utils.book_new();
    xlsx.utils.book_append_sheet(book, xlsx.utils.json_to_sheet(rows), 'Lista');
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(xlsx.write(book, { type: 'buffer', bookType: 'xlsx' }) as Buffer)]), 'lista.xlsx');
    form.append('status', 'REVISION_SIE');
    form.append('classroomId', s.courseB.id);
    return form;
  };
  const row = (Nombres: string, more: object = {}) => ({
    Nombres, Apellido_Paterno: 'Excel', CI_Estudiante: nextCi(), Fecha_Nacimiento: '2012-03-01', Genero: 'M', CI_Tutor: nextCi(), Nombres_Tutor: 'Tutor', Paterno_Tutor: 'Excel', ...more,
  });
  const excelCount = () => prisma.enrollment.count({ where: { student: { lastNamePaterno: { equals: 'Excel', mode: 'insensitive' } } } });
  const mixed = [row('Uno'), row('Dos'), row('Tres', { Fecha_Nacimiento: 'no es fecha' })];
  await qa.accepts('La vista previa revisa sin guardar nada', () => post(`/students/import-excel/${s.year.id}/preview`, sheet(mixed)), async () => (await excelCount()) === 0);
  await qa.accepts('Importa las filas buenas y deja fuera la mala', () => post(`/students/import-excel/${s.year.id}`, sheet(mixed)), async () => (await excelCount()) === 2);

  // ── 14 ──
  qa.section('[14/21] Inscripciones');
  for (let i = 0; i < 34; i++) await qa.must(root, 'POST', '/enrollments', studentForm(full.id, `Cupo ${i + 1}`));
  const race = await Promise.all([1, 2, 3, 4, 5].map((i) => post('/enrollments', studentForm(full.id, `Carrera ${i}`))));
  const accepted = race.filter((r) => r.status === 201).length;
  const seats = await prisma.enrollment.count({ where: { classroomId: full.id } });
  qa.check('Cinco inscripciones a la vez por el último cupo: entra una sola', accepted === 1 && seats === 35, `Respuestas ${race.map((r) => r.status).join(', ')}; quedaron ${seats} de 35`);
  await qa.rejects('Curso lleno: no admite al 36', 400, () => post('/enrollments', studentForm(full.id, 'Treinta y seis')), /cupos/);
  const leaver = await prisma.enrollment.findFirstOrThrow({ where: { classroomId: full.id } });
  await qa.rejects('Dar de baja exige el motivo', 400, () => patch(`/enrollments/${leaver.id}`, { status: 'RETIRADO' }), /motivo/);
  await qa.accepts('Dar de baja libera el cupo', () => patch(`/enrollments/${leaver.id}`, { status: 'RETIRADO', statusReason: 'Cambio de ciudad' }),
    async () => (await post('/enrollments', studentForm(full.id, 'Reemplazo'))).status === 201);

  // ── 15 ──
  qa.section('[15/21] Actualización de datos RUDE');
  await qa.must(root, 'PATCH', '/institutions/campaign-settings', { enableDigitalRudeUpdates: false });
  await qa.rejects('Con la campaña cerrada no se generan enlaces', 400, () => post(`/data-updates/generate-link/${s.good.id}`), /cerrada/);
  await qa.must(root, 'PATCH', '/institutions/campaign-settings', { enableDigitalRudeUpdates: true });
  const link = await qa.must(root, 'POST', `/data-updates/generate-link/${s.good.id}`);
  const token = /eyJ[\w-]+\.[\w-]+\.[\w-]+/.exec(JSON.stringify(link))?.[0];
  await qa.accepts('La familia envía un cambio, sin cuenta', () => post(`/data-updates/public/submit/${token}`, { nativeLanguage: 'Quechua' }, null));
  const request = await prisma.dataUpdateRequest.findFirstOrThrow({ where: { enrollmentId: s.good.id } });
  const language = async () => (await prisma.rudeRecord.findUniqueOrThrow({ where: { enrollmentId: s.good.id } })).nativeLanguage;
  qa.check('Nada cambia hasta que Dirección lo revisa', (await language()) !== 'Quechua' && request.status === 'PENDING', `Solicitud ${request.status}`);
  await qa.accepts('Al aprobar, el dato pasa a la ficha', () => post(`/data-updates/${request.id}/approve`), async () => (await language()) === 'Quechua');
  await qa.rejects('Un enlace alterado no sirve', 401, () => get(`/data-updates/public/verify/${token}x`, null), /inválido/);

  // ── 16 ──
  qa.section('[16/21] Carnets con QR');
  await qa.accepts('Emite el carnet', () => post(`/identity/generate/${s.good.studentId}`), (d) => d.isActive);
  await qa.must(null, 'POST', '/auth/register-student', { ci: s.good.ci, birthDate: '2012-05-10', password: qa.password });
  const account = await prisma.user.findFirstOrThrow({ where: { studentId: s.good.studentId } });
  const student = await qa.session(account.email);
  const card = await qa.must(student, 'GET', '/identity/my-card');
  const qr = new RegExp(`${s.good.studentId}:\\d+:[0-9a-f]+`).exec(JSON.stringify(card))?.[0] ?? '';
  const porter = await qa.account('PORTERO', 'portero@qa.test');
  const scan = (qrToken: string) => post('/departures/verify-scan', { qrToken }, porter);
  await qa.accepts('Portería reconoce el carnet', () => scan(qr));
  await qa.rejects('Un QR falsificado se rechaza', 400, () => scan(`${qr.slice(0, -1)}${qr.endsWith('0') ? '1' : '0'}`), /adulterada/);
  await qa.must(root, 'POST', `/identity/reissue/${s.good.studentId}`, { reason: 'PERDIDA' });
  await qa.rejects('El carnet perdido deja de servir al reponerlo', 403, () => scan(qr), /REEMPLAZADO/);

  // ── 17 ──
  qa.section('[17/21] Asistencia');
  const roll = (classroomId: string, enrollmentId: string, status: string, date = today()) => ({
    classroomId, classPeriodIds: [s.p1.id], date, records: [{ enrollmentId, status }],
  });
  await qa.accepts('El docente toma lista', () => post('/attendance/bulk', { ...roll(s.courseA.id, s.good.id, 'LATE'), teacherAssignmentId: s.mathA.id }, s.teacher),
    async () => (await prisma.attendanceRecord.findFirstOrThrow({ where: { enrollmentId: s.good.id } })).status === 'LATE');
  await qa.accepts('Tomarla de nuevo corrige, no duplica', () => post('/attendance/bulk', roll(s.courseA.id, s.good.id, 'PRESENT'), s.teacher),
    async () => (await prisma.attendanceRecord.count({ where: { enrollmentId: s.good.id } })) === 1);
  await qa.rejects('No se adelanta la lista de otro día', 400, () => post('/attendance/bulk', roll(s.courseA.id, s.good.id, 'PRESENT', `${YEAR + 1}-02-01`), s.teacher), /futura/);
  await qa.rejects('No admite a un estudiante de otro curso', 400, () => post('/attendance/bulk', roll(s.courseA.id, s.other.id, 'PRESENT'), s.teacher), /no pertenecen/);
  await qa.rejects('Un docente no toma lista en un curso ajeno', 403, () => post('/attendance/bulk', roll(s.courseA.id, s.good.id, 'PRESENT'), s.otherTeacher));

  // ── 18 ──
  qa.section('[18/21] Calificaciones');
  const save = (body: object, who = s.teacher) => put('/grades', body, who);
  await qa.accepts('Suma Ser 10 + Saber 45 + Hacer 40 + Autoevaluación 5 = 100', () => save(grade(s, s.good.id, 0, { scoreSer: 10, scoreSaber: 45, scoreHacer: 40, scoreAuto: 5 })), (d) => d.finalScore === 100);
  await qa.rejects('No admite más del máximo de una dimensión', 400, () => save(grade(s, s.good.id, 0, { scoreSaber: 46 })), /45/);
  await qa.accepts('El reforzamiento lleva la nota a 51 como máximo', () => save(grade(s, s.weak.id, 0, { scoreSer: 5, scoreSaber: 20, scoreHacer: 10, scoreAuto: 5, recoveryScore: 90 })), (d) => d.totalScore === 40 && d.finalScore === 51);
  await qa.rejects('Un docente no califica la materia de otro', 403, () => save(grade(s, s.good.id, 0, { scoreSer: 1 }), s.otherTeacher));
  await qa.accepts('Super Admin puede rectificar cualquier curso', () => save(grade(s, s.good.id, 0, { scoreSer: 9 }), root), (d) => d.finalScore === 99);
  const audits = await prisma.gradeAudit.count({ where: { grade: { enrollmentId: s.good.id } } });
  qa.check('Cada cambio de nota guarda el antes y el después', audits === 2, `${audits} registros`);
  await qa.must(root, 'PATCH', `/trimesters/${s.terms[1].id}`, { isOpen: true });
  await qa.rejects('Trimestre cerrado: no se cambian notas', 403, () => save(grade(s, s.good.id, 0, { scoreSer: 1 })), /cerrado/);

  // ── 19 ──
  qa.section('[19/21] Disciplina y citaciones');
  const record = { studentId: s.weak.studentId, academicYearId: s.year.id, faultType: 'GRAVE', title: 'Caso de prueba', description: 'Descripción del caso de prueba' };
  await qa.accepts('Registra una falta', () => post('/discipline/records', record));
  await qa.rejects('Un docente no reporta a estudiantes que no son suyos', 403, () => post('/discipline/records', record, s.otherTeacher), /tus cursos|dictas/);
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString();
  const citation = await qa.accepts('Cita a la familia', () => post('/discipline/citations', {
    studentId: s.good.studentId, reason: 'DISCIPLINARY', title: 'Citación de prueba', description: 'Conversación sobre el caso', scheduledDate: tomorrow,
  }));
  const citationId = citation?.id ?? (await prisma.parentCitation.findFirst())?.id;
  await qa.accepts('Cierra la citación con su acta', () => patch(`/discipline/citations/${citationId}/resolve`, { attendanceMinutes: 'La familia asistió y firmó el compromiso.', status: 'ATTENDED' }),
    async () => (await prisma.parentCitation.findUniqueOrThrow({ where: { id: citationId } })).status === 'ATTENDED');

  // ── 20 ──
  qa.section('[20/21] Reportes');
  for (const [term, id, saber] of [[1, s.good.id, 40], [1, s.weak.id, 10]] as const) await qa.must(s.teacher, 'PUT', '/grades', grade(s, id, term, { scoreSer: 10, scoreSaber: saber, scoreHacer: 10, scoreAuto: 5 }));
  await qa.accepts('Datos de la libreta de un estudiante', () => get(`/reports/bulletin/${s.good.id}`), (d) => JSON.stringify(d).includes('Matemática'));
  await qa.accepts('Planilla de notas en PDF', () => post('/reports/grade-sheet', { type: 'TRIMESTER', classroomId: s.courseA.id, trimesterId: s.terms[0].id }), (d) => Buffer.isBuffer(d) && d.subarray(0, 4).toString() === '%PDF');
  await qa.rejects('Un docente no saca libretas', 403, () => get(`/reports/bulletin/${s.good.id}`, s.teacher));

  // ── 21 ──
  qa.section('[21/21] Cierre de gestión');
  const closing = { academicYearId: s.year.id, classroomId: s.courseA.id };
  const dictamen = () => post('/annual-closure/promotion-dictamen', closing);
  await qa.must(root, 'POST', '/annual-closure/calculate-averages', closing);
  await qa.rejects('Sin las notas de los tres trimestres no hay dictamen', 409, dictamen, /sin promedio/);
  await qa.rejects('No cierra la gestión con un trimestre abierto', 409, () => patch(`/academic-years/${s.year.id}`, { status: 'CLOSED' }), /siguen abiertos/);
  await qa.must(root, 'PATCH', `/trimesters/${s.terms[2].id}`, { isOpen: true });
  for (const [id, saber] of [[s.good.id, 40], [s.weak.id, 10]] as const) await qa.must(s.teacher, 'PUT', '/grades', grade(s, id, 2, { scoreSer: 10, scoreSaber: saber, scoreHacer: 10, scoreAuto: 5 }));
  await qa.accepts('Calcula el promedio anual de los tres trimestres', () => post('/annual-closure/calculate-averages', closing),
    async () => (await prisma.annualSubjectSummary.findFirstOrThrow({ where: { enrollmentId: s.good.id } })).annualAverage === Math.round((99 + 65 + 65) / 3));
  await qa.accepts('Dictamen: con 51 o más promueve, con menos retiene (Secundaria)', dictamen, async () => {
    const status = async (id: string) => (await prisma.enrollment.findUniqueOrThrow({ where: { id } })).promotionStatus;
    return (await status(s.good.id)) === 'PROMOVIDO' && (await status(s.weak.id)) === 'RETENIDO';
  });
  await qa.must(root, 'PATCH', `/trimesters/${s.terms[2].id}`, { isOpen: false });
  await qa.accepts('Con todo cerrado, cierra la gestión', () => patch(`/academic-years/${s.year.id}`, { status: 'CLOSED' }), async () => (await prisma.academicYear.findUniqueOrThrow({ where: { id: s.year.id } })).status === 'CLOSED');
  await qa.rejects('Gestión cerrada: no admite inscripciones', 400, () => post('/enrollments', studentForm(s.courseB.id, 'Tarde')), /cerrada/);
  await qa.rejects('Gestión cerrada: no se cambian notas', 403, () => save(grade(s, s.good.id, 2, { scoreSer: 1 })), /cerrado/);

  // Al final, porque apaga el Redis de la prueba.
  await qa.stopRedis();
  await qa.accepts('Si Redis se cae, el sistema sigue: se ingresa y se consulta', async () => {
    const director2 = await qa.session('direccion@qa.test');
    return get('/enrollments', director2);
  }, async () => (await get('/health', null)).data.status === 'DEGRADED');
});

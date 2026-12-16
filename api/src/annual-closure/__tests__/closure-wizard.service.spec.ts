import { ClosureWizardService } from '../closure-wizard.service';

const d = (s: string) => new Date(`${s}T00:00:00.000Z`);

const trimesters = [
  { id: 't1', name: 'PRIMER_TRIMESTRE', order: 1, isOpen: false, startDate: d('2026-02-02'), endDate: d('2026-05-08') },
  { id: 't2', name: 'SEGUNDO_TRIMESTRE', order: 2, isOpen: false, startDate: d('2026-05-11'), endDate: d('2026-08-31') },
  { id: 't3', name: 'TERCER_TRIMESTRE', order: 3, isOpen: true, startDate: d('2026-09-01'), endDate: d('2026-12-02') },
];

function build(
  overrides: {
    grades?: any[];
    enrollments?: any[];
    enableDecemberExam?: boolean;
    summaries?: any[];
    gradesChangedAt?: Date;
    averagesAt?: Date;
    promotionDate?: Date;
    closed?: boolean;
    nextYear?: any;
    rollover?: any;
  } = {},
) {
  const enrollments = overrides.enrollments ?? [
    { id: 'e1', classroomId: 'c1', date: d('2026-02-02') },
    { id: 'e2', classroomId: 'c1', date: d('2026-06-15') }, // llegó en el 2.º trimestre
  ];
  // e1 completo en T1 y T2; e2 solo T2. T3: un borrador de e1.
  const grades = overrides.grades ?? [
    { enrollmentId: 'e1', teacherAssignmentId: 'a1', trimesterId: 't1', status: 'LOCKED', finalScore: 70 },
    { enrollmentId: 'e1', teacherAssignmentId: 'a1', trimesterId: 't2', status: 'PUBLISHED', finalScore: 60 },
    { enrollmentId: 'e2', teacherAssignmentId: 'a1', trimesterId: 't2', status: 'PUBLISHED', finalScore: 55 },
    { enrollmentId: 'e1', teacherAssignmentId: 'a1', trimesterId: 't3', status: 'DRAFT', finalScore: 80 },
  ];
  const year26 = {
    id: 'y26', year: 2026, status: 'ACTIVE', startDate: d('2026-02-02'), endDate: d('2026-12-11'), continuityConfirmedAt: null,
    trimesters: overrides.closed ? trimesters.map((t) => ({ ...t, isOpen: false })) : trimesters,
  };
  const prisma: any = {
    academicYear: {
      findFirst: jest.fn().mockResolvedValue(year26),
      findUnique: jest.fn().mockImplementation(({ where }: any) =>
        Promise.resolve(where.id === 'y26' ? year26 : where.year === 2027 ? (overrides.nextYear ?? null) : null),
      ),
    },
    classroom: { count: jest.fn().mockResolvedValue(0) },
    teacherAssignment: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: 'a1', classroomId: 'c1', teacherId: 'doc1',
          teacher: { fullName: 'Ana Docente' }, subject: { name: 'Matemática' },
          classroom: { grade: 'PRIMERO', section: 'A', level: 'PRIMARIA' },
        },
      ]),
    },
    enrollment: {
      findMany: jest.fn().mockImplementation(({ where }: any) => {
        if (where.status?.in?.includes('REVISION_SIE')) return Promise.resolve([]);
        if (where.promotionStatus === 'RETENIDO') return Promise.resolve([]);
        if (where.status === 'INSCRITO')
          return Promise.resolve(
            enrollments.map((e) => ({
              id: e.id,
              promotionStatus: overrides.promotionDate ? 'PROMOVIDO' : 'PENDING',
              promotionDate: overrides.promotionDate ?? null,
              classroom: { _count: { subjectAssignments: 1 } },
            })),
          );
        return Promise.resolve(enrollments);
      }),
      count: jest.fn().mockResolvedValue(overrides.promotionDate ? 0 : 2),
    },
    grade: {
      findMany: jest.fn().mockResolvedValue(grades),
      aggregate: jest.fn().mockResolvedValue({ _max: { lastModifiedAt: overrides.gradesChangedAt ?? null } }),
    },
    gradeChangeRequest: { count: jest.fn().mockResolvedValue(0) },
    gradeExtensionRequest: { count: jest.fn().mockResolvedValue(1) },
    dataUpdateRequest: { count: jest.fn().mockResolvedValue(0) },
    annualSubjectSummary: {
      findMany: jest.fn().mockResolvedValue(overrides.summaries ?? []),
      aggregate: jest.fn().mockResolvedValue({ _max: { updatedAt: overrides.averagesAt ?? null } }),
    },
    notification: { findMany: jest.fn().mockResolvedValue([]) },
  };
  const notifications: any = { createNotification: jest.fn().mockResolvedValue({}) };
  const config: any = { get: jest.fn().mockResolvedValue({ id: 'i1', enableDecemberExam: overrides.enableDecemberExam ?? false }) };
  const rollover: any = {
    summary: jest.fn().mockResolvedValue(
      overrides.rollover ?? { total: 2, leaves: 0, moved: 0, eligible: 2, missingCourses: 0, emptyCourses: 0 },
    ),
  };
  const academicYears: any = { update: jest.fn().mockResolvedValue({}) };
  return { service: new ClosureWizardService(prisma, notifications, config, rollover, academicYears), notifications, academicYears };
}

describe('ClosureWizardService', () => {
  it('cuenta los borradores y las notas faltantes por trimestre', async () => {
    const { service } = build();
    const s = await service.getStatus();
    const [t1, t2, t3] = s.grades.trimesters;
    expect([t1.complete, t1.missing]).toEqual([1, 1]);
    expect([t2.complete, t2.missing]).toEqual([2, 0]);
    expect([t3.complete, t3.missing, t3.drafts]).toEqual([0, 2, 1]);
  });

  it('el paso de notas no queda listo si un curso con estudiantes no tiene materias', async () => {
    const all = (e: string) =>
      ['t1', 't2', 't3'].map((t) => ({ enrollmentId: e, teacherAssignmentId: 'a1', trimesterId: t, status: 'PUBLISHED', finalScore: 70 }));
    const { service } = build({
      closed: true,
      enrollments: [
        { id: 'e1', classroomId: 'c1', date: d('2026-02-02') },
        { id: 'e9', classroomId: 'c9', date: d('2026-02-02'), classroom: { grade: 'SEGUNDO', section: 'A', level: 'SECUNDARIA' } },
      ],
      grades: all('e1'),
    });
    const s = await service.getStatus();
    const step = s.steps.find((x) => x.id === 'grades')!;
    expect(s.grades.trimesters.every((t) => t.missing === 0)).toBe(true);
    expect(step.status).toBe('todo');
    expect(step.summary).toMatch(/1 curso\(s\) con estudiantes no tienen materias asignadas: 2\.º A Secundaria/);
  });

  it('marca la inscripción tardía y el trimestre cerrado en el detalle del docente', async () => {
    const { service } = build();
    const s = await service.getStatus();
    const t1Item = s.grades.teachers[0].items.find((i) => i.trimesterId === 't1')!;
    expect(t1Item).toMatchObject({ missing: 1, lateEnrollments: 1, trimesterClosed: true });
    const t3Item = s.grades.teachers[0].items.find((i) => i.trimesterId === 't3')!;
    expect(t3Item).toMatchObject({ missing: 2, drafts: 1, trimesterClosed: false });
  });

  it('bloquea el cierre del trimestre y el dictamen mientras faltan notas', async () => {
    const { service } = build();
    const steps = Object.fromEntries((await service.getStatus()).steps.map((x) => [x.id, x]));
    expect(steps.grades.status).toBe('todo');
    expect(steps.requests.status).toBe('todo'); // una prórroga sin responder
    expect(steps['close-trimester'].status).toBe('blocked');
    expect(steps.averages.status).toBe('blocked');
    expect(steps.dictamen.status).toBe('blocked');
    expect(steps.december.status).toBe('off');
    expect(steps['next-year'].status).toBe('todo');
  });

  it('el examen de diciembre aparece solo si se activa en los ajustes', async () => {
    const { service } = build({ enableDecemberExam: true });
    const steps = Object.fromEntries((await service.getStatus()).steps.map((x) => [x.id, x]));
    expect(steps.december.status).toBe('done');
  });

  it('el examen de diciembre no cuenta materias de Primaria (pasan con refuerzo)', async () => {
    const pending = (level: string) => ({
      annualAverage: 40, isApproved: false, needsDecemberExam: true, decemberExamScore: null,
      enrollment: { classroom: { level } },
    });
    const { service } = build({ enableDecemberExam: true, summaries: [pending('PRIMARIA'), pending('SECUNDARIA')] });
    const steps = Object.fromEntries((await service.getStatus()).steps.map((x) => [x.id, x]));
    expect(steps.december.status).toBe('todo');
    expect(steps.december.summary).toBe('1 examen(es) sin nota.');
  });

  it('avisa a cada docente con el detalle de lo que le falta', async () => {
    const { service, notifications } = build();
    const r = await service.remindTeachers(undefined);
    expect(r.notified).toBe(1);
    const [userId, dto] = notifications.createNotification.mock.calls[0];
    expect(userId).toBe('doc1');
    expect(dto.message).toContain('Matemática 1.º A Primaria (3.er trimestre): 2');
    expect(dto.metadata.kind).toBe('closure-grade-reminder');
  });

  it('no avisa si nadie debe notas', async () => {
    const { service } = build({
      grades: ['t1', 't2', 't3'].flatMap((t) =>
        ['e1', 'e2'].map((e) => ({ enrollmentId: e, teacherAssignmentId: 'a1', trimesterId: t, status: 'PUBLISHED', finalScore: 70 })),
      ),
    });
    await expect(service.remindTeachers(undefined)).rejects.toThrow('No hay docentes');
  });

  it('pide recalcular y volver a dictaminar si una nota cambió después', async () => {
    const summaries = [
      { annualAverage: 70, isApproved: true, needsDecemberExam: false, decemberExamScore: null },
      { annualAverage: 65, isApproved: true, needsDecemberExam: false, decemberExamScore: null },
    ];
    const base = { closed: true, summaries, averagesAt: d('2026-12-05'), promotionDate: d('2026-12-06') };
    let steps = Object.fromEntries(
      (await build({ ...base, gradesChangedAt: d('2026-12-03') }).service.getStatus()).steps.map((x) => [x.id, x]),
    );
    expect(steps.averages.status).toBe('done');
    expect(steps.dictamen.status).toBe('done');
    expect(steps.dictamen.summary).toContain('2 promovidos');

    steps = Object.fromEntries(
      (await build({ ...base, gradesChangedAt: d('2026-12-08') }).service.getStatus()).steps.map((x) => [x.id, x]),
    );
    expect(steps.averages.status).toBe('todo');
    expect(steps.averages.summary).toContain('vuelve a calcular');
    expect(steps.dictamen.status).toBe('todo');
  });

  it('activa la gestión siguiente solo con todos los pasos listos', async () => {
    const summaries = [
      { annualAverage: 70, isApproved: true, needsDecemberExam: false, decemberExamScore: null },
      { annualAverage: 65, isApproved: true, needsDecemberExam: false, decemberExamScore: null },
    ];
    const grades = ['t1', 't2', 't3'].flatMap((t) =>
      ['e1', 'e2'].map((e) => ({ enrollmentId: e, teacherAssignmentId: 'a1', trimesterId: t, status: 'LOCKED', finalScore: 70 })),
    );
    const base = {
      closed: true, grades, summaries, averagesAt: d('2026-12-05'), promotionDate: d('2026-12-06'),
      nextYear: { id: 'y27', year: 2027, status: 'PLANNING', startDate: d('2027-02-01'), endDate: d('2027-12-10'), _count: { classrooms: 12 } },
    };
    // Falta una prórroga por responder: bloqueado.
    const blocked = build(base);
    await expect(blocked.service.activateNextYear()).rejects.toThrow('Solicitudes');
    expect(blocked.academicYears.update).not.toHaveBeenCalled();
  });
});

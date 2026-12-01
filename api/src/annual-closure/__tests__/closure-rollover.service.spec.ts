import { ClosureRolloverService, nextGrade, proposeSections } from '../closure-rollover.service';

const Y26 = { id: 'y26', year: 2026, status: 'ACTIVE', continuityConfirmedAt: new Date('2026-12-05') };
const Y27 = { id: 'y27', year: 2027, status: 'PLANNING', continuityConfirmedAt: null };

const st = (n: string) => ({ names: n, lastNamePaterno: null, lastNameMaterno: null });
const cls = (level: string, grade: string, section = 'A') => ({
  id: `${level}-${grade}-${section}`,
  level,
  grade,
  section,
  shift: 'MANANA',
});
let seq = 0;
const enr = (classroom: any, promotionStatus: string, extra: any = {}) => ({
  id: `e${++seq}`,
  studentId: `s${seq}`,
  promotionStatus,
  continuity: 'CONTINUES',
  continuityReason: null,
  student: st(`Est ${seq}`),
  classroom,
  nextEnrollment: null,
  ...extra,
});

function build(rows: any[], nextClassrooms: any[] = []) {
  const prisma: any = {
    academicYear: {
      findFirst: jest.fn().mockResolvedValue(Y26),
      findUnique: jest.fn().mockImplementation(({ where }: any) => Promise.resolve(where.year === 2027 ? Y27 : Y26)),
    },
    enrollment: {
      findMany: jest.fn().mockImplementation(({ where }: any) => Promise.resolve(where.academicYearId === 'y26' ? rows : [])),
      create: jest.fn().mockImplementation(({ data }: any) => Promise.resolve({ id: `new-${data.sourceEnrollmentId}` })),
      update: jest.fn().mockResolvedValue({}),
    },
    classroom: {
      findMany: jest
        .fn()
        .mockResolvedValue(nextClassrooms.map((c) => ({ capacity: 30, enrollments: [], _count: { enrollments: 0 }, ...c }))),
      createMany: jest.fn().mockImplementation(({ data }: any) => Promise.resolve({ count: data.length })),
    },
    rudeRecord: { findMany: jest.fn().mockResolvedValue([]), create: jest.fn() },
  };
  prisma.$transaction = jest.fn().mockImplementation((fn: any) => (typeof fn === 'function' ? fn(prisma) : Promise.all(fn)));
  return { service: new ClosureRolloverService(prisma), prisma };
}

describe('ClosureRolloverService', () => {
  it('progresión: 6.º Primaria pasa a 1.º Secundaria y 6.º Secundaria egresa', () => {
    expect(nextGrade('PRIMARIA' as any, 'SEXTO' as any)).toEqual({ level: 'SECUNDARIA', grade: 'PRIMERO' });
    expect(nextGrade('SECUNDARIA' as any, 'QUINTO' as any)).toEqual({ level: 'SECUNDARIA', grade: 'SEXTO' });
    expect(nextGrade('SECUNDARIA' as any, 'SEXTO' as any)).toBeNull();
  });

  it('con la gestión cerrada no deja repetir continuidad, cursos ni paso de curso', async () => {
    const { service, prisma } = build([]);
    prisma.academicYear.findUnique.mockImplementation(({ where }: any) =>
      Promise.resolve(where.year === 2027 ? { ...Y27, status: 'ACTIVE' } : { ...Y26, status: 'CLOSED' }),
    );
    await expect(service.confirmContinuity('y26')).rejects.toThrow(/2026 ya está cerrada/);
    await expect(
      service.setContinuity('y26', [{ enrollmentId: 'e1', continuity: 'CONTINUES' as any }]),
    ).rejects.toThrow(/2026 ya está cerrada/);
    await expect(
      service.applyProjection('y26', [{ level: 'PRIMARIA' as any, grade: 'PRIMERO' as any, shift: 'MANANA' as any, sections: 1 }]),
    ).rejects.toThrow(/2026 ya está cerrada/);
    await expect(service.executeRollover('y26')).rejects.toThrow(/2026 ya está cerrada/);
    expect(prisma.academicYear.update).toBeUndefined();
  });

  it('paralelos: no pasa el cupo y no abre uno con menos de 21', () => {
    expect(proposeSections(0, 30)).toBe(1);
    expect(proposeSections(30, 30)).toBe(1);
    expect(proposeSections(38, 35)).toBe(1); // 2 de 19 no llegan a 21
    expect(proposeSections(50, 35)).toBe(2);
    expect(proposeSections(200, 30)).toBe(3);
  });

  it('proyecta promovidos, retenidos, quien se va y el curso que queda vacío', async () => {
    const p1 = cls('PRIMARIA', 'PRIMERO');
    const s1a = cls('SECUNDARIA', 'PRIMERO', 'A');
    const s1b = cls('SECUNDARIA', 'PRIMERO', 'B');
    const rows = [
      enr(p1, 'PROMOVIDO'),
      enr(p1, 'RETENIDO'),
      enr(p1, 'PROMOVIDO', { continuity: 'LEAVES', continuityReason: 'Se muda' }),
      ...Array.from({ length: 19 }, () => enr(s1a, 'PROMOVIDO')),
      ...Array.from({ length: 19 }, () => enr(s1b, 'PROMOVIDO')),
    ];
    const { service } = build(rows);
    const pr = await service.getProjection();
    const by = Object.fromEntries(pr.courses.map((c) => [`${c.level}-${c.grade}`, c]));
    expect(by['PRIMARIA-PRIMERO']).toMatchObject({ promoted: 0, retained: 1, total: 1 });
    expect(by['PRIMARIA-SEGUNDO']).toMatchObject({ promoted: 1, total: 1 });
    expect(by['PRIMARIA-TERCERO'].empty).toBe(true);
    expect(by['SECUNDARIA-SEGUNDO']).toMatchObject({ total: 38, proposedSections: 1 });
    expect(by['SECUNDARIA-SEGUNDO'].warnings[0]).toContain('pasan el tope de 35');
    expect(pr.leaving).toBe(1);
  });

  it('avisa cuando un paralelo pasa el tope y dividirlo deja menos de 21', async () => {
    const p2 = cls('PRIMARIA', 'SEGUNDO');
    const { service } = build(Array.from({ length: 35 }, () => enr(p2, 'PROMOVIDO')));
    const c = (await service.getProjection()).courses.find((x) => x.grade === 'TERCERO' && x.level === 'PRIMARIA')!;
    expect(c).toMatchObject({ total: 35, proposedSections: 1 });
    expect(c.warnings[0]).toContain('pasan el tope de 30');
  });

  it('paso de curso: mismo paralelo si existe; si no, al de menos estudiantes', async () => {
    const s1a = cls('SECUNDARIA', 'PRIMERO', 'A');
    const s1b = cls('SECUNDARIA', 'PRIMERO', 'B');
    const rows = [enr(s1a, 'PROMOVIDO'), enr(s1b, 'PROMOVIDO'), enr(s1b, 'PROMOVIDO'), enr(s1a, 'RETENIDO')];
    const next = [
      { id: 'n2A', level: 'SECUNDARIA', grade: 'SEGUNDO', section: 'A', shift: 'MANANA' },
      { id: 'n1A', level: 'SECUNDARIA', grade: 'PRIMERO', section: 'A', shift: 'MANANA' },
    ];
    const { service } = build(rows, next);
    const p = await service.previewRollover();
    expect(p.moves.filter((m) => m.toClassroomId === 'n2A')).toHaveLength(3);
    expect(p.moves.find((m) => m.outcome === 'RETENIDO')!.toClassroomId).toBe('n1A');
    expect(p.unassigned).toHaveLength(0);
  });

  it('con un paralelo nuevo reparte parejo en lugar de llenar el A', async () => {
    const p2 = cls('PRIMARIA', 'SEGUNDO');
    const rows = Array.from({ length: 34 }, () => enr(p2, 'PROMOVIDO'));
    const next = ['A', 'B'].map((x) => ({ id: `n3${x}`, level: 'PRIMARIA', grade: 'TERCERO', section: x, shift: 'MANANA' }));
    const p = await build(rows, next).service.previewRollover();
    expect(p.destinations.map((d) => d.incoming)).toEqual([17, 17]);
  });

  it('avisa cuando falta el curso de destino y no ejecuta', async () => {
    const rows = [enr(cls('SECUNDARIA', 'QUINTO'), 'PROMOVIDO')];
    const { service } = build(rows, [{ id: 'x', level: 'PRIMARIA', grade: 'PRIMERO', section: 'A', shift: 'MANANA' }]);
    const p = await service.previewRollover();
    expect(p.unassigned[0].reason).toContain('6.º Secundaria');
    await expect(service.executeRollover()).rejects.toThrow('no tienen curso de destino');
  });

  it('ejecuta: crea la inscripción enlazada y marca el curso de destino', async () => {
    const rows = [enr(cls('PRIMARIA', 'SEXTO'), 'PROMOVIDO')];
    const { service, prisma } = build(rows, [
      { id: 'sec1', level: 'SECUNDARIA', grade: 'PRIMERO', section: 'A', shift: 'MANANA' },
    ]);
    const r = await service.executeRollover();
    expect(r.moved).toBe(1);
    expect(prisma.enrollment.create.mock.calls[0][0].data).toMatchObject({
      classroomId: 'sec1',
      academicYearId: 'y27',
      enrollmentType: 'ANTIGUO',
      status: 'INSCRITO',
      sourceEnrollmentId: rows[0].id,
    });
    expect(prisma.enrollment.update).toHaveBeenCalledWith({ where: { id: rows[0].id }, data: { promotedClassroomId: 'sec1' } });
  });

  it('crea solo los paralelos que faltan', async () => {
    const { service, prisma } = build([], [{ id: 'n', level: 'PRIMARIA', grade: 'SEGUNDO', section: 'A', shift: 'MANANA' }]);
    const r = await service.applyProjection(undefined, [
      { level: 'PRIMARIA', grade: 'SEGUNDO', shift: 'MANANA', sections: 2 } as any,
    ]);
    expect(r.created).toBe(1);
    expect(prisma.classroom.createMany.mock.calls[0][0].data[0]).toMatchObject({ section: 'B', capacity: 30 });
  });

  it('exige motivo a quien no continúa', async () => {
    const { service } = build([]);
    await expect(
      service.setContinuity(undefined, [{ enrollmentId: 'e1', continuity: 'LEAVES' as any, reason: ' ' }]),
    ).rejects.toThrow('motivo');
  });
});

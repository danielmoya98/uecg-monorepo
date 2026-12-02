import { BadRequestException, ForbiddenException } from '@nestjs/common';
import {
  ContinuousAssessmentService,
  dimensionScore,
  trimesterTotals,
} from '../continuous-assessment.service';

const SABER = 'SABER' as const;

describe('dimensionScore (cálculo del cuaderno)', () => {
  const item = (scores: any[], maxScore = 100) => ({ dimension: SABER, maxScore, scores });

  it('entregó cuenta su nota, no entregó cuenta 0 y exento/pendiente no entran', () => {
    const items = [
      item([{ enrollmentId: 'e1', score: 80, status: 'DELIVERED' }]),
      item([{ enrollmentId: 'e1', score: 0, status: 'NOT_DELIVERED' }]),
      item([{ enrollmentId: 'e1', score: 0, status: 'EXEMPT' }]),
      item([]), // pendiente
    ];
    // (80% + 0%) / 2 = 40% de 45 = 18
    expect(dimensionScore(items, 'e1', SABER)).toBe(18);
  });

  it('normaliza al máximo de cada actividad', () => {
    const items = [item([{ enrollmentId: 'e1', score: 15, status: 'DELIVERED' }], 20)];
    // 75% de 45 = 33.75 → 34
    expect(dimensionScore(items, 'e1', SABER)).toBe(34);
  });

  it('sin actividades evaluadas devuelve null', () => {
    expect(dimensionScore([item([{ enrollmentId: 'e1', score: 0, status: 'EXEMPT' }])], 'e1', SABER)).toBeNull();
    expect(dimensionScore([], 'e1', SABER)).toBeNull();
  });
});

describe('trimesterTotals', () => {
  it('aplica la misma regla de reforzamiento que la planilla', () => {
    expect(trimesterTotals([10, 40, 35, 5], 60)).toEqual({ totalScore: 90, finalScore: 90, recoveryScore: null });
    expect(trimesterTotals([5, 20, 15, 2], 70)).toEqual({ totalScore: 42, finalScore: 51, recoveryScore: 70 });
    expect(trimesterTotals([5, 20, 15, 2], null)).toEqual({ totalScore: 42, finalScore: 42, recoveryScore: null });
    expect(trimesterTotals([null, null, null, null], null).finalScore).toBeNull();
  });
});

describe('ContinuousAssessmentService', () => {
  const teacher = { userId: 'doc-1', permissions: ['update:own:Grade'] } as any;
  let prisma: any;
  let extensions: any;
  let events: any;
  let service: ContinuousAssessmentService;

  const assignment = {
    id: 'a1',
    teacherId: 'doc-1',
    classroomId: 'c1',
    subject: { name: 'Matemática' },
    classroom: { enrollments: [] as Array<{ id: string }> },
  };

  beforeEach(() => {
    prisma = {
      teacherAssignment: { findUnique: jest.fn().mockResolvedValue(assignment) },
      trimester: {
        findUnique: jest.fn().mockResolvedValue({ isOpen: true, academicYear: { gradingMode: 'PEDAGOGICAL_NOTEBOOK' } }),
      },
      continuousAssessmentItem: { create: jest.fn(), findUnique: jest.fn(), findMany: jest.fn().mockResolvedValue([]) },
      continuousAssessmentScore: { findUnique: jest.fn(), upsert: jest.fn(), deleteMany: jest.fn() },
      grade: { findMany: jest.fn().mockResolvedValue([]), upsert: jest.fn() },
      teacherSubstitution: { findFirst: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn(async (fn: any) => fn(prisma)),
    };
    extensions = { findActiveExtension: jest.fn().mockResolvedValue(null) };
    events = { emit: jest.fn() };
    service = new ContinuousAssessmentService(prisma, extensions, events);
  });

  const dto = {
    teacherAssignmentId: 'a1',
    trimesterId: 't1',
    dimension: SABER,
    title: 'Práctica 1',
    activityDate: '2027-03-01',
    dueDate: '2027-03-04',
  };

  it('crea la actividad y avisa a los estudiantes', async () => {
    prisma.continuousAssessmentItem.create.mockResolvedValue({ id: 'i1', title: 'Práctica 1', dueDate: new Date('2027-03-04') });
    await service.createItem(dto as any, teacher);
    expect(events.emit).toHaveBeenCalledWith(
      'grades.continuous.activity.created',
      expect.objectContaining({ itemId: 'i1', classroomId: 'c1', subjectName: 'Matemática' }),
    );
  });

  it('una valoración (ASSESSMENT) no notifica', async () => {
    prisma.continuousAssessmentItem.create.mockResolvedValue({ id: 'i2' });
    await service.createItem({ ...dto, kind: 'ASSESSMENT' } as any, teacher);
    expect(events.emit).not.toHaveBeenCalled();
  });

  it('rechaza escribir si la gestión usa planilla directa', async () => {
    prisma.trimester.findUnique.mockResolvedValue({ isOpen: true, academicYear: { gradingMode: 'DIRECT_SHEET' } });
    await expect(service.createItem(dto as any, teacher)).rejects.toThrow(BadRequestException);
  });

  it('rechaza escribir con el trimestre cerrado y sin prórroga', async () => {
    prisma.trimester.findUnique.mockResolvedValue({ isOpen: false, academicYear: { gradingMode: 'PEDAGOGICAL_NOTEBOOK' } });
    await expect(service.createItem(dto as any, teacher)).rejects.toThrow(ForbiddenException);
  });

  describe('saveScores', () => {
    const item = {
      id: 'i1',
      kind: 'ACTIVITY',
      maxScore: 20,
      trimesterId: 't1',
      teacherAssignmentId: 'a1',
      title: 'Práctica 1',
      teacherAssignment: assignment,
    };

    beforeEach(() => {
      prisma.continuousAssessmentItem.findUnique.mockResolvedValue(item);
      prisma.continuousAssessmentScore.upsert.mockImplementation(async ({ create }: any) => create);
    });

    it('guarda estados, limita la nota y avisa al tutor solo del primer "no entregó"', async () => {
      prisma.continuousAssessmentScore.findUnique
        .mockResolvedValueOnce(null) // e1 entregó
        .mockResolvedValueOnce(null) // e2 no entregó (nuevo)
        .mockResolvedValueOnce({ guardianNotifiedAt: new Date() }); // e3 ya avisado

      await service.saveScores(
        'i1',
        {
          scores: [
            { enrollmentId: 'e1', status: 'DELIVERED', score: 99 },
            { enrollmentId: 'e2', status: 'NOT_DELIVERED' },
            { enrollmentId: 'e3', status: 'NOT_DELIVERED' },
            { enrollmentId: 'e4', status: 'PENDING' },
          ],
        } as any,
        teacher,
      );

      const creates = prisma.continuousAssessmentScore.upsert.mock.calls.map((c: any) => c[0].create);
      expect(creates[0]).toMatchObject({ enrollmentId: 'e1', score: 20, status: 'DELIVERED' });
      expect(creates[1]).toMatchObject({ enrollmentId: 'e2', score: 0, status: 'NOT_DELIVERED' });
      expect(prisma.continuousAssessmentScore.deleteMany).toHaveBeenCalledWith({
        where: { itemId: 'i1', enrollmentId: 'e4' },
      });
      expect(events.emit).toHaveBeenCalledWith(
        'grades.continuous.not-delivered',
        expect.objectContaining({ enrollmentIds: ['e2'] }),
      );
    });

    it('exige nota cuando el estudiante entregó', async () => {
      prisma.continuousAssessmentScore.findUnique.mockResolvedValue(null);
      await expect(
        service.saveScores('i1', { scores: [{ enrollmentId: 'e1', status: 'DELIVERED' }] } as any, teacher),
      ).rejects.toThrow(BadRequestException);
    });
  });

  it('recalcula la planilla conservando el reforzamiento y sin tocar notas LOCKED', async () => {
    prisma.teacherAssignment.findUnique.mockResolvedValue({
      ...assignment,
      classroom: { enrollments: [{ id: 'e1' }, { id: 'e2' }] },
    });
    prisma.continuousAssessmentItem.findMany.mockResolvedValue([
      { dimension: 'SABER', maxScore: 100, scores: [{ enrollmentId: 'e1', score: 40, status: 'DELIVERED' }, { enrollmentId: 'e2', score: 100, status: 'DELIVERED' }] },
    ]);
    prisma.grade.findMany.mockResolvedValue([
      { enrollmentId: 'e1', status: 'DRAFT', recoveryScore: 60, scoreSer: null, scoreSaber: null, scoreHacer: null, scoreAuto: null, finalScore: null },
      { enrollmentId: 'e2', status: 'LOCKED' },
    ]);

    const { count } = await service.recalculateTrimesterGrades('a1', 't1', 'doc-1');

    expect(count).toBe(1);
    const call = prisma.grade.upsert.mock.calls[0][0];
    // 40% de 45 = 18 → total 18 < 51 → final = min(60, 51)
    expect(call.update).toMatchObject({ scoreSaber: 18, totalScore: 18, finalScore: 51, recoveryScore: 60 });
  });
});

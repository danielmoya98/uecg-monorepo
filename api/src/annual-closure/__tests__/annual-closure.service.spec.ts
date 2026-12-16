import { Test, TestingModule } from '@nestjs/testing';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AnnualClosureService, resolveAnnualOutcome } from '../annual-closure.service';
import { InstitutionConfigService } from '../../institutions/institution-config.service';
import { PrismaService } from '../../prisma/prisma.service';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { EducationLevel, SchoolGrade, PromotionStatus } from '../../../prisma/generated/client';

describe('AnnualClosureService', () => {
  let service: AnnualClosureService;

  const mockPrisma = {
    academicYear: { findUnique: jest.fn(), findFirst: jest.fn(), update: jest.fn() },
    classroom: { findMany: jest.fn() },
    enrollment: { findMany: jest.fn(), update: jest.fn() },
    annualSubjectSummary: { findUnique: jest.fn(), update: jest.fn(), upsert: jest.fn() },
    $transaction: jest.fn((ops) => Promise.all(ops)),
  };
  const mockEvents = { emit: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AnnualClosureService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: EventEmitter2, useValue: mockEvents },
        {
          provide: InstitutionConfigService,
          useValue: { getOrNull: jest.fn().mockResolvedValue({ enableDecemberExam: true }) },
        },
      ],
    }).compile();

    service = module.get<AnnualClosureService>(AnnualClosureService);
    jest.clearAllMocks();
    mockPrisma.$transaction.mockImplementation((ops) => Promise.all(ops));
  });

  describe('resolveAnnualOutcome (regla única)', () => {
    it('aprobado por promedio: no necesita diciembre', () => {
      expect(resolveAnnualOutcome(60, null)).toEqual({ needsDecemberExam: false, finalAnnualScore: 60, isApproved: true });
    });
    it('reprobado sin recuperatorio: queda pendiente', () => {
      expect(resolveAnnualOutcome(44, null)).toEqual({ needsDecemberExam: true, finalAnnualScore: 44, isApproved: false });
    });
    it('aprueba en diciembre con 51 definitivos', () => {
      expect(resolveAnnualOutcome(44, 70)).toEqual({ needsDecemberExam: true, finalAnnualScore: 51, isApproved: true });
    });
    it('reprueba en diciembre: queda la mayor de las dos', () => {
      expect(resolveAnnualOutcome(44, 30)).toEqual({ needsDecemberExam: true, finalAnnualScore: 44, isApproved: false });
    });
    it('sin los tres trimestres no hay resultado', () => {
      expect(resolveAnnualOutcome(null, null)).toEqual({ needsDecemberExam: false, finalAnnualScore: null, isApproved: false });
    });
  });

  describe('calculateAnnualAverages', () => {
    const year = {
      id: 'ay',
      trimesters: [
        { id: 't1', order: 1 },
        { id: 't2', order: 2 },
        { id: 't3', order: 3 },
      ],
    };
    const grades = (scores: (number | null)[]) =>
      scores
        .map((s, i) => (s === null ? null : { teacherAssignmentId: 'a-1', trimesterId: `t${i + 1}`, finalScore: s }))
        .filter(Boolean);

    it('no recalcula con la gestión ya cerrada', async () => {
      mockPrisma.academicYear.findUnique.mockResolvedValue({ ...year, year: 2026, status: 'CLOSED' });
      await expect(service.calculateAnnualAverages({ academicYearId: 'ay' })).rejects.toThrow(/2026 ya está cerrada/);
    });

    it('recalcular NO deshace un recuperatorio aprobado en diciembre', async () => {
      mockPrisma.academicYear.findUnique.mockResolvedValue(year);
      mockPrisma.enrollment.findMany.mockResolvedValue([
        {
          id: 'enr-1',
          classroom: { subjectAssignments: [{ id: 'a-1', subjectId: 'sub-1' }] },
          grades: grades([40, 45, 47]),
          annualSubjectSummaries: [{ subjectId: 'sub-1', decemberExamScore: 70 }],
        },
      ]);

      await service.calculateAnnualAverages({ academicYearId: 'ay' } as any);

      const args = mockPrisma.annualSubjectSummary.upsert.mock.calls[0][0];
      expect(args.update).toEqual(
        expect.objectContaining({ annualAverage: 44, needsDecemberExam: true, finalAnnualScore: 51, isApproved: true }),
      );
      // La nota de diciembre nunca se sobrescribe al recalcular.
      expect(args.update).not.toHaveProperty('decemberExamScore');
    });

    it('con un trimestre sin nota deja la materia sin promedio (no reprobada)', async () => {
      mockPrisma.academicYear.findUnique.mockResolvedValue(year);
      mockPrisma.enrollment.findMany.mockResolvedValue([
        {
          id: 'enr-1',
          classroom: { subjectAssignments: [{ id: 'a-1', subjectId: 'sub-1' }] },
          grades: grades([70, null, 80]),
          annualSubjectSummaries: [],
        },
      ]);

      await service.calculateAnnualAverages({ academicYearId: 'ay' } as any);

      const args = mockPrisma.annualSubjectSummary.upsert.mock.calls[0][0];
      expect(args.create).toEqual(
        expect.objectContaining({ annualAverage: null, needsDecemberExam: false, finalAnnualScore: null }),
      );
    });

    it('en Primaria una materia < 51 queda con refuerzo, sin recuperatorio pendiente', async () => {
      mockPrisma.academicYear.findUnique.mockResolvedValue(year);
      mockPrisma.enrollment.findMany.mockResolvedValue([
        {
          id: 'enr-p',
          classroom: { level: EducationLevel.PRIMARIA, subjectAssignments: [{ id: 'a-1', subjectId: 'sub-1' }] },
          grades: grades([40, 45, 47]),
          annualSubjectSummaries: [],
        },
      ]);

      await service.calculateAnnualAverages({ academicYearId: 'ay' } as any);

      const args = mockPrisma.annualSubjectSummary.upsert.mock.calls[0][0];
      expect(args.create).toEqual(
        expect.objectContaining({ annualAverage: 44, needsDecemberExam: false, finalAnnualScore: 44, isApproved: false }),
      );
    });
  });

  describe('recordDecemberExam', () => {
    const summary = (annualAverage: number | null, level: EducationLevel = EducationLevel.SECUNDARIA) => ({
      id: 'sum-1',
      annualAverage,
      subject: { name: 'Física' },
      enrollment: {
        student: { names: 'Mateo', lastNamePaterno: 'Pérez' },
        academicYear: { year: 2026, status: 'ACTIVE' },
        classroom: { level },
      },
    });

    it('aprueba con 51 definitivos si el examen es >= 51', async () => {
      mockPrisma.annualSubjectSummary.findUnique.mockResolvedValue(summary(45));
      mockPrisma.annualSubjectSummary.update.mockImplementation(({ data }) => Promise.resolve(data));

      const result = await service.recordDecemberExam({ enrollmentId: 'e', subjectId: 's', decemberScore: 65 } as any);

      expect(result).toEqual(expect.objectContaining({ decemberExamScore: 65, finalAnnualScore: 51, isApproved: true }));
    });

    it('mantiene la reprobación si el examen es < 51', async () => {
      mockPrisma.annualSubjectSummary.findUnique.mockResolvedValue(summary(40));
      mockPrisma.annualSubjectSummary.update.mockImplementation(({ data }) => Promise.resolve(data));

      const result = await service.recordDecemberExam({ enrollmentId: 'e', subjectId: 's', decemberScore: 48 } as any);

      expect(result).toEqual(expect.objectContaining({ finalAnnualScore: 48, isApproved: false }));
    });

    it('rechaza el recuperatorio en una materia ya aprobada (no puede reprobarla)', async () => {
      mockPrisma.annualSubjectSummary.findUnique.mockResolvedValue(summary(72));

      await expect(
        service.recordDecemberExam({ enrollmentId: 'e', subjectId: 's', decemberScore: 20 } as any),
      ).rejects.toThrow(BadRequestException);
      expect(mockPrisma.annualSubjectSummary.update).not.toHaveBeenCalled();
    });

    it('rechaza el recuperatorio si faltan notas de trimestre', async () => {
      mockPrisma.annualSubjectSummary.findUnique.mockResolvedValue(summary(null));

      await expect(
        service.recordDecemberExam({ enrollmentId: 'e', subjectId: 's', decemberScore: 60 } as any),
      ).rejects.toThrow(/faltan notas/);
    });

    it('rechaza el recuperatorio en Primaria (pasa de grado con refuerzo)', async () => {
      mockPrisma.annualSubjectSummary.findUnique.mockResolvedValue(summary(40, EducationLevel.PRIMARIA));

      await expect(
        service.recordDecemberExam({ enrollmentId: 'e', subjectId: 's', decemberScore: 60 } as any),
      ).rejects.toThrow(/En Primaria no hay examen de diciembre/);
      expect(mockPrisma.annualSubjectSummary.update).not.toHaveBeenCalled();
    });
  });

  describe('generatePromotionDictamen', () => {
    const enrollment = (
      id: string,
      grade: SchoolGrade,
      summaries: { subjectId: string; annualAverage: number | null; isApproved: boolean; decemberExamScore?: number | null; needsDecemberExam?: boolean }[],
      promotionStatus: PromotionStatus = PromotionStatus.PENDING,
      level: EducationLevel = EducationLevel.SECUNDARIA,
      promotionNotes: string | null = null,
    ) => ({
      id,
      promotionStatus,
      promotionNotes,
      classroom: {
        level,
        grade,
        subjectAssignments: [
          { id: 'a-1', subjectId: 'mat', subject: { id: 'mat', name: 'Matemáticas' } },
          { id: 'a-2', subjectId: 'fis', subject: { id: 'fis', name: 'Física' } },
        ],
      },
      annualSubjectSummaries: summaries.map((s) => ({
        decemberExamScore: null,
        needsDecemberExam: false,
        ...s,
        subject: { name: s.subjectId === 'mat' ? 'Matemáticas' : 'Física' },
      })),
      student: { names: id, lastNamePaterno: 'Pérez' },
    });
    const ok = (subjectId: string) => ({ subjectId, annualAverage: 70, isApproved: true });

    beforeEach(() => {
      mockPrisma.enrollment.update.mockResolvedValue({});
      mockPrisma.academicYear.findUnique.mockResolvedValue({ year: 2026, status: 'ACTIVE' });
    });

    it('no se vuelve a emitir con la gestión ya cerrada', async () => {
      mockPrisma.academicYear.findUnique.mockResolvedValue({ year: 2026, status: 'CLOSED' });

      await expect(service.generatePromotionDictamen({ academicYearId: 'ay' })).rejects.toThrow(/2026 ya está cerrada/);
      expect(mockPrisma.enrollment.findMany).not.toHaveBeenCalled();
      expect(mockEvents.emit).not.toHaveBeenCalled();
    });

    it('PROMOVIDO con todo aprobado, y avisa a estudiante y tutores', async () => {
      mockPrisma.enrollment.findMany.mockResolvedValue([enrollment('enr-1', SchoolGrade.PRIMERO, [ok('mat'), ok('fis')])]);

      const res = await service.generatePromotionDictamen({ academicYearId: 'ay' });

      expect(res.promotedCount).toBe(1);
      expect(mockEvents.emit).toHaveBeenCalledWith('annual-closure.dictamen.issued', {
        academicYearId: 'ay',
        results: [{ enrollmentId: 'enr-1', status: PromotionStatus.PROMOVIDO }],
      });
    });

    it('EGRESADO en 6to de secundaria sin reprobadas', async () => {
      mockPrisma.enrollment.findMany.mockResolvedValue([enrollment('enr-6', SchoolGrade.SEXTO, [ok('mat'), ok('fis')])]);

      const res = await service.generatePromotionDictamen({ academicYearId: 'ay' });

      expect(res.graduatedCount).toBe(1);
    });

    it('RETENIDO nombra las materias reprobadas tras diciembre', async () => {
      mockPrisma.enrollment.findMany.mockResolvedValue([
        enrollment('enr-r', SchoolGrade.TERCERO, [
          ok('mat'),
          { subjectId: 'fis', annualAverage: 40, isApproved: false, needsDecemberExam: true, decemberExamScore: 30 },
        ]),
      ]);

      const res = await service.generatePromotionDictamen({ academicYearId: 'ay' });

      expect(res.retainedCount).toBe(1);
      expect(mockPrisma.enrollment.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ promotionNotes: 'Retenido por 1 asignatura(s) reprobada(s): Física.' }),
        }),
      );
    });

    it('se bloquea si un curso con estudiantes no tiene materias (no promueve sin notas)', async () => {
      const sinMaterias = enrollment('Eva', SchoolGrade.SEGUNDO, []);
      sinMaterias.classroom = { ...sinMaterias.classroom, section: 'A', subjectAssignments: [] } as any;
      mockPrisma.enrollment.findMany.mockResolvedValue([
        enrollment('Ana', SchoolGrade.PRIMERO, [ok('mat'), ok('fis')]),
        sinMaterias,
      ]);

      await expect(service.generatePromotionDictamen({ academicYearId: 'ay' })).rejects.toThrow(
        /1 curso\(s\) con estudiantes no tienen materias asignadas \(2\.º A Secundaria\)/,
      );
      expect(mockPrisma.enrollment.update).not.toHaveBeenCalled();
      expect(mockEvents.emit).not.toHaveBeenCalled();
    });

    it('se bloquea si falta el promedio de alguna materia (no retiene por notas faltantes)', async () => {
      mockPrisma.enrollment.findMany.mockResolvedValue([
        enrollment('Ana', SchoolGrade.PRIMERO, [ok('mat'), { subjectId: 'fis', annualAverage: null, isApproved: false }]),
        enrollment('Luis', SchoolGrade.PRIMERO, [ok('mat')]),
      ]);

      await expect(service.generatePromotionDictamen({ academicYearId: 'ay' })).rejects.toThrow(
        /2 materia\(s\) sin promedio anual.*Ana Pérez \(Física\), Luis Pérez \(Física\)/,
      );
      expect(mockPrisma.enrollment.update).not.toHaveBeenCalled();
      expect(mockEvents.emit).not.toHaveBeenCalled();
    });

    it('se bloquea si hay recuperatorios de diciembre sin nota', async () => {
      mockPrisma.enrollment.findMany.mockResolvedValue([
        enrollment('Ana', SchoolGrade.PRIMERO, [
          ok('mat'),
          { subjectId: 'fis', annualAverage: 44, isApproved: false, needsDecemberExam: true, decemberExamScore: null },
        ]),
      ]);

      await expect(service.generatePromotionDictamen({ academicYearId: 'ay' })).rejects.toThrow(ConflictException);
      await expect(service.generatePromotionDictamen({ academicYearId: 'ay' })).rejects.toThrow(/recuperatorio/);
    });

    it('Primaria con materias reprobadas: PROMOVIDO con refuerzo, nunca retenido', async () => {
      mockPrisma.enrollment.findMany.mockResolvedValue([
        enrollment(
          'enr-p',
          SchoolGrade.TERCERO,
          [
            { subjectId: 'mat', annualAverage: 40, isApproved: false },
            { subjectId: 'fis', annualAverage: 45, isApproved: false },
          ],
          PromotionStatus.PENDING,
          EducationLevel.PRIMARIA,
        ),
      ]);

      const res = await service.generatePromotionDictamen({ academicYearId: 'ay' });

      expect(res).toEqual(expect.objectContaining({ promotedCount: 1, retainedCount: 0 }));
      expect(mockPrisma.enrollment.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            promotionStatus: PromotionStatus.PROMOVIDO,
            promotionNotes:
              'Promovido al grado superior con seguimiento pedagógico. Requiere refuerzo en: Matemáticas, Física.',
          }),
        }),
      );
      expect(mockEvents.emit).toHaveBeenCalledWith('annual-closure.dictamen.issued', {
        academicYearId: 'ay',
        results: [{ enrollmentId: 'enr-p', status: PromotionStatus.PROMOVIDO, reinforcement: ['Matemáticas', 'Física'] }],
      });
    });

    it('6.º de Primaria con reprobadas también pasa (a 1.º de Secundaria), no egresa', async () => {
      mockPrisma.enrollment.findMany.mockResolvedValue([
        enrollment('enr-6p', SchoolGrade.SEXTO, [ok('mat'), { subjectId: 'fis', annualAverage: 30, isApproved: false }],
          PromotionStatus.PENDING, EducationLevel.PRIMARIA),
      ]);

      const res = await service.generatePromotionDictamen({ academicYearId: 'ay' });

      expect(res).toEqual(expect.objectContaining({ promotedCount: 1, retainedCount: 0, graduatedCount: 0 }));
    });

    it('en Primaria un recuperatorio sin nota no bloquea el dictamen', async () => {
      mockPrisma.enrollment.findMany.mockResolvedValue([
        enrollment('enr-p', SchoolGrade.PRIMERO, [
          ok('mat'),
          { subjectId: 'fis', annualAverage: 44, isApproved: false, needsDecemberExam: true, decemberExamScore: null },
        ], PromotionStatus.PENDING, EducationLevel.PRIMARIA),
      ]);

      const res = await service.generatePromotionDictamen({ academicYearId: 'ay' });

      expect(res.promotedCount).toBe(1);
    });

    it('Secundaria sigue reteniendo con una sola materia < 51 aunque haya Primaria en el mismo dictamen', async () => {
      mockPrisma.enrollment.findMany.mockResolvedValue([
        enrollment('enr-p', SchoolGrade.SEGUNDO, [ok('mat'), { subjectId: 'fis', annualAverage: 40, isApproved: false }],
          PromotionStatus.PENDING, EducationLevel.PRIMARIA),
        enrollment('enr-s', SchoolGrade.SEGUNDO, [ok('mat'), { subjectId: 'fis', annualAverage: 40, isApproved: false }]),
      ]);

      const res = await service.generatePromotionDictamen({ academicYearId: 'ay' });

      expect(res).toEqual(expect.objectContaining({ promotedCount: 1, retainedCount: 1 }));
    });

    it('volver a dictaminar sin cambios no repite el aviso', async () => {
      mockPrisma.enrollment.findMany.mockResolvedValue([
        enrollment('enr-1', SchoolGrade.PRIMERO, [ok('mat'), ok('fis')], PromotionStatus.PROMOVIDO),
      ]);

      await service.generatePromotionDictamen({ academicYearId: 'ay' });

      expect(mockEvents.emit).not.toHaveBeenCalled();
    });
  });
});

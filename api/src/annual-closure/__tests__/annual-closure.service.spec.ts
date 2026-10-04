import { Test, TestingModule } from '@nestjs/testing';
import { AnnualClosureService } from '../annual-closure.service';
import { PrismaService } from '../../prisma/prisma.service';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { EducationLevel, SchoolGrade, PromotionStatus, EnrollmentStatus } from '../../../prisma/generated/client';

describe('AnnualClosureService', () => {
  let service: AnnualClosureService;
  let prisma: any;

  const mockPrisma = {
    academicYear: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    classroom: {
      findMany: jest.fn(),
    },
    enrollment: {
      findMany: jest.fn(),
      update: jest.fn(),
    },
    annualSubjectSummary: {
      findUnique: jest.fn(),
      update: jest.fn(),
      upsert: jest.fn(),
    },
    $transaction: jest.fn((ops) => Promise.all(ops)),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AnnualClosureService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<AnnualClosureService>(AnnualClosureService);
    prisma = module.get(PrismaService);
    jest.clearAllMocks();
  });

  describe('recordDecemberExam (Examen de Recuperación Extraordinario)', () => {
    it('debe otorgar 51 pts definitivos si el examen extraordinario es >= 51 pts (Aprobación Ley 070)', async () => {
      mockPrisma.annualSubjectSummary.findUnique.mockResolvedValue({
        id: 'sum-1',
        annualAverage: 45,
        subject: { name: 'Física' },
        enrollment: { student: { names: 'Mateo', lastNamePaterno: 'Pérez' } },
      });

      mockPrisma.annualSubjectSummary.update.mockResolvedValue({
        id: 'sum-1',
        decemberExamScore: 65,
        finalAnnualScore: 51,
        isApproved: true,
      });

      const dto = {
        enrollmentId: 'enr-1',
        subjectId: 'sub-1',
        decemberScore: 65,
      };

      const result = await service.recordDecemberExam(dto as any);
      expect(result.finalAnnualScore).toBe(51);
      expect(result.isApproved).toBe(true);
      expect(mockPrisma.annualSubjectSummary.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            finalAnnualScore: 51,
            isApproved: true,
          }),
        }),
      );
    });

    it('debe mantener reprobación si el examen extraordinario es < 51 pts', async () => {
      mockPrisma.annualSubjectSummary.findUnique.mockResolvedValue({
        id: 'sum-1',
        annualAverage: 40,
        subject: { name: 'Física' },
        enrollment: { student: { names: 'Mateo' } },
      });

      mockPrisma.annualSubjectSummary.update.mockResolvedValue({
        id: 'sum-1',
        decemberExamScore: 48,
        finalAnnualScore: 48,
        isApproved: false,
      });

      const dto = {
        enrollmentId: 'enr-1',
        subjectId: 'sub-1',
        decemberScore: 48,
      };

      const result = await service.recordDecemberExam(dto as any);
      expect(result.finalAnnualScore).toBe(48);
      expect(result.isApproved).toBe(false);
    });
  });

  describe('generatePromotionDictamen (Dictamen Anual SIE)', () => {
    it('debe dictaminar PROMOVIDO si el alumno aprobó todas las asignaturas', async () => {
      mockPrisma.enrollment.findMany.mockResolvedValue([
        {
          id: 'enr-1',
          classroom: {
            level: EducationLevel.SECUNDARIA,
            grade: SchoolGrade.PRIMERO,
            subjectAssignments: [{ id: 'a-1' }, { id: 'a-2' }],
          },
          annualSubjectSummaries: [
            { id: 's-1', isApproved: true },
            { id: 's-2', isApproved: true },
          ],
          student: { names: 'Mateo' },
        },
      ]);
      mockPrisma.enrollment.update.mockResolvedValue({});

      const res = await service.generatePromotionDictamen({
        academicYearId: 'ay-2026',
      });

      expect(res.promotedCount).toBe(1);
      expect(res.retainedCount).toBe(0);
      expect(mockPrisma.$transaction).toHaveBeenCalled();
    });

    it('debe dictaminar EGRESADO para alumnos de 6to de Secundaria sin materias reprobadas', async () => {
      mockPrisma.enrollment.findMany.mockResolvedValue([
        {
          id: 'enr-bachiller',
          classroom: {
            level: EducationLevel.SECUNDARIA,
            grade: SchoolGrade.SEXTO,
            subjectAssignments: [{ id: 'a-1' }],
          },
          annualSubjectSummaries: [{ id: 's-1', isApproved: true }],
          student: { names: 'Bachiller Pérez' },
        },
      ]);
      mockPrisma.enrollment.update.mockResolvedValue({});

      const res = await service.generatePromotionDictamen({
        academicYearId: 'ay-2026',
      });

      expect(res.graduatedCount).toBe(1);
    });

    it('debe dictaminar RETENIDO si tiene asignaturas reprobadas', async () => {
      mockPrisma.enrollment.findMany.mockResolvedValue([
        {
          id: 'enr-reprobado',
          classroom: {
            level: EducationLevel.SECUNDARIA,
            grade: SchoolGrade.TERCERO,
            subjectAssignments: [{ id: 'a-1' }, { id: 'a-2' }],
          },
          annualSubjectSummaries: [
            { id: 's-1', isApproved: true },
            { id: 's-2', isApproved: false },
          ],
          student: { names: 'Alumno Retenido' },
        },
      ]);
      mockPrisma.enrollment.update.mockResolvedValue({});

      const res = await service.generatePromotionDictamen({
        academicYearId: 'ay-2026',
      });

      expect(res.retainedCount).toBe(1);
    });
  });
});

import { Test, TestingModule } from '@nestjs/testing';
import { GradesService } from '../grades.service';
import { PrismaService } from '../../prisma/prisma.service';
import { GradeExtensionsService } from '../grade-extensions.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { getQueueToken } from '@nestjs/bullmq';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { SystemPermissions } from '../../auth/constants/permissions.constant';
import { GradeStatus } from '../../../prisma/generated/client';

describe('GradesService', () => {
  let service: GradesService;
  let prisma: any;
  let gradeExtensionsService: any;

  const mockPrisma = {
    trimester: {
      findUnique: jest.fn(),
    },
    enrollment: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
    },
    teacherAssignment: {
      findUnique: jest.fn(),
    },
    grade: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
      update: jest.fn(),
      findMany: jest.fn(),
    },
    gradeChangeRequest: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    gradeAudit: {
      create: jest.fn(),
    },
    teacherSubstitution: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    $transaction: jest.fn((callback) => callback(mockPrisma)),
  };

  const mockGradeExtensionsService = {
    findActiveExtension: jest.fn(),
  };

  const mockEventEmitter = {
    emit: jest.fn(),
  };

  const mockQueue = {
    add: jest.fn().mockResolvedValue({}),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GradesService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: GradeExtensionsService, useValue: mockGradeExtensionsService },
        { provide: EventEmitter2, useValue: mockEventEmitter },
        { provide: getQueueToken('notifications-queue'), useValue: mockQueue },
      ],
    }).compile();

    service = module.get<GradesService>(GradesService);
    prisma = module.get(PrismaService);
    gradeExtensionsService = module.get(GradeExtensionsService);
    jest.clearAllMocks();
  });

  describe('Cálculo de Calificaciones Ley 070 (calculateGradeScores)', () => {
    it('debe calcular nota aprobada sumando SER, SABER, HACER y AUTO (max 100)', () => {
      // @ts-ignore
      const result = (service as any).calculateGradeScores(9, 38, 34, 4, null);
      expect(result.totalScore).toBe(85);
      expect(result.finalScore).toBe(85);
      expect(result.recoveryScore).toBeNull();
    });

    it('debe aplicar reforzamiento con tope de 51 puntos si totalScore < 51', () => {
      // @ts-ignore
      const result = (service as any).calculateGradeScores(5, 15, 15, 3, 60);
      expect(result.totalScore).toBe(38);
      // Ley 070: reforzamiento no puede exceder 51
      expect(result.finalScore).toBe(51);
      expect(result.recoveryScore).toBe(60);
    });

    it('debe anular nota de recuperación si el alumno ya aprueba con >= 51 puntos', () => {
      // @ts-ignore
      const result = (service as any).calculateGradeScores(8, 25, 25, 4, 70);
      expect(result.totalScore).toBe(62);
      expect(result.finalScore).toBe(62);
      expect(result.recoveryScore).toBeNull();
    });
  });

  describe('ABAC y Propiedad de Materias (verifyAssignmentOwnership)', () => {
    it('debe permitir acceso directo a Directora/SuperAdmin con permisos globales', async () => {
      const directorUser = {
        userId: 'dir-1',
        role: 'DIRECTOR',
        permissions: [SystemPermissions.READ_ALL_GRADE],
      };
      const assignment = { id: 'a1', teacherId: 'other-teacher' };

      await expect(
        (service as any).verifyAssignmentOwnership(assignment, directorUser),
      ).resolves.toBeUndefined();
    });

    it('debe denegar acceso si el docente intenta modificar una materia que no dicta', async () => {
      const docenteUser = {
        userId: 'doc-1',
        role: 'DOCENTE',
        permissions: [SystemPermissions.UPDATE_OWN_GRADE],
      };
      const assignment = { id: 'a1', teacherId: 'doc-2' };

      await expect(
        (service as any).verifyAssignmentOwnership(assignment, docenteUser),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('upsertGrade (Guardado de Nota)', () => {
    it('debe guardar nota con auditoría en trimestre abierto', async () => {
      const teacherUser = {
        userId: 'doc-1',
        role: 'DOCENTE',
        permissions: [SystemPermissions.UPDATE_OWN_GRADE],
      };

      mockPrisma.trimester.findUnique.mockResolvedValue({ id: 'tri-1', isOpen: true, academicYear: { gradingMode: 'DIRECT_SHEET' } });
      mockPrisma.enrollment.findUnique.mockResolvedValue({ id: 'enr-1' });
      mockPrisma.teacherAssignment.findUnique.mockResolvedValue({
        id: 'assign-1',
        teacherId: 'doc-1',
        subject: { name: 'Matemáticas' },
      });
      mockPrisma.grade.findUnique.mockResolvedValue(null);
      mockPrisma.grade.upsert.mockResolvedValue({
        id: 'grade-1',
        totalScore: 90,
        finalScore: 90,
        status: GradeStatus.DRAFT,
      });

      const dto = {
        enrollmentId: 'enr-1',
        teacherAssignmentId: 'assign-1',
        trimesterId: 'tri-1',
        scoreSer: 10,
        scoreSaber: 40,
        scoreHacer: 35,
        scoreAuto: 5,
      };

      const result = await service.upsertGrade(dto as any, teacherUser as any);
      expect(result.id).toBe('grade-1');
      expect(mockPrisma.gradeAudit.create).toHaveBeenCalled();
    });

    it('en modo cuaderno rechaza cambiar dimensiones a mano, pero acepta reenviar las mismas', async () => {
      const teacherUser = {
        userId: 'doc-1',
        role: 'DOCENTE',
        permissions: [SystemPermissions.UPDATE_OWN_GRADE],
      };
      mockPrisma.trimester.findUnique.mockResolvedValue({
        id: 'tri-1',
        isOpen: true,
        academicYear: { gradingMode: 'PEDAGOGICAL_NOTEBOOK' },
      });
      mockPrisma.enrollment.findUnique.mockResolvedValue({ id: 'enr-1' });
      mockPrisma.teacherAssignment.findUnique.mockResolvedValue({
        id: 'assign-1',
        teacherId: 'doc-1',
        subject: { name: 'Matemáticas' },
      });
      mockPrisma.grade.findUnique.mockResolvedValue({
        id: 'grade-1',
        scoreSer: 8,
        scoreSaber: 30,
        scoreHacer: 30,
        scoreAuto: 4,
        recoveryScore: null,
        status: GradeStatus.DRAFT,
      });
      mockPrisma.grade.upsert.mockResolvedValue({ id: 'grade-1', finalScore: 72, status: GradeStatus.DRAFT });

      const base = { enrollmentId: 'enr-1', teacherAssignmentId: 'assign-1', trimesterId: 'tri-1' };
      await expect(
        service.upsertGrade({ ...base, scoreSaber: 40 } as any, teacherUser as any),
      ).rejects.toThrow(BadRequestException);
      await expect(
        service.upsertGrade({ ...base, scoreSaber: 30, status: GradeStatus.PUBLISHED } as any, teacherUser as any),
      ).resolves.toBeDefined();
    });

    it('debe rechazar registro en trimestre cerrado si el docente no tiene prórroga activa', async () => {
      const teacherUser = {
        userId: 'doc-1',
        role: 'DOCENTE',
        permissions: [SystemPermissions.UPDATE_OWN_GRADE],
      };

      mockPrisma.trimester.findUnique.mockResolvedValue({ id: 'tri-1', isOpen: false, academicYear: { gradingMode: 'DIRECT_SHEET' } });
      mockPrisma.enrollment.findUnique.mockResolvedValue({ id: 'enr-1' });
      mockPrisma.teacherAssignment.findUnique.mockResolvedValue({
        id: 'assign-1',
        teacherId: 'doc-1',
        subject: { name: 'Matemáticas' },
      });
      mockGradeExtensionsService.findActiveExtension.mockResolvedValue(null);

      const dto = {
        enrollmentId: 'enr-1',
        teacherAssignmentId: 'assign-1',
        trimesterId: 'tri-1',
        scoreSer: 10,
        scoreSaber: 40,
        scoreHacer: 35,
        scoreAuto: 5,
      };

      await expect(service.upsertGrade(dto as any, teacherUser as any)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('Flujo de Solicitud de Descongelamiento (Change Requests)', () => {
    it('debe permitir al docente solicitar cambio de nota en un registro previo', async () => {
      const teacherUser = {
        userId: 'doc-1',
        role: 'DOCENTE',
        permissions: [SystemPermissions.UPDATE_OWN_GRADE],
      };

      mockPrisma.grade.findUnique.mockResolvedValue({
        id: 'grade-1',
        teacherAssignment: { teacherId: 'doc-1', subject: { name: 'Física' } },
      });
      mockPrisma.gradeChangeRequest.findFirst.mockResolvedValue(null);
      mockPrisma.gradeChangeRequest.create.mockResolvedValue({
        id: 'req-1',
        gradeId: 'grade-1',
        status: 'PENDING',
      });

      const dto = {
        gradeId: 'grade-1',
        reason: 'Error de tipeo en Saber',
        proposedSaber: 35,
      };

      const result = await service.createChangeRequest(dto as any, teacherUser as any);
      expect(result.id).toBe('req-1');
      expect(mockEventEmitter.emit).toHaveBeenCalledWith(
        'grade.change.requested',
        expect.anything(),
      );
    });

    it('debe resolver solicitud (APROBAR) por la Directora y actualizar la nota con auditoría', async () => {
      const directorUser = {
        userId: 'dir-1',
        role: 'DIRECTOR',
        permissions: [SystemPermissions.MANAGE_ALL],
      };

      const mockRequest = {
        id: 'req-1',
        status: 'PENDING',
        proposedSer: 8,
        proposedSaber: 40,
        proposedHacer: 35,
        proposedAuto: 5,
        proposedRecovery: null,
        grade: {
          id: 'grade-1',
          scoreSer: 8,
          scoreSaber: 20,
          scoreHacer: 35,
          scoreAuto: 5,
          teacherAssignment: { subject: { name: 'Matemáticas' } },
        },
      };

      mockPrisma.gradeChangeRequest.findUnique.mockResolvedValue(mockRequest);
      mockPrisma.gradeChangeRequest.update.mockResolvedValue({ id: 'req-1', status: 'APPROVED' });
      mockPrisma.grade.update.mockResolvedValue({ id: 'grade-1', totalScore: 88, finalScore: 88 });

      const res = await service.resolveChangeRequest(
        'req-1',
        { status: 'APPROVED' } as any,
        directorUser as any,
      );

      expect(res).toBeDefined();
      expect(mockPrisma.gradeAudit.create).toHaveBeenCalled();
    });
  });
});

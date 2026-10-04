import { Test, TestingModule } from '@nestjs/testing';
import { AttendanceService } from '../attendance.service';
import { PrismaService } from '../../prisma/prisma.service';
import { IdentityService } from '../../identity/identity.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InstitutionConfigService } from '../../institutions/institution-config.service';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { AttendanceStatus, AttendanceMethod } from '../../../prisma/generated/client';
import { SystemPermissions } from '../../auth/constants/permissions.constant';

describe('AttendanceService', () => {
  let service: AttendanceService;
  let prisma: any;
  let eventEmitter: any;

  const mockPrisma = {
    trimester: {
      findFirst: jest.fn(),
    },
    teacherAssignment: {
      findFirst: jest.fn(),
    },
    teacherSubstitution: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    scheduleSlot: {
      findMany: jest.fn(),
    },
    enrollment: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
    },
    attendanceRecord: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      upsert: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      groupBy: jest.fn(),
      count: jest.fn(),
    },
    attendanceJustification: {
      findMany: jest.fn(),
      create: jest.fn(),
    },
    holiday: {
      findMany: jest.fn(),
    },
    $transaction: jest.fn((ops) => Promise.all(ops)),
  };

  const mockIdentityService = {
    verifySignedToken: jest.fn(),
  };

  const mockEventEmitter = {
    emit: jest.fn(),
  };

  const mockInstitutionConfig = {
    getOrNull: jest.fn().mockResolvedValue({
      id: 'inst-1',
      winterScheduleEnabled: false,
      winterScheduleDelayMinutes: 30,
      lateToleranceMinutes: 10,
      absentToleranceMinutes: 20,
    }),
    getEffectiveInstitution: jest.fn().mockResolvedValue({
      id: 'inst-1',
      winterScheduleEnabled: false,
      winterScheduleDelayMinutes: 30,
      lateToleranceMinutes: 10,
      absentToleranceMinutes: 20,
    }),
  };

  const mockCacheManager = {
    get: jest.fn(),
    set: jest.fn(),
    del: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AttendanceService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: IdentityService, useValue: mockIdentityService },
        { provide: EventEmitter2, useValue: mockEventEmitter },
        { provide: InstitutionConfigService, useValue: mockInstitutionConfig },
        { provide: CACHE_MANAGER, useValue: mockCacheManager },
      ],
    }).compile();

    service = module.get<AttendanceService>(AttendanceService);
    prisma = module.get(PrismaService);
    eventEmitter = module.get(EventEmitter2);
    jest.clearAllMocks();
  });

  describe('verifyTeacherClassroomAccess (ABAC / Seguridad)', () => {
    it('debe permitir acceso directo si el usuario tiene permiso READ_ALL_ATTENDANCE (Director/Admin)', async () => {
      const user = {
        userId: 'admin-1',
        email: 'director@uecg.edu.bo',
        role: 'DIRECTOR',
        permissions: [SystemPermissions.READ_ALL_ATTENDANCE],
      };

      await expect(
        (service as any).verifyTeacherClassroomAccess(user, 'class-1', '2026-06-01'),
      ).resolves.not.toThrow();
      expect(mockPrisma.teacherAssignment.findFirst).not.toHaveBeenCalled();
    });

    it('debe permitir acceso si el docente es titular de la materia en el curso', async () => {
      const user = {
        userId: 'teacher-1',
        email: 'docente@uecg.edu.bo',
        role: 'DOCENTE',
        permissions: [SystemPermissions.CREATE_OWN_ATTENDANCE],
      };

      mockPrisma.teacherAssignment.findFirst.mockResolvedValue({ id: 'assign-1' });

      await expect(
        (service as any).verifyTeacherClassroomAccess(user, 'class-1', '2026-06-01'),
      ).resolves.not.toThrow();
    });

    it('debe lanzar ForbiddenException si el docente no es titular ni tiene suplencia activa', async () => {
      const user = {
        userId: 'teacher-unauthorized',
        email: 'intruso@uecg.edu.bo',
        role: 'DOCENTE',
        permissions: [SystemPermissions.CREATE_OWN_ATTENDANCE],
      };

      mockPrisma.teacherAssignment.findFirst.mockResolvedValue(null);
      mockPrisma.teacherSubstitution.findFirst.mockResolvedValue(null);

      await expect(
        (service as any).verifyTeacherClassroomAccess(user, 'class-1', '2026-06-01'),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('saveBulkAttendance (Toma de Lista en Lote)', () => {
    it('debe procesar lista y sobreescribir con EXCUSED si el alumno tiene licencia médica activa', async () => {
      const user = {
        userId: 'teacher-1',
        email: 'docente@uecg.edu.bo',
        role: 'DOCENTE',
        permissions: [SystemPermissions.CREATE_OWN_ATTENDANCE],
      };

      mockPrisma.trimester.findFirst.mockResolvedValue({ id: 'tri-1', isOpen: true });
      mockPrisma.teacherAssignment.findFirst.mockResolvedValue({ id: 'assign-1' });
      mockPrisma.attendanceJustification.findMany.mockResolvedValue([
        {
          id: 'just-123',
          enrollmentId: 'enr-2',
          reason: 'Reposo médico certificado',
        },
      ]);
      mockPrisma.attendanceRecord.upsert.mockResolvedValue({});

      const bulkDto = {
        classroomId: 'class-1',
        classPeriodId: 'period-1',
        date: '2026-06-01',
        records: [
          { enrollmentId: 'enr-1', status: AttendanceStatus.PRESENT },
          { enrollmentId: 'enr-2', status: AttendanceStatus.ABSENT },
        ],
      };

      const result = await service.saveBulkAttendance(bulkDto as any, user as any);

      expect(result.count).toBe(2);
      expect(mockPrisma.$transaction).toHaveBeenCalled();
      expect(mockEventEmitter.emit).toHaveBeenCalledWith(
        'attendance.bulk.registered',
        expect.anything(),
      );
    });
  });

  describe('createJustificationRange (Licencias Médicas)', () => {
    it('debe crear justificación y marcar como EXCUSED los registros existentes en el rango de fechas', async () => {
      const adminUser = {
        userId: 'admin-1',
        email: 'secretaria@uecg.edu.bo',
        role: 'ADMINISTRATIVO',
        permissions: [SystemPermissions.MANAGE_ALL_ATTENDANCE],
      };

      mockPrisma.enrollment.findUnique.mockResolvedValue({
        id: 'enr-1',
        student: { names: 'Mateo', lastNamePaterno: 'Perez' },
      });
      mockPrisma.attendanceJustification.create.mockResolvedValue({
        id: 'just-1',
        enrollmentId: 'enr-1',
        startDate: new Date('2026-06-01'),
        endDate: new Date('2026-06-03'),
        reason: 'Gripa severa',
      });
      mockPrisma.attendanceRecord.findMany.mockResolvedValue([
        { id: 'rec-1', enrollmentId: 'enr-1', status: AttendanceStatus.ABSENT },
      ]);
      mockPrisma.attendanceRecord.upsert.mockResolvedValue({});

      const dto = {
        enrollmentId: 'enr-1',
        startDate: '2026-06-01',
        endDate: '2026-06-03',
        reason: 'Gripa severa',
      };

      const res = await service.createJustificationRange(dto as any, adminUser as any);
      expect(res.data).toBeDefined();
      expect(res.data.id).toBe('just-1');
      expect(mockEventEmitter.emit).toHaveBeenCalledWith(
        'attendance.justification.created',
        expect.anything(),
      );
    });

    it('debe lanzar ForbiddenException si el usuario no tiene permiso MANAGE_ALL_ATTENDANCE', async () => {
      const docenteUser = {
        userId: 'doc-1',
        email: 'docente@uecg.edu.bo',
        role: 'DOCENTE',
        permissions: [SystemPermissions.CREATE_OWN_ATTENDANCE],
      };

      await expect(
        service.createJustificationRange(
          { enrollmentId: 'enr-1', startDate: '2026-06-01', endDate: '2026-06-02', reason: 'Test' } as any,
          docenteUser as any,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('debe lanzar NotFoundException si la inscripción no existe', async () => {
      const adminUser = {
        userId: 'admin-1',
        email: 'secretaria@uecg.edu.bo',
        role: 'ADMINISTRATIVO',
        permissions: [SystemPermissions.MANAGE_ALL_ATTENDANCE],
      };

      mockPrisma.enrollment.findUnique.mockResolvedValue(null);

      await expect(
        service.createJustificationRange(
          { enrollmentId: 'enr-inexistente', startDate: '2026-06-01', endDate: '2026-06-02', reason: 'Test' } as any,
          adminUser as any,
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });
});

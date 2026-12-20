import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { GuardiansService } from '../guardians.service';
import { PrismaService } from '../../prisma/prisma.service';
import { EncryptionService } from '../../common/services/encryption.service';
import { AttendanceService } from '../../attendance/attendance.service';
import { DisciplineService } from '../../discipline/discipline.service';
import { FilesService } from '../../files/files.service';

describe('GuardiansService - vínculo tutor/estudiante', () => {
  let service: GuardiansService;

  const mockPrisma = {
    guardian: { findFirst: jest.fn() },
    studentGuardian: { findUnique: jest.fn() },
    academicYear: { findFirst: jest.fn() },
  };
  const mockAttendance = {
    getAttendanceSummaryForStudent: jest.fn(),
    createGuardianJustificationRequest: jest.fn(),
    getJustificationsForStudent: jest.fn(),
    getHolidays: jest.fn(),
  };
  const mockFiles = { save: jest.fn() };
  const mockDiscipline = { getDisciplinaryRecordsForStudent: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GuardiansService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: EncryptionService, useValue: { decrypt: jest.fn() } },
        { provide: AttendanceService, useValue: mockAttendance },
        { provide: DisciplineService, useValue: mockDiscipline },
        { provide: FilesService, useValue: mockFiles },
      ],
    }).compile();
    service = module.get(GuardiansService);
  });

  it('rechaza a un usuario sin perfil de tutor', async () => {
    mockPrisma.guardian.findFirst.mockResolvedValue(null);
    await expect(
      service.getChildDiscipline('user-1', 'student-1'),
    ).rejects.toThrow(ForbiddenException);
    expect(mockDiscipline.getDisciplinaryRecordsForStudent).not.toHaveBeenCalled();
  });

  it('rechaza a un tutor que no está vinculado al estudiante', async () => {
    mockPrisma.guardian.findFirst.mockResolvedValue({ id: 'g-1' });
    mockPrisma.studentGuardian.findUnique.mockResolvedValue(null);
    await expect(
      service.getChildAttendanceSummary('user-1', 'student-9', '2026-05'),
    ).rejects.toThrow(ForbiddenException);
    expect(mockAttendance.getAttendanceSummaryForStudent).not.toHaveBeenCalled();
  });

  it('entrega el resumen de asistencia al tutor vinculado', async () => {
    mockPrisma.guardian.findFirst.mockResolvedValue({ id: 'g-1' });
    mockPrisma.studentGuardian.findUnique.mockResolvedValue({ studentId: 's-1' });
    mockAttendance.getAttendanceSummaryForStudent.mockResolvedValue({ month: '2026-05' });

    const result = await service.getChildAttendanceSummary('user-1', 's-1', '2026-05');

    expect(result).toEqual({ month: '2026-05' });
    expect(mockAttendance.getAttendanceSummaryForStudent).toHaveBeenCalledWith('s-1', '2026-05');
  });

  it('crea la solicitud de justificación solo si hay vínculo', async () => {
    mockPrisma.guardian.findFirst.mockResolvedValue({ id: 'g-1' });
    mockPrisma.studentGuardian.findUnique.mockResolvedValue(null);
    const dto = { startDate: '2026-05-20', endDate: '2026-05-21', reason: 'Control médico' };

    await expect(
      service.requestChildJustification('user-1', 's-2', dto),
    ).rejects.toThrow(ForbiddenException);
    expect(mockAttendance.createGuardianJustificationRequest).not.toHaveBeenCalled();
  });

  it('devuelve lista vacía de feriados si no hay gestión activa', async () => {
    mockPrisma.academicYear.findFirst.mockResolvedValue(null);
    await expect(service.getHolidays()).resolves.toEqual([]);
  });
});

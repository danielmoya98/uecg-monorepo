import { Test, TestingModule } from '@nestjs/testing';
import { AttendanceService } from '../attendance.service';
import { PrismaService } from '../../prisma/prisma.service';
import { IdentityService } from '../../identity/identity.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InstitutionConfigService } from '../../institutions/institution-config.service';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { AttendanceStatus, AttendanceMethod } from '../../../prisma/generated/client';
import { EarlyAlertsService } from '../../early-alerts/early-alerts.service';
import { SystemPermissions } from '../../auth/constants/permissions.constant';
import {
  CalendarSeasonsService,
  DaySeasons,
} from '../../calendar-seasons/calendar-seasons.service';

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
      findFirst: jest.fn(),
      // Por defecto, todos los alumnos de la lista son del curso.
      count: jest.fn(async ({ where }: { where: { id: { in: string[] } } }) => where.id.in.length),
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
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
    },
    holiday: {
      findMany: jest.fn(),
    },
    classroom: {
      findUnique: jest.fn().mockResolvedValue({
        shift: 'MANANA',
        academicYear: { startDate: new Date('2026-02-01'), endDate: new Date('2026-12-10') },
      }),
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
      lateToleranceMinutes: 10,
      absentToleranceMinutes: 20,
    }),
    getEffectiveInstitution: jest.fn().mockResolvedValue({
      id: 'inst-1',
      lateToleranceMinutes: 10,
      absentToleranceMinutes: 20,
    }),
  };

  /** Por defecto ningún día tiene temporada; cada test puede sobreescribirlo. */
  const mockSeasons = {
    forDay: jest.fn(),
    justificationWindow: jest.fn(),
  };
  const noSeasons = (date: string | Date) =>
    new DaySeasons(typeof date === 'string' ? date : date.toISOString().slice(0, 10), []);

  const mockEarlyAlerts = { attendanceDays: jest.fn() };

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
        { provide: CalendarSeasonsService, useValue: mockSeasons },
        { provide: EarlyAlertsService, useValue: mockEarlyAlerts },
      ],
    }).compile();

    service = module.get<AttendanceService>(AttendanceService);
    prisma = module.get(PrismaService);
    eventEmitter = module.get(EventEmitter2);
    jest.clearAllMocks();
    mockSeasons.forDay.mockImplementation(async (d: string | Date) => noSeasons(d));
    // Hoy 2026-06-08 (lunes): la falta más antigua aún justificable es la del lunes 1.
    mockSeasons.justificationWindow.mockResolvedValue({
      today: '2026-06-08',
      workingDays: 5,
      earliestDate: '2026-06-01',
    });
    mockPrisma.classroom.findUnique.mockResolvedValue({
      shift: 'MANANA',
      academicYear: { startDate: new Date('2026-02-01'), endDate: new Date('2026-12-10') },
    });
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

  describe('saveBulkAttendance · fecha y lista válidas', () => {
    const director = {
      userId: 'dir-1',
      email: 'dir@uecg.edu.bo',
      role: 'DIRECTOR',
      permissions: [SystemPermissions.MANAGE_ALL_ATTENDANCE],
    };
    const base = {
      classroomId: 'class-1',
      classPeriodId: 'period-1',
      teacherAssignmentId: 'assign-1',
      date: '2026-06-01',
      records: [{ enrollmentId: 'enr-1', status: AttendanceStatus.PRESENT }],
    };

    beforeEach(() => {
      mockPrisma.trimester.findFirst.mockResolvedValue({ id: 'tri-1', isOpen: true });
      mockPrisma.teacherAssignment.findFirst.mockResolvedValue({ id: 'assign-1' });
      mockPrisma.teacherSubstitution.findFirst.mockResolvedValue(null);
      mockPrisma.attendanceJustification.findMany.mockResolvedValue([]);
    });

    it('rechaza una fecha futura', async () => {
      const future = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
      await expect(
        service.saveBulkAttendance({ ...base, date: future } as any, director as any),
      ).rejects.toThrow(/fecha futura/);
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('rechaza una fecha fuera de la gestión del curso', async () => {
      await expect(
        service.saveBulkAttendance({ ...base, date: '2026-01-15' } as any, director as any),
      ).rejects.toThrow(/fuera de la gestión/);
    });

    it('rechaza alumnos que no son del curso', async () => {
      mockPrisma.enrollment.count.mockResolvedValueOnce(0);
      await expect(service.saveBulkAttendance(base as any, director as any)).rejects.toThrow(
        /no pertenecen a este curso/,
      );
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('rechaza una materia de otro curso', async () => {
      // 1ª consulta: suplencia del titular (no aplica); 2ª: la materia en el curso.
      mockPrisma.teacherAssignment.findFirst.mockResolvedValueOnce(null);
      await expect(service.saveBulkAttendance(base as any, director as any)).rejects.toThrow(
        /no corresponde a este curso/,
      );
    });
  });

  describe('Suplencias en la toma de lista', () => {
    const titular = {
      userId: 'teacher-1',
      email: 'titular@uecg.edu.bo',
      role: 'DOCENTE',
      permissions: [SystemPermissions.CREATE_OWN_ATTENDANCE],
    };
    const dto = {
      classroomId: 'class-1',
      classPeriodId: 'period-1',
      teacherAssignmentId: 'assign-1',
      date: '2026-06-01',
      records: [{ enrollmentId: 'enr-1', status: AttendanceStatus.PRESENT }],
    };

    beforeEach(() => {
      mockPrisma.trimester.findFirst.mockResolvedValue({ id: 'tri-1', isOpen: true });
      mockPrisma.teacherAssignment.findFirst.mockResolvedValue({ id: 'assign-1' });
      mockPrisma.attendanceJustification.findMany.mockResolvedValue([]);
      mockPrisma.attendanceRecord.upsert.mockResolvedValue({});
    });

    it('el titular no toma lista mientras lo cubre un suplente', async () => {
      mockPrisma.teacherSubstitution.findFirst.mockResolvedValue({
        substituteTeacher: { fullName: 'Luis Suplente' },
      });

      await expect(service.saveBulkAttendance(dto as any, titular as any)).rejects.toThrow(
        /a cargo de Luis Suplente por suplencia/,
      );
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('sin suplencia vigente el titular registra normalmente', async () => {
      mockPrisma.teacherSubstitution.findFirst.mockResolvedValue(null);

      await expect(service.saveBulkAttendance(dto as any, titular as any)).resolves.toEqual(
        expect.objectContaining({ count: 1 }),
      );
    });
  });

  describe('Temporadas del calendario', () => {
    const teacher = {
      userId: 'teacher-1',
      email: 'docente@uecg.edu.bo',
      role: 'DOCENTE',
      permissions: [SystemPermissions.CREATE_OWN_ATTENDANCE],
    };
    const breakSeason = {
      id: 'season-1',
      academicYearId: 'year-1',
      type: 'PEDAGOGICAL_BREAK',
      name: 'Descanso pedagógico',
      startDate: new Date('2026-07-06T00:00:00.000Z'),
      endDate: new Date('2026-07-17T00:00:00.000Z'),
      shift: null,
      periods: [],
    };

    it('rechaza la toma de lista en un día de descanso pedagógico', async () => {
      mockPrisma.trimester.findFirst.mockResolvedValue({ id: 'tri-1', isOpen: true });
      mockPrisma.teacherAssignment.findFirst.mockResolvedValue({ id: 'assign-1' });
      mockSeasons.forDay.mockResolvedValue(new DaySeasons('2026-07-08', [breakSeason as any]));

      await expect(
        service.saveBulkAttendance(
          {
            classroomId: 'class-1',
            classPeriodId: 'period-1',
            date: '2026-07-08',
            records: [{ enrollmentId: 'enr-1', status: AttendanceStatus.ABSENT }],
          } as any,
          teacher as any,
        ),
      ).rejects.toThrow(/Descanso pedagógico/);
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('usa las horas del horario de invierno en el horario del docente', async () => {
      const period = {
        id: 'p1',
        name: '1er Periodo',
        startTime: '08:00',
        endTime: '08:40',
        shift: 'MANANA',
        isBreak: false,
        order: 1,
      };
      const winter = {
        id: 'season-2',
        academicYearId: 'year-1',
        type: 'WINTER_SCHEDULE',
        name: 'Horario de invierno',
        startDate: new Date('2026-06-22T00:00:00.000Z'),
        endDate: null,
        shift: 'MANANA',
        periods: [{ classPeriodId: 'p1', startTime: '09:00', endTime: '09:30' }],
      };
      mockSeasons.forDay.mockResolvedValue(new DaySeasons('2026-06-24', [winter as any]));
      mockPrisma.teacherSubstitution.findMany.mockResolvedValue([]);
      mockPrisma.scheduleSlot.findMany.mockResolvedValue([
        {
          id: 'slot-1',
          classroomId: 'class-1',
          classPeriodId: 'p1',
          teacherAssignmentId: 'assign-1',
          classPeriod: period,
          classroom: { id: 'class-1' },
          teacherAssignment: {
            teacherId: 'teacher-1',
            subject: { name: 'Matemáticas' },
            teacher: { fullName: 'Docente Uno' },
          },
        },
      ]);
      (mockPrisma as any).classPeriod = { findMany: jest.fn().mockResolvedValue([{ id: 'p1' }]) };

      const blocks = await service.getDailySchedule('2026-06-24', teacher as any);

      expect(blocks).toHaveLength(1);
      expect(blocks[0]).toMatchObject({
        startTime: '09:00',
        endTime: '09:30',
        originalStartTime: '08:00',
        isWinterSchedule: true,
      });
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
        academicYear: {
          year: 2026,
          status: 'ACTIVE',
          startDate: new Date('2026-02-01'),
          endDate: new Date('2026-12-10'),
        },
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

    describe('límites de la licencia', () => {
      const regente = {
        userId: 'reg-1',
        role: 'REGENTE',
        permissions: [SystemPermissions.MANAGE_ALL_ATTENDANCE],
      } as any;
      beforeEach(() => {
        mockPrisma.enrollment.findUnique.mockResolvedValue({
          id: 'enr-1',
          student: { names: 'Mateo', lastNamePaterno: 'Perez' },
          academicYear: {
            year: 2026,
            status: 'ACTIVE',
            startDate: new Date('2026-02-01'),
            endDate: new Date('2026-12-10'),
          },
        });
      });

      it('rechaza fechas fuera de la gestión de la inscripción', async () => {
        await expect(
          service.createJustificationRange(
            { enrollmentId: 'enr-1', startDate: '2025-10-01', endDate: '2025-10-03', reason: 'Licencia' } as any,
            regente,
          ),
        ).rejects.toThrow('Las fechas deben estar dentro de la gestión 2026 (1/2/2026 al 10/12/2026).');
        expect(mockPrisma.attendanceJustification.create).not.toHaveBeenCalled();
      });

      it('rechaza una licencia que se cruza con otra del mismo estudiante', async () => {
        mockPrisma.attendanceJustification.findFirst.mockResolvedValueOnce({
          startDate: new Date('2026-06-01'),
          endDate: new Date('2026-06-03'),
        });
        await expect(
          service.createJustificationRange(
            { enrollmentId: 'enr-1', startDate: '2026-06-02', endDate: '2026-06-05', reason: 'Licencia' } as any,
            regente,
          ),
        ).rejects.toThrow('Ya hay una licencia del 1/6/2026 al 3/6/2026 que se cruza con estas fechas.');
        expect(mockPrisma.attendanceJustification.create).not.toHaveBeenCalled();
      });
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

  describe('Plazo de 5 días hábiles para justificar (art. 26.III)', () => {
    const adminUser = {
      userId: 'admin-1',
      permissions: [SystemPermissions.MANAGE_ALL_ATTENDANCE],
    };
    const guardianEnrollment = {
      id: 'enr-1',
      student: { names: 'Mateo', lastNamePaterno: 'Perez' },
      classroom: { grade: '1ro', section: 'A', level: 'SECUNDARIA', shift: 'MANANA' },
    };

    it('acepta la solicitud del tutor dentro del plazo (y licencias anticipadas)', async () => {
      mockPrisma.enrollment.findFirst.mockResolvedValue(guardianEnrollment);
      mockPrisma.attendanceJustification.create.mockResolvedValue({ id: 'j-1' });

      await expect(
        service.createGuardianJustificationRequest('stu-1', {
          startDate: '2026-06-01',
          endDate: '2026-06-02',
          reason: 'Consulta médica',
        }),
      ).resolves.toEqual({ id: 'j-1' });
      await expect(
        service.createGuardianJustificationRequest('stu-1', {
          startDate: '2026-06-15',
          endDate: '2026-06-15',
          reason: 'Viaje familiar',
        }),
      ).resolves.toEqual({ id: 'j-1' });
      expect(mockSeasons.justificationWindow).toHaveBeenCalledWith('MANANA');
    });

    it('rechaza la solicitud del tutor fuera de plazo sin crear nada', async () => {
      mockPrisma.enrollment.findFirst.mockResolvedValue(guardianEnrollment);

      await expect(
        service.createGuardianJustificationRequest('stu-1', {
          startDate: '2026-05-29',
          endDate: '2026-06-01',
          reason: 'Consulta médica',
        }),
      ).rejects.toThrow(BadRequestException);
      expect(mockPrisma.attendanceJustification.create).not.toHaveBeenCalled();
    });

    it('el personal puede registrar fuera de plazo, pero queda marcado', async () => {
      mockPrisma.enrollment.findUnique.mockResolvedValue({
        id: 'enr-1',
        student: { names: 'Mateo', lastNamePaterno: 'Perez' },
        classroom: { shift: 'MANANA' },
        academicYear: {
          year: 2026,
          status: 'ACTIVE',
          startDate: new Date('2026-02-01'),
          endDate: new Date('2026-12-10'),
        },
      });
      mockPrisma.attendanceJustification.create.mockImplementation(async ({ data }: any) => ({
        id: 'j-2',
        ...data,
      }));
      mockPrisma.attendanceRecord.updateMany.mockResolvedValue({ count: 2 });

      const late = await service.createJustificationRange(
        { enrollmentId: 'enr-1', startDate: '2026-05-25', endDate: '2026-05-26', reason: 'Gripe' } as any,
        adminUser as any,
      );
      expect(late.outOfTime).toBe(true);
      expect(late.data.reason).toBe('Gripe [Fuera de plazo]');

      const onTime = await service.createJustificationRange(
        { enrollmentId: 'enr-1', startDate: '2026-06-03', endDate: '2026-06-03', reason: 'Gripe' } as any,
        adminUser as any,
      );
      expect(onTime.outOfTime).toBe(false);
      expect(onTime.data.reason).toBe('Gripe');
    });
  });

  describe('quitar un feriado que se repite', () => {
    const boss = { userId: 'u', permissions: ['manage:all:Attendance'] } as any;
    const holiday = (mockPrisma as any).holiday;
    beforeEach(() => {
      holiday.findUnique = jest.fn().mockResolvedValue({ id: 'h', academicYearId: 'y2026', isRecurring: true });
      holiday.update = jest.fn();
      holiday.delete = jest.fn();
    });

    it('desde otra gestión deja de repetirse, sin borrar el original', async () => {
      await service.deleteHoliday('h', boss, 'y2027');
      expect(holiday.update).toHaveBeenCalledWith({ where: { id: 'h' }, data: { isRecurring: false } });
      expect(holiday.delete).not.toHaveBeenCalled();
    });

    it('desde su propia gestión se elimina', async () => {
      await service.deleteHoliday('h', boss, 'y2026');
      expect(holiday.delete).toHaveBeenCalled();
      expect(holiday.update).not.toHaveBeenCalled();
    });
  });

  describe('Feriados de una gestión', () => {
    const director = {
      userId: 'dir-1',
      role: 'DIRECTOR',
      permissions: [SystemPermissions.MANAGE_ALL_ATTENDANCE],
    } as any;

    beforeEach(() => {
      (mockPrisma as any).academicYear = {
        findUnique: jest.fn().mockResolvedValue({ year: 2028 }),
      };
      (mockPrisma as any).holiday.findMany = jest.fn().mockResolvedValue([]);
      (mockPrisma as any).holiday.create = jest.fn(({ data }) => data);
    });

    it('rechaza una fecha fuera del año de la gestión', async () => {
      await expect(
        service.createHoliday(
          { name: 'Otro año', date: '2031-03-03', academicYearId: 'y-2028' },
          director,
        ),
      ).rejects.toThrow('La fecha del feriado debe estar dentro de la gestión 2028.');
      expect((mockPrisma as any).holiday.create).not.toHaveBeenCalled();
    });

    it('registra el feriado si la fecha cae en la gestión', async () => {
      const created = await service.createHoliday(
        { name: 'Día del Maestro', date: '2028-06-06', academicYearId: 'y-2028' },
        director,
      );
      expect(created.date.toISOString()).toBe('2028-06-06T00:00:00.000Z');
    });
  });

  it('la racha es de toda la gestión y solo acompaña al mes en curso', async () => {
    (mockPrisma as any).academicYear = {
      findFirst: jest.fn().mockResolvedValue({ id: 'y1', startDate: new Date('2026-02-01') }),
    };
    mockPrisma.enrollment.findFirst.mockResolvedValue({ id: 'e1' });
    mockPrisma.attendanceRecord.findMany.mockResolvedValue([]);
    mockEarlyAlerts.attendanceDays.mockResolvedValue(
      new Map([['e1', ['PRESENT', 'PRESENT', 'ABSENT', 'LATE'].map((status) => ({ day: '', status }))]]),
    );
    expect((await service.getAttendanceSummaryForStudent('s1')).streak).toEqual({ current: 1, best: 2 });
    expect(mockEarlyAlerts.attendanceDays).toHaveBeenCalledWith({ id: 'e1' }, new Date('2026-01-31'));
    expect((await service.getAttendanceSummaryForStudent('s1', '2020-03')).streak).toBeNull();
    expect(mockEarlyAlerts.attendanceDays).toHaveBeenCalledTimes(1);
  });
});

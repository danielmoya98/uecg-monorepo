import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { AttendanceService } from '../attendance.service';
import { AttendanceStatus } from '../../../prisma/generated/client';

/**
 * Escaneo QR en clase: solo alumnos del curso, solo en la hora del campanario,
 * sin doble marcado y con aviso cuando aparece un carnet de otro curso.
 * Horas en Bolivia (UTC-4). Tolerancias: atraso > 5 min, falta > 20 min.
 */
const CLASSROOM = '11111111-1111-4111-8111-111111111111';
const OTHER_CLASSROOM = '22222222-2222-4222-8222-222222222222';
const TA = '33333333-3333-4333-8333-333333333333';
const P1 = '44444444-4444-4444-8444-444444444444';
const P2 = '55555555-5555-4555-8555-555555555555';
const P3 = '66666666-6666-4666-8666-666666666666';

const lenguaje = {
  id: 'block_1',
  classroomId: CLASSROOM,
  classroom: { grade: 'CUARTO', section: 'A', level: 'PRIMARIA' },
  subjectName: 'Lenguaje',
  teacherAssignmentId: TA,
  startTime: '08:00',
  endTime: '08:40',
  classPeriodIds: [P1],
  coveredBy: null,
};
const matematica = {
  ...lenguaje,
  id: 'block_2',
  subjectName: 'Matemática',
  startTime: '08:40',
  endTime: '10:00',
  classPeriodIds: [P2, P3],
};

/** Hora de Bolivia del 2026-12-03 (jueves). */
const at = (hhmm: string) => new Date(`2026-12-03T${hhmm}:00-04:00`);

function setup(opts: { blocks?: any[]; enrollmentClassroom?: string; existing?: any[] } = {}) {
  const store = new Map<string, unknown>();
  const prisma: any = {
    trimester: { findFirst: jest.fn().mockResolvedValue({ academicYearId: 'y1' }) },
    holiday: { findMany: jest.fn().mockResolvedValue([]) },
    enrollment: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'enr1',
        classroomId: opts.enrollmentClassroom ?? CLASSROOM,
        student: { names: 'Lucía Fernanda', lastNamePaterno: 'Quispe' },
        classroom:
          (opts.enrollmentClassroom ?? CLASSROOM) === CLASSROOM
            ? { grade: 'CUARTO', section: 'A', level: 'PRIMARIA' }
            : { grade: 'QUINTO', section: 'B', level: 'PRIMARIA' },
      }),
    },
    attendanceRecord: {
      findMany: jest.fn().mockResolvedValue(opts.existing ?? []),
      create: jest.fn((args) => args),
      update: jest.fn((args) => args),
    },
    attendanceJustification: { findFirst: jest.fn().mockResolvedValue(null) },
    $transaction: jest.fn(async (ops: unknown[]) => ops),
  };
  const identity = { validateQrToken: jest.fn().mockResolvedValue('student-1') };
  const events = { emit: jest.fn() };
  const config = {
    getOrNull: jest.fn().mockResolvedValue({
      enableQrAttendance: true,
      lateToleranceMinutes: 5,
      absentToleranceMinutes: 20,
    }),
  };
  const cache = {
    get: jest.fn(async (k: string) => store.get(k)),
    set: jest.fn(async (k: string, v: unknown) => void store.set(k, v)),
  };
  const service = new AttendanceService(
    prisma,
    identity as never,
    events as never,
    config as never,
    cache as never,
    {} as never,
    {} as never,
  );
  jest.spyOn(service, 'getDailySchedule').mockResolvedValue(opts.blocks ?? [lenguaje, matematica]);
  return { service, prisma, identity, events, config };
}

const teacher = { userId: 'teacher-1', permissions: ['create:own:Attendance'] } as any;
const scan = (extra: Record<string, unknown> = {}) => ({
  qrToken: 'student-1:1:abcdef1234',
  classPeriodIds: [P1],
  classroomId: CLASSROOM,
  teacherAssignmentId: TA,
  ...extra,
});
const codeOf = async (p: Promise<unknown>) => {
  try {
    await p;
    return 'OK';
  } catch (e: any) {
    return e.errorCode ?? e.constructor.name;
  }
};

describe('Escaneo QR de asistencia', () => {
  beforeEach(() => jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] }));
  afterEach(() => jest.useRealTimers());

  describe('hora del campanario', () => {
    it('a tiempo: presente, con la materia del bloque, y avisa al apoderado', async () => {
      jest.setSystemTime(at('08:02'));
      const { service, prisma, events } = setup();
      const res: any = await service.registerScan(scan() as any, teacher);
      expect(res.data.status).toBe(AttendanceStatus.PRESENT);
      expect(prisma.attendanceRecord.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ classPeriodId: P1, teacherAssignmentId: TA, status: 'PRESENT' }),
      });
      expect(events.emit).toHaveBeenCalledWith('attendance.qr.scanned', expect.any(Object));
    });

    it('se abre 10 min antes del inicio; antes de eso se rechaza', async () => {
      jest.setSystemTime(at('07:50'));
      expect(await codeOf(setup().service.registerScan(scan() as any, teacher))).toBe('OK');
      jest.setSystemTime(at('07:49'));
      const { service, identity, prisma } = setup();
      expect(await codeOf(service.registerScan(scan() as any, teacher))).toBe('SCAN_TOO_EARLY');
      expect(identity.validateQrToken).not.toHaveBeenCalled();
      expect(prisma.attendanceRecord.create).not.toHaveBeenCalled();
    });

    it('terminada la clase ya no se registra (ni de noche)', async () => {
      for (const t of ['08:41', '23:00']) {
        jest.setSystemTime(at(t));
        const { service, prisma } = setup();
        expect(await codeOf(service.registerScan(scan() as any, teacher))).toBe('SCAN_CLASS_ENDED');
        expect(prisma.attendanceRecord.create).not.toHaveBeenCalled();
      }
    });

    it('justo al terminar (08:40) todavía se acepta', async () => {
      jest.setSystemTime(at('08:40'));
      expect(await codeOf(setup().service.registerScan(scan() as any, teacher))).toBe('OK');
    });

    it('atraso pasada la tolerancia y falta pasado el límite', async () => {
      jest.setSystemTime(at('08:10'));
      const late: any = await setup().service.registerScan(scan() as any, teacher);
      expect(late.data.status).toBe(AttendanceStatus.LATE);
      expect(late.data.minutesLate).toBe(10);

      jest.setSystemTime(at('08:25'));
      const absent: any = await setup().service.registerScan(scan() as any, teacher);
      expect(absent.data.status).toBe(AttendanceStatus.ABSENT);
      expect(absent.message).toContain('cuenta como falta');
    });

    it('llegada fuera de tolerancia con licencia vigente queda justificada', async () => {
      jest.setSystemTime(at('08:25'));
      const { service, prisma } = setup();
      prisma.attendanceJustification.findFirst.mockResolvedValue({ id: 'j1', reason: 'Cita médica' });
      const res: any = await service.registerScan(scan() as any, teacher);
      expect(res.data.status).toBe(AttendanceStatus.EXCUSED);
    });

    it('con licencia pero presente a tiempo, cuenta su presencia', async () => {
      jest.setSystemTime(at('08:01'));
      const { service, prisma } = setup();
      prisma.attendanceJustification.findFirst.mockResolvedValue({ id: 'j1', reason: 'Cita médica' });
      const res: any = await service.registerScan(scan() as any, teacher);
      expect(res.data.status).toBe(AttendanceStatus.PRESENT);
    });

    it('feriado (de la fecha o recurrente) no permite registrar', async () => {
      jest.setSystemTime(at('08:02'));
      for (const holiday of [
        { name: 'Aniversario', date: new Date('2026-12-03T00:00:00Z'), isRecurring: false },
        { name: 'Fiesta local', date: new Date('2019-12-03T00:00:00Z'), isRecurring: true },
      ]) {
        const { service, prisma } = setup();
        prisma.holiday.findMany.mockResolvedValue([holiday]);
        expect(await codeOf(service.registerScan(scan() as any, teacher))).toBe('NO_CLASSES_TODAY');
      }
    });

    it('un feriado recurrente de otro día no bloquea', async () => {
      jest.setSystemTime(at('08:02'));
      const { service, prisma } = setup();
      prisma.holiday.findMany.mockResolvedValue([
        { name: 'Otro', date: new Date('2019-05-01T00:00:00Z'), isRecurring: true },
      ]);
      expect(await codeOf(service.registerScan(scan() as any, teacher))).toBe('OK');
    });
  });

  describe('clase y curso', () => {
    it('estudiante de otro curso: no se registra, se avisa a Dirección una sola vez', async () => {
      jest.setSystemTime(at('08:02'));
      const { service, prisma, events } = setup({ enrollmentClassroom: OTHER_CLASSROOM });
      const first: any = await service.registerScan(scan() as any, teacher).catch((e) => e);
      expect(first.errorCode).toBe('STUDENT_NOT_IN_CLASS');
      expect(first.getStatus()).toBe(409);
      expect(first.message).toContain('QUINTO "B"');
      await service.registerScan(scan() as any, teacher).catch(() => {});
      expect(prisma.attendanceRecord.create).not.toHaveBeenCalled();
      const foreign = events.emit.mock.calls.filter((c) => c[0] === 'attendance.qr.foreign-student');
      expect(foreign).toHaveLength(1);
      expect(foreign[0][1]).toEqual(expect.objectContaining({ ownLabel: 'QUINTO "B" PRIMARIA', subjectName: 'Lenguaje' }));
    });

    it('el curso lo decide el horario del servidor, no el cliente: sin classroomId también rechaza al ajeno', async () => {
      jest.setSystemTime(at('08:02'));
      const { service } = setup({ enrollmentClassroom: OTHER_CLASSROOM });
      expect(
        await codeOf(service.registerScan(scan({ classroomId: undefined, teacherAssignmentId: undefined }) as any, teacher)),
      ).toBe('STUDENT_NOT_IN_CLASS');
    });

    it('un periodo que no está en el horario de hoy (o de otro curso) se rechaza', async () => {
      jest.setSystemTime(at('08:02'));
      expect(
        await codeOf(setup().service.registerScan(scan({ classPeriodIds: ['77777777-7777-4777-8777-777777777777'] }) as any, teacher)),
      ).toBe('CLASS_NOT_SCHEDULED');
      expect(await codeOf(setup().service.registerScan(scan({ classroomId: OTHER_CLASSROOM }) as any, teacher))).toBe(
        'CLASS_NOT_SCHEDULED',
      );
    });

    it('sin clase elegida usa la clase en curso; si no hay, lo dice', async () => {
      jest.setSystemTime(at('09:00'));
      const { service, prisma } = setup();
      const res: any = await service.registerScan({ qrToken: 'student-1:1:abcdef1234' } as any, teacher);
      expect(res.data.subjectName).toBe('Matemática');
      expect(prisma.attendanceRecord.create).toHaveBeenCalledTimes(2); // doble periodo

      jest.setSystemTime(at('12:00'));
      expect(await codeOf(setup().service.registerScan({ qrToken: 'x' } as any, teacher))).toBe('NO_CLASS_NOW');
    });

    it('si hay dos clases en curso y no se eligió, pide elegir', async () => {
      jest.setSystemTime(at('08:05'));
      const otherCourse = { ...lenguaje, id: 'block_3', classroomId: OTHER_CLASSROOM };
      const { service } = setup({ blocks: [lenguaje, otherCourse] });
      expect(await codeOf(service.registerScan({ qrToken: 'x' } as any, teacher))).toBe('CHOOSE_CLASS');
    });

    it('el titular reemplazado por un suplente no registra', async () => {
      jest.setSystemTime(at('08:02'));
      const { service } = setup({ blocks: [{ ...lenguaje, coveredBy: 'Ana Suplente' }] });
      await expect(service.registerScan(scan() as any, teacher)).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('sin inscripción activa en la gestión se rechaza', async () => {
      jest.setSystemTime(at('08:02'));
      const { service, prisma } = setup();
      prisma.enrollment.findFirst.mockResolvedValue(null);
      await expect(service.registerScan(scan() as any, teacher)).rejects.toBeInstanceOf(BadRequestException);
    });

    it('QR adulterado o revocado no llega a registrar', async () => {
      jest.setSystemTime(at('08:02'));
      const { service, identity, prisma } = setup();
      identity.validateQrToken.mockRejectedValue(new BadRequestException('Firma de QR adulterada (Posible Fraude).'));
      await expect(service.registerScan(scan() as any, teacher)).rejects.toThrow('adulterada');
      expect(prisma.attendanceRecord.create).not.toHaveBeenCalled();
    });

    it('QR desactivado en la institución o sin trimestre abierto', async () => {
      jest.setSystemTime(at('08:02'));
      const off = setup();
      off.config.getOrNull.mockResolvedValue({ enableQrAttendance: false });
      await expect(off.service.registerScan(scan() as any, teacher)).rejects.toBeInstanceOf(ForbiddenException);
      const closed = setup();
      closed.prisma.trimester.findFirst.mockResolvedValue(null);
      await expect(closed.service.registerScan(scan() as any, teacher)).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('doble marcado', () => {
    it('ya registrado: no se pisa y dice cuándo', async () => {
      jest.setSystemTime(at('08:12'));
      const { service, prisma, events } = setup({
        existing: [{ id: 'r1', classPeriodId: P1, status: 'PRESENT', timestamp: at('08:01') }],
      });
      const res: any = await service.registerScan(scan() as any, teacher);
      expect(res.data.alreadyRegistered).toBe(true);
      expect(res.data.status).toBe('PRESENT');
      expect(res.message).toContain('08:01');
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(events.emit).not.toHaveBeenCalled();
    });

    it('tenía falta (lista manual o cierre automático) y llega en clase: se corrige', async () => {
      jest.setSystemTime(at('08:10'));
      const { service, prisma } = setup({
        existing: [{ id: 'r1', classPeriodId: P1, status: 'ABSENT', timestamp: at('08:00') }],
      });
      const res: any = await service.registerScan(scan() as any, teacher);
      expect(prisma.attendanceRecord.update).toHaveBeenCalledWith({
        where: { id: 'r1' },
        data: expect.objectContaining({ status: 'LATE' }),
      });
      expect(res.data.corrected).toBe(true);
    });

    it('tenía falta y su llegada también es falta: queda como estaba', async () => {
      jest.setSystemTime(at('08:30'));
      const { service, prisma } = setup({
        existing: [{ id: 'r1', classPeriodId: P1, status: 'ABSENT', timestamp: at('08:00') }],
      });
      const res: any = await service.registerScan(scan() as any, teacher);
      expect(res.data.alreadyRegistered).toBe(true);
      expect(prisma.attendanceRecord.update).not.toHaveBeenCalled();
    });

    it('doble periodo con un periodo ya marcado: solo completa el que falta', async () => {
      jest.setSystemTime(at('08:45'));
      const { service, prisma } = setup({
        existing: [{ id: 'r2', classPeriodId: P2, status: 'PRESENT', timestamp: at('08:41') }],
      });
      await service.registerScan(scan({ classPeriodIds: [P2, P3] }) as any, teacher);
      expect(prisma.attendanceRecord.create).toHaveBeenCalledTimes(1);
      expect(prisma.attendanceRecord.create).toHaveBeenCalledWith({ data: expect.objectContaining({ classPeriodId: P3 }) });
    });

    it('dos lectores a la vez: el segundo recibe "ya registrado", no un error', async () => {
      jest.setSystemTime(at('08:02'));
      const { service, prisma } = setup();
      prisma.$transaction.mockRejectedValue(Object.assign(new Error('unique'), { code: 'P2002' }));
      const res: any = await service.registerScan(scan() as any, teacher);
      expect(res.data.alreadyRegistered).toBe(true);
    });
  });
});

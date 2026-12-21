import { AttendanceCronService } from '../attendance.cron';
import { Shift } from '../../../prisma/generated/client';

const memoryCache = () => {
  const store = new Map<string, unknown>();
  return {
    get: jest.fn(async (k: string) => store.get(k)),
    set: jest.fn(async (k: string, v: unknown) => void store.set(k, v)),
  };
};

/** Cierre automático del turno: faltas a quien no se registró en el primer periodo. */
describe('AttendanceCronService · cierre automático', () => {
  const build = (enrolled: string[], present: string[]) => {
    const prisma = {
      trimester: { findFirst: jest.fn().mockResolvedValue({ academicYearId: 'y1' }) },
      holiday: { findMany: jest.fn().mockResolvedValue([]) },
      enrollment: { findMany: jest.fn().mockResolvedValue(enrolled.map((id) => ({ id }))) },
      classPeriod: { findFirst: jest.fn().mockResolvedValue({ id: 'p1', name: '1er periodo' }) },
      attendanceRecord: {
        findMany: jest.fn().mockResolvedValue(present.map((enrollmentId) => ({ enrollmentId }))),
        createMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      attendanceJustification: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const seasons = { forDay: jest.fn().mockResolvedValue({ closure: () => null }) };
    const cron = new AttendanceCronService(prisma as never, seasons as never, { emit: jest.fn() } as never, memoryCache() as never);
    return { cron, prisma };
  };

  it('marca ausentes solo a los que faltaron cuando hubo toma de asistencia', async () => {
    const { cron, prisma } = build(['e1', 'e2', 'e3'], ['e1']);
    await cron.handleMorningClosing();
    const data = prisma.attendanceRecord.createMany.mock.calls[0][0].data;
    expect(data.map((d: { enrollmentId: string }) => d.enrollmentId)).toEqual(['e2', 'e3']);
  });

  it('no marca faltas en un feriado que se repite, aunque sea de otra gestión', async () => {
    const { cron, prisma } = build(['e1', 'e2'], ['e1']);
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/La_Paz' }).format(new Date());
    prisma.holiday.findMany.mockResolvedValue([
      { id: 'h', name: 'Anual', date: new Date(`2020${today.slice(4)}T00:00:00Z`), academicYearId: 'otra', isRecurring: true },
    ] as never);
    await cron.handleMorningClosing();
    expect(prisma.attendanceRecord.createMany).not.toHaveBeenCalled();
  });

  it('si nadie del turno tiene registro, no marca a todo el colegio como ausente', async () => {
    const { cron, prisma } = build(['e1', 'e2', 'e3'], []);
    await cron.handleMorningClosing();
    expect(prisma.attendanceRecord.createMany).not.toHaveBeenCalled();
    expect(prisma.enrollment.findMany.mock.calls[0][0].where.classroom.shift).toBe(Shift.MANANA);
  });
});

/** Vigilante: clase terminada hace más de 15 min sin ningún registro. */
describe('AttendanceCronService · aviso de clase sin registrar', () => {
  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
    jest.setSystemTime(new Date('2026-12-02T15:00:00Z')); // miércoles 11:00 en La Paz
  });
  afterEach(() => jest.useRealTimers());

  const build = (cache: ReturnType<typeof memoryCache>, ids = ['p1']) => {
    const ends: Record<string, string> = { p1: '08:40', p2: '09:20', p3: '10:50' };
    const slots = ids.map((id) => ({
      dayOfWeek: 3,
      classroomId: 'c1',
      classPeriodId: id,
      teacherAssignmentId: 'ta1',
      classPeriod: { id, shift: 'MANANA', name: `Periodo ${id[1]}`, endTime: ends[id] },
      classroom: { grade: 'PRIMERO', section: 'A' },
      teacherAssignment: { teacher: { id: 't1', fullName: 'Docente', email: 'd@x' }, subject: { name: 'Lenguaje' } },
    }));
    const prisma = {
      trimester: { findFirst: jest.fn().mockResolvedValue({ academicYearId: 'y1' }) },
      holiday: { findMany: jest.fn().mockResolvedValue([]) },
      scheduleSlot: { findMany: jest.fn().mockResolvedValue(slots) },
      classPeriod: { findMany: jest.fn().mockResolvedValue(['p1', 'p2', 'p3'].map((id) => ({ id, shift: 'MANANA' }))) },
      attendanceRecord: { findFirst: jest.fn().mockResolvedValue(null) },
      teacherSubstitution: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    const seasons = {
      forDay: jest.fn().mockResolvedValue({ closure: () => null, time: (p: { endTime: string }) => ({ endTime: p.endTime }) }),
    };
    const events = { emit: jest.fn() };
    return { cron: new AttendanceCronService(prisma as never, seasons as never, events as never, cache as never), events, prisma };
  };

  it('avisa al docente una sola vez por clase y día', async () => {
    const { cron, events } = build(memoryCache());
    await cron.monitorUnregisteredClassPeriods();
    await cron.monitorUnregisteredClassPeriods();
    await cron.monitorUnregisteredClassPeriods();
    expect(events.emit).toHaveBeenCalledTimes(1);
    expect(events.emit).toHaveBeenCalledWith('attendance.period.unregistered', expect.objectContaining({ classPeriodId: 'p1' }));
  });

  it('un bloque de periodos seguidos recibe un solo aviso, al terminar el último', async () => {
    const { cron, events, prisma } = build(memoryCache(), ['p1', 'p2', 'p3']);
    await cron.monitorUnregisteredClassPeriods(); // 11:00: el último terminó a las 10:50
    expect(events.emit).not.toHaveBeenCalled();

    jest.setSystemTime(new Date('2026-12-02T15:05:00Z'));
    await cron.monitorUnregisteredClassPeriods();
    expect(events.emit).toHaveBeenCalledTimes(1);
    expect(events.emit.mock.calls[0][1]).toMatchObject({ classPeriodId: 'p1', periodName: 'Periodo 1 a Periodo 3' });
    // Basta un registro en cualquiera de sus periodos, pero no las faltas automáticas ni las licencias.
    expect(prisma.attendanceRecord.findFirst.mock.calls[0][0].where).toMatchObject({
      classPeriodId: { in: ['p1', 'p2', 'p3'] },
      method: { not: 'SYSTEM_AUTO' },
      status: { not: 'EXCUSED' },
    });
  });

  it('la misma materia separada por otra son dos clases', async () => {
    const { cron, events } = build(memoryCache(), ['p1', 'p3']);
    jest.setSystemTime(new Date('2026-12-02T15:05:00Z'));
    await cron.monitorUnregisteredClassPeriods();
    expect(events.emit).toHaveBeenCalledTimes(2);
  });

  it('si Redis falla, avisa igual (mejor de más que nunca)', async () => {
    const cache = memoryCache();
    cache.get.mockRejectedValue(new Error('redis caído'));
    const { cron, events } = build(cache);
    await cron.monitorUnregisteredClassPeriods();
    expect(events.emit).toHaveBeenCalledTimes(1);
  });
});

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
      holiday: { findFirst: jest.fn().mockResolvedValue(null) },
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

  it('si nadie del turno tiene registro, no marca a todo el colegio como ausente', async () => {
    const { cron, prisma } = build(['e1', 'e2', 'e3'], []);
    await cron.handleMorningClosing();
    expect(prisma.attendanceRecord.createMany).not.toHaveBeenCalled();
    expect(prisma.enrollment.findMany.mock.calls[0][0].where.classroom.shift).toBe(Shift.MANANA);
  });
});

/** Vigilante: periodo terminado hace más de 15 min sin ningún registro. */
describe('AttendanceCronService · aviso de periodo sin registrar', () => {
  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
    jest.setSystemTime(new Date('2026-12-02T15:00:00Z')); // miércoles 11:00 en La Paz
  });
  afterEach(() => jest.useRealTimers());

  const build = (cache: ReturnType<typeof memoryCache>) => {
    const slot = {
      classroomId: 'c1',
      classPeriodId: 'p1',
      teacherAssignmentId: 'ta1',
      classPeriod: { isBreak: false, shift: 'MANANA', name: '1er periodo', endTime: '08:40' },
      classroom: { grade: 'PRIMERO', section: 'A' },
      teacherAssignment: { teacher: { id: 't1', fullName: 'Docente', email: 'd@x' }, subject: { name: 'Lenguaje' } },
    };
    const prisma = {
      trimester: { findFirst: jest.fn().mockResolvedValue({ academicYearId: 'y1' }) },
      holiday: { findFirst: jest.fn().mockResolvedValue(null) },
      scheduleSlot: { findMany: jest.fn().mockResolvedValue([slot]) },
      attendanceRecord: { findFirst: jest.fn().mockResolvedValue(null) },
      teacherSubstitution: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    const seasons = {
      forDay: jest.fn().mockResolvedValue({ closure: () => null, time: (p: { endTime: string }) => ({ endTime: p.endTime }) }),
    };
    const events = { emit: jest.fn() };
    return { cron: new AttendanceCronService(prisma as never, seasons as never, events as never, cache as never), events };
  };

  it('avisa al docente una sola vez por curso, periodo y día', async () => {
    const { cron, events } = build(memoryCache());
    await cron.monitorUnregisteredClassPeriods();
    await cron.monitorUnregisteredClassPeriods();
    await cron.monitorUnregisteredClassPeriods();
    expect(events.emit).toHaveBeenCalledTimes(1);
    expect(events.emit).toHaveBeenCalledWith('attendance.period.unregistered', expect.objectContaining({ classPeriodId: 'p1' }));
  });

  it('si Redis falla, avisa igual (mejor de más que nunca)', async () => {
    const cache = memoryCache();
    cache.get.mockRejectedValue(new Error('redis caído'));
    const { cron, events } = build(cache);
    await cron.monitorUnregisteredClassPeriods();
    expect(events.emit).toHaveBeenCalledTimes(1);
  });
});

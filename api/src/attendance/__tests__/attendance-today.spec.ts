import { DaySeasons } from '../../calendar-seasons/calendar-seasons.service';
import { AttendanceTodayService } from '../attendance-today.service';

/** Resumen de hoy: las clases se cuentan por bloque, como se toma la asistencia. */
describe('AttendanceTodayService · clases del día', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date('2026-06-10T15:05:00Z') }); // miércoles 11:05 en La Paz
  });
  afterEach(() => jest.useRealTimers());

  const times: Record<string, [string, string]> = {
    p1: ['08:00', '08:40'],
    p2: ['08:40', '09:20'],
    p3: ['09:40', '10:20'],
    p4: ['10:20', '11:20'],
  };
  const slot = (id: string, teacherAssignmentId: string, subject: string) => ({
    dayOfWeek: 3,
    classroomId: 'c1',
    classPeriodId: id,
    teacherAssignmentId,
    classPeriod: { id, shift: 'MANANA', name: `Periodo ${id[1]}`, startTime: times[id][0], endTime: times[id][1] },
    classroom: { id: 'c1', grade: 'PRIMERO', section: 'A', level: 'PRIMARIA' },
    teacherAssignment: { subject: { name: subject }, teacher: { fullName: 'Docente' } },
  });
  const summary = (records: { classPeriodId: string; status: string; method: string }[]) => {
    const prisma = {
      academicYear: { findFirst: jest.fn().mockResolvedValue({ id: 'y1' }) },
      holiday: { findFirst: jest.fn().mockResolvedValue(null) },
      scheduleSlot: {
        findMany: jest.fn().mockResolvedValue([
          slot('p1', 'mate', 'Matemática'),
          slot('p2', 'mate', 'Matemática'),
          slot('p3', 'leng', 'Lenguaje'),
          slot('p4', 'leng', 'Lenguaje'),
        ]),
      },
      classPeriod: { findMany: jest.fn().mockResolvedValue(Object.keys(times).map((id) => ({ id, shift: 'MANANA' }))) },
      enrollment: {
        findMany: jest.fn().mockResolvedValue([{ id: 'e1', classroomId: 'c1', student: { id: 's1', names: 'Estudiante' } }]),
      },
      attendanceRecord: {
        findMany: jest.fn().mockResolvedValue(records.map((r) => ({ ...r, enrollmentId: 'e1', classPeriod: { order: 1, name: 'P' } }))),
      },
    };
    const seasons = { forDay: (iso: string) => Promise.resolve(new DaySeasons(iso, [])) };
    return new AttendanceTodayService(prisma as never, seasons as never).getTodaySummary() as Promise<any>;
  };

  it('un bloque sin asistencia sale una sola vez, y el que sigue en curso no se reclama', async () => {
    const res = await summary([]);
    expect(res.periods).toEqual({ total: 2, ended: 1, inProgress: 1, registered: 0, unregisteredCount: 1 });
    expect(res.unregistered).toMatchObject([{ subject: 'Matemática', period: 'Periodo 1 a Periodo 2', endTime: '09:20' }]);
  });

  it('basta el registro de un periodo del bloque', async () => {
    const res = await summary([{ classPeriodId: 'p1', status: 'PRESENT', method: 'MANUAL' }]);
    expect(res.periods).toMatchObject({ registered: 1, unregisteredCount: 0 });
  });

  it('las faltas automáticas y las licencias no cuentan como lista tomada', async () => {
    const res = await summary([
      { classPeriodId: 'p1', status: 'ABSENT', method: 'SYSTEM_AUTO' },
      { classPeriodId: 'p2', status: 'EXCUSED', method: 'MANUAL' },
    ]);
    expect(res.periods).toMatchObject({ registered: 0, unregisteredCount: 1 });
  });
});

import { AttendanceCronService } from '../attendance.cron';
import { Shift } from '../../../prisma/generated/client';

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
    const cron = new AttendanceCronService(prisma as never, seasons as never, { emit: jest.fn() } as never);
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

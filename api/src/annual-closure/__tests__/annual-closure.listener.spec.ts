import { AnnualClosureListener } from '../annual-closure.listener';
import { PromotionStatus } from '../../../prisma/generated/client';

describe('AnnualClosureListener', () => {
  const prisma = { enrollment: { findMany: jest.fn() } };
  const notifications = { createNotification: jest.fn().mockResolvedValue({}) };
  const listener = new AnnualClosureListener(prisma as any, notifications as any);

  beforeEach(() => jest.clearAllMocks());

  it('avisa al estudiante y a sus tutores activos con su resultado', async () => {
    prisma.enrollment.findMany.mockResolvedValue([
      {
        id: 'enr-1',
        academicYear: { year: 2026 },
        student: {
          id: 'stu-1',
          names: 'Ana María',
          user: { id: 'u-ana', status: 'ACTIVE' },
          guardians: [
            { guardian: { user: { id: 'u-mama', status: 'ACTIVE' } } },
            { guardian: { user: { id: 'u-papa', status: 'INACTIVE' } } },
            { guardian: { user: null } },
          ],
        },
      },
    ]);

    await listener.onDictamen({
      academicYearId: 'ay',
      results: [{ enrollmentId: 'enr-1', status: PromotionStatus.RETENIDO }],
    });

    const calls = notifications.createNotification.mock.calls;
    expect(calls.map((c) => c[0])).toEqual(['u-ana', 'u-mama']);
    expect(calls[0][1]).toEqual(
      expect.objectContaining({
        type: 'WARNING',
        title: 'Resultado de la gestión 2026: Retenido',
        metadata: { type: 'ANNUAL_DICTAMEN', studentId: 'stu-1', status: 'RETENIDO' },
      }),
    );
    expect(calls[1][1].title).toBe('Ana: Retenido en la gestión 2026');
  });

  it('en Primaria el aviso de promovido nombra las materias con refuerzo', async () => {
    prisma.enrollment.findMany.mockResolvedValue([
      {
        id: 'enr-p',
        academicYear: { year: 2026 },
        student: {
          id: 'stu-p',
          names: 'Luis',
          user: null,
          guardians: [{ guardian: { user: { id: 'u-mama', status: 'ACTIVE' } } }],
        },
      },
    ]);

    await listener.onDictamen({
      academicYearId: 'ay',
      results: [{ enrollmentId: 'enr-p', status: PromotionStatus.PROMOVIDO, reinforcement: ['Matemáticas'] }],
    });

    const [[userId, body]] = notifications.createNotification.mock.calls;
    expect(userId).toBe('u-mama');
    expect(body).toEqual(
      expect.objectContaining({
        type: 'SUCCESS',
        title: 'Luis: Promovido en la gestión 2026',
        message: 'Ya puede ver el boletín anual de Luis con la nota final de cada materia. Requiere refuerzo pedagógico en: Matemáticas.',
      }),
    );
  });

  it('un fallo de base de datos no rompe el dictamen', async () => {
    prisma.enrollment.findMany.mockRejectedValue(new Error('db caída'));
    await expect(
      listener.onDictamen({ academicYearId: 'ay', results: [{ enrollmentId: 'x', status: PromotionStatus.PROMOVIDO }] }),
    ).resolves.toBeUndefined();
  });
});

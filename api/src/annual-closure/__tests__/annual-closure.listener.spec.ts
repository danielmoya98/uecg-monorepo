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

  it('un fallo de base de datos no rompe el dictamen', async () => {
    prisma.enrollment.findMany.mockRejectedValue(new Error('db caída'));
    await expect(
      listener.onDictamen({ academicYearId: 'ay', results: [{ enrollmentId: 'x', status: PromotionStatus.PROMOVIDO }] }),
    ).resolves.toBeUndefined();
  });
});

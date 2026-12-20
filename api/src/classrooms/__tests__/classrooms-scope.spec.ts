import { ClassroomsService } from '../classrooms.service';

describe('Cursos · ?scope=all', () => {
  const run = async (permissions: string[], scope?: 'all') => {
    const keys: string[] = [];
    const prisma: any = {
      classroom: { findMany: jest.fn(async () => []), count: jest.fn(async () => 0) },
      $transaction: jest.fn(async (ops: Promise<unknown>[]) => Promise.all(ops)),
    };
    const cache = { get: jest.fn(async (k: string) => void keys.push(k)), set: jest.fn(), del: jest.fn() };
    const service = Object.create(ClassroomsService.prototype);
    Object.assign(service, { prisma, cacheManager: cache, activeCacheKeys: new Set(), logger: { log: jest.fn(), error: jest.fn() } });
    await service.findAll({ page: 1, limit: 10, scope }, { userId: 'u1', permissions });
    return { where: JSON.stringify(prisma.classroom.findMany.mock.calls[0][0].where), key: keys[0] };
  };
  const ATTENDANCE = 'manage:all:Attendance';

  it('un docente con la asistencia delegada ve todos los cursos solo si lo pide', async () => {
    expect((await run([ATTENDANCE])).where).toContain('u1');
    expect((await run([ATTENDANCE], 'all')).where).not.toContain('u1');
  });

  it('pedirlo sin el permiso no amplía nada, ni reutiliza la lista guardada cuando lo tenía', async () => {
    const without = await run(['read:own:Student'], 'all');
    expect(without.where).toContain('u1');
    expect(without.key).not.toBe((await run([ATTENDANCE], 'all')).key);
  });
});

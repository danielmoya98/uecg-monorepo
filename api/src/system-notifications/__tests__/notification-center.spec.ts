import { SystemNotificationsService } from '../system-notifications.service';
import { categoryOf } from '../notification-category';

function build(rows: { id: string }[] = []) {
  const notification = {
    findMany: jest.fn(async ({ take }: any) => rows.slice(0, take)),
    groupBy: jest.fn(async () => [{ category: 'ATTENDANCE', _count: { _all: 2 } }]),
    updateMany: jest.fn(async () => ({ count: rows.length })),
    create: jest.fn(async ({ data }: any) => ({ id: 'n', ...data })),
  };
  const service = new SystemNotificationsService(
    { notification } as never,
    { sendToUser: jest.fn() } as never,
    { isReady: false } as never,
  );
  return { service, notification };
}
const many = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `n${i}` }));

describe('Centro de notificaciones', () => {
  it.each([
    [{ metadata: { source: 'NOTICE_BROADCAST' }, link: '/grades' }, 'NOTICE'],
    [{ metadata: { type: 'PARENT_CITATION' } }, 'DISCIPLINE'],
    [{ metadata: { type: 'STUDENT_DEPARTURE' } }, 'ATTENDANCE'],
    [{ link: '/attendance?tab=justifications' }, 'ATTENDANCE'],
    [{ link: '/grades?panel=requests', metadata: { teacherName: 'x' } }, 'ACADEMIC'],
    [{ link: '/data-updates' }, 'ENROLLMENT'],
    [{ link: '/identity', metadata: { type: 'toString' } }, 'SYSTEM'],
    [{}, 'SYSTEM'],
  ])('clasifica %j', (n, category) => expect(categoryOf(n)).toBe(category));

  it('la categoría indicada manda: una tarea delegada es de Sistema aunque abra Inscripciones', async () => {
    const { service, notification } = build();
    const day = new Date('2026-12-20T04:00:00Z');
    await service.handleDelegationCreated({ userId: 'u', taskLabel: 'T', link: '/enrollments', startsAt: day, expiresAt: day });
    expect(notification.create.mock.calls[0][0].data.category).toBe('SYSTEM');
  });

  it('filtra solo lo del usuario y entrega el cursor si quedan más', async () => {
    const { service, notification } = build(many(3));
    const page = await service.center('u1', { state: 'unread', priority: 'high', category: 'ATTENDANCE', search: 'ana', limit: 2 });
    expect(page).toEqual({ items: [{ id: 'n0' }, { id: 'n1' }], nextCursor: 'n1', unread: { ATTENDANCE: 2 } });
    expect(notification.findMany.mock.calls[0][0].where).toMatchObject({
      userId: 'u1', read: false, category: 'ATTENDANCE', type: { in: ['CRITICAL', 'ACTION_REQUIRED'] },
    });
    expect((await service.center('u1', { limit: 3 })).nextCursor).toBeNull();
  });

  it('marcar todas respeta la categoría y devuelve cuáles para deshacer; si son demasiadas, ninguna', async () => {
    const few = build(many(2));
    expect(await few.service.markAllAsRead('u1', 'NOTICE')).toEqual({ count: 2, ids: ['n0', 'n1'] });
    expect(few.notification.findMany.mock.calls[0][0].where).toEqual({ userId: 'u1', read: false, category: 'NOTICE' });
    expect((await build(many(501)).service.markAllAsRead('u1')).ids).toEqual([]);
  });

  it('cambiar el estado nunca toca notificaciones de otra persona', async () => {
    const { service, notification } = build(many(1));
    await service.setRead('u1', ['n0'], false);
    expect(notification.updateMany).toHaveBeenCalledWith({ where: { userId: 'u1', id: { in: ['n0'] } }, data: { read: false } });
  });
});

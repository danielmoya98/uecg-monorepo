import { DelegationsService } from '../delegations.service';
import { DELEGATION_TASKS } from '../../auth/constants/delegation-tasks.constant';
import { todayInBolivia } from '../../calendar-seasons/calendar-seasons.service';

const role = (name: string, permissions: string[]) => ({
  name,
  permissions: permissions.map((p) => {
    const i = p.lastIndexOf(':');
    return { permission: { action: p.slice(0, i), subject: p.slice(i + 1) } };
  }),
});
const DIRECTOR = role('DIRECTOR', DELEGATION_TASKS.flatMap((t) => t.permissions));
const DOCENTE = role('DOCENTE', ['read:own:Student']);
const plus = (days: number) => todayInBolivia(new Date(Date.now() + days * 86_400_000));

function build(people: Record<string, { role: any; status?: string }>, { overlap = false, children = 1 } = {}) {
  const person = (id: string) => ({ id, fullName: id, status: 'ACTIVE', ...people[id] });
  const prisma: any = {
    user: { findUnique: jest.fn(async ({ where }: any) => (people[where.id] ? person(where.id) : null)) },
    studentGuardian: { count: jest.fn(async () => children) },
    permissionGrant: {
      findFirst: jest.fn(async () => (overlap ? { id: 'x' } : null)),
      create: jest.fn(async ({ data }: any) => ({
        id: 'g1', ...data, revokedAt: null, createdAt: new Date(),
        user: person(data.userId), grantedBy: person(data.grantedById), revokedBy: null,
      })),
      updateMany: jest.fn(async () => ({ count: 0 })),
      findMany: jest.fn(async () => []),
    },
  };
  const events = { emit: jest.fn() };
  return { service: new DelegationsService(prisma, events as never), prisma, events };
}
const dto = (over = {}) => ({ userId: 'ana', task: 'NOTICES', endDate: plus(6), reason: 'Semana de inscripciones', ...over });

describe('Delegaciones · catálogo', () => {
  it('nunca ofrece acceso total, roles, usuarios, institución ni auditoría', () => {
    const granted = DELEGATION_TASKS.flatMap((t) => t.permissions) as string[];
    expect(granted.filter((p) => /:(all|Role|User|Institution|Audit|Session)$/.test(p))).toEqual([]);
  });
});

describe('Delegaciones · crear', () => {
  it('rige desde hoy hasta el final del último día, y avisa a la persona', async () => {
    const { service, prisma, events } = build({ dir: { role: DIRECTOR }, ana: { role: DOCENTE } });
    const grant = await service.create(dto(), 'dir');
    expect(grant.status).toBe('ACTIVE');
    const { startsAt, expiresAt } = prisma.permissionGrant.create.mock.calls[0][0].data;
    expect(startsAt.getTime()).toBeLessThanOrEqual(Date.now());
    expect(expiresAt.toISOString()).toBe(`${plus(7)}T04:00:00.000Z`);
    expect(events.emit).toHaveBeenCalledWith('delegation.created', expect.objectContaining({ userId: 'ana', link: '/notices' }));
  });

  it('con inicio futuro queda programada', async () => {
    const { service } = build({ dir: { role: DIRECTOR }, ana: { role: DOCENTE } });
    expect((await service.create(dto({ startDate: plus(2) }), 'dir')).status).toBe('SCHEDULED');
  });

  it('nadie delega lo que su rol no tiene, aunque se lo hayan delegado', async () => {
    const { service, prisma } = build({ sec: { role: role('SECRETARIA', ['manage:all:User']) }, ana: { role: DOCENTE } });
    await expect(service.create(dto(), 'sec')).rejects.toThrow('tu propio rol');
    await expect(service.tasks('sec')).resolves.toMatchObject({ tasks: [] });
    expect(prisma.permissionGrant.create).not.toHaveBeenCalled();
  });

  it('un padre solo recibe tareas sin datos de otros estudiantes', async () => {
    const { service } = build({ dir: { role: DIRECTOR }, ana: { role: role('PADRE', []) } });
    for (const task of ['ENROLLMENTS', 'NOTICES', 'ATTENDANCE'])
      await expect(service.create(dto({ task }), 'dir')).rejects.toThrow('datos de otros estudiantes');
    await expect(service.create(dto({ task: 'WEBSITE' }), 'dir')).resolves.toMatchObject({ status: 'ACTIVE' });
  });

  it('rechaza cuentas inactivas, de solo consulta, de estudiante, la propia y quien ya puede', async () => {
    const people = { dir: { role: DIRECTOR }, otro: { role: DIRECTOR }, est: { role: role('ESTUDIANTE', []) }, baja: { role: DOCENTE, status: 'INACTIVE' } };
    const { service } = build(people);
    await expect(service.create(dto({ userId: 'dir' }), 'dir')).rejects.toThrow('a ti mismo');
    await expect(service.create(dto({ userId: 'otro' }), 'dir')).rejects.toThrow('ya puede');
    await expect(service.create(dto({ userId: 'est' }), 'dir')).rejects.toThrow('no se le puede');
    await expect(service.create(dto({ userId: 'baja' }), 'dir')).rejects.toThrow('inactiva');
    const readOnly = build({ dir: { role: DIRECTOR }, ana: { role: role('PADRE', []) } }, { children: 0 });
    await expect(readOnly.service.create(dto({ task: 'WEBSITE' }), 'dir')).rejects.toThrow('solo consulta');
  });

  it('limita las fechas: 30 días como máximo, sin pasado, al revés ni inexistentes', async () => {
    const { service } = build({ dir: { role: DIRECTOR }, ana: { role: DOCENTE } });
    await expect(service.create(dto({ endDate: plus(29) }), 'dir')).resolves.toBeTruthy();
    await expect(service.create(dto({ endDate: plus(30) }), 'dir')).rejects.toThrow('30 días');
    await expect(service.create(dto({ startDate: plus(-1) }), 'dir')).rejects.toThrow('ya pasó');
    await expect(service.create(dto({ startDate: plus(5), endDate: plus(4) }), 'dir')).rejects.toThrow('anterior');
    await expect(service.create(dto({ startDate: '2099-02-31', endDate: '2099-03-05' }), 'dir')).rejects.toThrow('no es válida');
  });

  it('no repite la misma tarea en las mismas fechas', async () => {
    const { service } = build({ dir: { role: DIRECTOR }, ana: { role: DOCENTE } }, { overlap: true });
    await expect(service.create(dto(), 'dir')).rejects.toThrow('ya tiene esa tarea');
  });
});

describe('Delegaciones · terminar', () => {
  it('quitar una ya terminada no avisa', async () => {
    const { service, events } = build({});
    await expect(service.revoke('g1', 'dir')).rejects.toThrow('ya terminó');
    expect(events.emit).not.toHaveBeenCalled();
  });

  it('dar de baja una cuenta cancela lo que delegó y lo que recibió', async () => {
    const { service, prisma } = build({});
    await service.onUserDeactivated({ targetUserId: 'dir', performedById: 'root' });
    const { where, data } = prisma.permissionGrant.updateMany.mock.calls[0][0];
    expect(where.OR).toEqual([{ userId: 'dir' }, { grantedById: 'dir' }]);
    expect(data.revokedById).toBe('root');
  });
});

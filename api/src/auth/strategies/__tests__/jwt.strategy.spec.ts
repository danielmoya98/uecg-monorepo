import { JwtStrategy, rolePermissionsCacheKey } from '../jwt.strategy';

const payload = {
  sub: 'u1',
  email: 's@uecg.edu.bo',
  roleName: 'SECRETARIA',
  permissions: ['read:all:Enrollment'],
  type: 'access',
};

function build(rolePermissions: string[] | null, cached?: string[]) {
  const store = new Map<string, unknown>(cached ? [[rolePermissionsCacheKey('SECRETARIA'), cached]] : []);
  const cache = {
    get: jest.fn(async (k: string) => store.get(k)),
    set: jest.fn(async (k: string, v: unknown) => void store.set(k, v)),
  };
  const prisma: any = {
    userSession: { findUnique: jest.fn() },
    role: {
      findUnique: jest.fn(async () =>
        rolePermissions === null
          ? null
          : {
              permissions: rolePermissions.map((p) => {
                const [a, b, subject] = p.split(':');
                return { permission: { action: `${a}:${b}`, subject } };
              }),
            },
      ),
    },
  };
  const config = { getOrThrow: () => 'secret' };
  const strategy = new JwtStrategy(config as never, prisma as never, cache as never);
  return { strategy, prisma, cache };
}

describe('JwtStrategy · permisos vigentes del rol', () => {
  it('usa los permisos actuales del rol, no los del token', async () => {
    const { strategy } = build(['read:all:Student']);
    const user = await strategy.validate(payload);
    expect(user.permissions).toEqual(['read:all:Student']);
  });

  it('cachea por rol y no vuelve a la BD mientras la clave exista', async () => {
    const { strategy, prisma } = build(['read:all:Student']);
    await strategy.validate(payload);
    await strategy.validate(payload);
    expect(prisma.role.findUnique).toHaveBeenCalledTimes(1);
  });

  it('respeta la caché ya cargada', async () => {
    const { strategy, prisma } = build(['x:y:Z'], ['read:all:Grade']);
    const user = await strategy.validate(payload);
    expect(user.permissions).toEqual(['read:all:Grade']);
    expect(prisma.role.findUnique).not.toHaveBeenCalled();
  });

  it('si el rol no se encuentra, conserva los del token', async () => {
    const { strategy } = build(null);
    const user = await strategy.validate(payload);
    expect(user.permissions).toEqual(['read:all:Enrollment']);
  });
});

describe('JwtStrategy · sesión y rol vigentes', () => {
  const withSession = { ...payload, sessionId: 's1' };
  const session = (status: string, role: string | null, userId = 'u1') => ({
    userId,
    user: { status, role: role ? { name: role } : null },
  });

  it('una sesión cerrada se rechaza en la petición siguiente, sin caché', async () => {
    const { strategy, prisma } = build(['read:all:Student']);
    prisma.userSession.findUnique.mockResolvedValueOnce(session('ACTIVE', 'SECRETARIA')).mockResolvedValueOnce(null);
    await expect(strategy.validate(withSession)).resolves.toBeTruthy();
    await expect(strategy.validate(withSession)).rejects.toThrow('Sesión no válida o cerrada');
  });

  it('rechaza la sesión de un usuario desactivado o de otro usuario', async () => {
    const { strategy, prisma } = build(['read:all:Student']);
    prisma.userSession.findUnique.mockResolvedValueOnce(session('INACTIVE', 'SECRETARIA'));
    await expect(strategy.validate(withSession)).rejects.toThrow();
    prisma.userSession.findUnique.mockResolvedValueOnce(session('ACTIVE', 'SECRETARIA', 'otro'));
    await expect(strategy.validate(withSession)).rejects.toThrow();
  });

  it('aplica el rol nuevo del usuario sin esperar a renovar el token', async () => {
    const { strategy, prisma } = build(['read:all:Student']);
    prisma.userSession.findUnique.mockResolvedValue(session('ACTIVE', 'REGENTE'));
    prisma.role.findUnique.mockResolvedValue(null); // rol nuevo sin permisos legibles
    const user = await strategy.validate(withSession);
    expect(user.role).toBe('REGENTE');
    // No hereda los permisos de SECRETARIA que trae el token.
    expect(user.permissions).toEqual([]);
    expect(prisma.role.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { name: 'REGENTE' } }));
  });
});


describe('JwtStrategy · tareas delegadas', () => {
  const NOTICE = 'manage:all:Notice';
  const grant = (over = {}) => ({
    id: 'g1',
    task: 'NOTICES',
    expiresAt: new Date(Date.now() + 60_000),
    grantedBy: { status: 'ACTIVE', role: { name: 'DIRECTOR' } },
    ...over,
  });
  const validate = async (g: unknown[], role = 'SECRETARIA', directorPermissions = [NOTICE]) => {
    const { strategy, prisma, cache } = build([], ['read:own:Student']);
    await cache.set(rolePermissionsCacheKey('DIRECTOR'), directorPermissions);
    await cache.set(rolePermissionsCacheKey('PADRE'), []);
    prisma.studentGuardian = { count: jest.fn(async () => 1) };
    prisma.userSession.findUnique.mockResolvedValue({
      userId: 'u1',
      user: { status: 'ACTIVE', role: { name: role }, receivedGrants: g },
    });
    return { user: await strategy.validate({ ...payload, sessionId: 's1' }), prisma };
  };

  it('suma sus permisos a los del rol y solo pide a la BD las vigentes ahora', async () => {
    const { user, prisma } = await validate([grant()]);
    expect(user.permissions).toEqual(['read:own:Student', NOTICE]);
    expect(user.delegations).toEqual([expect.objectContaining({ id: 'g1', task: 'NOTICES', label: 'Publicar avisos' })]);
    const { where } = prisma.userSession.findUnique.mock.calls[0][0].select.user.select.receivedGrants;
    expect(where).toEqual({ revokedAt: null, startsAt: { lte: expect.any(Date) }, expiresAt: { gt: expect.any(Date) } });
  });

  it('sin delegaciones vigentes queda solo con su rol, sin cerrar la sesión', async () => {
    const { user } = await validate([]);
    expect(user.permissions).toEqual(['read:own:Student']);
  });

  it.each([
    ['quien la dio está de baja', [grant({ grantedBy: { status: 'INACTIVE', role: { name: 'DIRECTOR' } } })], 'SECRETARIA', [NOTICE]],
    ['quien la dio perdió el permiso', [grant()], 'SECRETARIA', ['read:all:Student']],
    ['la tarea ya no existe', [grant({ task: 'OTRA' })], 'SECRETARIA', [NOTICE]],
    ['la persona pasó a ser tutor', [grant()], 'PADRE', [NOTICE]],
  ])('no rige si %s', async (_caso, grants, role, director) => {
    const { user } = await validate(grants as unknown[], role as string, director as string[]);
    expect(user.permissions).not.toContain(NOTICE);
    expect(user.delegations).toEqual([]);
  });
});

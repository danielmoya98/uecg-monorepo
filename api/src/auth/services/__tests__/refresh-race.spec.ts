import { Test } from '@nestjs/testing';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { JwtService } from '@nestjs/jwt';
import { ForbiddenException } from '@nestjs/common';
import { AuthService } from '../../auth.service';
import { AuthTokenService } from '../auth-token.service';
import { AuthPasswordService } from '../auth-password.service';
import { AuthMobileService } from '../auth-mobile.service';
import { EncryptionService } from '../../../common/services/encryption.service';
import { PrismaService } from '../../../prisma/prisma.service';

/** JWT, bcrypt y rotación reales; solo la base y la caché son de memoria. */
describe('renovar la sesión a la vez o con la respuesta perdida', () => {
  let auth: AuthService;
  let tokens: AuthTokenService;
  let sessions: Map<string, any>;
  let cache: Map<string, { value: unknown; until: number }>;
  let now: number;

  beforeEach(async () => {
    sessions = new Map();
    cache = new Map();
    now = Date.now();
    const matches = (row: any, where: any) => Object.entries(where).every(([k, v]) => row[k] === v);
    const user = { id: 'user-1', email: 'a@colegio.test', role: { name: 'DOCENTE', permissions: [] } };
    const prisma = {
      user: { findUnique: async () => user },
      userSession: {
        findMany: async () => [...sessions.values()],
        findFirst: async ({ where }: any) => {
          const row = [...sessions.values()].find((s) => matches(s, where));
          return row ? { ...row } : null;
        },
        create: async ({ data }: any) => sessions.set(data.id, { ...data }),
        update: async ({ where, data }: any) => Object.assign(sessions.get(where.id), data),
        updateMany: async ({ where, data }: any) => {
          const rows = [...sessions.values()].filter((s) => matches(s, where));
          rows.forEach((r) => Object.assign(r, data));
          return { count: rows.length };
        },
      },
    };
    const module = await Test.createTestingModule({
      providers: [
        AuthService,
        AuthTokenService,
        EncryptionService,
        { provide: JwtService, useValue: new JwtService({ secret: 'test-secret' }) },
        { provide: PrismaService, useValue: prisma },
        { provide: EventEmitter2, useValue: { emit: jest.fn() } },
        { provide: AuthPasswordService, useValue: {} },
        { provide: AuthMobileService, useValue: {} },
        {
          provide: CACHE_MANAGER,
          useValue: {
            get: async (k: string) => {
              const e = cache.get(k);
              return e && e.until > now ? e.value : undefined;
            },
            set: async (k: string, value: unknown, ttl: number) => cache.set(k, { value, until: now + ttl }),
          },
        },
      ],
    }).compile();
    auth = module.get(AuthService);
    tokens = module.get(AuthTokenService);
  });

  const login = async () => (await tokens.generateTokens('user-1', 'a@colegio.test', 'DOCENTE', [])).refreshToken;

  it('si la respuesta se pierde al recargar, el token anterior recibe el mismo reemplazo', async () => {
    const old = await login();
    const first = await auth.refreshTokens(old);
    const second = await auth.refreshTokens(old);
    expect(second.tokens.refreshToken).toBe(first.tokens.refreshToken);
    // Y con ese reemplazo la sesión sigue renovándose.
    await expect(auth.refreshTokens(second.tokens.refreshToken)).resolves.toMatchObject({ status: 'SUCCESS' });
  });

  it('varias pestañas renovando a la vez terminan con el mismo token vigente', async () => {
    const old = await login();
    const results = await Promise.all([1, 2, 3].map(() => auth.refreshTokens(old)));
    const issued = new Set(results.map((r) => r.tokens.refreshToken));
    expect(issued.size).toBe(1);
    await expect(auth.refreshTokens([...issued][0])).resolves.toMatchObject({ status: 'SUCCESS' });
  });

  it('pasado el margen, el token anterior se rechaza', async () => {
    const old = await login();
    await auth.refreshTokens(old);
    now += 61_000;
    await expect(auth.refreshTokens(old)).rejects.toThrow(ForbiddenException);
  });

  it('una sesión cerrada no revive dentro del margen', async () => {
    const old = await login();
    await auth.refreshTokens(old);
    sessions.clear();
    await expect(auth.refreshTokens(old)).rejects.toThrow(ForbiddenException);
  });

  it('si el reemplazo ya se renovó, el token de dos vueltas atrás no sirve', async () => {
    const old = await login();
    const { tokens: next } = await auth.refreshTokens(old);
    await auth.refreshTokens(next.refreshToken);
    await expect(auth.refreshTokens(old)).rejects.toThrow(ForbiddenException);
  });

  it('la caché no guarda tokens legibles', async () => {
    const old = await login();
    const { tokens: next } = await auth.refreshTokens(old);
    const dump = JSON.stringify([...cache.entries()]);
    expect(cache.size).toBe(1);
    for (const secret of [old, next.refreshToken, next.accessToken]) expect(dump).not.toContain(secret);
  });
});

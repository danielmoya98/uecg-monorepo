import { UnauthorizedException } from '@nestjs/common';
import { AuthService } from '../auth.service';

/**
 * Login web por QR: el challengeId va dentro del QR (visible para cualquiera frente a la
 * pantalla). Solo la pantalla que creó el desafío, con su clave de consulta, recoge la sesión.
 */
describe('AuthService · desafío QR web', () => {
  const store = new Map<string, unknown>();
  const cache = {
    get: jest.fn(async (k: string) => store.get(k)),
    set: jest.fn(async (k: string, v: unknown) => void store.set(k, v)),
    del: jest.fn(async (k: string) => void store.delete(k)),
  };
  const prisma = {
    user: {
      findUnique: jest.fn(async () => ({
        id: 'u1',
        email: 'c.prueba@uecg.edu.bo',
        fullName: 'Carlos',
        status: 'ACTIVE',
        role: { name: 'DOCENTE', permissions: [] },
      })),
    },
  };
  const tokens = {
    generateTokens: jest.fn(async () => ({ accessToken: 'acc', refreshToken: 'ref' })),
  };
  const service = new AuthService(
    prisma as any,
    {} as any,
    { emit: jest.fn() } as any,
    tokens as any,
    {} as any,
    {} as any,
    {} as any,
    cache as any,
  );

  beforeEach(() => store.clear());

  const authorized = async () => {
    const created = await service.createQrChallenge();
    await service.authorizeQrChallenge('u1', created.challengeId);
    return created;
  };

  it('la clave de consulta no viaja dentro del QR', async () => {
    const created = await service.createQrChallenge();
    expect(created.pollToken).toBeTruthy();
    expect(created.qrPayload).not.toContain(created.pollToken);
  });

  it('sin la clave de la pantalla no se obtiene la sesión autorizada', async () => {
    const { challengeId } = await authorized();
    await expect(service.getQrChallengeStatus(challengeId, 'adivinada')).rejects.toThrow(
      UnauthorizedException,
    );
    await expect(service.getQrChallengeStatus(challengeId, '')).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('la pantalla dueña recoge la sesión una sola vez', async () => {
    const { challengeId, pollToken } = await authorized();
    const first = await service.getQrChallengeStatus(challengeId, pollToken);
    expect(first.status).toBe('AUTHORIZED');
    expect((first as any).tokens.accessToken).toBe('acc');

    const second = await service.getQrChallengeStatus(challengeId, pollToken);
    expect(second).toEqual({ status: 'EXPIRED' });
  });

  it('mientras nadie autoriza, la pantalla dueña ve PENDING', async () => {
    const { challengeId, pollToken } = await service.createQrChallenge();
    await expect(service.getQrChallengeStatus(challengeId, pollToken)).resolves.toEqual({
      status: 'PENDING',
    });
  });
});

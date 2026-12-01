import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { AuthPasswordService } from '../auth-password.service';

function build(user: any, claimed = 1) {
  const prisma: any = {
    user: {
      findUnique: jest.fn().mockResolvedValue(user),
      updateMany: jest.fn().mockResolvedValue({ count: claimed }),
      findUniqueOrThrow: jest.fn().mockResolvedValue({
        id: 'u1', fullName: 'Ana', email: 'a@x', role: { name: 'DOCENTE', permissions: [] },
      }),
    },
  };
  const jwt: any = { verifyAsync: jest.fn().mockResolvedValue({ sub: 'u1', type: 'setup_password' }) };
  const tokens: any = {
    hashPassword: jest.fn().mockResolvedValue('nuevo-hash'),
    verifyPassword: jest.fn().mockImplementation((raw: string) => Promise.resolve(raw === 'temporal')),
    generateTokens: jest.fn().mockResolvedValue({ accessToken: 'a', refreshToken: 'r' }),
  };
  return { service: new AuthPasswordService(prisma, jwt, tokens), prisma, tokens };
}

const pendiente = { password: 'hash-temporal', status: 'ACTIVE', requiresPasswordChange: true };

describe('AuthPasswordService.setupNewPassword', () => {
  it('cambia la contraseña y abre sesión la primera vez', async () => {
    const { service, prisma } = build(pendiente);
    const r = await service.setupNewPassword('tok', 'definitiva');
    expect(r.status).toBe('SUCCESS');
    expect(prisma.user.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'u1', requiresPasswordChange: true, status: 'ACTIVE' } }),
    );
  });

  it('no deja reutilizar el token una vez usado', async () => {
    const { service, prisma } = build({ ...pendiente, requiresPasswordChange: false });
    await expect(service.setupNewPassword('tok', 'otra')).rejects.toThrow(UnauthorizedException);
    expect(prisma.user.updateMany).not.toHaveBeenCalled();
  });

  it('rechaza el token de una cuenta desactivada', async () => {
    const { service, prisma } = build({ ...pendiente, status: 'INACTIVE' });
    await expect(service.setupNewPassword('tok', 'definitiva')).rejects.toThrow(UnauthorizedException);
    expect(prisma.user.updateMany).not.toHaveBeenCalled();
  });

  it('exige una contraseña distinta de la temporal', async () => {
    const { service } = build(pendiente);
    await expect(service.setupNewPassword('tok', 'temporal')).rejects.toThrow(BadRequestException);
  });

  it('si dos envíos llegan a la vez, solo uno gana', async () => {
    const { service, tokens } = build(pendiente, 0);
    await expect(service.setupNewPassword('tok', 'definitiva')).rejects.toThrow(UnauthorizedException);
    expect(tokens.generateTokens).not.toHaveBeenCalled();
  });
});

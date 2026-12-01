import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';

import { JwtService } from '@nestjs/jwt';

import { PrismaService } from '../../prisma/prisma.service';

import { AuthTokenService } from './auth-token.service';

@Injectable()
export class AuthPasswordService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private authTokenService: AuthTokenService,
  ) {}

  async setupNewPassword(setupToken: string, newPasswordRaw: string) {
    let userId: string;

    try {
      const decoded = await this.jwtService.verifyAsync(setupToken);

      if (decoded.type !== 'setup_password') {
        throw new UnauthorizedException('Token inválido');
      }

      userId = decoded.sub;
    } catch {
      throw new UnauthorizedException('Token expirado o inválido');
    }

    // El token vale una sola vez: solo mientras la cuenta siga activa y con el
    // cambio pendiente. Si no, quien lo tenga podría volver a cambiar la
    // contraseña y abrir sesión durante los 15 minutos que dura.
    const current = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { password: true, status: true, requiresPasswordChange: true },
    });
    if (!current || current.status !== 'ACTIVE' || !current.requiresPasswordChange) {
      throw new UnauthorizedException(
        'Este enlace ya se usó o ya no es válido. Inicia sesión con tu contraseña.',
      );
    }
    if (await this.authTokenService.verifyPassword(newPasswordRaw, current.password)) {
      throw new BadRequestException(
        'La nueva contraseña debe ser distinta de la temporal.',
      );
    }

    const hashedPassword =
      await this.authTokenService.hashPassword(newPasswordRaw);

    // Condición atómica: dos envíos simultáneos del mismo token no ganan ambos.
    const claimed = await this.prisma.user.updateMany({
      where: { id: userId, requiresPasswordChange: true, status: 'ACTIVE' },
      data: {
        password: hashedPassword,
        requiresPasswordChange: false,
      },
    });
    if (claimed.count === 0) {
      throw new UnauthorizedException(
        'Este enlace ya se usó o ya no es válido. Inicia sesión con tu contraseña.',
      );
    }

    const updatedUser = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },

      include: {
        role: {
          include: {
            permissions: {
              include: {
                permission: true,
              },
            },
          },
        },
      },
    });

    const userPermissions =
      updatedUser.role?.permissions.map(
        (rp) => `${rp.permission.action}:${rp.permission.subject}`,
      ) || [];

    const tokens = await this.authTokenService.generateTokens(
      updatedUser.id,
      updatedUser.email,
      updatedUser.role?.name || 'GUEST',
      userPermissions,
    );

    return {
      status: 'SUCCESS',
      message: 'Contraseña actualizada correctamente',
      tokens: {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      },
      user: {
        id: updatedUser.id,
        fullName: updatedUser.fullName,
        email: updatedUser.email,
        role: updatedUser.role?.name || 'GUEST',
        permissions: userPermissions,
      },
    };
  }
}


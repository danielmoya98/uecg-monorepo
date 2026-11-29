import { Injectable, UnauthorizedException, Logger } from '@nestjs/common';
import * as crypto from 'crypto';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../prisma/prisma.service';
import { EncryptionService } from '../../common/services/encryption.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AuthTokenService } from './auth-token.service';

@Injectable()
export class AuthRecoveryService {
  private readonly logger = new Logger(AuthRecoveryService.name);

  /** Intentos fallidos permitidos antes de invalidar el código vigente. */
  private static readonly MAX_CODE_ATTEMPTS = 5;

  constructor(
    private prisma: PrismaService,
    private encryptionService: EncryptionService,
    private eventEmitter: EventEmitter2,
    private authTokenService: AuthTokenService,
  ) {}

  // ======================================================
  // REQUEST PASSWORD RESET
  // ======================================================

  async requestPasswordReset(ciOrEmail: string) {
    const isEmail = ciOrEmail.includes('@');

    const searchHashes = !isEmail ? this.encryptionService.ciSearchHashes(ciOrEmail) : [];

    const user = await this.prisma.user.findFirst({
      where: {
        OR: [
          { email: ciOrEmail.trim().toLowerCase() },
          ...(searchHashes.length > 0
            ? [
                { ciHash: { in: searchHashes } },
                { student: { ciHash: { in: searchHashes } } },
                { guardian: { ciHash: { in: searchHashes } } },
              ]
            : []),
        ],
      },
    });

    // ======================================================
    // ANTI ENUMERACIÓN
    // ======================================================

    const targetEmail = user?.recoveryEmail || user?.email;

    if (!user || !targetEmail) {
      return {
        status: 'SUCCESS',
        message: 'Si la cuenta existe, se ha enviado un código.',
      };
    }

    // ======================================================
    // OTP SEGURO
    // ======================================================

    const resetCode = crypto.randomInt(100000, 999999).toString();
    // Solo sin SMTP (entorno local sin correo) se deja el código en el log del servidor
    if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
      this.logger.warn(
        `SMTP no configurado: código de recuperación para ${targetEmail}: ${resetCode}`,
      );
    }

    // ======================================================
    // HASH OTP
    // ======================================================

    const hashedResetCode = await bcrypt.hash(resetCode, 10);
    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + 15);

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        resetCode: hashedResetCode,
        resetCodeExpiresAt: expiresAt,
        resetCodeAttempts: 0,
      },
    });

    // ======================================================
    // DEEP LINK & MAGIC LINK GENERATION
    // ======================================================

    const webMagicLink = `https://uecg.edu.bo/reset-password?code=${resetCode}&email=${encodeURIComponent(user.email)}`;
    const mobileDeepLink = `uecg://reset-password?code=${resetCode}&email=${encodeURIComponent(user.email)}`;

    // ======================================================
    // EVENT DRIVEN
    // ======================================================

    this.eventEmitter.emit('auth.password_reset.requested', {
      email: targetEmail,
      fullName: user.fullName,
      code: resetCode,
      magicLink: webMagicLink,
      deepLink: mobileDeepLink,
    });

    return {
      status: 'SUCCESS',
      message: 'Si la cuenta existe, se ha enviado un código.',
    };
  }

  // ======================================================
  // RESET PASSWORD WITH OTP
  // ======================================================

  async resetPasswordWithCode(
    ciOrEmail: string,
    code: string,
    newPassword: string,
  ) {
    const isEmail = ciOrEmail.includes('@');

    const searchHashes = !isEmail ? this.encryptionService.ciSearchHashes(ciOrEmail) : [];

    const user = await this.prisma.user.findFirst({
      where: {
        OR: [
          { email: ciOrEmail.trim().toLowerCase() },
          ...(searchHashes.length > 0
            ? [
                { ciHash: { in: searchHashes } },
                { student: { ciHash: { in: searchHashes } } },
                { guardian: { ciHash: { in: searchHashes } } },
              ]
            : []),
        ],
      },
    });

    if (!user) {
      throw new UnauthorizedException('Código o identificador inválido');
    }

    // ======================================================
    // EXPIRACIÓN Y VALIDACIÓN OTP
    // ======================================================

    if (
      !user.resetCodeExpiresAt ||
      !user.resetCode ||
      new Date() > (user.resetCodeExpiresAt as Date)
    ) {
      throw new UnauthorizedException('Código expirado o inválido');
    }

    const isCodeValid = await bcrypt.compare(code, user.resetCode);

    if (!isCodeValid) {
      // Contador por usuario: al llegar al máximo el código se invalida
      const attempts = (user.resetCodeAttempts ?? 0) + 1;
      const exhausted = attempts >= AuthRecoveryService.MAX_CODE_ATTEMPTS;

      await this.prisma.user.update({
        where: { id: user.id },
        data: exhausted
          ? { resetCode: null, resetCodeExpiresAt: null, resetCodeAttempts: 0 }
          : { resetCodeAttempts: attempts },
      });

      if (exhausted) {
        this.logger.warn(`Código de recuperación invalidado por intentos fallidos (usuario ${user.id})`);
        throw new UnauthorizedException(
          'Demasiados intentos. Solicita un código nuevo.',
        );
      }

      throw new UnauthorizedException('Código expirado o inválido');
    }

    // ======================================================
    // NUEVA PASSWORD
    // ======================================================

    const hashedPassword =
      await this.authTokenService.hashPassword(newPassword);

    // Cambiar la clave cierra todas las sesiones abiertas de la cuenta
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: user.id },
        data: {
          password: hashedPassword,
          resetCode: null,
          resetCodeExpiresAt: null,
          resetCodeAttempts: 0,
          requiresPasswordChange: false,
          failedLoginAttempts: 0,
          lockoutUntil: null,
        },
      }),
      this.prisma.userSession.deleteMany({ where: { userId: user.id } }),
    ]);

    return {
      status: 'SUCCESS',
      message: 'Contraseña actualizada correctamente',
    };
  }
}

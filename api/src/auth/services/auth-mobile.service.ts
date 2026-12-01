import {
  Injectable,
  ConflictException,
  NotFoundException,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service';

import { RegisterStudentDto } from '../dto/register-student.dto';

import { RegisterGuardianDto } from '../dto/register-guardian.dto';

import { EncryptionService } from '../../common/services/encryption.service';
import { AuthTokenService } from './auth-token.service';
import { IdentityService } from '../../identity/identity.service';
import { StudentQrLoginDto } from '../dto/student-qr-login.dto';
import * as crypto from 'crypto';

@Injectable()
export class AuthMobileService {
  constructor(
    private prisma: PrismaService,
    private encryptionService: EncryptionService,
    private authTokenService: AuthTokenService,
    private identityService: IdentityService,
  ) {}

  async registerGuardian(dto: RegisterGuardianDto) {
    const ciHash = this.encryptionService.generateCiIndex(dto.ci);

    const guardian = await this.prisma.guardian.findUnique({
      where: {
        ciHash: ciHash as string,
      },
    });

    if (!guardian) {
      throw new NotFoundException('CI no registrado');
    }

    const existingUser = await this.prisma.user.findFirst({
      where: {
        guardianId: guardian.id,
      },
    });

    if (existingUser) {
      throw new ConflictException('Ya existe una cuenta');
    }

    const rolePadre = await this.prisma.role.findUnique({
      where: { name: 'PADRE' },
    });

    if (!rolePadre) {
      throw new NotFoundException('Rol PADRE no encontrado');
    }

    const institutionalEmail = this.generateInstitutionalEmail(
      guardian.names,
      guardian.lastNamePaterno || '',
      dto.ci,
      'familia',
    );

    const hashedPassword = await this.authTokenService.hashPassword(
      dto.password,
    );

    const newUser = await this.prisma.user.create({
      data: {
        email: institutionalEmail,
        password: hashedPassword,
        fullName: `${guardian.names} ${guardian.lastNamePaterno || ''}`.trim(),
        roleId: rolePadre.id,
        guardianId: guardian.id,
        recoveryEmail: dto.recoveryEmail,
        requiresPasswordChange: false,
      },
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
      newUser.role?.permissions.map(
        (rp) => `${rp.permission.action}:${rp.permission.subject}`,
      ) || [];

    const tokens = await this.authTokenService.generateTokens(
      newUser.id,
      newUser.email,
      newUser.role?.name || 'PADRE',
      userPermissions,
    );

    return {
      status: 'SUCCESS',
      user: {
        id: newUser.id,
        fullName: newUser.fullName,
        role: 'PADRE',
        email: newUser.email,
        permissions: userPermissions,
      },
      tokens: {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      },
    };
  }

  async registerStudent(dto: RegisterStudentDto) {
    // 🛡️ Ventana tolerante de zona horaria (-24h / +48h) para absorber desfases de huso horario (UTC vs Bolivia UTC-4)
    const baseDate = new Date(dto.birthDate);
    const rangeStart = new Date(baseDate.getTime() - 24 * 60 * 60 * 1000);
    const rangeEnd = new Date(baseDate.getTime() + 48 * 60 * 60 * 1000);

    const ciHash = this.encryptionService.generateCiIndex(dto.ci);

    const student = await this.prisma.student.findFirst({
      where: {
        ciHash: ciHash as string,
        birthDate: {
          gte: rangeStart,
          lt: rangeEnd,
        },
      },
    });

    if (!student) {
      throw new UnauthorizedException('Datos inválidos o estudiante no registrado');
    }

    const existingUser = await this.prisma.user.findFirst({
      where: {
        studentId: student.id,
      },
    });

    if (existingUser) {
      throw new ConflictException('Ya existe una cuenta para este estudiante');
    }

    const roleStudent = await this.prisma.role.findUnique({
      where: {
        name: 'ESTUDIANTE',
      },
    });

    if (!roleStudent) {
      throw new NotFoundException('Rol ESTUDIANTE no encontrado');
    }

    const institutionalEmail = this.generateInstitutionalEmail(
      student.names,
      student.lastNamePaterno || '',
      dto.ci,
    );

    const hashedPassword = await this.authTokenService.hashPassword(
      dto.password,
    );

    const newUser = await this.prisma.user.create({
      data: {
        email: institutionalEmail,
        password: hashedPassword,
        fullName: `${student.names} ${student.lastNamePaterno || ''}`.trim(),
        roleId: roleStudent.id,
        studentId: student.id,
        recoveryEmail: dto.recoveryEmail,
        requiresPasswordChange: false,
      },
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
      newUser.role?.permissions.map(
        (rp) => `${rp.permission.action}:${rp.permission.subject}`,
      ) || [];

    const tokens = await this.authTokenService.generateTokens(
      newUser.id,
      newUser.email,
      newUser.role?.name || 'ESTUDIANTE',
      userPermissions,
    );

    return {
      status: 'SUCCESS',
      user: {
        id: newUser.id,
        fullName: newUser.fullName,
        role: newUser.role?.name || 'ESTUDIANTE',
        email: newUser.email,
        permissions: userPermissions,
      },
      tokens: {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      },
    };
  }

  // ======================================================
  // LOGIN RÁPIDO PARA ALUMNOS CON CARNET QR (FASE 4)
  // ======================================================
  async studentQrLogin(
    dto: StudentQrLoginDto,
    metadata?: { ipAddress?: string; userAgent?: string },
  ) {
    // 1. Validar la firma criptográfica HMAC del Carnet QR
    const studentId = await this.identityService.validateQrToken(dto.qrToken);

    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      include: {
        user: {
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
        },
        enrollments: {
          where: { academicYear: { status: 'ACTIVE' } },
          include: { classroom: true },
          take: 1,
        },
      },
    });

    if (!student) {
      throw new NotFoundException('Estudiante no encontrado en la base institucional.');
    }

    if (!student.hasActiveQr) {
      throw new UnauthorizedException('El carnet del estudiante se encuentra inactivo o revocado.');
    }

    let user = student.user;

    // Una cuenta desactivada no entra ni con el carnet: igual que en el login con contraseña.
    if (user && user.status !== 'ACTIVE') {
      throw new ForbiddenException('Cuenta desactivada');
    }

    // 2. Si el estudiante aún no tiene cuenta de User vinculada, aprovisionarla al vuelo
    if (!user) {
      let roleEstudiante = await this.prisma.role.findFirst({
        where: { name: { in: ['ESTUDIANTE', 'ALUMNO'] } },
        include: {
          permissions: {
            include: { permission: true },
          },
        },
      });

      if (!roleEstudiante) {
        roleEstudiante = await this.prisma.role.create({
          data: {
            name: 'ESTUDIANTE',
            description: 'Acceso estudiantil UECG',
          },
          include: {
            permissions: {
              include: { permission: true },
            },
          },
        });
      }

      const institutionalEmail = this.generateInstitutionalEmail(
        student.names,
        student.lastNamePaterno || '',
        student.ci,
        '',
      );

      const randomPassword = crypto.randomBytes(16).toString('hex');
      const hashedPassword = await this.authTokenService.hashPassword(randomPassword);

      user = await this.prisma.user.create({
        data: {
          email: institutionalEmail,
          password: hashedPassword,
          fullName: `${student.names} ${student.lastNamePaterno || ''}`.trim(),
          roleId: roleEstudiante.id,
          studentId: student.id,
          status: 'ACTIVE',
          requiresPasswordChange: false,
        },
        include: {
          role: {
            include: {
              permissions: {
                include: { permission: true },
              },
            },
          },
        },
      });
    }

    const userPermissions =
      user.role?.permissions.map(
        (rp) => `${rp.permission.action}:${rp.permission.subject}`,
      ) || [];

    const tokens = await this.authTokenService.generateTokens(
      user.id,
      user.email,
      user.role?.name || 'ESTUDIANTE',
      userPermissions,
      {
        deviceType: dto.deviceType || 'MOBILE',
        deviceName: dto.deviceName || 'Acceso por Carnet QR',
        ipAddress: metadata?.ipAddress,
        userAgent: metadata?.userAgent,
        fcmToken: dto.fcmToken,
      },
    );

    const classroom = student.enrollments[0]?.classroom;

    return {
      status: 'SUCCESS',
      user: {
        id: user.id,
        fullName: user.fullName,
        role: user.role?.name || 'ESTUDIANTE',
        email: user.email,
        permissions: userPermissions,
      },
      tokens: {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      },
      studentInfo: {
        id: student.id,
        fullName: `${student.names} ${student.lastNamePaterno || ''}`.trim(),
        classroom: classroom ? `${classroom.grade} "${classroom.section}" - ${classroom.level}` : 'Sin Aula',
        level: classroom?.level || 'PRIMARIA',
      },
    };
  }

  private generateInstitutionalEmail(
    names: string,
    lastName: string,
    ci: string | null,
    prefix: string = '',
  ): string {
    const cleanName = names
      .split(' ')[0]
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    const cleanLastName = lastName
      ? lastName
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
      : '';

    const ciSuffix = ci ? ci.slice(-3) : '000';

    return prefix === 'familia'
      ? `familia.${cleanLastName}.${ciSuffix}@uecg.edu.bo`
      : `${cleanName}.${cleanLastName}.${ciSuffix}@uecg.edu.bo`;
  }
}

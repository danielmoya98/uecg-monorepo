import {
  BadRequestException,
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  UseInterceptors,
  UploadedFile,
  Param,
  Patch,
  UseGuards,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { StudentsService } from './students.service';
import { CreateFullRudeDto } from './dto/create-student.dto';
import {
  ApiTags,
  ApiOperation,
  ApiConsumes,
  ApiBody,
  ApiCookieAuth,
} from '@nestjs/swagger';
import { ImportStudentsDto } from './dto/import-students.dto';
import { RegisterFcmTokenDto } from '../auth/dto/register-fcm-token.dto';

// 🔥 IMPORTACIONES ABAC
import { AuthGuard } from '@nestjs/passport';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { SystemPermissions } from '../auth/constants/permissions.constant';
import { PrismaService } from '../prisma/prisma.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';

/** Excel en memoria (no se guarda), de hasta 5 MB. */
const excelUpload = () =>
  FileInterceptor('file', {
    limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    fileFilter: (_req, file, cb) => {
      const ok = /\.(xlsx|xls)$/i.test(file.originalname);
      cb(
        ok
          ? null
          : new BadRequestException(
              'Solo se permiten archivos Excel (.xlsx, .xls)',
            ),
        ok,
      );
    },
  });

@ApiTags('Inscripciones y RUDE')
@ApiCookieAuth('uecg_access_token')
@Controller('students')
@UseGuards(AuthGuard('jwt'), PermissionsGuard) // 🔥 Escudo Activado
export class StudentsController {
  constructor(
    private readonly studentsService: StudentsService,
    private readonly prisma: PrismaService,
  ) {}

  @Post('register-rude')
  @RequirePermissions(SystemPermissions.WRITE_ANY_ENROLLMENT) // 🔥 ABAC: Solo personal con permisos de matriculación
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary:
      'Registra a un estudiante, sus tutores y su RUDE en una sola transacción',
  })
  createFullRude(@Body() createDto: CreateFullRudeDto) {
    return this.studentsService.registerFullRude(createDto);
  }

  @Post('import-excel/:academicYearId/preview')
  @RequirePermissions(SystemPermissions.WRITE_ANY_ENROLLMENT)
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @UseInterceptors(excelUpload())
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Revisa el Excel fila por fila sin guardar nada',
  })
  @ApiConsumes('multipart/form-data')
  previewImport(
    @UploadedFile() file: Express.Multer.File,
    @Param('academicYearId') academicYearId: string,
    @Body() dto: ImportStudentsDto,
  ) {
    return this.studentsService.previewImport(
      file,
      academicYearId,
      dto.status,
      dto.classroomId,
      dto.mapping,
    );
  }

  @Post('import-excel/:academicYearId')
  @RequirePermissions(SystemPermissions.WRITE_ANY_ENROLLMENT) // 🔥 ABAC: Solo personal con permisos de matriculación
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @UseInterceptors(excelUpload())
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Importa estudiantes masivamente a un curso específico',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
        status: { type: 'string', description: 'INSCRITO o REVISION_SIE' },
        classroomId: { type: 'string', description: 'UUID del curso destino' },
      },
    },
  })
  importExcel(
    @UploadedFile() file: Express.Multer.File,
    @Param('academicYearId') academicYearId: string,
    @Body() dto: ImportStudentsDto,
  ) {
    return this.studentsService.importStudentsFromExcel(
      file,
      academicYearId,
      dto.status,
      dto.classroomId,
      dto.mapping,
    );
  }

  // 🔥 RUTA DE APP MÓVIL:
  @Patch('fcm-token')
  @RequirePermissions(SystemPermissions.READ_OWN_GUARDIAN) // 🔥 ABAC: Exclusivo para padres logueados
  @ApiOperation({
    summary: 'Registra el dispositivo móvil para notificaciones Push',
  })
  async updateFcmToken(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: RegisterFcmTokenDto,
  ) {
    const userId = user.userId;

    const dbUser = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!dbUser) return { status: 'ERROR', message: 'Usuario no encontrado' };

    let session = user.sessionId
      ? await this.prisma.userSession.findFirst({
          where: { id: user.sessionId, userId },
        })
      : null;

    if (!session) {
      session = await this.prisma.userSession.findFirst({
        where: { userId },
        orderBy: { lastActiveAt: 'desc' },
      });
    }

    if (session) {
      await this.prisma.userSession.update({
        where: { id: session.id },
        data: { fcmToken: dto.fcmToken, lastActiveAt: new Date() },
      });
    } else {
      await this.prisma.userSession.create({
        data: {
          userId,
          hashedRefreshToken: 'STUDENT_MOBILE_FCM',
          deviceType: 'MOBILE',
          deviceName: 'Dispositivo Móvil',
          fcmToken: dto.fcmToken,
        },
      });
    }

    return {
      status: 'SUCCESS',
      message: 'Dispositivo vinculado correctamente',
    };
  }
}

import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import {
  JustificationDocumentsService,
  type AuthRequest,
} from '../attendance/justification-documents.service';
import { documentUpload } from '../files/document';
import { GetMySummaryDto } from '../attendance/dto/get-my-summary.dto';
import { CreateJustificationRequestDto } from './dto/create-justification-request.dto';
import { GuardiansService } from './guardians.service';
import { ApiTags, ApiOperation, ApiConsumes, ApiCookieAuth } from '@nestjs/swagger';

// 🔥 NUEVAS IMPORTACIONES ABAC
import { AuthGuard } from '@nestjs/passport';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { SystemPermissions } from '../auth/constants/permissions.constant';

@ApiTags('Tutores (App Móvil)')
@ApiCookieAuth('uecg_access_token')
@Controller('guardians')
@UseGuards(AuthGuard('jwt'), PermissionsGuard) // 🔥 Escudo Activado
export class GuardiansController {
  constructor(
    private readonly guardiansService: GuardiansService,
    private readonly documents: JustificationDocumentsService,
  ) {}

  @Get('me')
  @RequirePermissions(SystemPermissions.READ_OWN_GUARDIAN) // 🔥 ABAC: Exclusivo para el dueño del perfil
  @ApiOperation({
    summary:
      'Devuelve el perfil del padre y sus hijos para el Dashboard de Flutter',
  })
  getMyProfile(@Req() req: any) {
    // req.user.userId viene de la validación del JWT
    return this.guardiansService.getMyProfileAndStudents(req.user.userId);
  }

  // ==========================================
  // 👨‍👩‍👧 DATOS DE UN HIJO (todos verifican el vínculo tutor-estudiante)
  // ==========================================

  @Get('students/:studentId/attendance-summary')
  @RequirePermissions(SystemPermissions.READ_OWN_GUARDIAN)
  @ApiOperation({ summary: 'Resumen mensual de asistencia de un hijo' })
  getChildAttendanceSummary(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query() query: GetMySummaryDto,
    @Req() req: any,
  ) {
    return this.guardiansService.getChildAttendanceSummary(
      req.user.userId,
      studentId,
      query.month,
    );
  }

  @Get('students/:studentId/discipline')
  @RequirePermissions(SystemPermissions.READ_OWN_GUARDIAN)
  @ApiOperation({ summary: 'Kárdex disciplinario de un hijo' })
  getChildDiscipline(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: any,
  ) {
    return this.guardiansService.getChildDiscipline(req.user.userId, studentId);
  }

  @Get('students/:studentId/justifications')
  @RequirePermissions(SystemPermissions.READ_OWN_GUARDIAN)
  @ApiOperation({ summary: 'Solicitudes de justificación de un hijo' })
  getChildJustifications(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: any,
  ) {
    return this.guardiansService.getChildJustifications(
      req.user.userId,
      studentId,
    );
  }

  @Get('students/:studentId/justifications/window')
  @RequirePermissions(SystemPermissions.READ_OWN_GUARDIAN)
  @ApiOperation({ summary: 'Desde qué fecha se puede justificar (plazo de 5 días hábiles)' })
  getChildJustificationWindow(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: any,
  ) {
    return this.guardiansService.getChildJustificationWindow(req.user.userId, studentId);
  }

  @Get('students/:studentId/justifications/:id/document')
  @RequirePermissions(SystemPermissions.READ_OWN_GUARDIAN)
  @ApiOperation({ summary: 'Abre el certificado que se adjuntó a la justificación de un hijo' })
  async openChildJustificationDocument(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthRequest,
    @Res() res: Response,
  ) {
    await this.guardiansService.assertGuardianOfStudent(req.user.userId, studentId);
    return this.documents.send(id, req, res, studentId);
  }

  @Post('students/:studentId/justifications')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @UseInterceptors(documentUpload())
  @ApiConsumes('application/json', 'multipart/form-data')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions(SystemPermissions.READ_OWN_GUARDIAN)
  @ApiOperation({
    summary: 'El tutor solicita justificar una ausencia (queda pendiente de revisión)',
  })
  requestChildJustification(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Body() dto: CreateJustificationRequestDto,
    @Req() req: any,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.guardiansService.requestChildJustification(
      req.user.userId,
      studentId,
      dto,
      file?.buffer,
    );
  }

  @Get('holidays')
  @RequirePermissions(SystemPermissions.READ_OWN_GUARDIAN)
  @ApiOperation({ summary: 'Feriados y días no lectivos de la gestión activa' })
  getHolidays() {
    return this.guardiansService.getHolidays();
  }
}

import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
  Res,
  Req,
} from '@nestjs/common';
import { IdentityService } from './identity.service';
import { ApiTags, ApiOperation, ApiCookieAuth } from '@nestjs/swagger';
import { MassExportFiltersDto } from './dto/mass-export-filters.dto';
import { ReissueCarnetDto, RevokeCarnetDto } from './dto/carnet-actions.dto';
import type { Response } from 'express';

// 🔥 IMPORTACIONES ABAC
import { AuthGuard } from '@nestjs/passport';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { SystemPermissions } from '../auth/constants/permissions.constant';

@ApiTags('Identidad y Carnetización')
@ApiCookieAuth('uecg_access_token')
@Controller('identity')
@UseGuards(AuthGuard('jwt'), PermissionsGuard) // 🔥 Escudo Activado
export class IdentityController {
  constructor(private readonly identityService: IdentityService) {}

  @Get('my-card')
  @RequirePermissions(
    SystemPermissions.READ_OWN_STUDENT,
    SystemPermissions.READ_OWN_GRADE,
    SystemPermissions.MANAGE_ALL,
  ) // 🔥 ABAC: el estudiante solo ve su propio carnet
  @ApiOperation({ summary: 'Carnet digital del estudiante autenticado (app móvil)' })
  async getMyCard(@Req() req: any) {
    return this.identityService.getMyCard(req.user.userId);
  }

  @Get('qr/:studentId')
  @RequirePermissions(
    SystemPermissions.READ_ALL_STUDENT,
    SystemPermissions.CREATE_ANY_IDENTITY,
  ) // 🔥 ABAC
  @ApiOperation({ summary: 'Obtiene el estado y el QR del alumno' })
  async getStudentQR(@Param('studentId') studentId: string) {
    return this.identityService.getStudentQR(studentId);
  }

  @Post('generate/:studentId')
  @RequirePermissions(SystemPermissions.CREATE_ANY_IDENTITY) // 🔥 ABAC
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Genera y activa un nuevo QR para el estudiante' })
  async generateNewQR(@Param('studentId') studentId: string, @Req() req: any) {
    return this.identityService.generateNewQR(studentId, req.user?.userId);
  }

  @Post('reissue/:studentId')
  @RequirePermissions(SystemPermissions.CREATE_ANY_IDENTITY)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Repone el carnet (pérdida o deterioro): anula el anterior y emite uno nuevo' })
  async reissueCarnet(
    @Param('studentId') studentId: string,
    @Body() dto: ReissueCarnetDto,
    @Req() req: any,
  ) {
    return this.identityService.reissueCarnet(studentId, dto.reason, req.user?.userId, dto.note);
  }

  @Get('history/:studentId')
  @RequirePermissions(SystemPermissions.READ_ALL_STUDENT, SystemPermissions.CREATE_ANY_IDENTITY)
  @ApiOperation({ summary: 'Historial de emisiones, reposiciones y anulaciones del carnet' })
  async getCarnetHistory(@Param('studentId') studentId: string) {
    return this.identityService.getCarnetHistory(studentId);
  }

  @Post('revoke/:studentId')
  @RequirePermissions(SystemPermissions.CREATE_ANY_IDENTITY) // 🔥 ABAC
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Revoca el QR actual de un estudiante' })
  async revokeQR(
    @Param('studentId') studentId: string,
    @Body() dto: RevokeCarnetDto,
    @Req() req: any,
  ) {
    return this.identityService.revokeQR(studentId, req.user?.userId, dto?.note);
  }

  @Post('export/mass/:academicYearId')
  @RequirePermissions(SystemPermissions.CREATE_ANY_IDENTITY) // 🔥 ABAC
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({
    summary: 'Inicia la generación asíncrona de ZIP con carnets',
  })
  async startMassExport(
    @Param('academicYearId') academicYearId: string,
    @Body() filters: MassExportFiltersDto,
    @Req() req: any,
  ) {
    return this.identityService.requestMassiveCarnets(
      academicYearId,
      filters,
      req.user.userId,
    );
  }

  @Get('export/zip/download/:fileName')
  @RequirePermissions(SystemPermissions.CREATE_ANY_IDENTITY) // 🔥 ABAC: Bloqueo de descarga para roles no autorizados
  @ApiOperation({
    summary: 'Descarga un ZIP de carnets ya generado por el Worker',
  })
  async downloadZip(@Param('fileName') fileName: string, @Res() res: Response) {
    return this.identityService.downloadZip(fileName, res);
  }
}

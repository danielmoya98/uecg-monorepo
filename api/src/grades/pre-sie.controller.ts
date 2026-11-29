import {
  Controller,
  Get,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiCookieAuth } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { SystemPermissions } from '../auth/constants/permissions.constant';
import { PreSieService } from './pre-sie.service';

@ApiTags('Reporte y Matriz Espejo Pre-SIE (Ley 070)')
@ApiCookieAuth('uecg_access_token')
@UseGuards(AuthGuard('jwt'), PermissionsGuard)
@Controller('grades/pre-sie')
export class PreSieController {
  constructor(private readonly preSieService: PreSieService) {}

  @Get('classroom/:classroomId/trimester/:trimesterId')
  @RequirePermissions(
    SystemPermissions.READ_ALL_GRADE,
    SystemPermissions.UPDATE_OWN_GRADE,
    SystemPermissions.MANAGE_ALL,
  )
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Genera la Matriz Espejo Pre-SIE y evalúa el Semáforo de Consistencia. Dirección: todo el curso; docente: solo sus materias.',
  })
  getPreSieMatrix(
    @Param('classroomId') classroomId: string,
    @Param('trimesterId') trimesterId: string,
    @Req() req: any,
  ) {
    return this.preSieService.getPreSieMatrix(classroomId, trimesterId, req.user);
  }
}

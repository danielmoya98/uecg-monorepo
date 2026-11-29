import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { SystemPermissions } from '../auth/constants/permissions.constant';
import { GradeExtensionRequestsService } from './grade-extension-requests.service';
import {
  ApproveExtensionRequestDto,
  CreateExtensionRequestDto,
  RejectExtensionRequestDto,
} from './dto/grade-extension-request.dto';

@ApiTags('Solicitudes de prórroga de calificaciones')
@ApiCookieAuth('uecg_access_token')
@UseGuards(AuthGuard('jwt'), PermissionsGuard)
@Controller('grades/extension-requests')
export class GradeExtensionRequestsController {
  constructor(private readonly service: GradeExtensionRequestsService) {}

  // ── Docente ──────────────────────────────────────────
  @Post()
  @RequirePermissions(SystemPermissions.UPDATE_OWN_GRADE)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'El docente solicita una prórroga a Dirección' })
  create(@Body() dto: CreateExtensionRequestDto, @Req() req: any) {
    return this.service.create(req.user, dto);
  }

  @Get('mine')
  @RequirePermissions(SystemPermissions.UPDATE_OWN_GRADE)
  @ApiOperation({ summary: 'Mis solicitudes de prórroga' })
  mine(@Req() req: any) {
    return this.service.listMine(req.user.userId);
  }

  @Patch(':id/cancel')
  @RequirePermissions(SystemPermissions.UPDATE_OWN_GRADE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Retira una solicitud pendiente propia' })
  cancel(@Param('id') id: string, @Req() req: any) {
    return this.service.cancel(id, req.user);
  }

  // ── Dirección ────────────────────────────────────────
  @Get()
  @RequirePermissions(
    SystemPermissions.MANAGE_ALL_GRADE_EXTENSION,
    SystemPermissions.MANAGE_ALL,
  )
  @ApiOperation({ summary: 'Bandeja de solicitudes (Dirección)' })
  list(@Query('status') status?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED') {
    return this.service.list(status);
  }

  @Patch(':id/approve')
  @RequirePermissions(
    SystemPermissions.MANAGE_ALL_GRADE_EXTENSION,
    SystemPermissions.MANAGE_ALL,
  )
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Aprueba la solicitud y concede la prórroga' })
  approve(
    @Param('id') id: string,
    @Body() dto: ApproveExtensionRequestDto,
    @Req() req: any,
  ) {
    return this.service.approve(id, dto, req.user);
  }

  @Patch(':id/reject')
  @RequirePermissions(
    SystemPermissions.MANAGE_ALL_GRADE_EXTENSION,
    SystemPermissions.MANAGE_ALL,
  )
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rechaza la solicitud con motivo' })
  reject(
    @Param('id') id: string,
    @Body() dto: RejectExtensionRequestDto,
    @Req() req: any,
  ) {
    return this.service.reject(id, dto, req.user);
  }
}

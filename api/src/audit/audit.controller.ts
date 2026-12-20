import { Controller, Get, Param, ParseUUIDPipe, Query, UseGuards } from '@nestjs/common';
import { AuditService } from './audit.service';
import { AuditHistoryService } from './audit-history.service';
import { QueryHistoryDto } from './dto/query-history.dto';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { SystemPermissions } from '../auth/constants/permissions.constant';
import { AuthGuard } from '@nestjs/passport';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { ApiTags, ApiOperation, ApiCookieAuth } from '@nestjs/swagger';
import { QueryAuditDto } from './dto/query-audit.dto';

@ApiTags('Auditoría del Sistema')
@ApiCookieAuth('uecg_access_token')
@UseGuards(AuthGuard('jwt'), PermissionsGuard)
@Controller('audit')
export class AuditController {
  constructor(
    private readonly auditService: AuditService,
    private readonly history: AuditHistoryService,
  ) {}

  @Get('filters')
  @RequirePermissions(SystemPermissions.READ_ALL_AUDIT)
  @ApiOperation({ summary: 'Opciones disponibles para filtrar la auditoría' })
  async getFilters() {
    return this.auditService.getFilterOptions();
  }

  @Get()
  @RequirePermissions(SystemPermissions.READ_ALL_AUDIT)
  @ApiOperation({ summary: 'Obtiene el historial de acciones del sistema' })
  async getLogs(@Query() query: QueryAuditDto) {
    return this.auditService.getLogs(query);
  }

  @Get('history/student/:id')
  @RequirePermissions(SystemPermissions.READ_ALL_AUDIT)
  @ApiOperation({ summary: 'Historial de un estudiante: cambios, notas, faltas, regencia y salidas' })
  async getStudentHistory(@Param('id', ParseUUIDPipe) id: string, @Query() query: QueryHistoryDto) {
    return this.history.studentHistory(id, query);
  }

  @Get('history/user/:id')
  @RequirePermissions(SystemPermissions.READ_ALL_AUDIT)
  @ApiOperation({ summary: 'Historial de cambios de una cuenta' })
  async getUserHistory(@Param('id', ParseUUIDPipe) id: string, @Query() query: QueryHistoryDto) {
    return this.history.userHistory(id, query);
  }

  @Get(':id/changes')
  @RequirePermissions(SystemPermissions.READ_ALL_AUDIT)
  @ApiOperation({ summary: 'Antes y después de los datos que cambió una acción' })
  async getChanges(@Param('id', ParseUUIDPipe) id: string) {
    return this.history.logChanges(id);
  }
}

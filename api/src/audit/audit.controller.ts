import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AuditService } from './audit.service';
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
  constructor(private readonly auditService: AuditService) {}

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
}

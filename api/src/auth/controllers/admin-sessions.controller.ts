import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { PermissionsGuard } from '../guards/permissions.guard';
import { RequirePermissions } from '../decorators/permissions.decorator';
import { SystemPermissions } from '../constants/permissions.constant';
import { AdminSessionsService } from '../services/admin-sessions.service';
import { QueryAdminSessionsDto } from '../dto/query-admin-sessions.dto';

@ApiTags('Sesiones (Super Admin)')
@ApiCookieAuth('uecg_access_token')
@Controller('admin/sessions')
@UseGuards(AuthGuard('jwt'), PermissionsGuard)
@RequirePermissions(
  SystemPermissions.MANAGE_ALL_SESSION,
  SystemPermissions.MANAGE_ALL,
)
export class AdminSessionsController {
  constructor(private readonly service: AdminSessionsService) {}

  @Get()
  @ApiOperation({ summary: 'Lista las sesiones activas de todos los usuarios' })
  list(@Query() query: QueryAdminSessionsDto, @Req() req: any) {
    return this.service.list(query, req.user?.sessionId);
  }

  @Delete('user/:userId')
  @ApiOperation({ summary: 'Cierra todas las sesiones de un usuario' })
  revokeAllOfUser(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Req() req: any,
  ) {
    // Si el administrador se cierra a sí mismo, se conserva su sesión actual.
    const keep = req.user?.userId === userId ? req.user?.sessionId : null;
    return this.service.revokeAllOfUser(userId, keep);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Cierra una sesión específica' })
  revoke(@Param('id', ParseUUIDPipe) id: string, @Req() req: any) {
    if (req.user?.sessionId === id) {
      throw new BadRequestException(
        'No puedes cerrar tu propia sesión actual desde aquí; usa "Cerrar sesión".',
      );
    }
    return this.service.revoke(id);
  }
}

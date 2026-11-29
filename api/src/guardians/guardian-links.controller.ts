import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { SystemPermissions } from '../auth/constants/permissions.constant';
import { GuardianLinksService } from './guardian-links.service';
import {
  CreateGuardianLinkDto,
  UpdateGuardianLinkDto,
} from './dto/guardian-link.dto';

@ApiTags('Vínculos de Tutores (Web Admin)')
@ApiCookieAuth('uecg_access_token')
@Controller('guardian-links')
@UseGuards(AuthGuard('jwt'), PermissionsGuard)
@RequirePermissions(
  SystemPermissions.MANAGE_ALL_GUARDIAN_LINK,
  SystemPermissions.MANAGE_ALL,
)
export class GuardianLinksController {
  constructor(private readonly service: GuardianLinksService) {}

  @Get('search')
  @ApiOperation({ summary: 'Buscar tutores por nombre o teléfono' })
  search(@Query('q') q: string) {
    return this.service.searchGuardians(q);
  }

  @Get('student/:studentId')
  @ApiOperation({ summary: 'Tutores vinculados a un estudiante' })
  list(@Param('studentId', ParseUUIDPipe) studentId: string) {
    return this.service.list(studentId);
  }

  @Post('student/:studentId')
  @ApiOperation({ summary: 'Vincular un tutor existente a un estudiante' })
  create(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Body() dto: CreateGuardianLinkDto,
  ) {
    return this.service.create(studentId, dto);
  }

  @Patch('student/:studentId/guardian/:guardianId')
  @ApiOperation({ summary: 'Editar parentesco o permiso de recojo' })
  update(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Param('guardianId', ParseUUIDPipe) guardianId: string,
    @Body() dto: UpdateGuardianLinkDto,
  ) {
    return this.service.update(studentId, guardianId, dto);
  }

  @Delete('student/:studentId/guardian/:guardianId')
  @ApiOperation({ summary: 'Desvincular un tutor de un estudiante' })
  remove(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Param('guardianId', ParseUUIDPipe) guardianId: string,
  ) {
    return this.service.remove(studentId, guardianId);
  }
}

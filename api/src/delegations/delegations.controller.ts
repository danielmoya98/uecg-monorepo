import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { SystemPermissions } from '../auth/constants/permissions.constant';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { DelegationsService } from './delegations.service';
import { CreateDelegationDto } from './dto/create-delegation.dto';
import { QueryDelegationsDto } from './dto/query-delegations.dto';

@ApiTags('Delegación temporal de tareas')
@ApiCookieAuth('uecg_access_token')
@UseGuards(AuthGuard('jwt'), PermissionsGuard)
@RequirePermissions(SystemPermissions.MANAGE_ALL_USER)
@Controller('delegations')
export class DelegationsController {
  constructor(private readonly delegations: DelegationsService) {}

  @Get('tasks')
  @ApiOperation({ summary: 'Tareas que el usuario puede delegar' })
  tasks(@CurrentUser() user: AuthenticatedUser) {
    return this.delegations.tasks(user.userId);
  }

  @Get()
  @ApiOperation({ summary: 'Delegaciones vigentes o historial' })
  findAll(@Query() query: QueryDelegationsDto) {
    return this.delegations.findAll(query);
  }

  @Post()
  @ApiOperation({ summary: 'Delega una tarea a una persona por un tiempo' })
  create(@Body() dto: CreateDelegationDto, @CurrentUser() user: AuthenticatedUser) {
    return this.delegations.create(dto, user.userId);
  }

  @Patch(':id/revoke')
  @ApiOperation({ summary: 'Quita una delegación antes de que venza' })
  revoke(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.delegations.revoke(id, user.userId);
  }
}

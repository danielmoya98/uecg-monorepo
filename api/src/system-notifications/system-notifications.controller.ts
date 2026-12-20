import {
  Controller,
  Get,
  Patch,
  Post,
  Param,
  Body,
  UseGuards,
  Req,
  Query,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiCookieAuth } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { Throttle } from '@nestjs/throttler';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { SystemPermissions } from '../auth/constants/permissions.constant';
import { NoticeBroadcastsService } from './notice-broadcasts.service';
import { BroadcastNoticeDto, PreviewNoticeDto } from './dto/broadcast-notice.dto';
import { SystemNotificationsService } from './system-notifications.service';
import { NotificationCategoryDto, NotificationCenterQueryDto, SetReadDto } from './dto/notification-center.dto';
import { CreateSystemNotificationDto } from './dto/create-system-notification.dto';

@ApiTags('Notificaciones del Sistema')
@ApiCookieAuth('uecg_access_token')
@UseGuards(AuthGuard('jwt'), PermissionsGuard)
@Controller('notifications')
export class SystemNotificationsController {
  constructor(
    private readonly notificationsService: SystemNotificationsService,
    private readonly broadcastsService: NoticeBroadcastsService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Obtiene las notificaciones del usuario autenticado y contador no leído' })
  getUserNotifications(
    @Req() req: any,
    @Query('limit') limit?: number,
  ) {
    const take = limit ? Number(limit) : 30;
    return this.notificationsService.getUserNotifications(req.user.userId, take);
  }

  @Get('center')
  @ApiOperation({ summary: 'Historial completo del usuario, con filtros y no leídas por categoría' })
  center(@Req() req: any, @Query() query: NotificationCenterQueryDto) {
    return this.notificationsService.center(req.user.userId, query);
  }

  @Patch('status')
  @ApiOperation({ summary: 'Marca varias notificaciones propias como leídas o no leídas' })
  setRead(@Req() req: any, @Body() dto: SetReadDto) {
    return this.notificationsService.setRead(req.user.userId, dto.ids, dto.read);
  }

  @Patch(':id/read')
  @ApiOperation({ summary: 'Marca una notificación individual como leída' })
  markAsRead(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: any,
  ) {
    return this.notificationsService.markAsRead(req.user.userId, id);
  }

  @Patch('read-all')
  @ApiOperation({ summary: 'Marca todas las notificaciones pendientes del usuario como leídas' })
  markAllAsRead(@Req() req: any, @Query() query: NotificationCategoryDto) {
    return this.notificationsService.markAllAsRead(req.user.userId, query.category);
  }

  @Post('test')
  @ApiOperation({ summary: 'Dispara una notificación de prueba para el usuario en sesión' })
  createTestNotification(
    @Req() req: any,
    @Body() dto: CreateSystemNotificationDto,
  ) {
    if (process.env.NODE_ENV === 'production') throw new NotFoundException();
    return this.notificationsService.createNotification(req.user.userId, dto);
  }

  // ==========================================
  // AVISOS MASIVOS (Dirección): push + bandeja de notificaciones
  // ==========================================

  @Get('broadcast/audiences')
  @RequirePermissions(SystemPermissions.MANAGE_ALL_NOTICE)
  @ApiOperation({ summary: 'Roles y cursos disponibles como destinatarios de un aviso' })
  broadcastAudiences() {
    return this.broadcastsService.audiences();
  }

  @Post('broadcast/preview')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(SystemPermissions.MANAGE_ALL_NOTICE)
  @ApiOperation({ summary: 'Calcula cuántas personas recibirían un aviso (para confirmar el envío)' })
  previewBroadcast(@Body() dto: PreviewNoticeDto) {
    return this.broadcastsService.preview(dto);
  }

  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('broadcast')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions(SystemPermissions.MANAGE_ALL_NOTICE)
  @ApiOperation({ summary: 'Envía un aviso a roles y/o cursos: push al móvil y bandeja de notificaciones' })
  sendBroadcast(@Body() dto: BroadcastNoticeDto, @Req() req: any) {
    return this.broadcastsService.send(dto, req.user.userId);
  }

  @Get('broadcast/history')
  @RequirePermissions(SystemPermissions.MANAGE_ALL_NOTICE)
  @ApiOperation({ summary: 'Historial de avisos enviados' })
  broadcastHistory(@Query('page') page?: string, @Query('limit') limit?: string) {
    return this.broadcastsService.history(
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 20,
    );
  }
}

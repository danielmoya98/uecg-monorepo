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
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiCookieAuth } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { SystemNotificationsService } from './system-notifications.service';
import { CreateSystemNotificationDto } from './dto/create-system-notification.dto';

@ApiTags('Notificaciones del Sistema')
@ApiCookieAuth('uecg_access_token')
@UseGuards(AuthGuard('jwt'))
@Controller('notifications')
export class SystemNotificationsController {
  constructor(
    private readonly notificationsService: SystemNotificationsService,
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
  markAllAsRead(@Req() req: any) {
    return this.notificationsService.markAllAsRead(req.user.userId);
  }

  @Post('test')
  @ApiOperation({ summary: 'Dispara una notificación de prueba para el usuario en sesión' })
  createTestNotification(
    @Req() req: any,
    @Body() dto: CreateSystemNotificationDto,
  ) {
    return this.notificationsService.createNotification(req.user.userId, dto);
  }
}

import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { SystemPermissions } from '../auth/constants/permissions.constant';
import { Shift } from '../../prisma/generated/client';
import { CalendarSeasonsService } from './calendar-seasons.service';
import {
  CreateCalendarSeasonDto,
  DeleteCalendarSeasonDto,
  NotifyCalendarSeasonDto,
  UpdateCalendarSeasonDto,
} from './dto/calendar-season.dto';

const READERS = [
  SystemPermissions.MANAGE_ALL_CALENDAR_SEASON,
  SystemPermissions.MANAGE_ALL_ACADEMIC_YEAR,
  SystemPermissions.READ_ALL_ATTENDANCE,
];

@ApiTags('Temporadas del calendario')
@ApiCookieAuth('uecg_access_token')
@Controller('calendar-seasons')
@UseGuards(AuthGuard('jwt'), PermissionsGuard)
export class CalendarSeasonsController {
  constructor(private readonly seasons: CalendarSeasonsService) {}

  // ── Lectura abierta a cualquier usuario autenticado (banner web y app móvil) ──

  @Get('current')
  @ApiOperation({ summary: 'Temporadas vigentes hoy y las que empiezan en 14 días' })
  current() {
    return this.seasons.current();
  }

  @Get('periods')
  @ApiOperation({ summary: 'Horario efectivo de un turno en una fecha' })
  periods(
    @Query('shift', new ParseEnumPipe(Shift)) shift: Shift,
    @Query('date') date?: string,
  ) {
    return this.seasons.effectivePeriods(shift, date);
  }

  // ── Panel de Dirección ──

  @Get()
  @RequirePermissions(...READERS)
  @ApiOperation({ summary: 'Temporadas de una gestión' })
  list(@Query('academicYearId', ParseUUIDPipe) academicYearId: string) {
    return this.seasons.list(academicYearId);
  }

  @Get('history')
  @RequirePermissions(...READERS)
  @ApiOperation({ summary: 'Historial de cambios y avisos de las temporadas' })
  history(@Query('academicYearId', ParseUUIDPipe) academicYearId: string) {
    return this.seasons.history(academicYearId);
  }

  @Get('summary')
  @RequirePermissions(...READERS)
  @ApiOperation({ summary: 'Contador de días lectivos frente a los 200 oficiales' })
  summary(@Query('academicYearId', ParseUUIDPipe) academicYearId: string) {
    return this.seasons.summary(academicYearId);
  }

  @Get('defaults')
  @RequirePermissions(SystemPermissions.MANAGE_ALL_CALENDAR_SEASON)
  @ApiOperation({ summary: 'Horas sugeridas para un nuevo horario de invierno' })
  defaults(@Query('shift', new ParseEnumPipe(Shift)) shift: Shift) {
    return this.seasons.defaults(shift);
  }

  @Post()
  @RequirePermissions(SystemPermissions.MANAGE_ALL_CALENDAR_SEASON)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Registra un descanso pedagógico, horario de invierno o suspensión' })
  create(@Body() dto: CreateCalendarSeasonDto, @Req() req: any) {
    return this.seasons.create(dto, req.user.userId);
  }

  @Patch(':id')
  @RequirePermissions(SystemPermissions.MANAGE_ALL_CALENDAR_SEASON)
  @ApiOperation({ summary: 'Modifica fechas u horas de una temporada' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCalendarSeasonDto,
    @Req() req: any,
  ) {
    return this.seasons.update(id, dto, req.user.userId);
  }

  @Delete(':id')
  @RequirePermissions(SystemPermissions.MANAGE_ALL_CALENDAR_SEASON)
  @ApiOperation({ summary: 'Elimina una temporada (queda en el historial)' })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DeleteCalendarSeasonDto,
    @Req() req: any,
  ) {
    return this.seasons.remove(id, dto?.reason, req.user.userId);
  }

  @Get(':id/notice-draft')
  @RequirePermissions(SystemPermissions.MANAGE_ALL_CALENDAR_SEASON)
  @ApiOperation({ summary: 'Texto sugerido del aviso a los padres' })
  noticeDraft(@Param('id', ParseUUIDPipe) id: string) {
    return this.seasons.noticeDraft(id);
  }

  @Post(':id/notify')
  @RequirePermissions(SystemPermissions.MANAGE_ALL_CALENDAR_SEASON)
  @ApiOperation({ summary: 'Envía el aviso de la temporada (decisión de Dirección)' })
  notify(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: NotifyCalendarSeasonDto,
    @Req() req: any,
  ) {
    return this.seasons.notify(id, dto, req.user.userId);
  }
}

import { Controller, Get, ParseUUIDPipe, Query, Req, UseGuards } from '@nestjs/common';

import {
  ApiTags,
  ApiOperation,
  ApiCookieAuth,
  ApiOkResponse,
} from '@nestjs/swagger';

import { AuthGuard } from '@nestjs/passport';

import { DashboardService } from './dashboard.service';
import { TeacherDayService } from './teacher-day.service';

import { PermissionsGuard } from '../auth/guards/permissions.guard';

import { RequirePermissions } from '../auth/decorators/permissions.decorator';

import { SystemPermissions } from '../auth/constants/permissions.constant';

import { DashboardRootStatsDto } from './dto/dashboard-root-stats.dto';
import { DashboardGlobalStatsDto } from './dto/dashboard-global-stats.dto';
import { DashboardTeacherStatsDto } from './dto/dashboard-teacher-stats.dto';

@ApiTags('Dashboard y Métricas')
@ApiCookieAuth('uecg_access_token')
@Controller('dashboard')
@UseGuards(AuthGuard('jwt'), PermissionsGuard)
export class DashboardController {
  constructor(
    private readonly dashboardService: DashboardService,
    private readonly teacherDay: TeacherDayService,
  ) {}

  // ======================================================
  // ROOT DASHBOARD
  // ======================================================

  @Get('root')
  @RequirePermissions(SystemPermissions.MANAGE_ALL)
  @ApiOperation({
    summary: 'Dashboard Root',
  })
  @ApiOkResponse({
    description: 'Estadísticas del nivel Root obtenidas con éxito.',
    type: DashboardRootStatsDto,
  })
  async getRootStats() {
    return this.dashboardService.getRootStats();
  }

  // ======================================================
  // GLOBAL DASHBOARD
  // ======================================================

  @Get('global')
  @RequirePermissions(SystemPermissions.READ_ALL_DASHBOARD)
  @ApiOperation({
    summary: 'Dashboard institucional',
  })
  @ApiOkResponse({
    description: 'Estadísticas institucionales globales obtenidas con éxito.',
    type: DashboardGlobalStatsDto,
  })
  async getGlobalStats() {
    return this.dashboardService.getGlobalStats();
  }

  // ======================================================
  // TEACHER DASHBOARD
  // ======================================================

  @Get('teacher')
  @RequirePermissions(SystemPermissions.READ_OWN_DASHBOARD)
  @ApiOperation({
    summary: 'Dashboard operativo docente',
  })
  @ApiOkResponse({
    description: 'Estadísticas operativas del docente obtenidas con éxito.',
    type: DashboardTeacherStatsDto,
  })
  async getTeacherStats(@Req() req: any) {
    return this.dashboardService.getTeacherStats(req.user.userId);
  }

  @Get('teacher/day')
  @RequirePermissions(SystemPermissions.READ_OWN_DASHBOARD)
  @ApiOperation({
    summary: '«Mi día»: clases de hoy del docente, asistencia y notas pendientes y estudiantes en riesgo',
  })
  getTeacherDay(@Req() req: any) {
    return this.teacherDay.get(req.user);
  }

  @Get('teacher/summary')
  @RequirePermissions(SystemPermissions.READ_OWN_DASHBOARD)
  @ApiOperation({
    summary:
      'Resultado de una gestión para el docente (por defecto, la última cerrada): estudiantes, promedios, aprobados, promovidos y asistencia.',
  })
  async getTeacherYearSummary(
    @Req() req: any,
    @Query('academicYearId', new ParseUUIDPipe({ optional: true })) academicYearId?: string,
  ) {
    return this.dashboardService.getTeacherYearSummary(req.user.userId, academicYearId);
  }

  @Get('secretary')
  @RequirePermissions(SystemPermissions.READ_ALL_ENROLLMENT, SystemPermissions.READ_ALL_STUDENT)
  @ApiOperation({
    summary:
      'Panel de secretaría de una gestión (por defecto, la activa o la última en planificación): inscripciones, trámites pendientes, cupos por curso y últimas inscripciones.',
  })
  async getSecretaryStats(
    @Query('academicYearId', new ParseUUIDPipe({ optional: true })) academicYearId?: string,
  ) {
    return this.dashboardService.getSecretaryStats(academicYearId);
  }

  @Get('regency')
  @RequirePermissions(SystemPermissions.READ_ALL_DISCIPLINE, SystemPermissions.READ_ALL_ATTENDANCE)
  @ApiOperation({
    summary:
      'Panel de regencia de la gestión activa: asistencia de hoy (con fugas), citaciones por atender, estudiantes a seguir y últimas faltas.',
  })
  async getRegencyStats() {
    return this.dashboardService.getRegencyStats();
  }
}

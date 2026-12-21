import {
  Controller,
  Post,
  Patch,
  Body,
  ParseUUIDPipe,
  Req,
  Res,
  UseGuards,
  HttpCode,
  HttpStatus,
  Get,
  Query,
  ParseEnumPipe,
  Param,
  Delete,
} from '@nestjs/common';
import type { Response } from 'express';
import { AttendanceService } from './attendance.service';
import { JustificationDocumentsService, type AuthRequest } from './justification-documents.service';
import { Shift } from '../../prisma/generated/client';
import { AttendanceTodayService } from './attendance-today.service';
import { RegisterAttendanceDto } from './dto/register-attendance.dto';
import { GetMonitorDto } from './dto/get-monitor.dto';
import { ManualAttendanceDto } from './dto/manual-attendance.dto';
import { ApiTags, ApiOperation, ApiCookieAuth } from '@nestjs/swagger';
import { BulkAttendanceDto } from './dto/bulk-attendance.dto';
import { GetClassroomAttendanceDto } from './dto/get-classroom-attendance.dto';
import { JustifyAttendanceDto } from './dto/justify-attendance.dto';
import { CreateJustificationRangeDto } from './dto/create-justification-range.dto';
import { CreateHolidayDto } from './dto/create-holiday.dto';
import { ReviewJustificationDto } from './dto/review-justification.dto';
import { GetMySummaryDto } from './dto/get-my-summary.dto';

// 🔥 IMPORTACIONES ABAC
import { AuthGuard } from '@nestjs/passport';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { SystemPermissions } from '../auth/constants/permissions.constant';

@ApiTags('Control de Asistencia')
@ApiCookieAuth('uecg_access_token')
@Controller('attendance')
@UseGuards(AuthGuard('jwt'), PermissionsGuard)
export class AttendanceController {
  constructor(
    private readonly attendanceService: AttendanceService,
    private readonly todayService: AttendanceTodayService,
    private readonly documents: JustificationDocumentsService,
  ) {}

  // ==========================================
  // 👨‍🏫 RUTAS DEL DOCENTE
  // ==========================================

  @Get('schedule')
  // 🔥 ABAC: Dejamos entrar al Docente (su horario) y al Admin (todo el colegio)
  @RequirePermissions(
    SystemPermissions.READ_OWN_TIMETABLE,
    SystemPermissions.MANAGE_ALL_ATTENDANCE,
    SystemPermissions.READ_ALL_ATTENDANCE,
  )
  @ApiOperation({ summary: 'Obtiene el horario del día AGRUPADO EN BLOQUES' })
  async getDailySchedule(@Query('date') date: string, @Query('scope') scope: string | undefined, @Req() req: any) {
    return this.attendanceService.getDailySchedule(date, req.user, scope === 'all');
  }

  @Get('classroom')
  @RequirePermissions(SystemPermissions.CREATE_OWN_ATTENDANCE)
  @ApiOperation({
    summary: 'Obtiene alumnos usando el primer periodo del bloque',
  })
  async getClassroomAttendance(
    @Query() query: GetClassroomAttendanceDto,
    @Req() req: any,
  ) {
    return this.attendanceService.getClassroomAttendance(
      query.classroomId,
      query.classPeriodId,
      query.date,
      req.user,
    );
  }

  @Post('bulk')
  @RequirePermissions(SystemPermissions.CREATE_OWN_ATTENDANCE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Guarda la asistencia masiva en múltiples periodos',
  })
  async saveBulkAttendance(
    @Body() bulkData: BulkAttendanceDto,
    @Req() req: any,
  ) {
    return this.attendanceService.saveBulkAttendance(bulkData, req.user);
  }

  // ==========================================
  // 🛡️ RUTAS COMPARTIDAS (DOCENTE Y DIRECTOR)
  // ==========================================

  @Post('scan')
  // 🔥 ABAC: Dejamos entrar al que toma su lista (Docente) o al que maneja todo (Admin)
  @RequirePermissions(
    SystemPermissions.CREATE_OWN_ATTENDANCE,
    SystemPermissions.MANAGE_ALL_ATTENDANCE,
  )
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Registra asistencia mediante escaneo QR para un bloque',
  })
  async scanQR(@Body() dto: RegisterAttendanceDto, @Req() req: any) {
    return this.attendanceService.registerScan(dto, req.user);
  }

  @Get('today-summary')
  @RequirePermissions(
    SystemPermissions.READ_ALL_ATTENDANCE,
    SystemPermissions.MANAGE_ALL_ATTENDANCE,
  )
  @ApiOperation({
    summary: 'Resumen del día para Dirección (estudiantes, periodos sin registrar, fugas)',
  })
  async getTodaySummary() {
    return this.todayService.getTodaySummary();
  }

  @Get('monitor')
  // 🔥 ABAC: Dejamos entrar al Docente (para ver su curso) y al Admin (para ver todos)
  @RequirePermissions(
    SystemPermissions.CREATE_OWN_ATTENDANCE,
    SystemPermissions.READ_ALL_ATTENDANCE,
  )
  @ApiOperation({ summary: 'Monitor en vivo' })
  async getDailyMonitor(@Query() query: GetMonitorDto, @Req() req: any) {
    return this.attendanceService.getDailyMonitor(query, req.user);
  }

  @Post('manual')
  // 🔥 ABAC: Dejamos entrar al Docente (Plan B) y al Admin (Corrección manual)
  @RequirePermissions(
    SystemPermissions.CREATE_OWN_ATTENDANCE,
    SystemPermissions.MANAGE_ALL_ATTENDANCE,
  )
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Marca o corrige la asistencia manualmente (Plan B)',
  })
  async markManualAttendance(
    @Body() dto: ManualAttendanceDto,
    @Req() req: any,
  ) {
    return this.attendanceService.markManualAttendance(dto, req.user);
  }

  // ==========================================
  // 🎒 RUTAS DEL ESTUDIANTE (APP MÓVIL)
  // ==========================================

  @Get('my-summary')
  @RequirePermissions(
    SystemPermissions.READ_OWN_STUDENT,
    SystemPermissions.READ_OWN_GRADE,
    SystemPermissions.MANAGE_ALL,
  )
  @ApiOperation({
    summary: 'Estudiante consulta el resumen mensual de su propia asistencia',
  })
  async getMySummary(@Query() query: GetMySummaryDto, @Req() req: any) {
    return this.attendanceService.getMyAttendanceSummary(req.user, query.month);
  }

  // ==========================================
  // 🏛️ RUTAS EXCLUSIVAS DEL DIRECTOR
  // ==========================================

  @Get('history/:enrollmentId')
  @RequirePermissions(SystemPermissions.READ_ALL_ATTENDANCE)
  @ApiOperation({
    summary: 'Obtiene historial de faltas/atrasos para justificar',
  })
  async getHistory(
    @Param('enrollmentId') enrollmentId: string,
    @Req() req: any,
  ) {
    return this.attendanceService.getStudentAttendanceHistory(
      enrollmentId,
      req.user,
    );
  }

  @Patch('justify/:id')
  @RequirePermissions(SystemPermissions.MANAGE_ALL_ATTENDANCE)
  @ApiOperation({ summary: 'Convierte una falta/atraso en Licencia (EXCUSED)' })
  async justify(
    @Param('id') id: string,
    @Body() dto: JustifyAttendanceDto,
    @Req() req: any,
  ) {
    return this.attendanceService.justifyAttendance(
      id,
      dto.justification,
      req.user,
    );
  }

  @Post('justifications')
  @RequirePermissions(SystemPermissions.MANAGE_ALL_ATTENDANCE)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Registra una licencia/justificación por rango de fechas' })
  async createJustificationRange(
    @Body() dto: CreateJustificationRangeDto,
    @Req() req: any,
  ) {
    return this.attendanceService.createJustificationRange(dto, req.user);
  }

  @Get('justifications/window')
  @RequirePermissions(SystemPermissions.READ_ALL_ATTENDANCE)
  @ApiOperation({
    summary: 'Falta más antigua que aún está dentro del plazo de 5 días hábiles',
  })
  async getJustificationWindow(
    @Query('shift', new ParseEnumPipe(Shift, { optional: true })) shift?: Shift,
  ) {
    return this.attendanceService.getJustificationWindow(shift);
  }

  @Get('justifications/pending')
  @RequirePermissions(SystemPermissions.MANAGE_ALL_ATTENDANCE)
  @ApiOperation({
    summary: 'Lista las solicitudes de justificación pendientes (enviadas por tutores)',
  })
  async getPendingJustifications(@Req() req: any) {
    return this.attendanceService.getPendingJustifications(req.user);
  }

  @Patch('justifications/:id/review')
  @RequirePermissions(SystemPermissions.MANAGE_ALL_ATTENDANCE)
  @ApiOperation({ summary: 'Aprueba o rechaza una solicitud de justificación' })
  async reviewJustification(
    @Param('id') id: string,
    @Body() dto: ReviewJustificationDto,
    @Req() req: any,
  ) {
    return this.attendanceService.reviewJustification(id, dto.approve, req.user);
  }

  @Get('justifications/:id/document')
  @RequirePermissions(SystemPermissions.MANAGE_ALL_ATTENDANCE)
  @ApiOperation({ summary: 'Abre el certificado adjunto (queda en auditoría)' })
  openJustificationDocument(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthRequest,
    @Res() res: Response,
  ) {
    return this.documents.send(id, req, res);
  }

  @Delete('justifications/:id/document')
  @RequirePermissions(SystemPermissions.MANAGE_ALL_ATTENDANCE)
  @ApiOperation({ summary: 'Elimina el certificado; la justificación se conserva' })
  removeJustificationDocument(@Param('id', ParseUUIDPipe) id: string) {
    return this.documents.remove(id);
  }

  @Get('justifications/:enrollmentId')
  @RequirePermissions(SystemPermissions.READ_ALL_ATTENDANCE)
  @ApiOperation({ summary: 'Obtiene las licencias/justificaciones de un estudiante' })
  async getStudentJustifications(
    @Param('enrollmentId') enrollmentId: string,
    @Req() req: any,
  ) {
    return this.attendanceService.getStudentJustifications(
      enrollmentId,
      req.user,
    );
  }

  // ==========================================
  // 🗓️ FERIADOS Y DÍAS NO LECTIVOS
  // ==========================================

  @Post('holidays')
  @RequirePermissions(SystemPermissions.MANAGE_ALL_ATTENDANCE)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Registra un feriado o día no lectivo' })
  async createHoliday(@Body() dto: CreateHolidayDto, @Req() req: any) {
    return this.attendanceService.createHoliday(dto, req.user);
  }

  @Delete('holidays/:id')
  @RequirePermissions(SystemPermissions.MANAGE_ALL_ATTENDANCE)
  @ApiOperation({ summary: 'Elimina un feriado o día no lectivo' })
  async deleteHoliday(@Param('id') id: string, @Req() req: any, @Query('academicYearId') academicYearId?: string) {
    return this.attendanceService.deleteHoliday(id, req.user, academicYearId);
  }

  @Get('holidays')
  @RequirePermissions(
    SystemPermissions.READ_ALL_ATTENDANCE,
    SystemPermissions.READ_OWN_TIMETABLE,
  )
  @ApiOperation({ summary: 'Lista feriados y días no lectivos' })
  async getHolidays(@Query('academicYearId') academicYearId?: string) {
    return this.attendanceService.getHolidays(academicYearId);
  }
}

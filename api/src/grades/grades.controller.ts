import {
  Controller,
  Get,
  Put,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
  Req,
} from '@nestjs/common';
import { GradesService } from './grades.service';
import { UpsertGradeDto } from './dto/upsert-grade.dto';
import { CreateChangeRequestDto } from './dto/create-change-request.dto';
import { ResolveChangeRequestDto } from './dto/resolve-change-request.dto';
import { BulkUpdateGradesDto } from './dto/bulk-update-grades.dto';
import { ApiTags, ApiOperation, ApiCookieAuth } from '@nestjs/swagger';

// 🔥 IMPORTACIONES ABAC
import { AuthGuard } from '@nestjs/passport';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { SystemPermissions } from '../auth/constants/permissions.constant';

@ApiTags('Calificaciones (Libreta Escolar)')
@ApiCookieAuth('uecg_access_token')
@UseGuards(AuthGuard('jwt'), PermissionsGuard) // 🔥 Escudo Activado
@Controller('grades')
export class GradesController {
  constructor(private readonly gradesService: GradesService) {}

  @Put()
  // 🔥 ABAC: Cualquiera con permiso de escribir notas (Docente o Admin)
  @RequirePermissions(
    SystemPermissions.UPDATE_OWN_GRADE,
    SystemPermissions.MANAGE_ALL,
  )
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Ingresa o actualiza la nota de un estudiante' })
  upsertGrade(@Body() upsertGradeDto: UpsertGradeDto, @Req() req: any) {
    return this.gradesService.upsertGrade(upsertGradeDto, req.user);
  }

  // 🔥 NUEVO: GUARDADO MASIVO PARA LA PLANILLA ENTERA
  @Patch('bulk')
  @RequirePermissions(
    SystemPermissions.UPDATE_OWN_GRADE,
    SystemPermissions.MANAGE_ALL,
  )
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Guarda o actualiza masivamente la planilla de notas',
  })
  updateBulkGrades(@Body() dto: BulkUpdateGradesDto, @Req() req: any) {
    return this.gradesService.updateBulkGrades(dto, req.user);
  }

  @Get('assignment/:assignmentId/trimester/:trimesterId')
  // 🔥 ABAC: Lectura global (Admin) o lectura propia (Docente)
  @RequirePermissions(
    SystemPermissions.READ_ALL_GRADE,
    SystemPermissions.UPDATE_OWN_GRADE,
  )
  @ApiOperation({
    summary: 'Obtiene la planilla de notas de un curso para una materia',
  })
  getGradesByAssignment(
    @Param('assignmentId') assignmentId: string,
    @Param('trimesterId') trimesterId: string,
    @Req() req: any,
  ) {
    return this.gradesService.getGradesByAssignment(
      assignmentId,
      trimesterId,
      req.user,
    );
  }

  // ==========================================
  // RUTAS DE DESCONGELAMIENTO (CHANGE REQUESTS)
  // ==========================================

  @Post('change-requests')
  @RequirePermissions(SystemPermissions.UPDATE_OWN_GRADE) // 🔥 ABAC: Acción exclusiva del Docente
  @ApiOperation({
    summary: 'Profesor solicita corrección de nota en trimestre cerrado',
  })
  createChangeRequest(@Body() dto: CreateChangeRequestDto, @Req() req: any) {
    return this.gradesService.createChangeRequest(dto, req.user);
  }

  @Get('change-requests/mine')
  @RequirePermissions(SystemPermissions.UPDATE_OWN_GRADE)
  @ApiOperation({ summary: 'Docente consulta sus solicitudes de cambio de nota y su resolución' })
  getMyChangeRequests(@Req() req: any) {
    return this.gradesService.getMyChangeRequests(req.user.userId);
  }

  @Get('change-requests/pending')
  @RequirePermissions(SystemPermissions.READ_ALL_GRADE) // 🔥 ABAC: Para el Director
  @ApiOperation({
    summary: 'Director lista solicitudes pendientes de corrección',
  })
  getPendingRequests() {
    return this.gradesService.getPendingRequests();
  }

  @Patch('change-requests/:id/resolve')
  @RequirePermissions(
    SystemPermissions.MANAGE_ALL_GRADE_CHANGE,
    SystemPermissions.MANAGE_ALL,
  ) // ABAC: Director
  @ApiOperation({
    summary: 'Director aprueba o rechaza solicitud de corrección',
  })
  resolveChangeRequest(
    @Param('id') id: string,
    @Body() dto: ResolveChangeRequestDto,
    @Req() req: any,
  ) {
    return this.gradesService.resolveChangeRequest(id, dto, req.user);
  }

  // ==========================================
  // RUTAS PARA ESTUDIANTES Y PADRES (PORTAL / MOBILE)
  // ==========================================

  @Get('my-grades')
  @RequirePermissions(
    SystemPermissions.READ_OWN_GRADE,
    SystemPermissions.READ_OWN_STUDENT,
    SystemPermissions.MANAGE_ALL,
  )
  @ApiOperation({
    summary: 'Estudiante consulta su propio boletín de calificaciones',
  })
  getMyGrades(@Req() req: any) {
    return this.gradesService.getMyGrades(req.user);
  }

  @Get('student/:studentId')
  @RequirePermissions(
    SystemPermissions.READ_OWN_GUARDIAN,
    SystemPermissions.READ_ALL_GRADE,
    SystemPermissions.MANAGE_ALL,
  )
  @ApiOperation({
    summary: 'Padre/Tutor o Director consulta el boletín de un estudiante',
  })
  getStudentGradesForGuardian(
    @Param('studentId') studentId: string,
    @Req() req: any,
  ) {
    return this.gradesService.getStudentGradesForGuardian(
      studentId,
      req.user,
    );
  }
}

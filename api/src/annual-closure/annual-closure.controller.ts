import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiCookieAuth,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { SystemPermissions } from '../auth/constants/permissions.constant';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { AnnualClosureService } from './annual-closure.service';
import { CalculateAnnualAveragesDto } from './dto/calculate-annual-averages.dto';
import { RecordDecemberExamDto } from './dto/record-december-exam.dto';
import { GeneratePromotionDictamenDto } from './dto/generate-promotion-dictamen.dto';
import { MigrateEnrollmentsDto } from './dto/migrate-enrollments.dto';
import {
  ApplyProjectionDto,
  ClosureYearDto,
  RemindTeachersDto,
  SetContinuityDto,
  UpdateClosureSettingsDto,
} from './dto/closure-wizard.dto';
import { ClosureWizardService } from './closure-wizard.service';
import { ClosureRolloverService } from './closure-rollover.service';

@ApiTags('Cierre de Gestión & Promoción Anual')
@ApiCookieAuth('uecg_access_token')
@UseGuards(AuthGuard('jwt'), PermissionsGuard)
@Controller('annual-closure')
export class AnnualClosureController {
  constructor(
    private readonly annualClosureService: AnnualClosureService,
    private readonly wizard: ClosureWizardService,
    private readonly rollover: ClosureRolloverService,
  ) {}

  // ===== Asistente del cierre de gestión =====

  @Get('wizard')
  @RequirePermissions(
    SystemPermissions.READ_ALL_ANNUAL_CLOSURE,
    SystemPermissions.MANAGE_ALL_ANNUAL_CLOSURE,
  )
  @ApiOperation({ summary: 'Estado del cierre de gestión: qué falta, quién lo hace y qué bloquea' })
  @ApiQuery({ name: 'academicYearId', required: false })
  getWizardStatus(@Query('academicYearId') academicYearId?: string) {
    return this.wizard.getStatus(academicYearId);
  }

  @Post('wizard/remind-teachers')
  @RequirePermissions(SystemPermissions.MANAGE_ALL_ANNUAL_CLOSURE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Avisa a los docentes con notas pendientes (bandeja y push)' })
  remindTeachers(@Body() dto: RemindTeachersDto) {
    return this.wizard.remindTeachers(dto.academicYearId, dto.teacherIds);
  }

  @Get('wizard/continuity')
  @RequirePermissions(
    SystemPermissions.READ_ALL_ANNUAL_CLOSURE,
    SystemPermissions.MANAGE_ALL_ANNUAL_CLOSURE,
  )
  @ApiOperation({ summary: 'Inscritos y si continúan la gestión siguiente' })
  @ApiQuery({ name: 'academicYearId', required: false })
  getContinuity(@Query('academicYearId') academicYearId?: string) {
    return this.rollover.getContinuity(academicYearId);
  }

  @Patch('wizard/continuity')
  @RequirePermissions(SystemPermissions.MANAGE_ALL_ANNUAL_CLOSURE)
  @ApiOperation({ summary: 'Marca quién continúa y quién no (con motivo)' })
  setContinuity(@Body() dto: SetContinuityDto) {
    return this.rollover.setContinuity(dto.academicYearId, dto.items);
  }

  @Post('wizard/continuity/confirm')
  @RequirePermissions(SystemPermissions.MANAGE_ALL_ANNUAL_CLOSURE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Dirección confirma la lista de continuidad' })
  confirmContinuity(@Body() dto: ClosureYearDto) {
    return this.rollover.confirmContinuity(dto.academicYearId);
  }

  @Get('wizard/projection')
  @RequirePermissions(
    SystemPermissions.READ_ALL_ANNUAL_CLOSURE,
    SystemPermissions.MANAGE_ALL_ANNUAL_CLOSURE,
  )
  @ApiOperation({ summary: 'Cursos y paralelos sugeridos para la gestión siguiente' })
  @ApiQuery({ name: 'academicYearId', required: false })
  getProjection(@Query('academicYearId') academicYearId?: string) {
    return this.rollover.getProjection(academicYearId);
  }

  @Post('wizard/projection/apply')
  @RequirePermissions(SystemPermissions.MANAGE_ALL_ANNUAL_CLOSURE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Crea los paralelos aprobados por Dirección (nunca borra)' })
  applyProjection(@Body() dto: ApplyProjectionDto) {
    return this.rollover.applyProjection(dto.academicYearId, dto.courses);
  }

  @Get('wizard/rollover')
  @RequirePermissions(
    SystemPermissions.READ_ALL_ANNUAL_CLOSURE,
    SystemPermissions.MANAGE_ALL_ANNUAL_CLOSURE,
  )
  @ApiOperation({ summary: 'Vista previa del paso de curso' })
  @ApiQuery({ name: 'academicYearId', required: false })
  previewRollover(@Query('academicYearId') academicYearId?: string) {
    return this.rollover.previewRollover(academicYearId);
  }

  @Post('wizard/rollover')
  @RequirePermissions(SystemPermissions.MANAGE_ALL_ANNUAL_CLOSURE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Inscribe a los estudiantes en la gestión siguiente' })
  executeRollover(@Body() dto: ClosureYearDto) {
    return this.rollover.executeRollover(dto.academicYearId);
  }

  @Post('wizard/rollover/undo')
  @RequirePermissions(SystemPermissions.MANAGE_ALL_ANNUAL_CLOSURE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Deshace el paso de curso (sin notas ni asistencia en la gestión nueva)' })
  undoRollover(@Body() dto: ClosureYearDto) {
    return this.rollover.undoRollover(dto.academicYearId);
  }

  @Post('wizard/activate')
  @RequirePermissions(SystemPermissions.MANAGE_ALL_ANNUAL_CLOSURE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Activa la gestión siguiente y cierra la actual (último paso del cierre)' })
  activateNextYear(@Body() dto: ClosureYearDto) {
    return this.wizard.activateNextYear(dto.academicYearId);
  }

  @Get('settings')
  @RequirePermissions(
    SystemPermissions.READ_ALL_ANNUAL_CLOSURE,
    SystemPermissions.MANAGE_ALL_ANNUAL_CLOSURE,
  )
  @ApiOperation({ summary: 'Ajustes opcionales del cierre (por defecto, la norma)' })
  getSettings() {
    return this.wizard.getSettings();
  }

  @Patch('settings')
  @RequirePermissions(SystemPermissions.MANAGE_ALL_ANNUAL_CLOSURE)
  @ApiOperation({ summary: 'Activa o desactiva los ajustes opcionales del cierre' })
  updateSettings(@Body() dto: UpdateClosureSettingsDto) {
    return this.wizard.updateSettings(dto);
  }

  @Post('calculate-averages')
  @RequirePermissions(SystemPermissions.MANAGE_ALL_ANNUAL_CLOSURE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Calcula y consolida los promedios anuales de todas las materias (T1 + T2 + T3) / 3',
  })
  calculateAnnualAverages(
    @Body() dto: CalculateAnnualAveragesDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.annualClosureService.calculateAnnualAverages(dto, user?.userId);
  }

  @Post('december-exam')
  @RequirePermissions(SystemPermissions.MANAGE_ALL_ANNUAL_CLOSURE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Registra la nota del examen de recuperación y reforzamiento extraordinario de fin de año',
  })
  recordDecemberExam(
    @Body() dto: RecordDecemberExamDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.annualClosureService.recordDecemberExam(dto, user?.userId);
  }

  @Post('promotion-dictamen')
  @RequirePermissions(SystemPermissions.MANAGE_ALL_ANNUAL_CLOSURE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Genera el dictamen de promoción anual de estudiantes (PROMOVIDO / RETENIDO / EGRESADO)',
  })
  generatePromotionDictamen(@Body() dto: GeneratePromotionDictamenDto) {
    return this.annualClosureService.generatePromotionDictamen(dto);
  }

  @Post('migrate-enrollments')
  @RequirePermissions(SystemPermissions.MANAGE_ALL_ANNUAL_CLOSURE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Motor de migración automática de matrículas a la siguiente gestión escolar',
  })
  migrateEnrollments(
    @Body() dto: MigrateEnrollmentsDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.annualClosureService.migrateEnrollmentsToNextYear(
      dto,
      user?.userId,
    );
  }

  @Get('sheet/:classroomId')
  @RequirePermissions(
    SystemPermissions.READ_ALL_ANNUAL_CLOSURE,
    SystemPermissions.MANAGE_ALL_ANNUAL_CLOSURE,
  )
  @ApiOperation({
    summary:
      'Obtiene la sábana anual completa de calificaciones y estados de promoción de un curso',
  })
  @ApiParam({ name: 'classroomId', description: 'UUID del aula' })
  getAnnualSheet(@Param('classroomId') classroomId: string) {
    return this.annualClosureService.getAnnualSheetByClassroom(classroomId);
  }

  @Get('my-report')
  @RequirePermissions(
    SystemPermissions.READ_OWN_ANNUAL_CLOSURE,
    SystemPermissions.READ_OWN_STUDENT,
    SystemPermissions.MANAGE_ALL,
  )
  @ApiOperation({
    summary:
      'Estudiante autenticado consulta su propio boletín de cierre anual y dictamen de promoción',
  })
  getMyAnnualReport(@CurrentUser() user: AuthenticatedUser) {
    return this.annualClosureService.getMyAnnualReport(user.userId);
  }

  @Get('student-report/:studentId')
  @RequirePermissions(
    SystemPermissions.READ_ALL_ANNUAL_CLOSURE,
    SystemPermissions.READ_OWN_ANNUAL_CLOSURE,
    SystemPermissions.READ_OWN_GUARDIAN,
  )
  @ApiOperation({
    summary:
      'Obtiene el boletín anual de calificaciones y situación final del estudiante',
  })
  @ApiParam({ name: 'studentId', description: 'UUID del estudiante' })
  @ApiQuery({
    name: 'academicYearId',
    required: false,
    description: 'ID de la gestión escolar',
  })
  getStudentAnnualReport(
    @Param('studentId') studentId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Query('academicYearId') academicYearId?: string,
  ) {
    return this.annualClosureService.getStudentAnnualReportFor(
      user,
      studentId,
      academicYearId,
    );
  }
}

import { SyncContinuousDto } from './dto/sync-continuous.dto';
import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiCookieAuth } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { SystemPermissions } from '../auth/constants/permissions.constant';
import { ContinuousAssessmentService } from './continuous-assessment.service';
import { CopyContinuousItemsDto } from './dto/copy-continuous-items.dto';
import { CreateContinuousItemDto } from './dto/create-continuous-item.dto';
import { RecordContinuousScoresDto } from './dto/record-continuous-scores.dto';

@ApiTags('Evaluación Continua (Cuaderno Pedagógico)')
@ApiCookieAuth('uecg_access_token')
@UseGuards(AuthGuard('jwt'), PermissionsGuard)
@Controller('grades/continuous')
export class ContinuousAssessmentController {
  constructor(
    private readonly continuousService: ContinuousAssessmentService,
  ) {}

  @Post('items')
  @RequirePermissions(
    SystemPermissions.UPDATE_OWN_GRADE,
    SystemPermissions.MANAGE_ALL,
  )
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Crea una nueva tarea, examen o práctica evaluativa continua' })
  createItem(@Body() dto: CreateContinuousItemDto, @Req() req: any) {
    return this.continuousService.createItem(dto, req.user);
  }

  @Get('copy-targets/assignment/:assignmentId/trimester/:trimesterId')
  @RequirePermissions(
    SystemPermissions.UPDATE_OWN_GRADE,
    SystemPermissions.MANAGE_ALL,
  )
  @ApiOperation({ summary: 'Cursos a los que se pueden copiar las actividades' })
  copyTargets(
    @Param('assignmentId', ParseUUIDPipe) assignmentId: string,
    @Param('trimesterId', ParseUUIDPipe) trimesterId: string,
    @Req() req: any,
  ) {
    return this.continuousService.copyTargets(assignmentId, trimesterId, req.user);
  }

  @Post('items/copy')
  @RequirePermissions(
    SystemPermissions.UPDATE_OWN_GRADE,
    SystemPermissions.MANAGE_ALL,
  )
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Copia actividades, sin notas, a otros cursos de la misma materia' })
  copyItems(@Body() dto: CopyContinuousItemsDto, @Req() req: any) {
    return this.continuousService.copyItems(dto, req.user);
  }

  @Get('my-activities')
  @RequirePermissions(
    SystemPermissions.READ_OWN_GRADE,
    SystemPermissions.READ_OWN_STUDENT,
    SystemPermissions.MANAGE_ALL,
  )
  @ApiOperation({ summary: 'El estudiante consulta sus actividades y el estado de entrega' })
  getMyActivities(@Req() req: any) {
    return this.continuousService.getMyActivities(req.user);
  }

  @Get('student/:studentId/activities')
  @RequirePermissions(
    SystemPermissions.READ_OWN_GUARDIAN,
    SystemPermissions.READ_ALL_GRADE,
    SystemPermissions.MANAGE_ALL,
  )
  @ApiOperation({ summary: 'Tutor o Dirección consulta las actividades de un estudiante' })
  getStudentActivities(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: any,
  ) {
    return this.continuousService.getStudentActivitiesForGuardian(studentId, req.user);
  }

  @Get('items/assignment/:assignmentId/trimester/:trimesterId')
  @RequirePermissions(
    SystemPermissions.READ_ALL_GRADE,
    SystemPermissions.UPDATE_OWN_GRADE,
  )
  @ApiOperation({
    summary: 'Obtiene las actividades continuas y calificaciones por materia y trimestre',
  })
  getItemsWithScores(
    @Param('assignmentId') assignmentId: string,
    @Param('trimesterId') trimesterId: string,
    @Req() req: any,
  ) {
    return this.continuousService.getItemsWithScores(
      assignmentId,
      trimesterId,
      req.user,
    );
  }

  @Delete('items/:itemId')
  @RequirePermissions(
    SystemPermissions.UPDATE_OWN_GRADE,
    SystemPermissions.MANAGE_ALL,
  )
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Elimina una actividad continua' })
  deleteItem(@Param('itemId') itemId: string, @Req() req: any) {
    return this.continuousService.deleteItem(itemId, req.user);
  }

  @Put('items/:itemId/scores')
  @RequirePermissions(
    SystemPermissions.UPDATE_OWN_GRADE,
    SystemPermissions.MANAGE_ALL,
  )
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Registra o actualiza calificaciones de una actividad continua',
  })
  saveScores(
    @Param('itemId') itemId: string,
    @Body() dto: RecordContinuousScoresDto,
    @Req() req: any,
  ) {
    return this.continuousService.saveScores(itemId, dto, req.user);
  }

  @Get('averages/assignment/:assignmentId/trimester/:trimesterId')
  @RequirePermissions(
    SystemPermissions.READ_ALL_GRADE,
    SystemPermissions.UPDATE_OWN_GRADE,
  )
  @ApiOperation({
    summary: 'Calcula promedios normalizados de las dimensiones Ley 070 (Saber 45, Hacer 40, Ser 10, Auto 5)',
  })
  async calculateAverages(
    @Param('assignmentId') assignmentId: string,
    @Param('trimesterId') trimesterId: string,
    @Req() req: any,
  ) {
    await this.continuousService.assertCanRead(assignmentId, req.user);
    return this.continuousService.calculateDimensionAverages(
      assignmentId,
      trimesterId,
    );
  }

  @Get('summary/assignment/:assignmentId/trimester/:trimesterId')
  @RequirePermissions(
    SystemPermissions.READ_ALL_GRADE,
    SystemPermissions.UPDATE_OWN_GRADE,
  )
  @ApiOperation({
    summary: 'Promedios por dimensión de cada estudiante y estado de consolidación en la libreta',
  })
  async getSummary(
    @Param('assignmentId') assignmentId: string,
    @Param('trimesterId') trimesterId: string,
    @Req() req: any,
  ) {
    await this.continuousService.assertCanRead(assignmentId, req.user);
    return this.continuousService.getSummary(assignmentId, trimesterId);
  }

  @Post('sync')
  @RequirePermissions(
    SystemPermissions.UPDATE_OWN_GRADE,
    SystemPermissions.MANAGE_ALL,
  )
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Recalcula la planilla desde el cuaderno (la planilla ya se recalcula sola al calificar)',
  })
  syncToTrimester(
    @Body() dto: SyncContinuousDto,
    @Req() req: any,
  ) {
    return this.continuousService.syncContinuousToTrimesterGrade(
      dto.teacherAssignmentId,
      dto.trimesterId,
      req.user,
    );
  }
}

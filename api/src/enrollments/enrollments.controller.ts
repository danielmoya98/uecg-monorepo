import {
  NotImplementedException,
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  HttpCode,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import { EnrollmentsService } from './enrollments.service';
import { CreateEnrollmentDto } from './dto/create-enrollment.dto';
import { UpdateEnrollmentDto } from './dto/update-enrollment.dto';
import { QueryEnrollmentDto } from './dto/query-enrollment.dto';
import { EnrollmentLiveCheckDto } from './dto/live-check.dto';
import { ApiTags, ApiOperation, ApiCookieAuth } from '@nestjs/swagger';

import { AuthGuard } from '@nestjs/passport';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { SystemPermissions } from '../auth/constants/permissions.constant';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';

@ApiTags('Inscripciones')
@ApiCookieAuth('uecg_access_token')
@UseGuards(AuthGuard('jwt'), PermissionsGuard)
@Controller('enrollments')
export class EnrollmentsController {
  constructor(private readonly enrollmentsService: EnrollmentsService) {}

  @Post()
  @RequirePermissions(SystemPermissions.WRITE_ANY_ENROLLMENT)
  @ApiOperation({ summary: 'Crea una nueva inscripción manualmente' })
  create(@Body() createEnrollmentDto: CreateEnrollmentDto) {
    return this.enrollmentsService.create(createEnrollmentDto);
  }

  /** POST para que la CI no quede en la dirección ni en los registros del servidor. */
  @Post('live-check')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions(SystemPermissions.WRITE_ANY_ENROLLMENT)
  @ApiOperation({ summary: 'Indica si una CI o un código RUDE ya están registrados (no modifica nada)' })
  liveCheck(@Body() dto: EnrollmentLiveCheckDto) {
    return this.enrollmentsService.liveCheck(dto);
  }

  @Get()
  // 🔥 Acepta Admin (ALL) o Docente (OWN)
  @RequirePermissions(
    SystemPermissions.READ_ALL_ENROLLMENT,
    SystemPermissions.READ_OWN_ENROLLMENT,
  )
  @ApiOperation({ summary: 'Obtiene el listado de inscripciones' })
  findAll(
    @Query() query: QueryEnrollmentDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.enrollmentsService.findAll(query, user);
  }

  @Get(':id/teaching-summary')
  @RequirePermissions(
    SystemPermissions.READ_ALL_ENROLLMENT,
    SystemPermissions.READ_OWN_ENROLLMENT,
  )
  @ApiOperation({
    summary:
      'Ficha pedagógica del estudiante: asistencia, notas, conducta y alertas (docente: solo sus clases y materias)',
  })
  getTeachingSummary(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.enrollmentsService.getTeachingSummary(id, user);
  }

  @Get(':id/kardex')
  // 🔥 Acepta Admin (ALL) o Docente (OWN)
  @RequirePermissions(
    SystemPermissions.READ_ALL_ENROLLMENT,
    SystemPermissions.READ_OWN_ENROLLMENT,
  )
  @ApiOperation({
    summary: 'Obtiene un resumen ligero del estudiante para el Kardex',
  })
  findKardex(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.enrollmentsService.findKardex(id, user);
  }

  @Get(':id')
  // 🔥 Acepta Admin (ALL) o Docente (OWN)
  @RequirePermissions(
    SystemPermissions.READ_ALL_ENROLLMENT,
    SystemPermissions.READ_OWN_ENROLLMENT,
  )
  @ApiOperation({
    summary: 'Obtiene los detalles completos para el Formulario RUDE',
  })
  findOne(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.enrollmentsService.findOne(id, user);
  }

  @Patch(':id')
  @RequirePermissions(SystemPermissions.WRITE_ANY_ENROLLMENT)
  @ApiOperation({ summary: 'Actualiza una inscripción o estado' })
  update(
    @Param('id') id: string,
    @Body() updateEnrollmentDto: UpdateEnrollmentDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.enrollmentsService.update(id, updateEnrollmentDto, user?.userId);
  }

  @Delete(':id')
  @RequirePermissions(SystemPermissions.WRITE_ANY_ENROLLMENT)
  remove(@Param('id') id: string) {
    return this.enrollmentsService.remove(id);
  }

  @Get(':id/rude-pdf')
  // 🔥 Acepta Admin (ALL) o Docente (OWN)
  @RequirePermissions(
    SystemPermissions.READ_ALL_ENROLLMENT,
    SystemPermissions.READ_OWN_ENROLLMENT,
  )
  @ApiOperation({ summary: 'Genera el PDF oficial del RUDE para el SIE' })
  generateRudePdf(@Param('id') _id: string): never {
    // Antes inyectaba @Res() sin responder y la petición quedaba colgada.
    throw new NotImplementedException(
      'El PDF oficial del RUDE aún no está disponible: falta la plantilla del formato SIE.',
    );
  }
}

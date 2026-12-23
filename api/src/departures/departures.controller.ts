import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiCookieAuth } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { SystemPermissions } from '../auth/constants/permissions.constant';
import { DeparturesService } from './departures.service';
import { VerifyDepartureQrDto } from './dto/verify-departure-qr.dto';
import { RecordDepartureDto } from './dto/record-departure.dto';
import { CreateTemporaryPassDto } from './dto/create-temporary-pass.dto';
import { ToggleAutonomousDepartureDto } from './dto/toggle-autonomous-departure.dto';
import { RecordHallwayCheckDto } from './dto/record-hallway-check.dto';
import { CancelPassDto } from './dto/cancel-pass.dto';
import { HallwayScanDto } from './dto/hallway-scan.dto';

@ApiTags('Retiro Seguro de Menores y Ecosistema QR')
@ApiCookieAuth('uecg_access_token')
@UseGuards(AuthGuard('jwt'), PermissionsGuard)
@Controller('departures')
export class DeparturesController {
  constructor(private readonly departuresService: DeparturesService) {}

  // 1. Escaneo en Portería (Carnet QR del Alumno o Pase Temporal)
  @Post('verify-scan')
  @RequirePermissions(
    SystemPermissions.CREATE_ANY_DEPARTURE,
    SystemPermissions.MANAGE_ALL_DEPARTURE,
    SystemPermissions.MANAGE_ALL,
  )
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verifica un QR escaneado en portería y evalúa reglas de retiro' })
  verifyScan(@Body() dto: VerifyDepartureQrDto) {
    return this.departuresService.verifyDepartureScan(dto.qrToken);
  }

  // 1b. Carnets vigentes para reconocerlos sin internet
  @Get('offline-cards')
  @RequirePermissions(
    SystemPermissions.CREATE_ANY_DEPARTURE,
    SystemPermissions.MANAGE_ALL_DEPARTURE,
    SystemPermissions.MANAGE_ALL,
  )
  @ApiOperation({ summary: 'Huellas de los carnets vigentes, para que portería los reconozca sin conexión' })
  offlineCards() {
    return this.departuresService.offlineCards();
  }

  // 2. Registrar Salida Escolar con Notificación Cruzada Inmediata
  @Post('record')
  @RequirePermissions(
    SystemPermissions.CREATE_ANY_DEPARTURE,
    SystemPermissions.MANAGE_ALL_DEPARTURE,
    SystemPermissions.MANAGE_ALL,
  )
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Registra la salida física del estudiante y notifica a los padres' })
  recordDeparture(@Body() dto: RecordDepartureDto, @Req() req: any) {
    return this.departuresService.recordDeparture(dto, req.user.userId);
  }

  // 3. Crear Pase Temporal para Tercero (Abuela, Tío, Transporte)
  @Post('temporary-passes')
  @RequirePermissions(
    SystemPermissions.READ_OWN_GUARDIAN,
    SystemPermissions.MANAGE_ALL_DEPARTURE,
    SystemPermissions.MANAGE_ALL,
  )
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Genera un pase temporal de retiro con QR efímero' })
  createTemporaryPass(@Body() dto: CreateTemporaryPassDto, @Req() req: any) {
    return this.departuresService.createTemporaryPass(dto, req.user.userId);
  }

  // 4. Listar Mis Pases Temporales (Para el Tutor)
  @Get('temporary-passes')
  @RequirePermissions(
    SystemPermissions.READ_OWN_GUARDIAN,
    SystemPermissions.MANAGE_ALL_DEPARTURE,
    SystemPermissions.MANAGE_ALL,
  )
  @ApiOperation({ summary: 'Lista los pases temporales solicitados por el tutor autenticado' })
  getMyTemporaryPasses(@Req() req: any, @Query('studentId') studentId?: string) {
    return this.departuresService.getMyTemporaryPasses(req.user.userId, studentId);
  }

  // 5. Cancelar Pase Temporal
  @Patch('temporary-passes/:id/cancel')
  @RequirePermissions(
    SystemPermissions.READ_OWN_GUARDIAN,
    SystemPermissions.MANAGE_ALL_DEPARTURE,
    SystemPermissions.MANAGE_ALL,
  )
  @ApiOperation({ summary: 'Cancela un pase temporal emitido antes de que sea usado' })
  cancelTemporaryPass(@Param('id') passId: string, @Req() req: any) {
    return this.departuresService.cancelTemporaryPass(passId, req.user.userId);
  }

  // 6. Habilitar / Inhabilitar Retiro Autónomo para Secundaria
  @Patch('students/:studentId/autonomous-departure')
  @RequirePermissions(
    SystemPermissions.READ_OWN_GUARDIAN,
    SystemPermissions.MANAGE_ALL_DEPARTURE,
    SystemPermissions.MANAGE_ALL,
  )
  @ApiOperation({ summary: 'Configura si el estudiante de secundaria tiene permitido retirarse solo' })
  toggleAutonomousDeparture(
    @Param('studentId') studentId: string,
    @Body() dto: ToggleAutonomousDepartureDto,
    @Req() req: any,
  ) {
    return this.departuresService.toggleAutonomousDeparture(
      studentId,
      dto.allowsAutonomousDeparture,
      req.user,
    );
  }

  // 7. Inspector de Pasillo (Hallway Check)
  @Post('hallway-check')
  @RequirePermissions(
    SystemPermissions.CREATE_ANY_DEPARTURE,
    SystemPermissions.MANAGE_ALL_DEPARTURE,
    SystemPermissions.MANAGE_ALL,
  )
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verifica en tiempo real la materia y docente del estudiante en horas de clase' })
  checkHallway(
    @Body() body: HallwayScanDto,
    @Req() req: any,
  ) {
    return this.departuresService.checkHallwayStudent(body.qrToken, req.user.userId, {
      studentId: '',
      hasHallwayPass: body.hasHallwayPass,
      reason: body.reason,
    });
  }

  // 8. Resumen del día para el panel de portería
  @Get('summary')
  @RequirePermissions(
    SystemPermissions.READ_ALL_DEPARTURE,
    SystemPermissions.MANAGE_ALL_DEPARTURE,
    SystemPermissions.MANAGE_ALL,
  )
  @ApiOperation({ summary: 'Totales del día en portería: salidas por tipo y hora, controles de pasillo y pases vigentes' })
  getDailySummary(@Query('date') date?: string) {
    return this.departuresService.getDailySummary(date);
  }

  // 10. Controles de pasillo del día
  @Get('hallway-checks')
  @RequirePermissions(
    SystemPermissions.READ_ALL_DEPARTURE,
    SystemPermissions.MANAGE_ALL_DEPARTURE,
    SystemPermissions.MANAGE_ALL,
  )
  @ApiOperation({ summary: 'Controles de pasillo registrados en un día (más recientes primero)' })
  getHallwayChecks(
    @Query('date') date?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('withoutPass') withoutPass?: string,
  ) {
    return this.departuresService.getHallwayChecks({
      date,
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 50,
      withoutPassOnly: withoutPass === 'true',
    });
  }

  // 11. Pases temporales del día (Dirección)
  @Get('passes')
  @RequirePermissions(SystemPermissions.MANAGE_ALL_DEPARTURE, SystemPermissions.MANAGE_ALL)
  @ApiOperation({ summary: 'Pases temporales que vencen en el día, con su estado efectivo' })
  getPassesForDay(@Query('date') date?: string, @Query('status') status?: string) {
    return this.departuresService.getPassesForDay({ date, status });
  }

  // 12. Dirección anula un pase vigente
  @Patch('passes/:id/cancel')
  @RequirePermissions(SystemPermissions.MANAGE_ALL_DEPARTURE, SystemPermissions.MANAGE_ALL)
  @ApiOperation({ summary: 'Anula un pase temporal vigente y avisa al tutor' })
  cancelPassByStaff(@Param('id') id: string, @Body() body: CancelPassDto, @Req() req: any) {
    return this.departuresService.cancelPassByStaff(id, req.user.userId, body?.reason);
  }

  // 9. Historial y Auditoría de Salidas
  @Get('history')
  @RequirePermissions(
    SystemPermissions.READ_ALL_DEPARTURE,
    SystemPermissions.MANAGE_ALL_DEPARTURE,
    SystemPermissions.MANAGE_ALL,
  )
  @ApiOperation({ summary: 'Consulta el historial de salidas registradas en portería' })
  getDeparturesHistory(
    @Query('classroomId') classroomId?: string,
    @Query('date') date?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.departuresService.getDeparturesHistory({
      classroomId,
      date,
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 50,
    });
  }
}

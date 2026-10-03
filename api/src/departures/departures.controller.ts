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
import { DeparturesService } from './departures.service';
import { VerifyDepartureQrDto } from './dto/verify-departure-qr.dto';
import { RecordDepartureDto } from './dto/record-departure.dto';
import { CreateTemporaryPassDto } from './dto/create-temporary-pass.dto';
import { ToggleAutonomousDepartureDto } from './dto/toggle-autonomous-departure.dto';
import { RecordHallwayCheckDto } from './dto/record-hallway-check.dto';

@ApiTags('Retiro Seguro de Menores y Ecosistema QR')
@ApiCookieAuth('uecg_access_token')
@UseGuards(AuthGuard('jwt'))
@Controller('departures')
export class DeparturesController {
  constructor(private readonly departuresService: DeparturesService) {}

  // 1. Escaneo en Portería (Carnet QR del Alumno o Pase Temporal)
  @Post('verify-scan')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verifica un QR escaneado en portería y evalúa reglas de retiro' })
  verifyScan(@Body() dto: VerifyDepartureQrDto) {
    return this.departuresService.verifyDepartureScan(dto.qrToken);
  }

  // 2. Registrar Salida Escolar con Notificación Cruzada Inmediata
  @Post('record')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Registra la salida física del estudiante y notifica a los padres' })
  recordDeparture(@Body() dto: RecordDepartureDto, @Req() req: any) {
    return this.departuresService.recordDeparture(dto, req.user.userId);
  }

  // 3. Crear Pase Temporal para Tercero (Abuela, Tío, Transporte)
  @Post('temporary-passes')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Genera un pase temporal de retiro con QR efímero' })
  createTemporaryPass(@Body() dto: CreateTemporaryPassDto, @Req() req: any) {
    return this.departuresService.createTemporaryPass(dto, req.user.userId);
  }

  // 4. Listar Mis Pases Temporales (Para el Tutor)
  @Get('temporary-passes')
  @ApiOperation({ summary: 'Lista los pases temporales solicitados por el tutor autenticado' })
  getMyTemporaryPasses(@Req() req: any, @Query('studentId') studentId?: string) {
    return this.departuresService.getMyTemporaryPasses(req.user.userId, studentId);
  }

  // 5. Cancelar Pase Temporal
  @Patch('temporary-passes/:id/cancel')
  @ApiOperation({ summary: 'Cancela un pase temporal emitido antes de que sea usado' })
  cancelTemporaryPass(@Param('id') passId: string, @Req() req: any) {
    return this.departuresService.cancelTemporaryPass(passId, req.user.userId);
  }

  // 6. Habilitar / Inhabilitar Retiro Autónomo para Secundaria
  @Patch('students/:studentId/autonomous-departure')
  @ApiOperation({ summary: 'Configura si el estudiante de secundaria tiene permitido retirarse solo' })
  toggleAutonomousDeparture(
    @Param('studentId') studentId: string,
    @Body() dto: ToggleAutonomousDepartureDto,
  ) {
    return this.departuresService.toggleAutonomousDeparture(studentId, dto.allowsAutonomousDeparture);
  }

  // 7. Inspector de Pasillo (Hallway Check)
  @Post('hallway-check')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verifica en tiempo real la materia y docente del estudiante en horas de clase' })
  checkHallway(
    @Body() body: { qrToken: string; hasHallwayPass?: boolean; reason?: string },
    @Req() req: any,
  ) {
    return this.departuresService.checkHallwayStudent(body.qrToken, req.user.userId, {
      studentId: '',
      hasHallwayPass: body.hasHallwayPass,
      reason: body.reason,
    });
  }

  // 8. Historial y Auditoría de Salidas
  @Get('history')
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

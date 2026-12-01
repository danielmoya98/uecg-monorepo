import {
  Controller,
  Get,
  Param,
  Post,
  Body,
  UseGuards,
  Req,
  HttpCode,
  HttpStatus,
  Res,
  Query,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ReportsService } from './reports.service';
import { GradeSheetService } from './grade-sheet.service';
import { GradeSheetExportDto } from './dto/grade-sheet.dto';
import { AttendanceSheetService } from './attendance-sheet.service';
import { AttendanceSheetExportDto } from './dto/attendance-sheet.dto';
import { ApiTags, ApiOperation, ApiCookieAuth } from '@nestjs/swagger';
import type { Response } from 'express';

// 🔥 IMPORTACIONES ABAC
import { AuthGuard } from '@nestjs/passport';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { SystemPermissions } from '../auth/constants/permissions.constant'; // Ajusta la ruta a tu carpeta auth/constants si es necesario

@ApiTags('Reportes y Boletines de Notas (informativos)')
@ApiCookieAuth('uecg_access_token') // 🔥 Requerido para Swagger
@UseGuards(AuthGuard('jwt'), PermissionsGuard) // 🔥 Candados Maestros Activados
@Controller('reports')
export class ReportsController {
  constructor(
    private readonly reportsService: ReportsService,
    private readonly gradeSheetService: GradeSheetService,
    private readonly attendanceSheetService: AttendanceSheetService,
  ) {}

  @Post('grade-sheet')
  @RequirePermissions(
    SystemPermissions.READ_ALL_GRADE,
    SystemPermissions.UPDATE_OWN_GRADE,
    SystemPermissions.MANAGE_ALL,
  )
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Exporta en PDF la sábana de notas (trimestral o anual). Dirección: todo el curso; docente: solo sus materias.',
  })
  async exportGradeSheet(
    @Body() dto: GradeSheetExportDto,
    @Req() req: any,
    @Res() res: Response,
  ) {
    const { buffer, fileName } = await this.gradeSheetService.generate(
      req.user,
      dto,
    );
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${fileName}"`,
      'Content-Length': String(buffer.length),
      'Access-Control-Expose-Headers': 'Content-Disposition',
      'Cache-Control': 'no-store',
    });
    res.end(buffer);
  }

  @Get('attendance-sheet/options')
  @RequirePermissions(
    SystemPermissions.READ_ALL_ATTENDANCE,
    SystemPermissions.MANAGE_ALL_ATTENDANCE,
    SystemPermissions.CREATE_OWN_ATTENDANCE,
    SystemPermissions.MANAGE_ALL,
  )
  @ApiOperation({
    summary:
      'Cursos exportables para la planilla de asistencia (docente: solo los suyos).',
  })
  async attendanceSheetOptions(
    @Req() req: any,
    @Query('academicYearId', new ParseUUIDPipe({ optional: true })) academicYearId?: string,
  ) {
    return this.attendanceSheetService.getOptions(req.user, academicYearId);
  }

  @Post('attendance-sheet')
  @RequirePermissions(
    SystemPermissions.READ_ALL_ATTENDANCE,
    SystemPermissions.MANAGE_ALL_ATTENDANCE,
    SystemPermissions.CREATE_OWN_ATTENDANCE,
    SystemPermissions.MANAGE_ALL,
  )
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Exporta en PDF la planilla de asistencia por día, semana, mes o rango. Dirección: todos los cursos; docente: solo sus cursos y clases.',
  })
  async exportAttendanceSheet(
    @Body() dto: AttendanceSheetExportDto,
    @Req() req: any,
    @Res() res: Response,
  ) {
    const { buffer, fileName } = await this.attendanceSheetService.generate(
      req.user,
      dto,
    );
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${fileName}"`,
      'Content-Length': String(buffer.length),
      'Access-Control-Expose-Headers': 'Content-Disposition',
      'Cache-Control': 'no-store',
    });
    res.end(buffer);
  }

  @Get('bulletin/:enrollmentId')
  @RequirePermissions(SystemPermissions.READ_ALL_GRADE) // 🔥 ABAC: Bloquea a los Docentes
  @ApiOperation({
    summary:
      'Obtiene los datos pivoteados para renderizar la Libreta Escolar Individual',
  })
  async getIndividualBulletin(@Param('enrollmentId') enrollmentId: string) {
    const data =
      await this.reportsService.getIndividualBulletinData(enrollmentId);

    return {
      success: true,
      message: 'Datos de boletín obtenidos correctamente',
      data,
    };
  }

}

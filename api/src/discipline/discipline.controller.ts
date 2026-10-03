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
import { DisciplineService } from './discipline.service';
import { CreateDisciplinaryRecordDto } from './dto/create-disciplinary-record.dto';
import { CreateParentCitationDto } from './dto/create-parent-citation.dto';
import { ConfirmCitationDto } from './dto/confirm-citation.dto';
import { ResolveCitationDto } from './dto/resolve-citation.dto';
import {
  CitationStatus,
  DisciplinaryFaultType,
} from '../../prisma/generated/client';

@ApiTags('Regencia: Kárdex Disciplinario y Citaciones Digitales')
@ApiCookieAuth('uecg_access_token')
@UseGuards(AuthGuard('jwt'))
@Controller('discipline')
export class DisciplineController {
  constructor(private readonly disciplineService: DisciplineService) {}

  // ==========================================
  // KÁRDEX DISCIPLINARIO
  // ==========================================

  @Post('records')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Asienta una falta en el kárdex disciplinario' })
  createDisciplinaryRecord(
    @Body() dto: CreateDisciplinaryRecordDto,
    @Req() req: any,
  ) {
    return this.disciplineService.createDisciplinaryRecord(
      dto,
      req.user.userId,
    );
  }

  @Get('records')
  @ApiOperation({ summary: 'Consulta el kárdex disciplinario con filtros' })
  getDisciplinaryRecords(
    @Query('studentId') studentId?: string,
    @Query('academicYearId') academicYearId?: string,
    @Query('faultType') faultType?: DisciplinaryFaultType,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.disciplineService.getDisciplinaryRecords({
      studentId,
      academicYearId,
      faultType,
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 50,
    });
  }

  // ==========================================
  // CITACIONES DIGITALES A PADRES
  // ==========================================

  @Post('citations')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Emite una citación digital formal para los padres' })
  createCitation(@Body() dto: CreateParentCitationDto, @Req() req: any) {
    return this.disciplineService.createParentCitation(dto, req.user.userId);
  }

  @Get('citations')
  @ApiOperation({ summary: 'Lista las citaciones con estado y semáforo' })
  getCitations(
    @Query('studentId') studentId?: string,
    @Query('guardianId') guardianId?: string,
    @Query('status') status?: CitationStatus,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.disciplineService.getCitations({
      studentId,
      guardianId,
      status,
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 50,
    });
  }

  @Get('citations/my-citations')
  @ApiOperation({ summary: 'Obtiene las citaciones dirigidas al tutor en la app móvil' })
  getMyCitations(@Req() req: any) {
    return this.disciplineService.getMyParentCitations(req.user.userId);
  }

  @Patch('citations/:id/confirm')
  @ApiOperation({ summary: 'El tutor confirma digitalmente su asistencia desde el celular' })
  confirmCitation(
    @Param('id') citationId: string,
    @Body() dto: ConfirmCitationDto,
    @Req() req: any,
  ) {
    return this.disciplineService.confirmCitationByParent(
      citationId,
      dto,
      req.user.userId,
    );
  }

  @Patch('citations/:id/resolve')
  @ApiOperation({ summary: 'Regencia asienta el acta de compromisos y cierra la citación' })
  resolveCitation(
    @Param('id') citationId: string,
    @Body() dto: ResolveCitationDto,
  ) {
    return this.disciplineService.resolveCitation(citationId, dto);
  }
}

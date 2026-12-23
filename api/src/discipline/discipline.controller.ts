import { UpdateSanctionDto } from './dto/update-sanction.dto';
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
  Delete,
  ParseUUIDPipe,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import type { Response } from 'express';
import { documentUpload } from '../files/document';
import { type AuthRequest, DocumentsService } from '../files/documents.service';
import { FilesService } from '../files/files.service';
import { ApiTags, ApiOperation, ApiCookieAuth, ApiConsumes } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { SystemPermissions } from '../auth/constants/permissions.constant';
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
@UseGuards(AuthGuard('jwt'), PermissionsGuard)
@Controller('discipline')
export class DisciplineController {
  constructor(
    private readonly disciplineService: DisciplineService,
    private readonly files: FilesService,
    private readonly documents: DocumentsService,
  ) {}

  // ==========================================
  // KÁRDEX DISCIPLINARIO
  // ==========================================

  // Regencia/Dirección registran sin restricción; el docente solo puede
  // reportar a estudiantes de sus propios cursos (se valida en el servicio).
  @Post('records')
  @RequirePermissions(
    SystemPermissions.MANAGE_ALL_DISCIPLINE,
    SystemPermissions.CREATE_OWN_ATTENDANCE,
  )
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Asienta una falta en el kárdex disciplinario' })
  createDisciplinaryRecord(
    @Body() dto: CreateDisciplinaryRecordDto,
    @Req() req: any,
  ) {
    return this.disciplineService.createDisciplinaryRecord(
      dto,
      req.user.userId,
      req.user,
    );
  }

  @Get('records')
  @ApiOperation({ summary: 'Consulta el kárdex disciplinario con filtros' })
  getDisciplinaryRecords(
    @Req() req: any,
    @Query('studentId') studentId?: string,
    @Query('academicYearId') academicYearId?: string,
    @Query('faultType') faultType?: DisciplinaryFaultType,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.disciplineService.getDisciplinaryRecords(
      {
        studentId,
        academicYearId,
        faultType,
        page: page ? parseInt(page, 10) : 1,
        limit: limit ? parseInt(limit, 10) : 50,
      },
      req.user,
    );
  }

  @Patch('records/:id/sanction')
  @ApiOperation({ summary: 'Actualiza el estado de cumplimiento de una sanción' })
  updateSanctionStatus(
    @Param('id') id: string,
    @Body() body: UpdateSanctionDto,
    @Req() req: any,
  ) {
    return this.disciplineService.updateSanctionStatus(id, body.sanctionStatus, req.user);
  }

  // ==========================================
  // CITACIONES DIGITALES A PADRES
  // ==========================================

  @Post('citations')
  @RequirePermissions(SystemPermissions.MANAGE_ALL_DISCIPLINE)
  @UseInterceptors(documentUpload())
  @ApiConsumes('application/json', 'multipart/form-data')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Emite una citación digital formal para los padres' })
  createCitation(
    @Body() dto: CreateParentCitationDto,
    @Req() req: AuthRequest,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const { userId } = req.user;
    return this.disciplineService.createParentCitation(
      dto,
      userId,
      file && (() => this.files.save('CITATION', file.buffer, userId)),
    );
  }

  // Sin permiso en la ruta: también lo abre el tutor. Quién puede verlo se decide en el servicio.
  @Get('citations/:id/document')
  @ApiOperation({ summary: 'Abre el documento adjunto de una citación' })
  async openCitationDocument(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthRequest,
    @Res() res: Response,
  ) {
    return this.documents.send(await this.disciplineService.citationDocumentId(id, req.user), req, res, {
      category: 'DISCIPLINA',
      action: 'CITATION_DOCUMENT_OPEN',
      description: 'Abrió el documento de una citación',
    });
  }

  @Delete('citations/:id/document')
  @RequirePermissions(SystemPermissions.MANAGE_ALL_DISCIPLINE)
  @ApiOperation({ summary: 'Elimina el documento adjunto; la citación se conserva' })
  async removeCitationDocument(@Param('id', ParseUUIDPipe) id: string, @Req() req: AuthRequest) {
    return this.documents.remove(await this.disciplineService.citationDocumentId(id, req.user));
  }

  @Get('citations')
  @RequirePermissions(
    SystemPermissions.MANAGE_ALL_DISCIPLINE,
    SystemPermissions.READ_ALL_DISCIPLINE,
  )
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

  @Get('my-records')
  @ApiOperation({ summary: 'Kárdex disciplinario del estudiante autenticado (app móvil)' })
  getMyRecords(@Req() req: any) {
    return this.disciplineService.getMyDisciplinaryRecords(req.user.userId);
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
  @RequirePermissions(SystemPermissions.MANAGE_ALL_DISCIPLINE)
  @ApiOperation({ summary: 'Regencia asienta el acta de compromisos y cierra la citación' })
  resolveCitation(
    @Param('id') citationId: string,
    @Body() dto: ResolveCitationDto,
  ) {
    return this.disciplineService.resolveCitation(citationId, dto);
  }
}

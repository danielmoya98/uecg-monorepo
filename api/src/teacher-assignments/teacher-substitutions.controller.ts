import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { SystemPermissions } from '../auth/constants/permissions.constant';
import { TeacherSubstitutionsService } from './teacher-substitutions.service';
import { CreateSubstitutionDto } from './dto/create-substitution.dto';
import { SubstituteSuggestionsDto } from './dto/substitute-suggestions.dto';
import { SubstituteSuggestionsService } from './substitute-suggestions.service';
import { QuerySubstitutionsDto } from './dto/query-substitutions.dto';

@ApiTags('Suplencias y Relevos Docentes')
@ApiCookieAuth('uecg_access_token')
@UseGuards(AuthGuard('jwt'), PermissionsGuard)
@Controller('teacher-substitutions')
export class TeacherSubstitutionsController {
  constructor(
    private readonly substitutionsService: TeacherSubstitutionsService,
    private readonly suggestions: SubstituteSuggestionsService,
  ) {}

  @Post()
  @RequirePermissions(SystemPermissions.MANAGE_ALL_TEACHER_ASSIGNMENT)
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Registra un relevo o suplencia docente temporal para una materia',
  })
  create(@Body() dto: CreateSubstitutionDto, @Req() req: any) {
    return this.substitutionsService.create(dto, req.user.userId);
  }

  @Get()
  @RequirePermissions(
    SystemPermissions.MANAGE_ALL_TEACHER_ASSIGNMENT,
    SystemPermissions.READ_ALL_ATTENDANCE,
  )
  @ApiOperation({
    summary: 'Lista las suplencias y relevos temporales con filtros',
  })
  findAll(@Query() query: QuerySubstitutionsDto) {
    return this.substitutionsService.findAll(query);
  }

  @Get('suggestions')
  @RequirePermissions(SystemPermissions.MANAGE_ALL_TEACHER_ASSIGNMENT)
  @ApiOperation({
    summary: 'Docentes ordenados según puedan cubrir esas clases, por el horario',
  })
  suggest(@Query() query: SubstituteSuggestionsDto) {
    return this.suggestions.suggest(query);
  }

  @Get('mine')
  @RequirePermissions(
    SystemPermissions.READ_OWN_TIMETABLE,
    SystemPermissions.CREATE_OWN_ATTENDANCE,
    SystemPermissions.MANAGE_ALL_TEACHER_ASSIGNMENT,
  )
  @ApiOperation({
    summary: 'Suplencias del docente autenticado: las que cubre y las de sus materias',
  })
  findMine(@Req() req: any) {
    return this.substitutionsService.findMine(req.user.userId);
  }

  @Patch(':id/cancel')
  @RequirePermissions(SystemPermissions.MANAGE_ALL_TEACHER_ASSIGNMENT)
  @ApiOperation({
    summary: 'Cancela anticipadamente un relevo o suplencia activa',
  })
  cancel(@Param('id', ParseUUIDPipe) id: string, @Req() req: any) {
    return this.substitutionsService.cancel(id, req.user.userId);
  }
}

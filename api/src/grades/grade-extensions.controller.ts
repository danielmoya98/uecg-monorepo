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
  Req,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiCookieAuth } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { SystemPermissions } from '../auth/constants/permissions.constant';
import { GradeExtensionsService } from './grade-extensions.service';
import { CreateGradeExtensionDto } from './dto/create-grade-extension.dto';

@ApiTags('Prórrogas de Calificación (Docentes Rezagados)')
@ApiCookieAuth('uecg_access_token')
@UseGuards(AuthGuard('jwt'), PermissionsGuard)
@Controller('grades/extensions')
export class GradeExtensionsController {
  constructor(
    private readonly extensionsService: GradeExtensionsService,
  ) {}

  @Post()
  @RequirePermissions(
    SystemPermissions.MANAGE_ALL_GRADE_EXTENSION,
    SystemPermissions.MANAGE_ALL,
  )
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Concede prórroga extraordinaria de calificaciones a un docente rezagado',
  })
  create(@Body() dto: CreateGradeExtensionDto, @Req() req: any) {
    return this.extensionsService.createExtension(dto, req.user);
  }

  @Get()
  @RequirePermissions(
    SystemPermissions.READ_ALL_GRADE,
    SystemPermissions.MANAGE_ALL,
  )
  @ApiOperation({ summary: 'Lista prórrogas registradas en el sistema' })
  findAll(
    @Query('trimesterId') trimesterId?: string,
    @Query('teacherId') teacherId?: string,
  ) {
    return this.extensionsService.findAll(trimesterId, teacherId);
  }

  @Get('my-active')
  @RequirePermissions(SystemPermissions.UPDATE_OWN_GRADE)
  @ApiOperation({
    summary: 'Obtiene las prórrogas activas vigentes del docente en sesión',
  })
  getMyActive(@Req() req: any) {
    return this.extensionsService.getMyActiveExtensions(req.user.userId);
  }

  @Patch(':id/revoke')
  @RequirePermissions(
    SystemPermissions.MANAGE_ALL_GRADE_EXTENSION,
    SystemPermissions.MANAGE_ALL,
  )
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Revoca anticipadamente una prórroga activa' })
  revoke(@Param('id') id: string) {
    return this.extensionsService.revokeExtension(id);
  }
}

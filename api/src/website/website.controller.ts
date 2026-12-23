import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Post,
  Put,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import type { Response } from 'express';
import { AuthGuard } from '@nestjs/passport';
import { Throttle } from '@nestjs/throttler';
import { ApiConsumes, ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { SystemPermissions } from '../auth/constants/permissions.constant';
import { documentUpload } from '../files/document';
import { WebsitePhotosService } from './website-photos.service';
import { WebsiteService } from './website.service';
import { WEBSITE_SECTIONS } from './website.constants';
import type { WebsiteSectionKey } from './website.constants';
import {
  UploadWebsitePhotoDto,
  WebsiteAchievementsDto,
  WebsiteActivitiesDto,
  WebsiteAdmissionsDto,
  WebsiteCalendarDto,
  WebsiteContactDto,
  WebsiteHistoryDto,
  WebsiteNoticesDto,
  WebsitePhotosDto,
  WebsiteTestimonialsDto,
} from './dto/website.dto';

const SECTION_ENUM = Object.fromEntries(WEBSITE_SECTIONS.map((k) => [k, k]));

/** Panel «Sitio web»: Dirección y Super Admin (y Secretaría cuando se active). */
@ApiTags('Sitio web')
@ApiCookieAuth('uecg_access_token')
@Controller('website')
@UseGuards(AuthGuard('jwt'), PermissionsGuard)
@RequirePermissions(SystemPermissions.MANAGE_ALL_WEBSITE)
export class WebsiteController {
  constructor(
    private readonly website: WebsiteService,
    private readonly photoLibrary: WebsitePhotosService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Contenido editable de la landing, con catálogos de fotos y avatares' })
  admin() {
    return this.website.admin();
  }

  @Put('contact')
  @ApiOperation({ summary: 'WhatsApp y horario de atención' })
  contact(@Body() dto: WebsiteContactDto, @Req() req: any) {
    return this.website.save('contact', dto, req.user.userId);
  }

  @Put('history')
  @ApiOperation({ summary: 'Línea de tiempo del colegio' })
  history(@Body() dto: WebsiteHistoryDto, @Req() req: any) {
    return this.website.save('history', dto, req.user.userId);
  }

  @Put('notices')
  @ApiOperation({ summary: 'Comunicados públicos de la landing' })
  notices(@Body() dto: WebsiteNoticesDto, @Req() req: any) {
    return this.website.save('notices', dto, req.user.userId);
  }

  @Put('activities')
  @ApiOperation({ summary: 'Actividades de «Más allá del aula»' })
  activities(@Body() dto: WebsiteActivitiesDto, @Req() req: any) {
    return this.website.save('activities', dto, req.user.userId);
  }

  @Put('achievements')
  @ApiOperation({ summary: 'Logros del colegio' })
  achievements(@Body() dto: WebsiteAchievementsDto, @Req() req: any) {
    return this.website.save('achievements', dto, req.user.userId);
  }

  @Put('testimonials')
  @ApiOperation({ summary: 'Testimonios de familias' })
  testimonials(@Body() dto: WebsiteTestimonialsDto, @Req() req: any) {
    return this.website.save('testimonials', dto, req.user.userId);
  }

  @Put('calendar')
  @ApiOperation({ summary: 'Fechas clave de la gestión' })
  calendar(@Body() dto: WebsiteCalendarDto, @Req() req: any) {
    return this.website.save('calendar', dto, req.user.userId);
  }

  @Put('admissions')
  @ApiOperation({ summary: 'Requisitos, fechas y pasos de inscripción (solo informa)' })
  admissions(@Body() dto: WebsiteAdmissionsDto, @Req() req: any) {
    return this.website.save('admissions', dto, req.user.userId);
  }

  @Put('photos')
  @ApiOperation({ summary: 'Foto de cada lugar fijo de la landing' })
  photos(@Body() dto: WebsitePhotosDto, @Req() req: any) {
    return this.website.save('photos', dto, req.user.userId);
  }

  @Post('photos')
  @Throttle({ default: { ttl: 60000, limit: 20 } })
  @UseInterceptors(documentUpload())
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Sube una foto al catálogo de la landing' })
  uploadPhoto(@Body() dto: UploadWebsitePhotoDto, @Req() req: any, @UploadedFile() file?: Express.Multer.File) {
    return this.photoLibrary.upload(dto.label, file?.buffer, req.user.userId);
  }

  @Delete('photos/:id')
  @ApiOperation({ summary: 'Elimina una foto subida y la quita de donde se use' })
  removePhoto(@Param('id', ParseUUIDPipe) id: string) {
    return this.photoLibrary.remove(id);
  }

  @Delete(':key')
  @ApiOperation({ summary: 'Vuelve una sección al contenido provisional' })
  reset(@Param('key', new ParseEnumPipe(SECTION_ENUM)) key: WebsiteSectionKey) {
    return this.website.reset(key);
  }
}

/** Lectura pública para la landing (sin sesión). */
@ApiTags('Sitio web')
@Controller('public/website')
export class PublicWebsiteController {
  constructor(
    private readonly website: WebsiteService,
    private readonly photoLibrary: WebsitePhotosService,
  ) {}

  @Get()
  @Throttle({ default: { ttl: 60000, limit: 60 } })
  @ApiOperation({ summary: 'Contenido publicado de la landing' })
  content() {
    return this.website.content();
  }

  // La landing las pide al construirse (una vez cada una) y el panel, para las miniaturas.
  @Get('photos/:id')
  @Throttle({ default: { ttl: 60000, limit: 300 } })
  @ApiOperation({ summary: 'Foto publicada de la landing' })
  photo(@Param('id', ParseUUIDPipe) id: string, @Res() res: Response) {
    return this.photoLibrary.send(id, res);
  }
}

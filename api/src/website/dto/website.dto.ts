import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { WEBSITE_AVATAR_IDS, WEBSITE_LIMITS } from '../website.constants';

// Que la foto exista (de muestra o subida) lo revisa WebsiteService al guardar.
const PHOTO_MSG = 'Elige una foto del catálogo del sitio web.';

// ── Contacto ──

export class WebsiteContactDto {
  @ApiProperty({ example: '59170000000', description: 'Formato internacional, solo dígitos' })
  @Matches(/^\d{8,15}$/, { message: 'El WhatsApp debe tener solo dígitos, con el código de país (ej. 59171234567).' })
  whatsapp: string;

  @ApiProperty({ example: 'Lunes a viernes' })
  @IsString()
  @IsNotEmpty({ message: 'Indica los días de atención.' })
  @MaxLength(60)
  days: string;

  @ApiProperty({ example: '8:00 a 12:00' })
  @IsString()
  @IsNotEmpty({ message: 'Indica el horario de atención.' })
  @MaxLength(60)
  hours: string;
}

// ── Comunicados públicos ──

export class WebsiteNoticeDto {
  @ApiProperty({ example: '2026-11-28' })
  @IsDateString({}, { message: 'La fecha del comunicado no es válida.' })
  date: string;

  @ApiProperty({ example: 'Boletines' })
  @IsString()
  @IsNotEmpty({ message: 'Cada comunicado necesita una etiqueta.' })
  @MaxLength(30)
  tag: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Cada comunicado necesita un título.' })
  @MaxLength(120)
  title: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Cada comunicado necesita un texto.' })
  @MaxLength(600)
  text: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString({ message: PHOTO_MSG })
  photo?: string | null;
}

export class WebsiteNoticesDto {
  @ApiProperty({ type: [WebsiteNoticeDto] })
  @IsArray()
  @ArrayMaxSize(WEBSITE_LIMITS.notices)
  @ValidateNested({ each: true })
  @Type(() => WebsiteNoticeDto)
  items: WebsiteNoticeDto[];
}

// ── Actividades ──

export class WebsiteActivityDto {
  @ApiProperty({ example: 'deportes' })
  @IsString({ message: PHOTO_MSG })
  photo: string;

  @ApiPropertyOptional({ type: [String], description: 'Más fotos para el visor de la actividad' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(WEBSITE_LIMITS.activityPhotos)
  @IsString({ each: true, message: PHOTO_MSG })
  photos?: string[];

  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Cada actividad necesita un título.' })
  @MaxLength(80)
  title: string;

  @ApiProperty({ example: 'Cada trimestre' })
  @IsString()
  @IsNotEmpty({ message: 'Indica cuándo se hace cada actividad.' })
  @MaxLength(40)
  when: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Cada actividad necesita una descripción.' })
  @MaxLength(300)
  text: string;
}

export class WebsiteActivitiesDto {
  @ApiProperty({ type: [WebsiteActivityDto] })
  @IsArray()
  @ArrayMaxSize(WEBSITE_LIMITS.activities)
  @ValidateNested({ each: true })
  @Type(() => WebsiteActivityDto)
  items: WebsiteActivityDto[];
}

// ── Historia ──

export class WebsiteMilestoneDto {
  @ApiProperty({ example: '2022' })
  @Matches(/^(19|20)\d{2}$/, { message: 'El año de cada hito debe tener 4 dígitos (ej. 2022).' })
  year: string;

  @ApiProperty({ example: 'Abrimos las puertas' })
  @IsString()
  @IsNotEmpty({ message: 'Cada hito necesita un título.' })
  @MaxLength(80)
  title: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Cuenta qué pasó en cada hito.' })
  @MaxLength(300)
  text: string;
}

export class WebsiteHistoryDto {
  @ApiProperty({ type: [WebsiteMilestoneDto] })
  @IsArray()
  @ArrayMaxSize(WEBSITE_LIMITS.history)
  @ValidateNested({ each: true })
  @Type(() => WebsiteMilestoneDto)
  items: WebsiteMilestoneDto[];
}

// ── Logros ──

export class WebsiteAchievementDto {
  @ApiProperty({ example: '2025' })
  @Matches(/^\d{4}$/, { message: 'El año del logro debe tener 4 dígitos.' })
  year: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Describe cada logro.' })
  @MaxLength(300)
  text: string;
}

export class WebsiteAchievementsDto {
  @ApiProperty({ type: [WebsiteAchievementDto] })
  @IsArray()
  @ArrayMaxSize(WEBSITE_LIMITS.achievements)
  @ValidateNested({ each: true })
  @Type(() => WebsiteAchievementDto)
  items: WebsiteAchievementDto[];
}

// ── Testimonios ──

export class WebsiteTestimonialDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Cada testimonio necesita su frase.' })
  @MaxLength(400)
  quote: string;

  @ApiProperty({ example: 'Rosa', description: 'Solo el nombre de pila, con permiso de la familia' })
  @IsString()
  @IsNotEmpty({ message: 'Cada testimonio necesita un nombre.' })
  @MaxLength(60)
  name: string;

  @ApiProperty({ example: 'Mamá de un estudiante de 2.º de secundaria' })
  @IsString()
  @IsNotEmpty({ message: 'Indica quién da cada testimonio.' })
  @MaxLength(100)
  who: string;

  @ApiProperty({ example: 'woman' })
  @IsIn(WEBSITE_AVATAR_IDS, { message: 'Elige un avatar de la lista.' })
  avatar: string;
}

export class WebsiteTestimonialsDto {
  @ApiProperty({ type: [WebsiteTestimonialDto] })
  @IsArray()
  @ArrayMaxSize(WEBSITE_LIMITS.testimonials)
  @ValidateNested({ each: true })
  @Type(() => WebsiteTestimonialDto)
  items: WebsiteTestimonialDto[];
}

// ── Calendario de la gestión ──

export class WebsiteCalendarDateDto {
  @ApiProperty({ example: '2026-02-02' })
  @IsDateString({}, { message: 'Una de las fechas del calendario no es válida.' })
  date: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Cada fecha necesita un título.' })
  @MaxLength(80)
  title: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Cada fecha necesita una descripción.' })
  @MaxLength(200)
  text: string;
}

export class WebsiteCalendarDto {
  @ApiProperty({ example: 2026 })
  @IsInt()
  @Min(2020)
  @Max(2100)
  year: number;

  @ApiProperty({ type: [WebsiteCalendarDateDto] })
  @IsArray()
  @ArrayMaxSize(WEBSITE_LIMITS.calendarDates)
  @ValidateNested({ each: true })
  @Type(() => WebsiteCalendarDateDto)
  dates: WebsiteCalendarDateDto[];
}

// ── Inscripciones ──

export class WebsiteAdmissionItemDto {
  @ApiProperty({ example: 'Viene de otro colegio' })
  @IsString()
  @IsNotEmpty({ message: 'Cada requisito y cada paso necesita un título.' })
  @MaxLength(80)
  title: string;

  @ApiProperty({ description: 'En los requisitos, un documento por línea' })
  @IsString()
  @IsNotEmpty({ message: 'Cada requisito y cada paso necesita su texto.' })
  @MaxLength(600)
  text: string;
}

export class WebsiteAdmissionsDto {
  @ApiProperty({ example: 2027 })
  @IsInt()
  @Min(2020)
  @Max(2100)
  year: number;

  @ApiPropertyOptional({ nullable: true, example: '2027-01-11', description: 'Vacía = por confirmar' })
  @IsOptional()
  @IsDateString({}, { message: 'La fecha de inicio de inscripciones no es válida.' })
  opens?: string | null;

  @ApiPropertyOptional({ nullable: true, example: '2027-01-29' })
  @IsOptional()
  @IsDateString({}, { message: 'La fecha de cierre de inscripciones no es válida.' })
  closes?: string | null;

  @ApiProperty({ type: [WebsiteAdmissionItemDto] })
  @IsArray()
  @ArrayMaxSize(WEBSITE_LIMITS.admissionRequirements)
  @ValidateNested({ each: true })
  @Type(() => WebsiteAdmissionItemDto)
  requirements: WebsiteAdmissionItemDto[];

  @ApiProperty({ type: [WebsiteAdmissionItemDto] })
  @IsArray()
  @ArrayMaxSize(WEBSITE_LIMITS.admissionSteps)
  @ValidateNested({ each: true })
  @Type(() => WebsiteAdmissionItemDto)
  steps: WebsiteAdmissionItemDto[];
}

// ── Fotos ──

/** Foto de cada lugar fijo de la landing (WEBSITE_SPOTS). */
export class WebsitePhotosDto {
  @IsString({ message: PHOTO_MSG })
  aerea: string;

  @IsString({ message: PHOTO_MSG })
  direccion: string;

  @IsString({ message: PHOTO_MSG })
  docentesPrimaria: string;

  @IsString({ message: PHOTO_MSG })
  docentesSecundaria: string;

  @IsString({ message: PHOTO_MSG })
  porteria: string;

  @IsString({ message: PHOTO_MSG })
  primaria: string;

  @IsString({ message: PHOTO_MSG })
  secundaria: string;

  @IsString({ message: PHOTO_MSG })
  recreo: string;

  @IsString({ message: PHOTO_MSG })
  aula: string;
}

export class UploadWebsitePhotoDto {
  @ApiProperty({ example: 'Fachada del colegio' })
  @IsString()
  @IsNotEmpty({ message: 'Ponle un nombre a la foto.' })
  @MaxLength(60)
  label: string;
}

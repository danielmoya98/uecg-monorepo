import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import { Transform } from 'class-transformer';

/** Ruta del panel: empieza con una sola «/» (no «//host» ni «/\host») y sin espacios. */
export const INTERNAL_PATH = /^\/(?![/\\])\S*$/;

const trimmed = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
import { SystemNotificationType } from '../../../prisma/generated/client';

export const NOTICE_CLASSROOM_TARGETS = ['PADRE', 'ESTUDIANTE', 'DOCENTE'] as const;
export type NoticeClassroomTarget = (typeof NOTICE_CLASSROOM_TARGETS)[number];

export class NoticeAudienceDto {
  @ApiPropertyOptional({
    description: 'Roles completos destinatarios (ej. PADRE, DOCENTE, PORTERO)',
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  roles?: string[];

  @ApiPropertyOptional({ description: 'Cursos destinatarios', type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID('4', { each: true })
  classroomIds?: string[];

  @ApiPropertyOptional({
    description: 'A quién de cada curso llega el aviso (por defecto PADRE y ESTUDIANTE)',
    enum: NOTICE_CLASSROOM_TARGETS,
    isArray: true,
  })
  @IsOptional()
  @IsArray()
  @IsIn(NOTICE_CLASSROOM_TARGETS as unknown as string[], { each: true })
  classroomTargets?: NoticeClassroomTarget[];
}

export class PreviewNoticeDto extends NoticeAudienceDto {}

export class BroadcastNoticeDto extends NoticeAudienceDto {
  @ApiProperty({ example: 'Suspensión de clases' })
  @Transform(trimmed)
  @IsString()
  @IsNotEmpty({ message: 'El aviso necesita un título.' })
  @MaxLength(100)
  title: string;

  @ApiProperty({ example: 'Mañana no habrá clases por el feriado departamental.' })
  @Transform(trimmed)
  @IsString()
  @IsNotEmpty({ message: 'El aviso necesita un mensaje.' })
  @MaxLength(1000)
  message: string;

  @ApiPropertyOptional({ enum: SystemNotificationType, default: 'INFO' })
  @IsOptional()
  @IsEnum(SystemNotificationType)
  type?: SystemNotificationType;

  @ApiPropertyOptional({ description: 'Ruta interna a abrir al tocar el aviso' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  // Solo rutas del panel («/attendance»): un enlace externo o «javascript:» se abriría
  // desde la campana de cada destinatario.
  @Matches(INTERNAL_PATH, {
    message: 'El enlace debe ser una ruta interna del panel (por ejemplo, /attendance).',
  })
  link?: string;
}

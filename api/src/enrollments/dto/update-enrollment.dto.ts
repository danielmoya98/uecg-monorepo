import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsObject, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { EnrollmentStatus } from '../../../prisma/generated/client';

/**
 * Cambios permitidos sobre una inscripción ya creada. No hereda del DTO de alta:
 * el estudiante y la gestión no se cambian por aquí, y el curso solo con validaciones.
 */
export class UpdateEnrollmentDto {
  @ApiPropertyOptional({ enum: EnrollmentStatus })
  @IsOptional()
  @IsEnum(EnrollmentStatus, { message: 'Estado de inscripción no válido.' })
  status?: EnrollmentStatus;

  @ApiPropertyOptional({ description: 'Motivo del cambio de estado (obligatorio al retirar o trasladar)' })
  @IsOptional()
  @IsString()
  @MaxLength(300, { message: 'El motivo no puede superar los 300 caracteres.' })
  statusReason?: string;

  // El director puede enviarnos el RUDE generado por el Ministerio
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  rudeCode?: string;

  // Checklist de documentos: se combina con lo ya registrado.
  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  receivedDocuments?: Record<string, boolean>;

  @ApiPropertyOptional({ description: 'Mover a otro curso de la misma gestión' })
  @IsOptional()
  @IsUUID('4', { message: 'El curso de destino no es válido.' })
  classroomId?: string;
}

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  IsDateString,
} from 'class-validator';
import { CitationReason } from '../../../prisma/generated/client';

export class CreateParentCitationDto {
  @ApiProperty({ description: 'ID del estudiante' })
  @IsUUID()
  @IsNotEmpty()
  studentId: string;

  @ApiPropertyOptional({ description: 'ID del tutor específico a citar (opcional)' })
  @IsUUID()
  @IsOptional()
  guardianId?: string;

  @ApiPropertyOptional({
    description: 'ID de la falta disciplinaria vinculada (opcional)',
  })
  @IsUUID()
  @IsOptional()
  disciplinaryRecordId?: string;

  @ApiProperty({
    enum: CitationReason,
    description: 'Motivo de la citación',
    default: CitationReason.DISCIPLINARY,
  })
  @IsEnum(CitationReason)
  @IsNotEmpty()
  reason: CitationReason;

  @ApiProperty({ description: 'Asunto de la citación' })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiProperty({ description: 'Descripción o justificación de la citación' })
  @IsString()
  @IsNotEmpty()
  description: string;

  @ApiProperty({
    description: 'Fecha y hora programada para la comparecencia obligatoria',
  })
  @IsDateString()
  @IsNotEmpty()
  scheduledDate: string;

  @ApiPropertyOptional({
    description: 'Lugar físico dentro de la institución',
    default: 'Regencia / Inspectoría General',
  })
  @IsString()
  @IsOptional()
  location?: string;
}

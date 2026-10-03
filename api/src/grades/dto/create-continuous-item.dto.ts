import {
  IsUUID,
  IsNotEmpty,
  IsEnum,
  IsString,
  IsOptional,
  IsInt,
  Min,
  Max,
  IsDateString,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AssessmentDimension } from '../../../prisma/generated/client';

export class CreateContinuousItemDto {
  @ApiProperty({ description: 'ID de la asignación docente (materia y curso)' })
  @IsUUID('4', { message: 'El teacherAssignmentId debe ser un UUID válido.' })
  @IsNotEmpty()
  teacherAssignmentId: string;

  @ApiProperty({ description: 'ID del trimestre lectivo' })
  @IsUUID('4', { message: 'El trimesterId debe ser un UUID válido.' })
  @IsNotEmpty()
  trimesterId: string;

  @ApiProperty({
    enum: AssessmentDimension,
    description: 'Dimensión de la Ley 070 evaluada (SER, SABER, HACER, AUTOEVALUACION)',
  })
  @IsEnum(AssessmentDimension, {
    message: 'La dimensión debe ser SER, SABER, HACER o AUTOEVALUACION',
  })
  @IsNotEmpty()
  dimension: AssessmentDimension;

  @ApiProperty({
    description: 'Título de la actividad (ej. "Examen 1 - Leyes de Newton")',
    maxLength: 150,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  title: string;

  @ApiPropertyOptional({ description: 'Detalle o descripción de la tarea/examen' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    description: 'Puntaje máximo de la actividad (por defecto 100)',
    default: 100,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  maxScore?: number;

  @ApiProperty({ description: 'Fecha de realización (YYYY-MM-DD)' })
  @IsDateString({}, { message: 'La fecha de la actividad debe tener formato YYYY-MM-DD' })
  @IsNotEmpty()
  activityDate: string;
}

import {
  IsUUID,
  IsNotEmpty,
  IsArray,
  ValidateNested,
  ValidateIf,
  IsBoolean,
  IsNumber,
  Min,
  Max,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class StudentContinuousScoreEntryDto {
  @ApiProperty({ description: 'ID de la inscripción del estudiante' })
  @IsUUID('4', { message: 'El enrollmentId debe ser un UUID válido.' })
  @IsNotEmpty()
  enrollmentId: string;

  @ApiProperty({ description: 'Calificación obtenida en la actividad (0 - maxScore). Opcional si el estudiante es exento.', minimum: 0, required: false })
  @ValidateIf((o) => !o.isExempt)
  @IsNumber({}, { message: 'La nota debe ser un valor numérico.' })
  @Min(0, { message: 'La nota mínima es 0.' })
  @Max(100, { message: 'La nota no puede exceder el límite superior.' })
  score?: number;

  @ApiPropertyOptional({ description: 'Estudiante exento: no entra en el promedio de la dimensión' })
  @IsOptional()
  @IsBoolean()
  isExempt?: boolean;

  @ApiPropertyOptional({ description: 'Observación breve del docente sobre la tarea o examen' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  notes?: string;
}

export class RecordContinuousScoresDto {
  @ApiProperty({
    type: [StudentContinuousScoreEntryDto],
    description: 'Lista de notas de los estudiantes para la actividad',
  })
  @IsArray()
  @IsNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => StudentContinuousScoreEntryDto)
  scores: StudentContinuousScoreEntryDto[];
}

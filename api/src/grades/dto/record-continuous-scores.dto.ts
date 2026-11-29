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
  IsIn,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ContinuousScoreStatus } from '../../../prisma/generated/client';

/** PENDING borra el registro del estudiante (vuelve a "sin marcar"). */
export type ScoreEntryStatus = ContinuousScoreStatus | 'PENDING';
export const SCORE_ENTRY_STATUSES: ScoreEntryStatus[] = [
  ...Object.values(ContinuousScoreStatus),
  'PENDING',
];

export class StudentContinuousScoreEntryDto {
  @ApiProperty({ description: 'ID de la inscripción del estudiante' })
  @IsUUID('4', { message: 'El enrollmentId debe ser un UUID válido.' })
  @IsNotEmpty()
  enrollmentId: string;

  @ApiPropertyOptional({
    enum: SCORE_ENTRY_STATUSES,
    description: 'DELIVERED (con nota), NOT_DELIVERED (cuenta 0), EXEMPT (no promedia) o PENDING (sin marcar)',
  })
  @IsOptional()
  @IsIn(SCORE_ENTRY_STATUSES, { message: 'Estado de entrega inválido.' })
  status?: ScoreEntryStatus;

  @ApiProperty({ description: 'Nota obtenida (0 - maxScore). Solo si entregó.', minimum: 0, required: false })
  @ValidateIf((o) => (o.status ?? (o.isExempt ? 'EXEMPT' : 'DELIVERED')) === 'DELIVERED')
  @IsNumber({}, { message: 'La nota debe ser un valor numérico.' })
  @Min(0, { message: 'La nota mínima es 0.' })
  @Max(100, { message: 'La nota no puede exceder el límite superior.' })
  score?: number;

  @ApiPropertyOptional({ description: 'Obsoleto: usar status EXEMPT' })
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

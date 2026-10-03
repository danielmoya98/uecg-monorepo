import { IsUUID, IsInt, Min, Max, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RecordDecemberExamDto {
  @ApiProperty({ description: 'ID de la matrícula del estudiante' })
  @IsUUID('4')
  enrollmentId: string;

  @ApiProperty({ description: 'ID de la asignatura evaluada' })
  @IsUUID('4')
  subjectId: string;

  @ApiProperty({ description: 'Calificación del examen extraordinario de fin de año (0 - 100)' })
  @IsInt()
  @Min(0)
  @Max(100)
  decemberScore: number;

  @ApiPropertyOptional({ description: 'Observaciones o justificación pedagógica' })
  @IsOptional()
  @IsString()
  notes?: string;
}

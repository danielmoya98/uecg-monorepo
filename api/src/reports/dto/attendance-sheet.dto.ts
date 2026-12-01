import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsOptional,
  IsUUID,
  Matches,
} from 'class-validator';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export class AttendanceSheetExportDto {
  @ApiProperty({
    enum: ['DAY', 'WEEK', 'MONTH', 'RANGE'],
    description:
      'DAY: un día · WEEK: semana (lunes a viernes) de la fecha dada · MONTH: mes de la fecha dada · RANGE: entre "from" y "to" (máx. 42 días)',
  })
  @IsIn(['DAY', 'WEEK', 'MONTH', 'RANGE'])
  range: 'DAY' | 'WEEK' | 'MONTH' | 'RANGE';

  @ApiPropertyOptional({ description: 'Fecha ancla YYYY-MM-DD (DAY/WEEK/MONTH)' })
  @IsOptional()
  @Matches(DATE_RE, { message: 'La fecha debe tener formato YYYY-MM-DD.' })
  date?: string;

  @ApiPropertyOptional({ description: 'Inicio YYYY-MM-DD (RANGE)' })
  @IsOptional()
  @Matches(DATE_RE, { message: 'La fecha "desde" debe tener formato YYYY-MM-DD.' })
  from?: string;

  @ApiPropertyOptional({ description: 'Fin YYYY-MM-DD (RANGE)' })
  @IsOptional()
  @Matches(DATE_RE, { message: 'La fecha "hasta" debe tener formato YYYY-MM-DD.' })
  to?: string;

  @ApiPropertyOptional({
    type: [String],
    description:
      'Cursos a incluir. Vacío = todos los cursos a los que el usuario tiene alcance.',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(80)
  @IsUUID('4', { each: true, message: 'Cada classroomId debe ser un UUID válido.' })
  classroomIds?: string[];

  @ApiPropertyOptional({ description: 'Gestión a exportar (por defecto, la activa).' })
  @IsOptional()
  @IsUUID('4', { message: 'academicYearId debe ser un UUID válido.' })
  academicYearId?: string;
}

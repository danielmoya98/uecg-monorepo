import { IsUUID, IsOptional, IsEnum, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { EnrollmentStatus } from '../../../prisma/generated/client';

export class MigrateEnrollmentsDto {
  @ApiProperty({ description: 'ID de la gestión escolar origen (ej. 2026)' })
  @IsUUID('4')
  sourceAcademicYearId: string;

  @ApiProperty({ description: 'ID de la gestión escolar destino (ej. 2027)' })
  @IsUUID('4')
  targetAcademicYearId: string;

  @ApiPropertyOptional({
    description: 'Estado inicial de la nueva matrícula en destino',
    enum: EnrollmentStatus,
    default: EnrollmentStatus.INSCRITO,
  })
  @IsOptional()
  @IsEnum(EnrollmentStatus)
  targetStatus?: EnrollmentStatus = EnrollmentStatus.INSCRITO;

  @ApiPropertyOptional({
    description: 'Paralelo por defecto si el paralelo original no existe en el grado destino',
    default: 'A',
  })
  @IsOptional()
  @IsString()
  defaultSectionFallback?: string = 'A';
}

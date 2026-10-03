import { IsUUID, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CalculateAnnualAveragesDto {
  @ApiProperty({ description: 'ID de la gestión académica a consolidar' })
  @IsUUID('4')
  academicYearId: string;

  @ApiPropertyOptional({ description: 'Opcional: ID del aula para consolidar por curso específico' })
  @IsOptional()
  @IsUUID('4')
  classroomId?: string;
}

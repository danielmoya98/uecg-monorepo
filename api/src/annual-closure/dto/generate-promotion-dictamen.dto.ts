import { IsUUID, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class GeneratePromotionDictamenDto {
  @ApiProperty({ description: 'ID de la gestión escolar' })
  @IsUUID('4')
  academicYearId: string;

  @ApiPropertyOptional({ description: 'Opcional: ID del aula para dictaminar por curso' })
  @IsOptional()
  @IsUUID('4')
  classroomId?: string;
}

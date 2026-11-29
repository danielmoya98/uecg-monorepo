import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsOptional, IsUUID } from 'class-validator';

export class GradeSheetExportDto {
  @ApiProperty({ description: 'UUID del curso' })
  @IsUUID('4', { message: 'El classroomId debe ser un UUID válido.' })
  @IsNotEmpty()
  classroomId: string;

  @ApiProperty({
    enum: ['TRIMESTER', 'ANNUAL'],
    description: 'Sábana trimestral o resumen anual',
  })
  @IsIn(['TRIMESTER', 'ANNUAL'])
  type: 'TRIMESTER' | 'ANNUAL';

  @ApiPropertyOptional({ description: 'UUID del trimestre (obligatorio si type=TRIMESTER)' })
  @IsUUID('4', { message: 'El trimesterId debe ser un UUID válido.' })
  @IsOptional()
  trimesterId?: string;
}

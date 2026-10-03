import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsUUID } from 'class-validator';
import { SubstitutionStatus } from '../../../prisma/generated/client';

export class QuerySubstitutionsDto {
  @ApiPropertyOptional({
    enum: SubstitutionStatus,
    description: 'Estado de la suplencia',
  })
  @IsOptional()
  @IsEnum(SubstitutionStatus)
  status?: SubstitutionStatus;

  @ApiPropertyOptional({
    description: 'UUID del docente titular o suplente',
  })
  @IsOptional()
  @IsUUID('4')
  teacherId?: string;

  @ApiPropertyOptional({
    description: 'UUID del aula/curso',
  })
  @IsOptional()
  @IsUUID('4')
  classroomId?: string;
}

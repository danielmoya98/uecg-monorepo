import { IsOptional, IsString, IsEnum } from 'class-validator';
import { Transform } from 'class-transformer';
import { PaginationDto } from '../../common/dto/pagination.dto'; // Aquí ya viene "search"
import {
  EnrollmentType,
  EducationLevel,
} from '../../../prisma/generated/client';

// Los filtros de la UI envían "TODOS"/"" para indicar "sin filtro".
const emptyFilterToUndefined = ({ value }: { value: unknown }) =>
  typeof value === 'string' && ['', 'TODOS', 'ALL'].includes(value.trim().toUpperCase())
    ? undefined
    : value;

export class QueryEnrollmentDto extends PaginationDto {
  @IsOptional()
  @IsString()
  academicYearId?: string;

  @IsOptional()
  @IsString()
  classroomId?: string;

  // 🔥 CAMBIO: Ahora es un string para poder recibir arreglos separados por comas
  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @Transform(emptyFilterToUndefined)
  @IsEnum(EnrollmentType)
  enrollmentType?: EnrollmentType;

  @IsOptional()
  @Transform(emptyFilterToUndefined)
  @IsEnum(EducationLevel)
  level?: EducationLevel;
}

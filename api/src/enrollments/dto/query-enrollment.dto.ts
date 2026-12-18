import { IsOptional, IsString, IsEnum, IsIn, IsDateString } from 'class-validator';
import { Transform } from 'class-transformer';
import { PaginationDto } from '../../common/dto/pagination.dto'; // Aquí ya viene "search"
import {
  EnrollmentType,
  EducationLevel,
  Gender,
  Shift,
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

  @IsOptional()
  @Transform(emptyFilterToUndefined)
  @IsEnum(Shift)
  shift?: Shift;

  @IsOptional()
  @Transform(emptyFilterToUndefined)
  @IsEnum(Gender)
  gender?: Gender;

  /** Folder físico: `true` = entregado, `false` = pendiente. */
  @IsOptional()
  @Transform(emptyFilterToUndefined)
  @IsIn(['true', 'false'])
  physicalFolder?: 'true' | 'false';

  /** Inscripciones desde / hasta (fecha y hora ISO). */
  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;
}

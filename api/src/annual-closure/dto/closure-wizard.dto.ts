import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { ContinuityStatus, EducationLevel, SchoolGrade, Shift } from '../../../prisma/generated/client';

export class RemindTeachersDto {
  @ApiPropertyOptional({ description: 'Gestión a cerrar (por defecto, la activa)' })
  @IsOptional()
  @IsUUID('4')
  academicYearId?: string;

  @ApiPropertyOptional({ description: 'Docentes a avisar (por defecto, todos los que deben notas)', type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @IsUUID('4', { each: true })
  teacherIds?: string[];
}

export class UpdateClosureSettingsDto {
  @ApiPropertyOptional({ description: 'Examen de diciembre (solo con instructivo distrital)' })
  @IsOptional()
  @IsBoolean()
  enableDecemberExam?: boolean;
}

export class ClosureYearDto {
  @ApiPropertyOptional({ description: 'Gestión a cerrar (por defecto, la activa)' })
  @IsOptional()
  @IsUUID('4')
  academicYearId?: string;
}

export class ContinuityItemDto {
  @IsUUID('4')
  enrollmentId!: string;

  @IsEnum(ContinuityStatus)
  continuity!: ContinuityStatus;

  @ApiPropertyOptional({ description: 'Motivo (obligatorio si no continúa)' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  reason?: string;
}

export class SetContinuityDto extends ClosureYearDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(1000)
  @ValidateNested({ each: true })
  @Type(() => ContinuityItemDto)
  items!: ContinuityItemDto[];
}

export class ProjectionCourseDto {
  @IsEnum(EducationLevel)
  level!: EducationLevel;

  @IsEnum(SchoolGrade)
  grade!: SchoolGrade;

  @IsEnum(Shift)
  shift!: Shift;

  @IsInt()
  @Min(0)
  @Max(6)
  sections!: number;
}

export class ApplyProjectionDto extends ClosureYearDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(60)
  @ValidateNested({ each: true })
  @Type(() => ProjectionCourseDto)
  courses!: ProjectionCourseDto[];
}

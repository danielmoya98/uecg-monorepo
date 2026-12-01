import { ApiProperty } from '@nestjs/swagger';

import {
  IsString,
  IsNotEmpty,
  IsEnum,
  IsUUID,
  ValidateNested,
  IsInt,
  Min,
  Max,
  IsArray,
  IsOptional,
  MaxLength,
  ValidateIf,
} from 'class-validator';

import { Type, Transform } from 'class-transformer';

import { EducationLevel, Shift, SchoolGrade } from '../../../prisma/generated/client';

class ClassroomItemDto {
  @ApiProperty({ enum: SchoolGrade, example: SchoolGrade.PRIMERO })
  @IsEnum(SchoolGrade, { message: 'El grado debe ser válido (PRIMERO a SEXTO)' })
  grade: SchoolGrade;

  @ApiProperty()
  @IsString({ message: 'El paralelo debe ser texto.' })
  @IsNotEmpty({ message: 'El paralelo es obligatorio.' })
  @MaxLength(10, { message: 'El paralelo admite hasta 10 caracteres.' })
  @Transform(({ value }) => value?.trim()?.toUpperCase())
  section: string;

  @ApiProperty()
  @IsInt({ message: 'La capacidad debe ser un número entero.' })
  @Min(10, { message: 'La capacidad mínima de un curso es 10 estudiantes.' })
  @Max(50, { message: 'La capacidad máxima de un curso es 50 estudiantes.' })
  capacity: number;

  @ApiProperty({
    required: false,
    nullable: true,
  })
  @IsUUID('4', { message: 'El aula base debe ser un identificador válido.' })
  @IsOptional()
  @ValidateIf((o) => o.baseRoomId !== null && o.baseRoomId !== '')
  baseRoomId?: string | null;
}

export class CreateBulkClassroomsDto {
  @ApiProperty()
  @IsUUID('4', { message: 'La gestión indicada no es válida.' })
  academicYearId: string;

  @ApiProperty({
    enum: EducationLevel,
  })
  @IsEnum(EducationLevel)
  level: EducationLevel;

  @ApiProperty({
    enum: Shift,
  })
  @IsEnum(Shift)
  shift: Shift;

  @ApiProperty({
    type: [ClassroomItemDto],
  })
  @IsArray()
  @ValidateNested({
    each: true,
  })
  @Type(() => ClassroomItemDto)
  classrooms: ClassroomItemDto[];
}

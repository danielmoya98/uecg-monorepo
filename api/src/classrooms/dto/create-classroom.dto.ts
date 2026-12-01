import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsEnum,
  IsInt,
  Min,
  Max,
  IsOptional,
  IsUUID,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { EducationLevel, Shift, SchoolGrade } from '../../../prisma/generated/client';

export class CreateClassroomDto {
  @ApiProperty({
    example: '123e4567-e89b-12d3-a456-426614174000',
    description: 'UUID de la gestión académica (AcademicYear)',
  })
  @IsUUID('4', { message: 'El academicYearId debe ser un UUID válido.' })
  @IsNotEmpty({ message: 'La gestión es obligatoria.' })
  academicYearId: string;

  @ApiProperty({
    enum: EducationLevel,
    description: 'Nivel educativo (INICIAL, PRIMARIA, SECUNDARIA)',
  })
  @IsEnum(EducationLevel, {
    message: 'Nivel educativo inválido',
  })
  level: EducationLevel;

  @ApiProperty({
    enum: Shift,
    description: 'Turno de clases (MANANA, TARDE, NOCHE)',
  })
  @IsEnum(Shift, {
    message: 'Turno inválido',
  })
  shift: Shift;

  @ApiProperty({
    enum: SchoolGrade,
    example: SchoolGrade.PRIMERO,
    description: 'Grado escolar canónico (PRIMERO a SEXTO)',
  })
  @IsEnum(SchoolGrade, {
    message: 'El grado del curso debe ser un valor canónico válido (PRIMERO a SEXTO)',
  })
  grade: SchoolGrade;

  @ApiProperty({
    example: 'A',
    description: 'Paralelo / Sección',
  })
  @IsString({ message: 'El paralelo debe ser texto.' })
  @IsNotEmpty({ message: 'El paralelo es obligatorio.' })
  @MaxLength(10, { message: 'El paralelo admite hasta 10 caracteres.' })
  @Transform(({ value }) => value?.trim()?.toUpperCase())
  section: string;

  @ApiPropertyOptional({
    example: 35,
    description: 'Capacidad máxima de estudiantes por aula',
  })
  @IsInt({ message: 'La capacidad debe ser un número entero.' })
  @Min(10, { message: 'La capacidad mínima de un curso es 10 estudiantes.' })
  @Max(50, { message: 'La capacidad máxima de un curso es 50 estudiantes.' })
  @IsOptional()
  capacity?: number;

  @ApiPropertyOptional({
    example: '123e4567-e89b-12d3-a456-426614174001',
    description: 'UUID del docente asesor o tutor del curso',
    nullable: true,
  })
  @IsUUID('4', { message: 'El advisorId debe ser un UUID válido.' })
  @IsOptional()
  @ValidateIf((o) => o.advisorId !== null && o.advisorId !== '')
  advisorId?: string | null;

  @ApiPropertyOptional({
    example: '123e4567-e89b-12d3-a456-426614174002',
    description: 'UUID del aula física (salón principal)',
    nullable: true,
  })
  @IsUUID('4', { message: 'El baseRoomId debe ser un UUID válido.' })
  @IsOptional()
  @ValidateIf((o) => o.baseRoomId !== null && o.baseRoomId !== '')
  baseRoomId?: string | null;
}

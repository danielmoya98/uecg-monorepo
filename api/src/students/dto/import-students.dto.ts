import {
  IsNotEmpty,
  IsUUID,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { EnrollmentStatus } from '../../../prisma/generated/client';

export class ImportStudentsDto {
  @ApiProperty({
    enum: EnrollmentStatus,
    description: 'Estado global de los estudiantes importados',
    example: 'INSCRITO',
  })
  @IsEnum(EnrollmentStatus, {
    message: 'El estado debe ser un valor de EnrollmentStatus válido.',
  })
  @IsNotEmpty()
  status: EnrollmentStatus;

  @ApiProperty({
    description: 'UUID del curso destino (Classroom)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID('4', { message: 'El classroomId debe ser un UUID válido.' })
  @IsNotEmpty()
  classroomId: string;

  @ApiPropertyOptional({
    description:
      'JSON { dato: encabezado } cuando la hoja no usa los nombres de la plantilla',
    example: '{"Nombres":"Nombre","CI_Estudiante":"CI"}',
  })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  mapping?: string;
}

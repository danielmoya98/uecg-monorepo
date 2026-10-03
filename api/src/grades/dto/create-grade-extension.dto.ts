import {
  IsUUID,
  IsNotEmpty,
  IsString,
  IsOptional,
  IsDateString,
  MinLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateGradeExtensionDto {
  @ApiProperty({ description: 'ID del docente rezagado que recibe la prórroga' })
  @IsUUID('4', { message: 'El teacherId debe ser un UUID válido.' })
  @IsNotEmpty()
  teacherId: string;

  @ApiPropertyOptional({
    description: 'ID de la asignación específica (opcional, si es null aplica a todas sus materias en el curso)',
  })
  @IsOptional()
  @IsUUID('4', { message: 'El teacherAssignmentId debe ser un UUID válido.' })
  teacherAssignmentId?: string;

  @ApiProperty({ description: 'ID del trimestre para el cual se habilita la prórroga' })
  @IsUUID('4', { message: 'El trimesterId debe ser un UUID válido.' })
  @IsNotEmpty()
  trimesterId: string;

  @ApiProperty({
    description: 'Motivo y justificación de la prórroga directoral',
    example: 'Licencia médica justificada según resolución 12/2026',
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(5, { message: 'El motivo de la prórroga debe contener al menos 5 caracteres.' })
  reason: string;

  @ApiProperty({
    description: 'Fecha y hora límite de expiración (ISO-8601)',
    example: '2026-10-05T23:59:59.000Z',
  })
  @IsDateString({}, { message: 'expiresAt debe ser una fecha y hora ISO válida.' })
  @IsNotEmpty()
  expiresAt: string;
}

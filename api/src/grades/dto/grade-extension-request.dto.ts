import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateExtensionRequestDto {
  @ApiProperty({ description: 'Trimestre para el que se pide la prórroga' })
  @IsUUID('4', { message: 'El trimesterId debe ser un UUID válido.' })
  @IsNotEmpty()
  trimesterId: string;

  @ApiPropertyOptional({
    description:
      'Materia/curso concreto (una de sus asignaciones). Si se omite, la solicitud es por todas sus materias.',
  })
  @IsOptional()
  @IsUUID('4', { message: 'El teacherAssignmentId debe ser un UUID válido.' })
  teacherAssignmentId?: string;

  @ApiProperty({ description: 'Motivo de la solicitud', example: 'Licencia médica del 10 al 17 de noviembre.' })
  @IsString()
  @MinLength(10, { message: 'Explica el motivo con al menos 10 caracteres.' })
  @MaxLength(1000)
  reason: string;

  @ApiPropertyOptional({ description: 'Fecha hasta la que necesita el plazo (ISO-8601)' })
  @IsOptional()
  @IsDateString({}, { message: 'requestedUntil debe ser una fecha ISO válida.' })
  requestedUntil?: string;
}

export class ApproveExtensionRequestDto {
  @ApiProperty({ description: 'Fecha y hora límite concedida (ISO-8601)' })
  @IsDateString({}, { message: 'expiresAt debe ser una fecha y hora ISO válida.' })
  @IsNotEmpty()
  expiresAt: string;

  @ApiPropertyOptional({ description: 'Nota para el docente' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class RejectExtensionRequestDto {
  @ApiProperty({ description: 'Motivo del rechazo (se le muestra al docente)' })
  @IsString()
  @MinLength(3, { message: 'Indica el motivo del rechazo.' })
  @MaxLength(500)
  note: string;
}

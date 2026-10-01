import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

export class CreateSubstitutionDto {
  @ApiProperty({
    description: 'UUID de la asignación docente (materia y curso)',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @IsUUID('4', { message: 'El teacherAssignmentId debe ser un UUID válido.' })
  @IsNotEmpty()
  teacherAssignmentId: string;

  @ApiProperty({
    description: 'UUID del docente suplente que asumirá las clases',
    example: '123e4567-e89b-12d3-a456-426614174001',
  })
  @IsUUID('4', { message: 'El substituteTeacherId debe ser un UUID válido.' })
  @IsNotEmpty()
  substituteTeacherId: string;

  @ApiProperty({
    description: 'Fecha de inicio del relevo/suplencia (YYYY-MM-DD)',
    example: '2026-06-01',
  })
  @IsDateString(
    {},
    { message: 'La fecha de inicio debe tener formato válido YYYY-MM-DD.' },
  )
  @IsNotEmpty()
  startDate: string;

  @ApiProperty({
    description: 'Fecha de conclusión del relevo/suplencia (YYYY-MM-DD)',
    example: '2026-06-15',
  })
  @IsDateString(
    {},
    { message: 'La fecha de fin debe tener formato válido YYYY-MM-DD.' },
  )
  @IsNotEmpty()
  endDate: string;

  @ApiPropertyOptional({
    description: 'Motivo o justificación de la suplencia (médica, comisión, etc.)',
    example: 'Baja médica por intervención quirúrgica.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  reason?: string;
}

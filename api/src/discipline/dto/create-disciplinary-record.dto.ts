import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  IsDateString,
} from 'class-validator';
import {
  DisciplinaryFaultType,
  DisciplinarySanctionStatus,
} from '../../../prisma/generated/client';

export class CreateDisciplinaryRecordDto {
  @ApiProperty({ description: 'ID del estudiante' })
  @IsUUID()
  @IsNotEmpty()
  studentId: string;

  @ApiProperty({ description: 'ID de la gestión académica' })
  @IsUUID()
  @IsNotEmpty()
  academicYearId: string;

  @ApiProperty({
    enum: DisciplinaryFaultType,
    description: 'Tipo de falta (LEVE, GRAVE, MUY_GRAVE)',
  })
  @IsEnum(DisciplinaryFaultType)
  @IsNotEmpty()
  faultType: DisciplinaryFaultType;

  @ApiProperty({ description: 'Título o resumen de la falta' })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiProperty({ description: 'Descripción detallada de los hechos' })
  @IsString()
  @IsNotEmpty()
  description: string;

  @ApiPropertyOptional({ description: 'Lugar del incidente' })
  @IsString()
  @IsOptional()
  location?: string;

  @ApiPropertyOptional({ description: 'Fecha y hora del incidente' })
  @IsDateString()
  @IsOptional()
  incidentDate?: string;

  @ApiPropertyOptional({ description: 'Acción pedagógica o sanción sugerida' })
  @IsString()
  @IsOptional()
  sanction?: string;

  @ApiPropertyOptional({
    enum: DisciplinarySanctionStatus,
    description: 'Estado de la sanción',
  })
  @IsEnum(DisciplinarySanctionStatus)
  @IsOptional()
  sanctionStatus?: DisciplinarySanctionStatus;

  @ApiPropertyOptional({ description: 'Testigos o docentes presentes' })
  @IsString()
  @IsOptional()
  witnesses?: string;
}

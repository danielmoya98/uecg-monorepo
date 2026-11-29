import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateJustificationRequestDto {
  @ApiProperty({ description: 'Primer día de ausencia (YYYY-MM-DD)', example: '2026-05-20' })
  @IsDateString({}, { message: 'La fecha inicial debe tener formato YYYY-MM-DD.' })
  @IsNotEmpty()
  startDate: string;

  @ApiProperty({ description: 'Último día de ausencia (YYYY-MM-DD)', example: '2026-05-22' })
  @IsDateString({}, { message: 'La fecha final debe tener formato YYYY-MM-DD.' })
  @IsNotEmpty()
  endDate: string;

  @ApiProperty({ description: 'Motivo de la ausencia', example: 'Control médico programado' })
  @IsString()
  @IsNotEmpty({ message: 'El motivo no puede estar vacío.' })
  @MinLength(5, { message: 'El motivo debe tener al menos 5 caracteres.' })
  @MaxLength(500, { message: 'El motivo no puede superar los 500 caracteres.' })
  reason: string;
}

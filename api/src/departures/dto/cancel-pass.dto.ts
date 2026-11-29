import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class CancelPassDto {
  @ApiPropertyOptional({ description: 'Motivo de la anulación (se informa al tutor)' })
  @IsOptional()
  @IsString()
  @MaxLength(150, { message: 'El motivo no puede exceder 150 caracteres.' })
  reason?: string;
}

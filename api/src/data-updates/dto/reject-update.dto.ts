import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class RejectUpdateDto {
  @ApiPropertyOptional({ description: 'Motivo de la observación (se envía al tutor)' })
  @IsOptional()
  @IsString()
  @MaxLength(500, { message: 'El motivo no puede exceder 500 caracteres.' })
  reason?: string;
}

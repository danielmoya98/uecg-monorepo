import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class ConfirmCitationDto {
  @ApiPropertyOptional({
    description: 'Nota o confirmación del padre (ej. "Asistiré puntualmente")',
  })
  @IsString()
  @IsOptional()
  responseNotes?: string;
}

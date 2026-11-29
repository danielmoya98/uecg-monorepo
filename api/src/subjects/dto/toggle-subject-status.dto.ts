import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';

export class ToggleSubjectStatusDto {
  @ApiPropertyOptional({ description: 'Estado deseado; si se omite se invierte el actual' })
  @IsOptional()
  @IsBoolean({ message: 'isActive debe ser verdadero o falso.' })
  isActive?: boolean;
}

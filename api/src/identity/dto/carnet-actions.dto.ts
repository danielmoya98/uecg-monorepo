import { ApiPropertyOptional, ApiProperty } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class ReissueCarnetDto {
  @ApiProperty({ enum: ['PERDIDA', 'DETERIORO'], description: 'Motivo de la reposición' })
  @IsIn(['PERDIDA', 'DETERIORO'], { message: 'Elige si el carnet se perdió o se deterioró.' })
  reason!: 'PERDIDA' | 'DETERIORO';

  @ApiPropertyOptional({ description: 'Detalle opcional (ej. "lo perdió en el recreo")' })
  @IsOptional()
  @IsString()
  @MaxLength(300, { message: 'El detalle no puede superar los 300 caracteres.' })
  note?: string;
}

export class RevokeCarnetDto {
  @ApiPropertyOptional({ description: 'Motivo de la anulación' })
  @IsOptional()
  @IsString()
  @MaxLength(300, { message: 'El motivo no puede superar los 300 caracteres.' })
  note?: string;
}

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

/** Control de pasillo desde el escáner (carnet QR del estudiante). */
export class HallwayScanDto {
  @ApiProperty({ description: 'Token del carnet QR escaneado' })
  @IsString()
  @IsNotEmpty({ message: 'El código QR es obligatorio.' })
  @MaxLength(500)
  qrToken: string;

  @ApiPropertyOptional({ description: '¿Presentó pase de pasillo?' })
  @IsOptional()
  @IsBoolean()
  hasHallwayPass?: boolean;

  @ApiPropertyOptional({ description: 'Motivo (baño, enfermería…)' })
  @IsOptional()
  @IsString()
  @MaxLength(300, { message: 'El motivo no puede exceder 300 caracteres.' })
  reason?: string;
}

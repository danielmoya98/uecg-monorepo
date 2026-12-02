import { IsIn, IsNotEmpty, IsString, MaxLength, ValidateIf } from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export const RESOLUTIONS = ['APPROVED', 'REJECTED'] as const;
export type ChangeRequestResolution = (typeof RESOLUTIONS)[number];

export class ResolveChangeRequestDto {
  @ApiProperty({ enum: RESOLUTIONS })
  @IsIn(RESOLUTIONS as unknown as string[], {
    message: 'La solicitud solo puede aprobarse (APPROVED) o rechazarse (REJECTED).',
  })
  status!: ChangeRequestResolution;

  @ApiPropertyOptional({
    description: 'Motivo del rechazo (obligatorio al rechazar)',
    example: 'No se adjuntaron las evidencias del examen de recuperación.',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @ValidateIf((o: ResolveChangeRequestDto) => o.status === 'REJECTED')
  @IsString({ message: 'El motivo de rechazo debe ser una cadena de texto.' })
  @IsNotEmpty({ message: 'Indica el motivo del rechazo: el docente lo recibe en su aviso.' })
  @MaxLength(300)
  rejectionReason?: string;
}

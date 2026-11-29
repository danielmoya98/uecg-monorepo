import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class ResolveCitationDto {
  @ApiProperty({
    description:
      'Acta de la reunión, conclusiones y compromisos firmados por los padres y la institución',
  })
  @IsString()
  @IsNotEmpty()
  attendanceMinutes: string;

  @ApiPropertyOptional({
    enum: ['ATTENDED', 'UNATTENDED', 'CANCELLED'],
    description: 'Resultado de la citación (por defecto ATTENDED)',
  })
  @IsIn(['ATTENDED', 'UNATTENDED', 'CANCELLED'])
  @IsOptional()
  status?: 'ATTENDED' | 'UNATTENDED' | 'CANCELLED';
}

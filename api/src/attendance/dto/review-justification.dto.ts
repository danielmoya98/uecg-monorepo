import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class ReviewJustificationDto {
  @ApiProperty({
    description: 'true aprueba la solicitud; false la rechaza',
    example: true,
  })
  @IsBoolean({ message: 'approve debe ser verdadero o falso.' })
  approve: boolean;
}

import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class ResolveCitationDto {
  @ApiProperty({
    description:
      'Acta de la reunión, conclusiones y compromisos firmados por los padres y la institución',
  })
  @IsString()
  @IsNotEmpty()
  attendanceMinutes: string;
}

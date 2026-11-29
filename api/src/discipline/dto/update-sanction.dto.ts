import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';

export class UpdateSanctionDto {
  @ApiProperty({ enum: ['ACTIVE', 'FULFILLED', 'CANCELLED'] })
  @IsIn(['ACTIVE', 'FULFILLED', 'CANCELLED'], { message: 'Estado de sanción inválido.' })
  sanctionStatus: 'ACTIVE' | 'FULFILLED' | 'CANCELLED';
}

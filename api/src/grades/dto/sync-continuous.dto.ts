import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class SyncContinuousDto {
  @ApiProperty()
  @IsUUID('4', { message: 'teacherAssignmentId debe ser un UUID válido.' })
  teacherAssignmentId: string;

  @ApiProperty()
  @IsUUID('4', { message: 'trimesterId debe ser un UUID válido.' })
  trimesterId: string;
}

import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class HandoverDto {
  @ApiProperty({ description: 'Docente activo que recibe las materias, asesorías y suplencias' })
  @IsUUID('4', { message: 'Elige al docente que recibe el traspaso.' })
  toUserId: string;
}

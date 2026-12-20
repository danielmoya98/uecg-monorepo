import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, IsUUID, Length, Matches } from 'class-validator';
import { DELEGATION_TASKS } from '../../auth/constants/delegation-tasks.constant';

const YMD = /^\d{4}-\d{2}-\d{2}$/;

export class CreateDelegationDto {
  @ApiProperty({ description: 'Persona que recibe la tarea' })
  @IsUUID('4', { message: 'Elige a una persona.' })
  userId: string;

  @ApiProperty({ enum: DELEGATION_TASKS.map((t) => t.id) })
  @IsIn(DELEGATION_TASKS.map((t) => t.id), { message: 'Elige una tarea.' })
  task: string;

  @ApiPropertyOptional({ description: 'Primer día (YYYY-MM-DD); hoy si se omite' })
  @IsOptional()
  @Matches(YMD, { message: 'La fecha de inicio no es válida.' })
  startDate?: string;

  @ApiProperty({ description: 'Último día, incluido (YYYY-MM-DD)' })
  @Matches(YMD, { message: 'La fecha de fin no es válida.' })
  endDate: string;

  @ApiProperty({ example: 'Apoyo en la semana de inscripciones' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(5, 200, { message: 'Escribe el motivo (entre 5 y 200 caracteres).' })
  reason: string;
}

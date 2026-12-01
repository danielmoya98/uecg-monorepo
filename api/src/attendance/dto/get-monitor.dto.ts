import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsUUID, IsNotEmpty, IsOptional, IsDateString } from 'class-validator';

export class GetMonitorDto {
  @ApiProperty({ description: 'ID del curso (Ej. 5to A Secundaria)' })
  @IsUUID('all', { message: 'Elige un curso válido.' })
  @IsNotEmpty({ message: 'Elige un curso.' })
  classroomId: string;

  @ApiProperty({ description: 'ID del periodo de clase (Ej. 1ra Hora)' })
  @IsUUID('all', { message: 'Elige un periodo de clase válido.' })
  @IsNotEmpty({ message: 'Elige un periodo de clase.' })
  classPeriodId: string;

  @ApiPropertyOptional({
    description: 'Fecha a consultar (YYYY-MM-DD). Por defecto: hoy',
  })
  @IsOptional()
  @IsDateString({ strict: true }, { message: 'La fecha debe tener el formato AAAA-MM-DD.' })
  date?: string;
}

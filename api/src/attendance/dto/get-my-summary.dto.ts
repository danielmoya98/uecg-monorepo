import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, Matches } from 'class-validator';

export class GetMySummaryDto {
  @ApiPropertyOptional({
    description: 'Mes a consultar (YYYY-MM). Por defecto: el mes en curso',
    example: '2026-11',
  })
  @IsOptional()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/, {
    message: 'El mes debe tener el formato YYYY-MM',
  })
  month?: string;
}

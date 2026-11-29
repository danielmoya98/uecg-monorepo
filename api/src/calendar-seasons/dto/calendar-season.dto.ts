import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { CalendarSeasonType, Shift } from '../../../prisma/generated/client';

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

export class SeasonPeriodDto {
  @ApiProperty()
  @IsUUID()
  classPeriodId: string;

  @ApiProperty({ example: '09:00' })
  @Matches(HHMM, { message: 'La hora de inicio debe tener formato HH:MM.' })
  startTime: string;

  @ApiProperty({ example: '09:30' })
  @Matches(HHMM, { message: 'La hora de fin debe tener formato HH:MM.' })
  endTime: string;
}

export class CreateCalendarSeasonDto {
  @ApiProperty()
  @IsUUID()
  academicYearId: string;

  @ApiProperty({ enum: CalendarSeasonType })
  @IsEnum(CalendarSeasonType)
  type: CalendarSeasonType;

  @ApiProperty({ example: 'Horario de invierno 2026' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name: string;

  @ApiProperty({ example: '2026-06-22' })
  @IsDateString()
  startDate: string;

  @ApiPropertyOptional({ description: 'Vacío = hasta nuevo aviso', nullable: true })
  @IsOptional()
  @IsDateString()
  endDate?: string | null;

  @ApiPropertyOptional({ enum: Shift, description: 'Obligatorio para el horario de invierno' })
  @IsOptional()
  @IsEnum(Shift)
  shift?: Shift | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string | null;

  @ApiPropertyOptional({ type: [SeasonPeriodDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => SeasonPeriodDto)
  periods?: SeasonPeriodDto[];

  @ApiPropertyOptional({ description: 'Obligatorio si el cambio afecta días ya pasados' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class UpdateCalendarSeasonDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsDateString()
  endDate?: string | null;

  @ApiPropertyOptional({ enum: Shift })
  @IsOptional()
  @IsEnum(Shift)
  shift?: Shift | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string | null;

  @ApiPropertyOptional({ type: [SeasonPeriodDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => SeasonPeriodDto)
  periods?: SeasonPeriodDto[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class DeleteCalendarSeasonDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class NotifyCalendarSeasonDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  title: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  message: string;

  @ApiPropertyOptional({ type: [String], default: ['PADRE'] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  roles?: string[];
}

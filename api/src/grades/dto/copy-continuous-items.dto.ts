import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsOptional,
  IsUUID,
  Length,
  ValidateNested,
} from "class-validator";

/** Actividad que se copia, con sus fechas en el curso de destino. */
export class CopyItemDto {
  @ApiProperty()
  @IsUUID()
  itemId: string;

  @ApiProperty({ example: "2027-03-01" })
  @IsDateString({ strict: true }, { message: "Revisa las fechas." })
  @Length(10, 10, { message: "La fecha debe ser AAAA-MM-DD." })
  activityDate: string;

  @ApiPropertyOptional({ example: "2027-03-04" })
  @IsOptional()
  @IsDateString({ strict: true }, { message: "Revisa las fechas de entrega." })
  @Length(10, 10, { message: "La fecha de entrega debe ser AAAA-MM-DD." })
  dueDate?: string;
}

export class CopyTargetDto {
  @ApiProperty()
  @IsUUID()
  teacherAssignmentId: string;

  @ApiProperty({ type: [CopyItemDto] })
  @IsArray()
  @ArrayMinSize(1, { message: "Elige al menos una actividad." })
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => CopyItemDto)
  items: CopyItemDto[];
}

export class CopyContinuousItemsDto {
  @ApiProperty({ description: "Materia y curso de donde se copia" })
  @IsUUID()
  teacherAssignmentId: string;

  @ApiProperty()
  @IsUUID()
  trimesterId: string;

  @ApiProperty({ type: [CopyTargetDto] })
  @IsArray()
  @ArrayMinSize(1, { message: "Elige al menos un curso." })
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => CopyTargetDto)
  targets: CopyTargetDto[];
}

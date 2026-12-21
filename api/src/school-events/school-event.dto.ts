import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import {
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
} from "class-validator";
import { SchoolEventAudience } from "../../prisma/generated/client";

export class CreateSchoolEventDto {
  @ApiProperty()
  @IsUUID()
  academicYearId: string;

  @ApiProperty({ example: "Entrega de boletines" })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === "string" ? value.trim() : value,
  )
  @IsString()
  @Length(3, 100, { message: "El nombre debe tener entre 3 y 100 letras." })
  name: string;

  @ApiProperty({ example: "2027-05-12" })
  @Matches(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, {
    message: "La fecha no es válida.",
  })
  date: string;

  @ApiPropertyOptional({ example: "18:00" })
  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { message: "La hora no es válida." })
  time?: string;

  @ApiProperty({ enum: SchoolEventAudience })
  @IsEnum(SchoolEventAudience)
  audience: SchoolEventAudience;
}

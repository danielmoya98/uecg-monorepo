import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  MaxLength,
} from "class-validator";

const Trim = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === "string" ? value.trim() : value,
  );

export class CreateParentMeetingDto {
  @ApiProperty({ example: "Entrega de notas del segundo trimestre" })
  @Trim()
  @IsString()
  @Length(3, 100, { message: "El motivo debe tener entre 3 y 100 letras." })
  title: string;

  @ApiPropertyOptional({ description: "Temas a tratar" })
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(500, { message: "Los temas no pueden pasar de 500 letras." })
  topics?: string;

  @ApiProperty({ example: "2027-05-12" })
  @Matches(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, {
    message: "La fecha no es válida.",
  })
  date: string;

  @ApiProperty({ example: "18:00" })
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { message: "La hora no es válida." })
  time: string;

  @ApiProperty({ example: "Salón de actos" })
  @Trim()
  @IsString()
  @Length(2, 100, { message: "El lugar debe tener entre 2 y 100 letras." })
  place: string;

  @ApiProperty({ description: "Vacío: tutores de todo el colegio" })
  @IsArray()
  @ArrayMaxSize(200)
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  classroomIds: string[];
}

export class ReplyParentMeetingDto {
  @ApiProperty()
  @IsBoolean()
  attending: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(200, { message: "El comentario no puede pasar de 200 letras." })
  comment?: string;
}

export class MeetingAttendanceDto {
  @ApiProperty()
  @IsUUID()
  guardianId: string;

  @ApiProperty()
  @IsBoolean()
  attended: boolean;
}

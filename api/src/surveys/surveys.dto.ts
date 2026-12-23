import { ApiProperty } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsString,
  IsUUID,
  Length,
  Matches,
} from "class-validator";

const trim = (value: unknown): unknown =>
  typeof value === "string" ? value.trim() : value;

export class CreateSurveyDto {
  @ApiProperty({ example: "¿Qué horario prefieres para la reunión?" })
  @Transform(({ value }: { value: unknown }) => trim(value))
  @IsString()
  @Length(5, 200, { message: "La pregunta debe tener entre 5 y 200 letras." })
  question: string;

  @ApiProperty({ example: ["Por la mañana", "Por la tarde"] })
  @Transform(({ value }: { value: unknown }) =>
    Array.isArray(value) ? value.map(trim) : value,
  )
  @IsArray()
  @ArrayMinSize(2, { message: "Escribe al menos 2 opciones." })
  @ArrayMaxSize(6, { message: "No puede tener más de 6 opciones." })
  @ArrayUnique((o: unknown) => String(o).toLowerCase(), {
    message: "Hay dos opciones iguales.",
  })
  @IsString({ each: true })
  @Length(1, 80, {
    each: true,
    message: "Cada opción debe tener entre 1 y 80 letras.",
  })
  options: string[];

  @ApiProperty({
    example: "2027-05-12",
    description: "Último día para responder",
  })
  @Matches(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, {
    message: "La fecha no es válida.",
  })
  closesOn: string;

  @ApiProperty({ description: "Vacío: familias de todo el colegio" })
  @IsArray()
  @ArrayMaxSize(200)
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  classroomIds: string[];
}

export class ReplySurveyDto {
  @ApiProperty()
  @IsUUID()
  optionId: string;
}

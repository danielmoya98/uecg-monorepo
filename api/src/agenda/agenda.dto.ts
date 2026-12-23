import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
} from "class-validator";

export const AGENDA_KINDS = ["EXAM", "TASK"] as const;
export type AgendaKind = (typeof AGENDA_KINDS)[number];

const trim = ({ value }: { value: unknown }) =>
  typeof value === "string" ? value.trim() : value;

export class CreateAgendaItemDto {
  @ApiProperty({ enum: AGENDA_KINDS })
  @IsIn(AGENDA_KINDS, { message: "Elige si es examen o tarea." })
  kind: AgendaKind;

  @ApiProperty({ example: "Movimiento rectilíneo" })
  @Transform(trim)
  @IsString()
  @Length(3, 100, { message: "Escribe el tema (3 a 100 letras)." })
  title: string;

  @ApiPropertyOptional({ example: "Traer calculadora y regla" })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(300, { message: "El detalle admite hasta 300 letras." })
  notes?: string;

  @ApiProperty({ example: "2027-03-15" })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: "Elige la fecha." })
  date: string;

  @ApiPropertyOptional({
    example: "18:00",
    description:
      "Hora límite para entregarla por la app. Sin esto, se entrega en clase.",
  })
  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { message: "Elige la hora límite." })
  submitTime?: string;

  @ApiPropertyOptional({
    description: "Recibe entregas después de la hora límite",
  })
  @IsOptional()
  @IsBoolean()
  acceptsLate?: boolean;
}

export class SubmitHomeworkDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(4000, { message: "El texto admite hasta 4000 letras." })
  text?: string;

  @ApiPropertyOptional({ description: "Quita el documento entregado antes" })
  @IsOptional()
  // En un formulario con archivo llega como texto.
  @Transform(
    ({ value }: { value: unknown }) => value === true || value === "true",
  )
  @IsBoolean()
  removeDocument?: boolean;
}

export class HomeworkFeedbackDto {
  @ApiProperty({ example: "Buen trabajo. Revisa el ejercicio 3." })
  @Transform(trim)
  @IsString()
  @Length(1, 500, { message: "Escribe el comentario (hasta 500 letras)." })
  feedback: string;
}

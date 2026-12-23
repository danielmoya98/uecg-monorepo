import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import {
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
}

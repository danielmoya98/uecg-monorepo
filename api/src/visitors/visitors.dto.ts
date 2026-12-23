import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import {
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
} from "class-validator";

const Trim = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === "string" ? value.trim().replace(/\s+/g, " ") : value,
  );
/** Un campo opcional vacío es lo mismo que no enviarlo. */
const TrimOptional = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === "string" ? value.trim() || undefined : value,
  );

export class CreateVisitorDto {
  @ApiProperty({ example: "Rosa Choque Mamani" })
  @Trim()
  @IsString()
  @Length(3, 100, { message: "El nombre debe tener entre 3 y 100 letras." })
  fullName: string;

  @ApiPropertyOptional({ example: "5678901-1A" })
  @IsOptional()
  @TrimOptional()
  @Matches(/^[0-9A-Za-z][0-9A-Za-z .-]{3,19}$/, {
    message: "El C.I. no es válido.",
  })
  ci?: string;

  @ApiProperty({ example: "Dirección" })
  @Trim()
  @IsString()
  @Length(2, 100, {
    message: "Escribe a quién visita (entre 2 y 100 letras).",
  })
  visiting: string;

  @ApiPropertyOptional({ example: "Entrega de documentos" })
  @IsOptional()
  @TrimOptional()
  @IsString()
  @MaxLength(200, { message: "El motivo no puede pasar de 200 letras." })
  reason?: string;
}

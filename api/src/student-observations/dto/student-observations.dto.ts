import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import { IsIn, IsOptional, IsString, IsUUID, Length } from "class-validator";

export const OBSERVATION_KINDS = [
  "ACADEMIC",
  "ATTITUDE",
  "SUPPORT",
  "FAMILY",
] as const;
export type ObservationKind = (typeof OBSERVATION_KINDS)[number];

export class UpdateObservationDto {
  @ApiProperty({ enum: OBSERVATION_KINDS })
  @IsIn(OBSERVATION_KINDS, { message: "Elige el tipo de observación." })
  kind: ObservationKind;

  @ApiProperty({
    example: "Entregó dos de las cinco tareas; se le dio una semana más.",
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === "string" ? value.trim() : value,
  )
  @IsString()
  @Length(5, 500, { message: "Escribe lo que observaste (5 a 500 letras)." })
  text: string;
}

export class CreateObservationDto extends UpdateObservationDto {
  /** Solo el asesor puede dejarla vacía. */
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  subjectId?: string;
}

import { ApiProperty } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import { IsInt, IsString, Length, Max, Min } from "class-validator";
import type { AlertRules } from "../alert-rules";

/** Un 0 apaga la regla. */
export class AlertRulesDto implements AlertRules {
  @ApiProperty({ example: 2 })
  @IsInt()
  @Min(0)
  @Max(15)
  failingSubjects: number;

  @ApiProperty({ example: 10 })
  @IsInt()
  @Min(0)
  @Max(50)
  gradeDrop: number;

  @ApiProperty({ example: 3 })
  @IsInt()
  @Min(0)
  @Max(20)
  absences: number;

  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(0)
  @Max(10)
  seriousFaults: number;
}

export class CreateFollowUpDto {
  @ApiProperty({
    example: "Se conversó con la madre; traerá el certificado el lunes.",
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === "string" ? value.trim() : value,
  )
  @IsString()
  @Length(5, 500, { message: "Escribe qué se hizo (de 5 a 500 letras)." })
  note: string;
}

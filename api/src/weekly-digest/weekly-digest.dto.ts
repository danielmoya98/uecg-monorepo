import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsBoolean, IsIn, IsOptional, Matches } from "class-validator";

export class UpdateWeeklyDigestDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @ApiPropertyOptional({ description: "5 viernes, 6 sábado, 0 domingo" })
  @IsOptional()
  @IsIn([5, 6, 0], { message: "Elige viernes, sábado o domingo." })
  weekday?: number;

  @ApiPropertyOptional({ example: "18:00" })
  @IsOptional()
  @Matches(/^(1[4-9]|20):(00|30)$/, {
    message: "Elige una hora entre las 14:00 y las 20:30, cada media hora.",
  })
  time?: string;
}

export class MyWeeklyDigestDto {
  @ApiProperty()
  @IsBoolean()
  enabled: boolean;
}

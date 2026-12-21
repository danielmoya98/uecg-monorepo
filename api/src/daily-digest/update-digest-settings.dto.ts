import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsBoolean, IsOptional, Matches } from "class-validator";

export class UpdateDigestSettingsDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @ApiPropertyOptional({ example: "14:30" })
  @IsOptional()
  @Matches(/^(1[1-9]|20):(00|30)$/, {
    message: "Elige una hora entre las 11:00 y las 20:30, cada media hora.",
  })
  time?: string;
}

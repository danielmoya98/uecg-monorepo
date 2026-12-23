import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import { IsOptional, IsString, IsUUID, Length } from "class-validator";

export class UpdateWhatsappTemplateDto {
  @ApiProperty({
    example: "Buen día, {tutor}. Le escribimos por {estudiante}.",
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === "string" ? value.trim() : value,
  )
  @IsString()
  @Length(10, 700, { message: "El mensaje debe tener entre 10 y 700 letras." })
  body: string;
}

export class WhatsappDraftsQueryDto {
  @ApiPropertyOptional({ description: "Sin este dato, la próxima citación" })
  @IsOptional()
  @IsUUID()
  citationId?: string;

  @ApiPropertyOptional({ description: "Sin este dato, la próxima reunión" })
  @IsOptional()
  @IsUUID()
  meetingId?: string;
}

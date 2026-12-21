import { ApiProperty } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  IsArray,
  IsBoolean,
  IsOptional,
  IsUUID,
  ValidateNested,
} from "class-validator";

class TeacherReplacementDto {
  @IsUUID("4")
  teacherId: string;

  @IsUUID("4")
  replacementId: string;
}

export class CloneStructureDto {
  @ApiProperty({ description: "Gestión desde la que se copia" })
  @IsUUID("4", { message: "sourceYearId debe ser un UUID válido" })
  sourceYearId: string;

  @ApiProperty({ required: false, default: true })
  @IsOptional()
  @IsBoolean()
  cloneBaseRooms?: boolean;

  @ApiProperty({ required: false, default: false })
  @IsOptional()
  @IsBoolean()
  cloneAdvisors?: boolean;

  @ApiProperty({
    required: false,
    default: true,
    description: "Materias de cada curso con su docente",
  })
  @IsOptional()
  @IsBoolean()
  cloneAssignments?: boolean;

  @ApiProperty({
    required: false,
    default: true,
    description: "Horario semanal; necesita la carga horaria",
  })
  @IsOptional()
  @IsBoolean()
  cloneSchedule?: boolean;

  @ApiProperty({
    required: false,
    description: "Quién toma las materias de cada docente que ya no trabaja",
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TeacherReplacementDto)
  replacements?: TeacherReplacementDto[];
}

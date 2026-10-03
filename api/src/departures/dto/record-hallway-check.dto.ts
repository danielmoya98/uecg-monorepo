import { IsBoolean, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class RecordHallwayCheckDto {
  @IsNotEmpty({ message: 'El ID del estudiante es obligatorio.' })
  @IsUUID('4', { message: 'El ID del estudiante debe ser un UUID válido.' })
  studentId: string;

  @IsOptional()
  @IsBoolean()
  hasHallwayPass?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(300, { message: 'El motivo no puede exceder 300 caracteres.' })
  reason?: string;
}

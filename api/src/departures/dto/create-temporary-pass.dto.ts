import { IsNotEmpty, IsString, IsUUID, IsDateString, IsOptional, MaxLength } from 'class-validator';

export class CreateTemporaryPassDto {
  @IsNotEmpty({ message: 'El ID del estudiante es obligatorio.' })
  @IsUUID('4', { message: 'El ID del estudiante debe ser un UUID válido.' })
  studentId: string;

  @IsNotEmpty({ message: 'El nombre de la persona autorizada es obligatorio.' })
  @IsString()
  @MaxLength(120, { message: 'El nombre no puede exceder 120 caracteres.' })
  authorizedPersonName: string;

  @IsNotEmpty({ message: 'La cédula de identidad de la persona autorizada es obligatoria.' })
  @IsString()
  @MaxLength(30, { message: 'La cédula no puede exceder 30 caracteres.' })
  authorizedPersonCi: string;

  @IsNotEmpty({ message: 'El parentesco o relación es obligatorio.' })
  @IsString()
  @MaxLength(50, { message: 'El parentesco no puede exceder 50 caracteres.' })
  relationship: string; // Ej. ABUELA, TIO, TRANSPORTE_ESCOLAR, FAMILIAR

  @IsNotEmpty({ message: 'La fecha de validez es obligatoria.' })
  @IsDateString({}, { message: 'La fecha de validez debe ser una fecha ISO válida.' })
  validDate: string; // YYYY-MM-DD

  @IsNotEmpty({ message: 'La hora/fecha límite es obligatoria.' })
  @IsDateString({}, { message: 'La fecha/hora límite debe ser una fecha ISO válida.' })
  validUntil: string; // ISO string

  @IsOptional()
  @IsString()
  @MaxLength(300, { message: 'Las notas no pueden exceder 300 caracteres.' })
  notes?: string;
}

import { IsNotEmpty, IsString, IsUUID, IsEnum, IsOptional, MaxLength } from 'class-validator';

export type DepartureTypeEnum = 'TUTOR_PICKUP' | 'AUTONOMOUS' | 'TEMPORARY_PASS' | 'AUTHORIZED_EARLY_LEAVE';

export class RecordDepartureDto {
  @IsNotEmpty({ message: 'El ID del estudiante es obligatorio.' })
  @IsUUID('4', { message: 'El ID del estudiante debe ser un UUID válido.' })
  studentId: string;

  @IsNotEmpty({ message: 'El tipo de salida es obligatorio.' })
  @IsString()
  departureType: DepartureTypeEnum;

  @IsNotEmpty({ message: 'El nombre de la persona que retira es obligatorio.' })
  @IsString()
  @MaxLength(120, { message: 'El nombre no puede exceder 120 caracteres.' })
  pickedUpByName: string;

  @IsOptional()
  @IsString()
  @MaxLength(30, { message: 'La cédula no puede exceder 30 caracteres.' })
  pickedUpByCi?: string;

  @IsNotEmpty({ message: 'El parentesco es obligatorio.' })
  @IsString()
  @MaxLength(50, { message: 'El parentesco no puede exceder 50 caracteres.' })
  relationship: string;

  @IsOptional()
  @IsUUID('4', { message: 'El ID del pase temporal debe ser un UUID válido.' })
  temporaryPassId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300, { message: 'Las notas no pueden exceder 300 caracteres.' })
  notes?: string;
}

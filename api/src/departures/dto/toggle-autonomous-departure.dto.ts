import { IsBoolean, IsNotEmpty, IsUUID } from 'class-validator';

export class ToggleAutonomousDepartureDto {
  @IsNotEmpty({ message: 'El ID del estudiante es obligatorio.' })
  @IsUUID('4', { message: 'El ID del estudiante debe ser un UUID válido.' })
  studentId: string;

  @IsNotEmpty({ message: 'El estado de retiro autónomo es obligatorio.' })
  @IsBoolean()
  allowsAutonomousDeparture: boolean;
}

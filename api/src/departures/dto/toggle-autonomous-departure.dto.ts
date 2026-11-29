import { IsBoolean, IsNotEmpty } from 'class-validator';

/** El estudiante viene en la ruta (`/departures/students/:studentId/autonomous-departure`). */
export class ToggleAutonomousDepartureDto {
  @IsNotEmpty({ message: 'El estado de retiro autónomo es obligatorio.' })
  @IsBoolean({ message: 'El estado de retiro autónomo debe ser verdadero o falso.' })
  allowsAutonomousDeparture: boolean;
}

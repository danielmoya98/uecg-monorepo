import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

/** Verificación en vivo mientras se llena una ficha: CI y código RUDE ya registrados. */
export class EnrollmentLiveCheckDto {
  @IsOptional()
  @IsString()
  @MaxLength(20)
  ci?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  rudeCode?: string;

  /** Gestión en la que se inscribe: indica si el estudiante ya tiene inscripción en ella. */
  @IsOptional()
  @IsUUID()
  academicYearId?: string;

  /** Inscripción que se está editando: su propio estudiante no cuenta como repetido. */
  @IsOptional()
  @IsUUID()
  enrollmentId?: string;
}

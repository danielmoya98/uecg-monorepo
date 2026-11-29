import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class DashboardGlobalStatsDto {
  @ApiProperty({
    example: 500,
    description: 'Número total de estudiantes inscritos en la gestión activa',
  })
  students: number;

  @ApiProperty({
    example: 35,
    description:
      'Número total de docentes con cuenta activa en el establecimiento',
  })
  teachers: number;

  @ApiPropertyOptional({
    example: 30,
    description:
      'Número de docentes con carga horaria asignada en la gestión activa',
  })
  assignedTeachers?: number;

  @ApiPropertyOptional({
    example: 35,
    description:
      'Número total de docentes registrados con cuenta activa',
  })
  totalTeachers?: number;

  @ApiProperty({
    example: 20,
    description: 'Número total de cursos/aulas en la gestión activa',
  })
  classrooms: number;

  @ApiProperty({
    example: '2026-06-17',
    description: 'Fecha de la última actualización institucional (RUE Sync)',
  })
  lastSync: string;
}

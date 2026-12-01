import { ApiProperty } from '@nestjs/swagger';

export class DashboardTeacherStatsDto {
  @ApiProperty({
    example: '08:00',
    description: 'Hora de inicio de la siguiente clase del docente',
  })
  nextClassTime: string;

  @ApiProperty({
    example: 'Matemáticas',
    description: 'Nombre de la materia de la siguiente clase',
  })
  nextSubject: string;

  @ApiProperty({
    example: '3ro A',
    description: 'Grado y sección de la siguiente clase',
  })
  nextGroup: string;

  @ApiProperty({
    example: 40,
    description: 'Número total de alumnos únicos a cargo del docente',
  })
  studentsCount: number;

  @ApiProperty({
    example: 'Al día',
    description: 'Estado diario de control de asistencia',
  })
  attendanceStatus: string;

  @ApiProperty({
    example: '1er Trimestre',
    description: 'Nombre del trimestre activo actual en el sistema',
  })
  currentTrimester: string;

  @ApiProperty({
    enum: ['IN_SESSION', 'VACATION'],
    description: 'IN_SESSION: hay clases (gestión activa ya empezada). VACATION: sin agenda ni asistencia pendiente.',
  })
  mode: 'IN_SESSION' | 'VACATION';

  @ApiProperty({
    required: false,
    nullable: true,
    description: 'Gestión activa que aún no empezó (año y fecha de inicio).',
  })
  upcomingYear: { year: number; startDate: Date } | null;

  @ApiProperty({ description: 'En vacaciones: materias y cursos asignados en la gestión que viene.' })
  nextYearLoad: Array<{ subject: string; group: string; grade: string; section: string; level: string }>;

  @ApiProperty({
    required: false,
    nullable: true,
    description: 'En vacaciones: resultado de la última gestión cerrada (ver GET /dashboard/teacher/summary).',
  })
  yearSummary: unknown;
}

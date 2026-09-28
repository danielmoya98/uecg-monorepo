import { ApiProperty } from '@nestjs/swagger';

export class RoleDistributionItemDto {
  @ApiProperty({ example: 'DOCENTE' })
  role: string;

  @ApiProperty({ example: 12 })
  count: number;
}

export class AccountStatusDto {
  @ApiProperty({ example: 25 })
  active: number;

  @ApiProperty({ example: 2 })
  inactive: number;

  @ApiProperty({ example: 5 })
  pendingPasswordChange: number;
}

export class InstitutionSummaryDto {
  @ApiProperty({ example: 'uuid-inst' })
  id: string;

  @ApiProperty({ example: '80730145' })
  rueCode: string;

  @ApiProperty({ example: 'Colegio Ernesto Che Guevara' })
  name: string;

  @ApiProperty({ example: 'Lic. Julieta Polo', nullable: true })
  directorName?: string | null;

  @ApiProperty({ example: 'directora@uecg.edu.bo', nullable: true })
  directorEmail?: string | null;

  @ApiProperty({ example: 2026, nullable: true })
  activeYear?: number | null;

  @ApiProperty({ example: 'ACTIVE', nullable: true })
  activeYearStatus?: string | null;
}

export class ServicesHealthDto {
  @ApiProperty({ example: 'ONLINE' })
  database: string;

  @ApiProperty({ example: '2 ms' })
  dbLatency: string;

  @ApiProperty({ example: 'ONLINE' })
  redis: string;

  @ApiProperty({ example: '4h 12m' })
  apiUptime: string;

  @ApiProperty({ example: 'v20.18.0' })
  nodeVersion: string;

  @ApiProperty({ example: 'production' })
  environment: string;

  @ApiProperty({ example: '2026-09-27T22:00:00.000Z' })
  serverTime: string;
}

export class RecentAuditLogDto {
  @ApiProperty({ example: 'uuid-log' })
  id: string;

  @ApiProperty({ example: 'POST' })
  method: string;

  @ApiProperty({ example: '/api/v1/users' })
  route: string;

  @ApiProperty({ example: 201 })
  statusCode: number;

  @ApiProperty({ example: '192.168.1.10', nullable: true })
  ipAddress?: string | null;

  @ApiProperty({ example: 'Mozilla/5.0...', nullable: true })
  userAgent?: string | null;

  @ApiProperty({ example: '2026-09-27T22:00:00.000Z' })
  createdAt: Date;

  @ApiProperty({
    example: {
      fullName: 'Super Administrador',
      email: 'superadmin@uecg.edu.bo',
      role: 'SUPER_ADMIN',
    },
    nullable: true,
  })
  user?: {
    fullName: string;
    email: string;
    role?: string | null;
  } | null;
}

export class SystemAlertDto {
  @ApiProperty({ example: 'warning', enum: ['warning', 'info', 'critical'] })
  type: 'warning' | 'info' | 'critical';

  @ApiProperty({
    example: 'No existe una Gestión Escolar activa en el sistema.',
  })
  message: string;
}

export class DashboardRootStatsDto {
  @ApiProperty({
    example: 100,
    description: 'Número total de cuentas registradas',
  })
  accounts: number;

  @ApiProperty({ example: 5, description: 'Número total de roles activos' })
  roles: number;

  @ApiProperty({
    example: '45 MB',
    description: 'Tamaño usado en base de datos PostgreSQL',
  })
  dbSize: string;

  @ApiProperty({
    example: 'ONLINE',
    description: 'Estado general del servidor backend',
  })
  status: string;

  @ApiProperty({
    example: '3ms',
    description: 'Latencia de respuesta con la base de datos',
    required: false,
  })
  latency?: string;

  @ApiProperty({
    type: [RoleDistributionItemDto],
    description: 'Distribución de cuentas por rol',
  })
  roleDistribution: RoleDistributionItemDto[];

  @ApiProperty({
    type: AccountStatusDto,
    description: 'Estado de las cuentas del personal',
  })
  accountStatus: AccountStatusDto;

  @ApiProperty({
    type: InstitutionSummaryDto,
    nullable: true,
    description: 'Resumen institucional y gestión activa',
  })
  institutionSummary: InstitutionSummaryDto | null;

  @ApiProperty({
    type: ServicesHealthDto,
    description: 'Métricas de infraestructura y servicios',
  })
  servicesHealth: ServicesHealthDto;

  @ApiProperty({
    type: [RecentAuditLogDto],
    description: 'Últimas operaciones registradas en auditoría',
  })
  recentAuditLogs: RecentAuditLogDto[];

  @ApiProperty({
    type: [SystemAlertDto],
    description: 'Alertas y notificaciones operativas para el SuperAdmin',
  })
  systemAlerts: SystemAlertDto[];
}

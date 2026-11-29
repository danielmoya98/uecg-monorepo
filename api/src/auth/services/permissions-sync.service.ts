import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../prisma/prisma.service';
import { SystemPermissions } from '../constants/permissions.constant';
import {
  ROLE_DEFAULTS,
  ROLE_DEFAULTS_VERSION,
  RoleDefault,
  resolveDefaultPermissionIds,
} from '../constants/role-defaults.constant';

@Injectable()
export class PermissionsSyncService implements OnModuleInit {
  private readonly logger = new Logger(PermissionsSyncService.name);

  constructor(private prisma: PrismaService) {}

  async onModuleInit() {
    await this.sync();
  }

  async sync() {
    this.logger.log('🔄 Sincronizando catálogo ABAC de permisos con la DB...');

    // 1. CATÁLOGO GLOBAL DE PERMISOS (idempotente)
    const permissionStrings = Object.values(SystemPermissions);

    for (const p of permissionStrings) {
      const parts = p.split(':');
      const action = `${parts[0]}:${parts[1]}`;
      const subject = parts[2];

      await this.prisma.permission.upsert({
        where: { action_subject: { action, subject } },
        update: {},
        create: {
          action,
          subject,
          description: `Permitir ${action} sobre ${subject}`,
        },
      });
    }
    this.logger.log('✅ Catálogo de permisos ABAC actualizado.');

    // 2. ROLES FUNDACIONALES Y PLANTILLAS (no destructivo)
    await this.syncRoles();

    // 3. SUPER_ADMIN maestro
    await this.ensureSuperAdminUser();
  }

  /** IDs de permisos de la DB que corresponden a los permisos por defecto del rol. */
  private async defaultPermissionIds(def: RoleDefault): Promise<string[]> {
    const all = await this.prisma.permission.findMany();
    return resolveDefaultPermissionIds(def, all);
  }

  /** Agrega (sin quitar nada) los permisos indicados que el rol aún no tenga. */
  private async addMissingPermissions(roleId: string, permissionIds: string[]) {
    const current = await this.prisma.rolePermission.findMany({
      where: { roleId },
      select: { permissionId: true },
    });
    const have = new Set(current.map((c) => c.permissionId));
    const missing = permissionIds.filter((id) => !have.has(id));
    if (missing.length > 0) {
      await this.prisma.rolePermission.createMany({
        data: missing.map((permissionId) => ({ roleId, permissionId })),
      });
    }
    return missing.length;
  }

  /**
   * Política de sincronización:
   * - Rol inexistente → se crea con sus permisos por defecto.
   * - Rol existente   → NO se tocan sus permisos ajustados desde RBAC. Solo se
   *   AGREGAN los permisos por defecto nuevos cuando sube ROLE_DEFAULTS_VERSION.
   * - SUPER_ADMIN     → siempre conserva todo el catálogo.
   * - Para volver a los valores de fábrica: resetRoleToDefaults().
   */
  private async syncRoles() {
    this.logger.log('🛡️ Sincronizando roles fundacionales y plantillas...');

    for (const def of ROLE_DEFAULTS) {
      const permissionIds = await this.defaultPermissionIds(def);
      const existing = await this.prisma.role.findUnique({
        where: { name: def.name },
        include: { _count: { select: { users: true } } },
      });

      if (!existing) {
        const created = await this.prisma.role.create({
          data: {
            name: def.name,
            description: def.description,
            isSystem: def.isSystem,
            isTemplate: def.isTemplate,
            seedVersion: ROLE_DEFAULTS_VERSION,
          },
        });
        await this.prisma.rolePermission.createMany({
          data: permissionIds.map((permissionId) => ({
            roleId: created.id,
            permissionId,
          })),
        });
        continue;
      }

      if (def.name === 'SUPER_ADMIN') {
        await this.addMissingPermissions(existing.id, permissionIds);
      }

      if (existing.seedVersion < ROLE_DEFAULTS_VERSION) {
        const added = await this.addMissingPermissions(existing.id, permissionIds);
        // Una plantilla que ya tiene usuarios sigue siendo un rol activo.
        const isTemplate = def.isTemplate && existing._count.users === 0;
        await this.prisma.role.update({
          where: { id: existing.id },
          data: {
            description: def.description,
            isSystem: def.isSystem,
            isTemplate,
            seedVersion: ROLE_DEFAULTS_VERSION,
          },
        });
        if (added > 0) {
          this.logger.log(`➕ ${def.name}: ${added} permiso(s) por defecto agregados.`);
        }
      }
    }

    this.logger.log('👑 Roles fundacionales y plantillas sincronizados (sin sobrescribir ajustes).');
  }

  private async ensureSuperAdminUser() {
    const superAdminRole = await this.prisma.role.findUnique({
      where: { name: 'SUPER_ADMIN' },
    });
    if (!superAdminRole) return;

    const existingSuperAdmin = await this.prisma.user.findFirst({
      where: { role: { name: 'SUPER_ADMIN' } },
    });
    if (existingSuperAdmin) return;

    const email = process.env.SUPERADMIN_EMAIL || 'superadmin@uecg.edu.bo';
    const envPassword = process.env.SUPERADMIN_PASSWORD;
    const isProduction = process.env.NODE_ENV === 'production';

    // En producción no se crea un administrador con contraseña por defecto.
    if (!envPassword && isProduction) {
      this.logger.error(
        '🚫 No existe SUPER_ADMIN y falta SUPERADMIN_PASSWORD: define la variable para crearlo en producción.',
      );
      return;
    }

    const rawPassword = envPassword || 'admin123';
    const hashedPassword = await bcrypt.hash(rawPassword, 10);
    await this.prisma.user.create({
      data: {
        email,
        fullName: 'ADMINISTRADOR SIE DISTRITAL',
        password: hashedPassword,
        roleId: superAdminRole.id,
        status: 'ACTIVE',
        // Con la contraseña por defecto (solo desarrollo) se obliga a cambiarla.
        requiresPasswordChange: !envPassword,
      },
    });
    this.logger.log(`👑 Usuario SUPER_ADMIN SIE asegurado con éxito: ${email}`);
  }
}

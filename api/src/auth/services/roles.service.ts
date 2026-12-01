import { rolePermissionsCacheKey } from '../strategies/jwt.strategy';
import {
  Injectable,
  Inject,
  NotFoundException,
  ConflictException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import { PrismaService } from '../../prisma/prisma.service';
import {
  ROLE_DEFAULTS_BY_NAME,
  ROLE_DEFAULTS_VERSION,
  resolveDefaultPermissionIds,
} from '../constants/role-defaults.constant';
import type { CreateRoleDto } from '../dto/create-role.dto';

@Injectable()
export class RolesService {
  private readonly logger = new Logger(RolesService.name);
  private readonly CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutos

  constructor(
    private prisma: PrismaService,
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
  ) {}

  async findAll() {
    const cacheKey = 'roles:catalog:all';
    try {
      const cached = await this.cacheManager.get(cacheKey);
      if (cached) {
        return cached;
      }
    } catch (err) {
      this.logger.warn(`Error al leer caché de roles: ${err}`);
    }

    const roles = await this.prisma.role.findMany({
      include: {
        _count: { select: { users: true } },
        permissions: { include: { permission: true } },
      },
      orderBy: { createdAt: 'asc' },
    });

    try {
      await this.cacheManager.set(cacheKey, roles, this.CACHE_TTL_MS);
    } catch (err) {
      this.logger.warn(`Error al guardar en caché de roles: ${err}`);
    }

    return roles;
  }

  async getRolePermissionsCached(roleId: string): Promise<string[]> {
    const cacheKey = `role:permissions:${roleId}`;
    try {
      const cached = await this.cacheManager.get<string[]>(cacheKey);
      if (cached) {
        return cached;
      }
    } catch (err) {
      this.logger.warn(`Error al consultar caché de permisos del rol ${roleId}: ${err}`);
    }

    const role = await this.prisma.role.findUnique({
      where: { id: roleId },
      include: {
        permissions: {
          include: { permission: true },
        },
      },
    });

    if (!role) {
      return [];
    }

    const permissions = role.permissions.map(
      (rp) => `${rp.permission.action}:${rp.permission.subject}`,
    );

    try {
      await this.cacheManager.set(cacheKey, permissions, this.CACHE_TTL_MS);
    } catch (err) {
      this.logger.warn(`Error al guardar en caché permisos del rol ${roleId}: ${err}`);
    }

    return permissions;
  }

  async getPermissionsCatalog() {
    const cacheKey = 'permissions:catalog:all';
    try {
      const cached = await this.cacheManager.get(cacheKey);
      if (cached) {
        return cached;
      }
    } catch (err) {
      this.logger.warn(`Error al leer catálogo de permisos en caché: ${err}`);
    }

    const permissions = await this.prisma.permission.findMany({
      orderBy: [{ subject: 'asc' }, { action: 'asc' }],
    });

    try {
      await this.cacheManager.set(cacheKey, permissions, this.CACHE_TTL_MS);
    } catch (err) {
      this.logger.warn(`Error al guardar catálogo de permisos en caché: ${err}`);
    }

    return permissions;
  }

  /**
   * Los permisos deben existir, y el acceso absoluto (manage:all sobre all) es
   * exclusivo de SUPER_ADMIN: dárselo a otro rol lo convertiría en root.
   */
  private async assertAssignable(permissionIds: string[]) {
    const ids = [...new Set(permissionIds)];
    if (ids.length === 0) return;
    const found = await this.prisma.permission.findMany({
      where: { id: { in: ids } },
      select: { action: true, subject: true },
    });
    if (found.length !== ids.length) {
      throw new BadRequestException('Alguno de los permisos indicados no existe.');
    }
    if (found.some((p) => p.action === 'manage:all' && p.subject === 'all')) {
      throw new BadRequestException('El acceso absoluto del sistema es exclusivo de SUPER_ADMIN.');
    }
  }

  async updateRolePermissions(roleId: string, permissionIds: string[]) {
    const role = await this.prisma.role.findUnique({ where: { id: roleId } });
    if (!role) throw new NotFoundException('Rol no encontrado');

    // El rol raíz siempre conserva todo el catálogo: editarlo podría dejar el sistema sin administrador.
    if (role.name === 'SUPER_ADMIN') {
      throw new BadRequestException(
        'Los permisos de SUPER_ADMIN no se pueden modificar.',
      );
    }

    await this.assertAssignable(permissionIds);

    const result = await this.prisma.$transaction(async (tx) => {
      await tx.rolePermission.deleteMany({ where: { roleId } });

      const newPermissions = permissionIds.map((pId) => ({
        roleId,
        permissionId: pId,
      }));

      await tx.rolePermission.createMany({ data: newPermissions });

      return { message: 'Permisos del rol actualizados correctamente' };
    });

    // Invalidar cachés
    await this.invalidateRoleCaches(roleId);

    return result;
  }

  /**
   * Crea un rol personalizado (futuros cargos de la institución). Puede partir
   * de los permisos de una plantilla (`templateName`) y/o de una lista propia.
   * La sincronización de arranque nunca modifica estos roles.
   */
  async createRole(data: CreateRoleDto) {
    const name = data.name.trim().toUpperCase().replace(/\s+/g, '_');
    if (!/^[A-Z][A-Z0-9_]{2,49}$/.test(name)) {
      throw new BadRequestException(
        'El nombre del rol debe tener entre 3 y 50 caracteres: letras, números y guion bajo.',
      );
    }

    const existing = await this.prisma.role.findUnique({ where: { name } });
    if (existing) {
      throw new ConflictException(`Ya existe un rol llamado ${name}.`);
    }

    let permissionIds = [...(data.permissionIds ?? [])];

    if (data.templateName) {
      const template = ROLE_DEFAULTS_BY_NAME.get(data.templateName.toUpperCase());
      if (!template || !template.isTemplate) {
        throw new BadRequestException('La plantilla indicada no existe.');
      }
      const all = await this.prisma.permission.findMany();
      permissionIds = [
        ...new Set([...resolveDefaultPermissionIds(template, all), ...permissionIds]),
      ];
    }

    await this.assertAssignable(permissionIds);

    const role = await this.prisma.role.create({
      data: {
        name,
        description: data.description?.trim() || null,
        isSystem: false,
        isTemplate: false,
        seedVersion: ROLE_DEFAULTS_VERSION,
        permissions: {
          create: permissionIds.map((permissionId) => ({ permissionId })),
        },
      },
    });

    await this.invalidateRoleCaches(role.id);
    return role;
  }

  /** Restablece los permisos de un rol fundacional o plantilla a sus valores de fábrica. */
  async resetRoleToDefaults(id: string) {
    const role = await this.prisma.role.findUnique({ where: { id } });
    if (!role) throw new NotFoundException('Rol no encontrado');

    const def = ROLE_DEFAULTS_BY_NAME.get(role.name);
    if (!def) {
      throw new BadRequestException(
        'Este rol es personalizado y no tiene valores de fábrica.',
      );
    }

    const all = await this.prisma.permission.findMany();
    const permissionIds = resolveDefaultPermissionIds(def, all);

    await this.prisma.$transaction([
      this.prisma.rolePermission.deleteMany({ where: { roleId: id } }),
      this.prisma.rolePermission.createMany({
        data: permissionIds.map((permissionId) => ({ roleId: id, permissionId })),
      }),
      this.prisma.role.update({
        where: { id },
        data: { seedVersion: ROLE_DEFAULTS_VERSION },
      }),
    ]);

    await this.invalidateRoleCaches(id);
    return { message: 'Permisos restablecidos a los valores de fábrica' };
  }

  /** Activa una plantilla (ej. SECRETARIA) para poder asignarla a usuarios. */
  async activateTemplate(id: string) {
    const role = await this.prisma.role.findUnique({ where: { id } });
    if (!role) throw new NotFoundException('Rol no encontrado');
    if (!role.isTemplate) {
      throw new BadRequestException('Este rol ya está activo.');
    }
    await this.prisma.role.update({ where: { id }, data: { isTemplate: false } });
    await this.invalidateRoleCaches(id);
    return { message: 'Plantilla activada' };
  }

  async deleteRole(id: string) {
    const role = await this.prisma.role.findUnique({
      where: { id },
      include: { _count: { select: { users: true } } },
    });

    if (!role) throw new NotFoundException('Rol no encontrado');

    const protectedRoles = [
      'SUPER_ADMIN',
      'DIRECTOR',
      'SECRETARIA',
      'REGENTE',
      'DOCENTE',
      'ESTUDIANTE',
      'PADRE',
      'PORTERO',
      'ADMINISTRATIVO',
    ];
    if (role.isSystem || protectedRoles.includes(role.name.toUpperCase())) {
      throw new BadRequestException(
        'No puedes eliminar un rol fundacional del sistema',
      );
    }

    if (role._count.users > 0) {
      throw new BadRequestException(
        `Este rol tiene ${role._count.users} usuarios asignados. Reasígnalos antes de eliminarlo.`,
      );
    }

    await this.prisma.role.delete({ where: { id } });

    await this.invalidateRoleCaches(id);

    return { message: 'Política de acceso eliminada del sistema' };
  }

  private async invalidateRoleCaches(roleId?: string) {
    try {
      await this.cacheManager.del('roles:catalog:all');
      await this.cacheManager.del('permissions:catalog:all');
      if (roleId) {
        await this.cacheManager.del(`role:permissions:${roleId}`);
      }
      // Permisos vigentes que usa cada petición (JwtStrategy): el cambio rige ya.
      const roles = await this.prisma.role.findMany({ select: { name: true } });
      await Promise.all(roles.map((r) => this.cacheManager.del(rolePermissionsCacheKey(r.name))));
    } catch (err) {
      this.logger.warn(`Error al invalidar caché de roles: ${err}`);
    }
  }

  async seedMasterPermissions() {
    await this.prisma.permission.deleteMany({});

    const permissionsData = [
      {
        action: 'manage:all',
        subject: 'all',
        description: 'Acceso absoluto al sistema (ROOT)',
      },
      {
        action: 'read:all',
        subject: 'Dashboard',
        description: 'Ver el panel de estadísticas globales',
      },
      {
        action: 'read:own',
        subject: 'Dashboard',
        description: 'Ver el panel operativo personal',
      },
      {
        action: 'read:all',
        subject: 'Student',
        description: 'Ver directorio completo de estudiantes',
      },
      {
        action: 'read:own',
        subject: 'Student',
        description: 'Ver únicamente a sus estudiantes asignados',
      },
      {
        action: 'update:all',
        subject: 'Student',
        description: 'Modificar/Aprobar datos (RUDE) de cualquier estudiante',
      },
      {
        action: 'read:all',
        subject: 'Enrollment',
        description: 'Ver el historial de inscripciones global',
      },
      {
        action: 'read:own',
        subject: 'Enrollment',
        description: 'Ver únicamente las inscripciones de sus cursos asignados',
      },
      {
        action: 'write:any',
        subject: 'Enrollment',
        description: 'Inscribir, editar y dar de baja estudiantes',
      },
      {
        action: 'read:all',
        subject: 'Attendance',
        description: 'Ver control de asistencia de todo el colegio',
      },
      {
        action: 'create:own',
        subject: 'Attendance',
        description: 'Tomar asistencia de sus clases asignadas',
      },
      {
        action: 'read:all',
        subject: 'Grade',
        description: 'Ver sábanas de notas de cualquier curso',
      },
      {
        action: 'update:own',
        subject: 'Grade',
        description: 'Calificar únicamente sus materias asignadas',
      },
      {
        action: 'manage:all',
        subject: 'Timetable',
        description: 'Armar y editar horarios escolares generales',
      },
      {
        action: 'read:own',
        subject: 'Timetable',
        description: 'Ver únicamente su propio horario',
      },
      {
        action: 'create:any',
        subject: 'Identity',
        description: 'Generar y revocar Carnets Digitales QR',
      },
      {
        action: 'manage:all',
        subject: 'Classroom',
        description: 'Crear y configurar Cursos y Paralelos',
      },
      {
        action: 'manage:all',
        subject: 'Subject',
        description: 'Gestionar catálogo de Materias',
      },
      {
        action: 'manage:all',
        subject: 'TeacherAssignment',
        description: 'Asignar carga horaria a los docentes',
      },
      {
        action: 'manage:all',
        subject: 'PhysicalSpace',
        description: 'Gestionar aulas, laboratorios y canchas',
      },
      {
        action: 'manage:all',
        subject: 'User',
        description: 'Gestionar cuentas de personal',
      },
      {
        action: 'manage:all',
        subject: 'Role',
        description: 'Crear nuevos roles y asignar permisos',
      },
      {
        action: 'manage:all',
        subject: 'Institution',
        description: 'Configurar RUE, logo y datos del colegio',
      },
      {
        action: 'read:all',
        subject: 'Audit',
        description: 'Ver logs y trazabilidad de los usuarios',
      },
      {
        action: 'manage:all',
        subject: 'AcademicYear',
        description: 'Gestionar años académicos y trimestres',
      },
    ];

    await this.prisma.permission.createMany({ data: permissionsData });
    const allPermissions = await this.prisma.permission.findMany();

    const superAdmin = await this.prisma.role.findUnique({
      where: { name: 'SUPER_ADMIN' },
    });
    const director = await this.prisma.role.findUnique({
      where: { name: 'DIRECTOR' },
    });
    const docente = await this.prisma.role.findUnique({
      where: { name: 'DOCENTE' },
    });

    if (superAdmin) {
      const rootPerm = allPermissions.find(
        (p) => p.action === 'manage:all' && p.subject === 'all',
      );
      if (rootPerm)
        await this.prisma.rolePermission.create({
          data: { roleId: superAdmin.id, permissionId: rootPerm.id },
        });
    }

    if (director) {
      const directorSubjectsToExclude = [
        'all',
        'User',
        'Role',
        'Institution',
        'Audit',
      ];
      const directorPerms = allPermissions.filter(
        (p) =>
          !directorSubjectsToExclude.includes(p.subject) &&
          !p.action.includes('own'),
      );
      await this.prisma.rolePermission.createMany({
        data: directorPerms.map((perm) => ({
          roleId: director.id,
          permissionId: perm.id,
        })),
        skipDuplicates: true,
      });
    }

    if (docente) {
      const docentePerms = allPermissions.filter(
        (p) =>
          p.action.includes('own') ||
          (p.action === 'read:own' && p.subject === 'Dashboard'),
      );
      await this.prisma.rolePermission.createMany({
        data: docentePerms.map((perm) => ({
          roleId: docente.id,
          permissionId: perm.id,
        })),
        skipDuplicates: true,
      });
    }

    await this.invalidateRoleCaches();

    return { message: 'Estándar Oficial ABAC implementado exitosamente.' };
  }
}

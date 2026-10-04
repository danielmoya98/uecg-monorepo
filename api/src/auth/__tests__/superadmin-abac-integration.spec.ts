import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionsGuard } from '../guards/permissions.guard';
import { SystemPermissions } from '../constants/permissions.constant';
import { RolesService } from '../services/roles.service';
import { PrismaService } from '../../prisma/prisma.service';
import { BadRequestException, NotFoundException } from '@nestjs/common';

describe('SUPER_ADMIN ABAC & Role Shield Integration', () => {
  describe('PermissionsGuard (Universal Bypass & Strict Restriction)', () => {
    let guard: PermissionsGuard;
    let reflector: Reflector;

    beforeEach(() => {
      reflector = new Reflector();
      guard = new PermissionsGuard(reflector);
    });

    const createMockExecutionContext = (userPayload: any, handlerPermissions?: string[]): ExecutionContext => {
      const mockHandler = () => {};
      const mockClass = class {};

      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(handlerPermissions);

      return {
        switchToHttp: () => ({
          getRequest: () => ({
            user: userPayload,
          }),
        }),
        getHandler: () => mockHandler,
        getClass: () => mockClass,
      } as unknown as ExecutionContext;
    };

    it('debe permitir acceso total a SUPER_ADMIN mediante el comodín "manage:all:all" en cualquier endpoint', () => {
      const superAdminUser = {
        userId: 'root-id-001',
        email: 'superadmin@uecg.edu.bo',
        role: 'SUPER_ADMIN',
        permissions: [SystemPermissions.MANAGE_ALL],
      };

      // Probamos contra múltiples endpoints de alta criticidad
      const criticalPermissions = [
        SystemPermissions.MANAGE_ALL_ROLE,
        SystemPermissions.MANAGE_ALL_USER,
        SystemPermissions.MANAGE_ALL_INSTITUTION,
        SystemPermissions.READ_ALL_AUDIT,
        SystemPermissions.MANAGE_ALL_ACADEMIC_YEAR,
        SystemPermissions.WRITE_ANY_ENROLLMENT,
      ];

      for (const requiredPerm of criticalPermissions) {
        const context = createMockExecutionContext(superAdminUser, [requiredPerm]);
        expect(guard.canActivate(context)).toBe(true);
      }
    });

    it('debe denegar acceso (403 Forbidden) si un usuario no tiene el permiso requerido ni "manage:all:all"', () => {
      const docenteUser = {
        userId: 'docente-id-002',
        email: 'profe@uecg.edu.bo',
        role: 'DOCENTE',
        permissions: [
          SystemPermissions.READ_OWN_DASHBOARD,
          SystemPermissions.UPDATE_OWN_GRADE,
        ],
      };

      const context = createMockExecutionContext(docenteUser, [SystemPermissions.MANAGE_ALL_ROLE]);

      expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
    });

    it('debe denegar acceso si la sesión no posee arreglo de permisos', () => {
      const invalidUser = {
        userId: 'bad-session',
        email: 'bad@uecg.edu.bo',
      };

      const context = createMockExecutionContext(invalidUser, [SystemPermissions.READ_ALL_DASHBOARD]);

      expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
    });

    it('debe permitir acceso público si el endpoint no requiere permisos', () => {
      const context = createMockExecutionContext(null, undefined);
      expect(guard.canActivate(context)).toBe(true);
    });
  });

  describe('SUPER_ADMIN Role Shielding in RolesService', () => {
    let rolesService: RolesService;
    let mockPrisma: any;
    let mockCacheManager: any;

    beforeEach(() => {
      mockPrisma = {
        role: {
          findUnique: jest.fn(),
          delete: jest.fn(),
        },
      };

      mockCacheManager = {
        del: jest.fn(),
      };

      rolesService = new RolesService(mockPrisma as unknown as PrismaService, mockCacheManager);
    });

    it('debe lanzar BadRequestException al intentar eliminar el rol fundacional SUPER_ADMIN', async () => {
      mockPrisma.role.findUnique.mockResolvedValue({
        id: 'super-admin-role-id',
        name: 'SUPER_ADMIN',
        _count: { users: 1 },
      });

      await expect(rolesService.deleteRole('super-admin-role-id')).rejects.toThrow(
        new BadRequestException('No puedes eliminar un rol fundacional del sistema'),
      );
    });

    it('debe lanzar NotFoundException si el rol no existe', async () => {
      mockPrisma.role.findUnique.mockResolvedValue(null);

      await expect(rolesService.deleteRole('non-existent')).rejects.toThrow(NotFoundException);
    });
  });
});

import { ExecutionContext, ForbiddenException, BadRequestException, NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionsGuard } from '../guards/permissions.guard';
import { SystemPermissions } from '../constants/permissions.constant';
import { RolesService } from '../services/roles.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('DIRECTOR ABAC & Permissions Boundary Integration', () => {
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

  const directorUser = {
    userId: 'director-uuid-001',
    email: 'director@uecg.edu.bo',
    role: 'DIRECTOR',
    permissions: [
      SystemPermissions.MANAGE_ALL_ACADEMIC_YEAR,
      SystemPermissions.READ_ALL_DASHBOARD,
      SystemPermissions.READ_ALL_STUDENT,
      SystemPermissions.UPDATE_ALL_STUDENT,
      SystemPermissions.READ_ALL_ENROLLMENT,
      SystemPermissions.WRITE_ANY_ENROLLMENT,
      SystemPermissions.READ_ALL_ATTENDANCE,
      SystemPermissions.MANAGE_ALL_ATTENDANCE,
      SystemPermissions.READ_ALL_GRADE,
      SystemPermissions.MANAGE_ALL_TIMETABLE,
      SystemPermissions.CREATE_ANY_IDENTITY,
      SystemPermissions.MANAGE_ALL_CLASSROOM,
      SystemPermissions.MANAGE_ALL_SUBJECT,
      SystemPermissions.MANAGE_ALL_TEACHER_ASSIGNMENT,
      SystemPermissions.MANAGE_ALL_PHYSICAL_SPACE,
      SystemPermissions.MANAGE_ALL_USER,
      SystemPermissions.MANAGE_ALL_INSTITUTION,
      SystemPermissions.READ_ALL_AUDIT,
      SystemPermissions.MANAGE_ALL_DISCIPLINE,
      SystemPermissions.MANAGE_ALL_ANNUAL_CLOSURE,
    ],
  };

  describe('Permisos Autorizados del Director (19 Módulos Operativos)', () => {
    it('debe permitir acceso al Dashboard Global Institucional (read:all:Dashboard)', () => {
      const context = createMockExecutionContext(directorUser, [SystemPermissions.READ_ALL_DASHBOARD]);
      expect(guard.canActivate(context)).toBe(true);
    });

    it('debe autorizar gestión de cursos, materias, carga docente y horarios', () => {
      const academicPermissions = [
        SystemPermissions.MANAGE_ALL_CLASSROOM,
        SystemPermissions.MANAGE_ALL_SUBJECT,
        SystemPermissions.MANAGE_ALL_TEACHER_ASSIGNMENT,
        SystemPermissions.MANAGE_ALL_TIMETABLE,
        SystemPermissions.MANAGE_ALL_PHYSICAL_SPACE,
        SystemPermissions.MANAGE_ALL_ACADEMIC_YEAR,
      ];

      for (const perm of academicPermissions) {
        const context = createMockExecutionContext(directorUser, [perm]);
        expect(guard.canActivate(context)).toBe(true);
      }
    });

    it('debe autorizar gestión completa de secretaría (estudiantes, matrícula, asistencia y carnets)', () => {
      const secretariatPermissions = [
        SystemPermissions.READ_ALL_STUDENT,
        SystemPermissions.UPDATE_ALL_STUDENT,
        SystemPermissions.READ_ALL_ENROLLMENT,
        SystemPermissions.WRITE_ANY_ENROLLMENT,
        SystemPermissions.READ_ALL_ATTENDANCE,
        SystemPermissions.MANAGE_ALL_ATTENDANCE,
        SystemPermissions.CREATE_ANY_IDENTITY,
      ];

      for (const perm of secretariatPermissions) {
        const context = createMockExecutionContext(directorUser, [perm]);
        expect(guard.canActivate(context)).toBe(true);
      }
    });

    it('debe autorizar gestión de personal escolar y auditoría institucional', () => {
      const adminPermissions = [
        SystemPermissions.MANAGE_ALL_USER,
        SystemPermissions.MANAGE_ALL_INSTITUTION,
        SystemPermissions.READ_ALL_AUDIT,
      ];

      for (const perm of adminPermissions) {
        const context = createMockExecutionContext(directorUser, [perm]);
        expect(guard.canActivate(context)).toBe(true);
      }
    });
  });

  describe('Fronteras Estrictas de Seguridad (Módulos Restringidos al Director)', () => {
    it('debe denegar acceso con 403 Forbidden si el Director intenta acceder a /dashboard/root (manage:all:all)', () => {
      const context = createMockExecutionContext(directorUser, [SystemPermissions.MANAGE_ALL]);
      expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
    });

    it('debe denegar acceso con 403 Forbidden si el Director intenta gestionar la matriz de roles (manage:all:Role)', () => {
      const context = createMockExecutionContext(directorUser, [SystemPermissions.MANAGE_ALL_ROLE]);
      expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
    });
  });

  describe('Blindaje del Rol DIRECTOR en Base de Datos', () => {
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

    it('debe lanzar BadRequestException al intentar eliminar el rol fundacional DIRECTOR', async () => {
      mockPrisma.role.findUnique.mockResolvedValue({
        id: 'director-role-id',
        name: 'DIRECTOR',
        _count: { users: 1 },
      });

      await expect(rolesService.deleteRole('director-role-id')).rejects.toThrow(
        new BadRequestException('No puedes eliminar un rol fundacional del sistema'),
      );
    });
  });
});

import { Test, TestingModule } from '@nestjs/testing';
import { UsersService } from './users.service';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/services/encryption.service';
import {
  ForbiddenException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import * as bcrypt from 'bcrypt';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InstitutionConfigService } from '../institutions/institution-config.service';

// Mock bcrypt for fast password validation tests
jest.mock('bcrypt', () => ({
  compare: jest.fn(),
  genSalt: jest.fn(),
  hash: jest.fn(),
}));

describe('UsersService - Pruebas Unitarias y de Jerarquía ABAC', () => {
  let service: UsersService;

  const mockPrisma = {
    studentGuardian: { count: jest.fn().mockResolvedValue(1) },
    student: { findFirst: jest.fn().mockResolvedValue(null) },
    user: {
      findUnique: jest.fn(),
      update: jest.fn(),
      create: jest.fn(),
    },
    userSession: {
      deleteMany: jest.fn(),
    },
    institution: { findFirst: jest.fn(), update: jest.fn() },
    academicYear: { updateMany: jest.fn() },
    teacherAssignment: { findMany: jest.fn(), updateMany: jest.fn() },
    scheduleSlot: { updateMany: jest.fn() },
    classroom: { findMany: jest.fn(), updateMany: jest.fn() },
    teacherSubstitution: { count: jest.fn(), updateMany: jest.fn() },
    role: {
      findUnique: jest.fn(),
    },
    $transaction: jest.fn((input) =>
      typeof input === 'function' ? input(mockPrisma) : Promise.all(input),
    ),
  };

  const mockEncryption = {
    encrypt: jest.fn((val) => `encrypted_${val}`),
    decrypt: jest.fn((val) => val?.replace('encrypted_', '')),
    generateBlindIndex: jest.fn((val) => `hash_${val}`),
    generateCiIndex: jest.fn((val) => `hash_${val}`),
  };

  const mockEventEmitter = {
    emit: jest.fn(),
  };

  const mockInstitutionConfig = { invalidate: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: EncryptionService, useValue: mockEncryption },
        { provide: EventEmitter2, useValue: mockEventEmitter },
        { provide: InstitutionConfigService, useValue: mockInstitutionConfig },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);

    jest.clearAllMocks();
  });

  describe('validateHierarchy (Jerarquía Administrativa ABAC)', () => {
    it('debe permitir que un SUPER_ADMIN gestione a cualquier usuario', async () => {
      const requestingUser: AuthenticatedUser = {
        userId: 'admin-id',
        email: 'super@uecg.edu.bo',
        role: 'SUPER_ADMIN',
        permissions: ['manage:all:all'],
      };

      const targetUser = {
        id: 'target-id',
        fullName: 'Director Target',
        role: { name: 'DIRECTOR' },
      };

      mockPrisma.user.findUnique.mockResolvedValue(targetUser);

      // Si no lanza excepción, el acceso es exitoso
      await expect(
        service.reactivate('target-id', requestingUser),
      ).resolves.not.toThrow();
    });

    it('debe permitir que un DIRECTOR gestione a un DOCENTE', async () => {
      const requestingUser: AuthenticatedUser = {
        userId: 'director-id',
        email: 'director@uecg.edu.bo',
        role: 'DIRECTOR',
        permissions: ['manage:own:User'],
      };

      const targetUser = {
        id: 'teacher-id',
        fullName: 'Docente Target',
        role: { name: 'DOCENTE' },
      };

      mockPrisma.user.findUnique.mockResolvedValue(targetUser);

      await expect(
        service.reactivate('teacher-id', requestingUser),
      ).resolves.not.toThrow();
    });

    it('debe PROHIBIR que un DIRECTOR gestione a un SUPER_ADMIN', async () => {
      const requestingUser: AuthenticatedUser = {
        userId: 'director-id',
        email: 'director@uecg.edu.bo',
        role: 'DIRECTOR',
        permissions: ['manage:own:User'],
      };

      const targetUser = {
        id: 'super-id',
        fullName: 'Super Admin Target',
        role: { name: 'SUPER_ADMIN' },
      };

      mockPrisma.user.findUnique.mockResolvedValue(targetUser);

      await expect(
        service.reactivate('super-id', requestingUser),
      ).rejects.toThrow(ForbiddenException);
    });

    it('debe PROHIBIR que un DIRECTOR gestione a otro DIRECTOR', async () => {
      const requestingUser: AuthenticatedUser = {
        userId: 'director-id',
        email: 'director@uecg.edu.bo',
        role: 'DIRECTOR',
        permissions: ['manage:own:User'],
      };

      const targetUser = {
        id: 'another-director-id',
        fullName: 'Otro Director Target',
        role: { name: 'DIRECTOR' },
      };

      mockPrisma.user.findUnique.mockResolvedValue(targetUser);

      await expect(
        service.reactivate('another-director-id', requestingUser),
      ).rejects.toThrow(ForbiddenException);
    });

    it('debe PROHIBIR que cualquier otro rol (ej. DOCENTE) realice acciones administrativas', async () => {
      const requestingUser: AuthenticatedUser = {
        userId: 'docente-id',
        email: 'docente@uecg.edu.bo',
        role: 'DOCENTE',
        permissions: ['read:own:Dashboard'],
      };

      const targetUser = {
        id: 'target-id',
        fullName: 'Target User',
        role: { name: 'DOCENTE' },
      };

      mockPrisma.user.findUnique.mockResolvedValue(targetUser);

      await expect(
        service.reactivate('target-id', requestingUser),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('Operaciones de Perfil (getProfile, updateProfile, changePassword)', () => {
    describe('getProfile', () => {
      it('debe desencriptar y retornar la información del perfil del usuario', async () => {
        const mockDbUser = {
          id: 'userId-1',
          fullName: 'Juan Perez',
          email: 'juan@uecg.edu.bo',
          status: 'ACTIVE',
          ci: 'encrypted_12345',
          phone: 'encrypted_77777',
          address: 'encrypted_Calle Principal',
          specialty: 'MATEMATICAS',
          role: { name: 'DOCENTE' },
        };

        mockPrisma.user.findUnique.mockResolvedValue(mockDbUser);

        const result = await service.getProfile('userId-1');

        expect(mockPrisma.user.findUnique).toHaveBeenCalledWith({
          where: { id: 'userId-1' },
          select: {
            id: true,
            fullName: true,
            email: true,
            status: true,
            ci: true,
            phone: true,
            address: true,
            specialty: true,
            role: { select: { name: true } },
            student: { select: { gender: true } },
            guardian: { select: { students: { select: { relationship: true }, take: 1 } } },
          },
        });
        expect(result.fullName).toBe('Juan Perez');
        expect(result.gender).toBeNull(); // docente: sin género (avatar por rol)
        expect(result.ci).toBe('12345'); // Desencriptado
        expect(result.role).toBe('DOCENTE');
        expect(mockEncryption.decrypt).toHaveBeenCalledTimes(3);
      });

      it('deduce el género del tutor por su parentesco', async () => {
        mockPrisma.user.findUnique.mockResolvedValue({
          id: 'u2', fullName: 'Ana', role: { name: 'PADRE' }, ci: null, phone: null, address: null,
          guardian: { students: [{ relationship: 'MADRE' }] },
        });
        const result = await service.getProfile('u2');
        expect(result.gender).toBe('FEMENINO');
        expect(result).not.toHaveProperty('guardian');
      });

      it('debe lanzar NotFoundException si el usuario no existe', async () => {
        mockPrisma.user.findUnique.mockResolvedValue(null);

        await expect(service.getProfile('non-existent')).rejects.toThrow(
          NotFoundException,
        );
      });
    });

    describe('updateProfile', () => {
      it('debe encriptar los datos sensibles y actualizar el perfil del usuario', async () => {
        // Nombre y C.I. llegan de más (cliente viejo): se ignoran.
        const updateDto = {
          fullName: 'Juan Perez Modificado',
          ci: '54321',
          phone: '66666',
          address: 'Nueva Calle',
        } as any;

        const mockUpdatedDbUser = {
          id: 'userId-1',
          fullName: 'Juan Perez Modificado',
          email: 'juan@uecg.edu.bo',
          ci: 'encrypted_54321',
          phone: 'encrypted_66666',
          address: 'encrypted_Nueva Calle',
          specialty: 'MATEMATICAS',
          role: { name: 'DOCENTE' },
        };

        mockPrisma.user.update.mockResolvedValue(mockUpdatedDbUser);

        const result = await service.updateProfile('userId-1', updateDto);

        expect(mockEncryption.encrypt).not.toHaveBeenCalledWith('54321');
        expect(mockEncryption.encrypt).toHaveBeenCalledWith('66666');
        expect(mockEncryption.encrypt).toHaveBeenCalledWith('Nueva Calle');
        expect(mockEncryption.generateCiIndex).not.toHaveBeenCalled();

        expect(mockPrisma.user.update).toHaveBeenCalledWith({
          where: { id: 'userId-1' },
          data: {
            phone: 'encrypted_66666',
            address: 'encrypted_Nueva Calle',
            specialty: undefined,
          },
          select: {
            id: true,
            fullName: true,
            email: true,
            ci: true,
            phone: true,
            address: true,
            specialty: true,
            role: { select: { name: true } },
          },
        });

        expect(result.message).toBe('Perfil actualizado');
        expect(result.user.fullName).toBe('Juan Perez Modificado');
        expect(result.user.ci).toBe('54321'); // Desencriptado
      });
    });

    describe('changePassword', () => {
      it('debe actualizar la contraseña si la contraseña actual es correcta', async () => {
        const mockDbUser = {
          id: 'userId-1',
          password: 'hashed_current_password',
        };

        mockPrisma.user.findUnique.mockResolvedValue(mockDbUser);
        (bcrypt.compare as jest.Mock).mockResolvedValue(true);
        (bcrypt.genSalt as jest.Mock).mockResolvedValue('salt');
        (bcrypt.hash as jest.Mock).mockResolvedValue('hashed_new_password');
        mockPrisma.userSession.deleteMany.mockResolvedValue({ count: 0 });

        const result = await service.changePassword('userId-1', {
          currentPassword: 'currentPassword123',
          newPassword: 'newPassword123',
        });

        expect(bcrypt.compare).toHaveBeenCalledWith(
          'currentPassword123',
          'hashed_current_password',
        );
        expect(bcrypt.hash).toHaveBeenCalledWith('newPassword123', 'salt');
        expect(mockPrisma.user.update).toHaveBeenCalledWith({
          where: { id: 'userId-1' },
          data: { password: 'hashed_new_password' },
        });
        expect(result.message).toBe('Contraseña actualizada correctamente');
      });

      it('cierra las demás sesiones y conserva la actual', async () => {
        mockPrisma.user.findUnique.mockResolvedValue({ id: 'userId-1', password: 'h' });
        (bcrypt.compare as jest.Mock).mockResolvedValue(true);
        (bcrypt.hash as jest.Mock).mockResolvedValue('hashed_new_password');
        mockPrisma.userSession.deleteMany.mockResolvedValue({ count: 2 });

        const result = await service.changePassword(
          'userId-1',
          { currentPassword: 'actual-123', newPassword: 'nueva-456' },
          'sesion-actual',
        );

        expect(mockPrisma.userSession.deleteMany).toHaveBeenCalledWith({
          where: { userId: 'userId-1', id: { not: 'sesion-actual' } },
        });
        expect(result.closedSessions).toBe(2);
      });

      it('rechaza una nueva contraseña igual a la actual', async () => {
        mockPrisma.user.findUnique.mockResolvedValue({ id: 'userId-1', password: 'h' });
        (bcrypt.compare as jest.Mock).mockResolvedValue(true);

        await expect(
          service.changePassword('userId-1', {
            currentPassword: 'misma-123',
            newPassword: 'misma-123',
          }),
        ).rejects.toThrow(BadRequestException);
        expect(mockPrisma.user.update).not.toHaveBeenCalled();
      });

      it('una contraseña actual incorrecta es un 400 (no un 401 que dispare la renovación de sesión)', async () => {
        const mockDbUser = {
          id: 'userId-1',
          password: 'hashed_current_password',
        };

        mockPrisma.user.findUnique.mockResolvedValue(mockDbUser);
        (bcrypt.compare as jest.Mock).mockResolvedValue(false);

        await expect(
          service.changePassword('userId-1', {
            currentPassword: 'wrongPassword',
            newPassword: 'newPassword123',
          }),
        ).rejects.toThrow(BadRequestException);

        expect(mockPrisma.user.update).not.toHaveBeenCalled();
      });
    });
  });

  describe('Operaciones Administrativas con Invalidación de Sesiones', () => {
    const adminUser: AuthenticatedUser = {
      userId: 'admin-id',
      email: 'admin@uecg.edu.bo',
      role: 'SUPER_ADMIN',
      permissions: ['manage:all:all'],
    };

    describe('remove', () => {
      it('debe desactivar el usuario e invalidar todas sus sesiones activas', async () => {
        const targetUser = {
          id: 'user-to-disable',
          fullName: 'Docente Inactivo',
          role: { name: 'DOCENTE' },
        };

        mockPrisma.user.findUnique.mockResolvedValue(targetUser);

        const result = await service.remove('user-to-disable', adminUser);

        expect(mockPrisma.user.findUnique).toHaveBeenCalledWith({
          where: { id: 'user-to-disable' },
          include: { role: true },
        });
        expect(mockPrisma.$transaction).toHaveBeenCalled();
        expect(mockPrisma.user.update).toHaveBeenCalledWith({
          where: { id: 'user-to-disable' },
          data: { status: 'INACTIVE' },
        });
        expect(mockPrisma.userSession.deleteMany).toHaveBeenCalledWith({
          where: { userId: 'user-to-disable' },
        });
        expect(mockEventEmitter.emit).toHaveBeenCalledWith(
          'user.deactivated',
          expect.objectContaining({
            action: 'DEACTIVATE_USER',
            performedById: 'admin-id',
            targetUserId: 'user-to-disable',
          }),
        );
        expect(result.message).toBe('Usuario desactivado exitosamente');
      });
    });

    describe('resetPassword', () => {
      it('debe generar una clave temporal segura con crypto, hashearla e invalidar sesiones', async () => {
        const targetUser = {
          id: 'user-reset-id',
          fullName: 'Profesor Carlos',
          role: { name: 'DOCENTE' },
        };

        mockPrisma.user.findUnique.mockResolvedValue(targetUser);
        (bcrypt.genSalt as jest.Mock).mockResolvedValue('random_salt');
        (bcrypt.hash as jest.Mock).mockResolvedValue('hashed_temp_password');

        const result = await service.resetPassword('user-reset-id', adminUser);

        expect(result.message).toBe('Credenciales restauradas');
        expect(result.fullName).toBe('Profesor Carlos');
        expect(result.newPassword).toBeDefined();
        expect(typeof result.newPassword).toBe('string');
        expect(result.newPassword.length).toBe(12); // crypto.randomBytes(6).toString('hex') = 12 hex chars

        expect(bcrypt.genSalt).toHaveBeenCalledWith(10);
        expect(bcrypt.hash).toHaveBeenCalledWith(result.newPassword, 'random_salt');
        expect(mockPrisma.$transaction).toHaveBeenCalled();
        expect(mockPrisma.user.update).toHaveBeenCalledWith({
          where: { id: 'user-reset-id' },
          data: {
            password: 'hashed_temp_password',
            requiresPasswordChange: true,
          },
        });
        expect(mockPrisma.userSession.deleteMany).toHaveBeenCalledWith({
          where: { userId: 'user-reset-id' },
        });
        expect(mockEventEmitter.emit).toHaveBeenCalledWith(
          'user.password_reset',
          expect.objectContaining({
            action: 'RESET_PASSWORD',
            performedById: 'admin-id',
            targetUserId: 'user-reset-id',
          }),
        );
      });
    });
  });
  describe('Guía de preparación por cuenta', () => {
    const YEAR = '49899caf-cc3f-496a-88cf-4e51443ad34e';

    it('lee el estado guardado e ignora valores desconocidos', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({ setupGuide: { [YEAR]: 'DISMISSED', otra: 'X', 'initial-setup': 'COMPLETED' } });
      await expect(service.getSetupGuide('u1')).resolves.toEqual({ [YEAR]: 'DISMISSED', 'initial-setup': 'COMPLETED' });
    });

    it('marca una gestión como omitida y la guarda en la cuenta', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({ setupGuide: {} });
      mockPrisma.user.update.mockResolvedValue({});
      await expect(service.setSetupGuide('u1', { key: YEAR, state: 'DISMISSED' })).resolves.toEqual({ [YEAR]: 'DISMISSED' });
      expect(mockPrisma.user.update).toHaveBeenCalledWith({ where: { id: 'u1' }, data: { setupGuide: { [YEAR]: 'DISMISSED' } } });
    });

    it('con state null vuelve a ofrecer la guía', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({ setupGuide: { [YEAR]: 'COMPLETED' } });
      mockPrisma.user.update.mockResolvedValue({});
      await expect(service.setSetupGuide('u1', { key: YEAR, state: null })).resolves.toEqual({});
    });

    it('la guía de bienvenida se conserva aunque se llegue al tope de gestiones', async () => {
      const years = Object.fromEntries(
        Array.from({ length: 25 }, (_, i) => [`00000000-0000-0000-0000-${String(i).padStart(12, '0')}`, 'COMPLETED']),
      );
      mockPrisma.user.findUnique.mockResolvedValue({ setupGuide: { 'welcome-tour': 'COMPLETED', ...years } });
      mockPrisma.user.update.mockResolvedValue({});
      const next = await service.setSetupGuide('u1', { key: YEAR, state: 'DISMISSED' });
      expect(Object.keys(next)).toHaveLength(20);
      expect(next['welcome-tour']).toBe('COMPLETED');
      expect(next[YEAR]).toBe('DISMISSED');
    });

    it('sin datos previos (null) devuelve un estado vacío', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({ setupGuide: null });
      await expect(service.getSetupGuide('u1')).resolves.toEqual({});
    });
  });
  describe('Cambio de personal', () => {
    const director = { userId: 'dir', role: 'DIRECTOR', permissions: ['manage:all:User'] } as unknown as AuthenticatedUser;
    const docente = { id: 't1', role: { name: 'DOCENTE' }, status: 'ACTIVE' };
    const nuevo = { status: 'ACTIVE', role: { name: 'DOCENTE' } };

    it('lista lo que el docente tiene a cargo en gestiones abiertas', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(docente);
      mockPrisma.teacherAssignment.findMany.mockResolvedValue([
        { id: 'a1', subject: { name: 'Lenguaje' }, classroom: { grade: 'SEGUNDO', section: 'A', level: 'SECUNDARIA' } },
      ]);
      mockPrisma.classroom.findMany.mockResolvedValue([{ id: 'c1', grade: 'SEGUNDO', section: 'A', level: 'SECUNDARIA' }]);
      mockPrisma.teacherSubstitution.count.mockResolvedValue(1);
      mockPrisma.institution.findFirst.mockResolvedValue({ directorId: 'otro' });

      const r = await service.getResponsibilities('t1', director);
      expect(r.assignments).toEqual([{ id: 'a1', subject: 'Lenguaje', classroom: 'SEGUNDO "A" SECUNDARIA' }]);
      expect(r.advisorOf).toHaveLength(1);
      expect(r.activeSubstitutions).toBe(1);
      expect(r.isDirectorTitular).toBe(false);
    });

    it('traspasa materias con su horario, asesorías y suplencias a otro docente activo', async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce(docente).mockResolvedValueOnce(nuevo);
      mockPrisma.teacherAssignment.findMany.mockResolvedValue([{ id: 'a1' }, { id: 'a2' }]);
      mockPrisma.classroom.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.teacherSubstitution.updateMany.mockResolvedValue({ count: 0 });

      const r = await service.handover('t1', 't2', director);
      expect(r).toMatchObject({ assignments: 2, advisorOf: 1, substitutions: 0 });
      expect(mockPrisma.teacherAssignment.updateMany).toHaveBeenCalledWith({ where: { id: { in: ['a1', 'a2'] } }, data: { teacherId: 't2' } });
      expect(mockPrisma.scheduleSlot.updateMany).toHaveBeenCalledWith({ where: { teacherAssignmentId: { in: ['a1', 'a2'] } }, data: { teacherId: 't2' } });
    });

    it('no traspasa a una cuenta inactiva o que no es docente', async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce(docente).mockResolvedValueOnce({ status: 'INACTIVE', role: { name: 'DOCENTE' } });
      await expect(service.handover('t1', 't2', director)).rejects.toThrow(BadRequestException);
      expect(mockPrisma.teacherAssignment.updateMany).not.toHaveBeenCalled();
    });

    it('dar de baja al director titular deja el cargo vacante y guarda su nombre en las gestiones cerradas', async () => {
      const superAdmin = { userId: 'root', role: 'SUPER_ADMIN', permissions: ['manage:all:all'] } as unknown as AuthenticatedUser;
      mockPrisma.user.findUnique.mockResolvedValue({ id: 'd1', role: { name: 'DIRECTOR' }, status: 'ACTIVE' });
      mockPrisma.institution.findFirst
        .mockResolvedValueOnce({ id: 'inst', directorId: 'd1' })
        .mockResolvedValueOnce({ director: { fullName: 'Lic. Saliente' } });

      await service.remove('d1', superAdmin);
      expect(mockPrisma.academicYear.updateMany).toHaveBeenCalledWith({
        where: { status: 'CLOSED', directorName: null },
        data: { directorName: 'Lic. Saliente' },
      });
      expect(mockPrisma.institution.update).toHaveBeenCalledWith({ where: { id: 'inst' }, data: { directorId: null } });
      expect(mockInstitutionConfig.invalidate).toHaveBeenCalled();
    });
  });

  it('propone el siguiente correo libre cuando ya existe', async () => {
    const prisma = {
      user: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ email: 'c.mamani@uecg.edu.bo' }, { email: 'C.Mamani2@uecg.edu.bo' }]),
      },
    };
    const check = (email: string) => UsersService.prototype.checkEmail.call({ prisma }, email);
    await expect(check('c.mamani@uecg.edu.bo')).resolves.toEqual({
      available: false,
      suggestion: 'c.mamani3@uecg.edu.bo',
    });
    await expect(check('c.mam@uecg.edu.bo')).resolves.toEqual({ available: true, suggestion: null });
  });
});

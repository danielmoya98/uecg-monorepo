import { Test, TestingModule } from '@nestjs/testing';
import { DeparturesService } from '../departures.service';
import { PrismaService } from '../../prisma/prisma.service';
import { IdentityService } from '../../identity/identity.service';
import { FirebaseService } from '../../firebase/firebase.service';
import { ConfigService } from '@nestjs/config';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { DepartureType, TemporaryPassStatus } from '../../../prisma/generated/client';

describe('DeparturesService', () => {
  let service: DeparturesService;
  let prisma: any;
  let firebaseService: any;

  const mockPrisma = {
    student: {
      findUnique: jest.fn(),
    },
    temporaryPickupPass: {
      findUnique: jest.fn(),
      update: jest.fn(),
      create: jest.fn(),
    },
    studentDeparture: {
      create: jest.fn(),
      update: jest.fn(),
      findMany: jest.fn(),
    },
    hallwayCheckLog: {
      create: jest.fn(),
    },
    user: {
      findUnique: jest.fn(),
    },
  };

  const mockIdentityService = {
    verifySignedToken: jest.fn(),
  };

  const mockFirebaseService = {
    sendMulticastNotification: jest.fn().mockResolvedValue({ successCount: 2 }),
  };

  const mockConfigService = {
    get: jest.fn().mockReturnValue('mock-qr-secret'),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DeparturesService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: IdentityService, useValue: mockIdentityService },
        { provide: FirebaseService, useValue: mockFirebaseService },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<DeparturesService>(DeparturesService);
    prisma = module.get(PrismaService);
    firebaseService = module.get(FirebaseService);
    jest.clearAllMocks();
  });

  describe('recordDeparture (Registro de Salida Segura)', () => {
    it('debe registrar salida y quemar el pase temporal si es de tipo TEMPORARY_PASS', async () => {
      const now = new Date();
      const future = new Date(now.getTime() + 3600000);

      mockPrisma.student.findUnique.mockResolvedValue({
        id: 'stud-1',
        names: 'Mateo',
        lastNamePaterno: 'Pérez',
        allowsAutonomousDeparture: false,
        enrollments: [{ classroom: { level: 'SECUNDARIA' } }],
        guardians: [],
      });

      mockPrisma.temporaryPickupPass.findUnique.mockResolvedValue({
        id: 'pass-1',
        studentId: 'stud-1',
        status: TemporaryPassStatus.ACTIVE,
        validUntil: future,
      });

      mockPrisma.temporaryPickupPass.update.mockResolvedValue({
        id: 'pass-1',
        status: TemporaryPassStatus.USED,
      });

      mockPrisma.studentDeparture.create.mockResolvedValue({
        id: 'dep-1',
        timestamp: now,
      });
      mockPrisma.studentDeparture.update.mockResolvedValue({});

      const dto = {
        studentId: 'stud-1',
        departureType: DepartureType.TEMPORARY_PASS,
        pickedUpByName: 'Andrea Morales',
        pickedUpByCi: '6543210',
        relationship: 'TÍA',
        temporaryPassId: 'pass-1',
      };

      const result = await service.recordDeparture(dto as any, 'regente-1');
      expect(result.departureId).toBe('dep-1');
      expect(mockPrisma.temporaryPickupPass.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'pass-1' },
          data: expect.objectContaining({ status: 'USED' }),
        }),
      );
    });

    it('debe bloquear salida autónoma en estudiantes de PRIMARIA', async () => {
      mockPrisma.student.findUnique.mockResolvedValue({
        id: 'stud-primaria',
        names: 'Lucía',
        allowsAutonomousDeparture: true,
        enrollments: [{ classroom: { level: 'PRIMARIA' } }],
        guardians: [],
      });

      const dto = {
        studentId: 'stud-primaria',
        departureType: DepartureType.AUTONOMOUS,
        pickedUpByName: 'Lucía',
        relationship: 'ESTUDIANTE',
      };

      await expect(service.recordDeparture(dto as any, 'regente-1')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('debe bloquear salida autónoma en SECUNDARIA si no tiene autorización expresa', async () => {
      mockPrisma.student.findUnique.mockResolvedValue({
        id: 'stud-sec-sin-permiso',
        names: 'Diego',
        allowsAutonomousDeparture: false,
        enrollments: [{ classroom: { level: 'SECUNDARIA' } }],
        guardians: [],
      });

      const dto = {
        studentId: 'stud-sec-sin-permiso',
        departureType: DepartureType.AUTONOMOUS,
        pickedUpByName: 'Diego',
        relationship: 'ESTUDIANTE',
      };

      await expect(service.recordDeparture(dto as any, 'regente-1')).rejects.toThrow(
        BadRequestException,
      );
    });
  });
});

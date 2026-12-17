import { Test, TestingModule } from '@nestjs/testing';
import { DataUpdatesService } from './data-updates.service';
import { PrismaService } from '../prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { DataUpdatesBroadcastService } from './data-updates-broadcast.service';
import { DataUpdatesTransactionService } from './data-updates-transaction.service';
import { UnauthorizedException, BadRequestException } from '@nestjs/common';
import { InstitutionConfigService } from '../institutions/institution-config.service';
import { EncryptionService } from '../common/services/encryption.service';

describe('DataUpdatesService - Pruebas Unitarias', () => {
  let service: DataUpdatesService;
  let eventEmitter: EventEmitter2;

  const mockEncryption = {
    decrypt: jest.fn((v: string | null) => v),
    generateCiIndex: jest.fn((v: string | null) => (v ? `hash-${v}` : null)),
  };

  const mockPrisma = {
    student: {
      findFirst: jest.fn(),
    },
    institution: {
      findFirst: jest.fn(),
    },
    enrollment: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    dataUpdateRequest: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      findMany: jest.fn(),
    },
  };

  const mockJwtService = {
    verifyAsync: jest.fn(),
  };

  const mockBroadcastService = {
    generateUpdateToken: jest.fn(),
    broadcastUpdateCampaign: jest.fn(),
    broadcastToClassroom: jest.fn(),
    broadcastToAll: jest.fn(),
    previewClassroomBroadcast: jest.fn(),
  };

  const mockTransactionService = {
    executeApprovalTransaction: jest.fn(),
  };

  const mockEventEmitter = {
    emit: jest.fn(),
  };

  const mockInstitutionConfig = {
    get: jest.fn().mockImplementation(() => mockPrisma.institution.findFirst()),
    getOrNull: jest.fn().mockImplementation(() => mockPrisma.institution.findFirst()),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DataUpdatesService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: EncryptionService, useValue: mockEncryption },
        { provide: JwtService, useValue: mockJwtService },
        {
          provide: DataUpdatesBroadcastService,
          useValue: mockBroadcastService,
        },
        {
          provide: DataUpdatesTransactionService,
          useValue: mockTransactionService,
        },
        { provide: EventEmitter2, useValue: mockEventEmitter },
        { provide: InstitutionConfigService, useValue: mockInstitutionConfig },
      ],
    }).compile();

    service = module.get<DataUpdatesService>(DataUpdatesService);
    eventEmitter = module.get<EventEmitter2>(EventEmitter2);

    jest.clearAllMocks();
    mockPrisma.student.findFirst.mockResolvedValue(null);
  });

  describe('verifyTokenAndGetData (Verificación de Token Público)', () => {
    it('debe lanzar UnauthorizedException si la verificación del JWT falla', async () => {
      mockJwtService.verifyAsync.mockRejectedValue(new Error('Invalid token'));

      await expect(service.verifyTokenAndGetData('bad-token')).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('debe lanzar UnauthorizedException si el propósito del token es incorrecto', async () => {
      mockJwtService.verifyAsync.mockResolvedValue({
        enrollmentId: 'enroll-1',
        purpose: 'WRONG_PURPOSE',
      });

      await expect(service.verifyTokenAndGetData('token')).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('debe lanzar BadRequestException si el periodo digital de la institución está cerrado', async () => {
      mockJwtService.verifyAsync.mockResolvedValue({
        enrollmentId: 'enroll-1',
        purpose: 'RUDE_UPDATE',
      });
      mockPrisma.institution.findFirst.mockResolvedValue({
        enableDigitalRudeUpdates: false,
      });

      await expect(service.verifyTokenAndGetData('token')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('debe retornar datos correctamente si el token es válido y los límites son correctos', async () => {
      mockJwtService.verifyAsync.mockResolvedValue({
        enrollmentId: 'enroll-1',
        purpose: 'RUDE_UPDATE',
      });
      mockPrisma.institution.findFirst.mockResolvedValue({
        enableDigitalRudeUpdates: true,
        maxRudeUpdatesPerYear: 5,
      });
      mockPrisma.enrollment.findUnique.mockResolvedValue({
        id: 'enroll-1',
        status: 'INSCRITO',
        rudeUpdateCount: 2,
        academicYear: { status: 'ACTIVE' },
        student: {
          names: 'DANIEL',
          lastNamePaterno: 'MAMANI',
          ci: '1234567',
          rudeCode: '807301',
          guardians: [],
        },
        rudeRecord: null,
      });
      mockPrisma.dataUpdateRequest.findFirst.mockResolvedValue(null);

      const result = await service.verifyTokenAndGetData('valid-token');

      expect(result.message).toBe('Enlace verificado');
      expect(result.data.student.names).toBe('DANIEL');
    });
  });

  describe('submitUpdate (Enviar Actualización RUDE)', () => {
    it('debe crear un nuevo dataUpdateRequest si no existe una solicitud pendiente previa', async () => {
      mockJwtService.verifyAsync.mockResolvedValue({
        enrollmentId: 'enroll-1',
        purpose: 'RUDE_UPDATE',
      });
      mockPrisma.institution.findFirst.mockResolvedValue({
        enableDigitalRudeUpdates: true,
        maxRudeUpdatesPerYear: 5,
      });
      mockPrisma.enrollment.findUnique.mockResolvedValue({
        id: 'enroll-1',
        status: 'INSCRITO',
        rudeUpdateCount: 2,
        academicYear: { status: 'ACTIVE' },
        student: { guardians: [] },
      });
      mockPrisma.dataUpdateRequest.findFirst.mockResolvedValue(null);
      mockPrisma.dataUpdateRequest.create.mockResolvedValue({
        id: 'request-1',
      });

      const dto = {
        names: 'DANIEL',
        lastNamePaterno: 'MAMANI',
        birthDate: '2010-05-15',
        guardians: [],
      };

      const result = await service.submitUpdate('token', dto as any);

      expect(result.message).toBe('Formulario RUDE enviado a revisión.');
      expect(result.requestId).toBe('request-1');
      expect(mockPrisma.dataUpdateRequest.create).toHaveBeenCalled();
    });

    it('debe actualizar la solicitud existente si ya hay un dataUpdateRequest PENDING', async () => {
      mockJwtService.verifyAsync.mockResolvedValue({
        enrollmentId: 'enroll-1',
        purpose: 'RUDE_UPDATE',
      });
      mockPrisma.institution.findFirst.mockResolvedValue({
        enableDigitalRudeUpdates: true,
        maxRudeUpdatesPerYear: 5,
      });
      mockPrisma.enrollment.findUnique.mockResolvedValue({
        id: 'enroll-1',
        status: 'INSCRITO',
        rudeUpdateCount: 2,
        academicYear: { status: 'ACTIVE' },
        student: { guardians: [] },
      });
      mockPrisma.dataUpdateRequest.findFirst.mockResolvedValue({
        id: 'request-1',
        status: 'PENDING',
      });

      const dto = {
        names: 'DANIEL',
        lastNamePaterno: 'MAMANI',
        birthDate: '2010-05-15',
        guardians: [],
      };

      const result = await service.submitUpdate('token', dto as any);

      expect(result.message).toBe('Solicitud actualizada exitosamente.');
      expect(result.requestId).toBe('request-1');
      expect(mockPrisma.dataUpdateRequest.update).toHaveBeenCalled();
    });
  });

  describe('submitUpdate - casos borde', () => {
    const ctx = (student: Record<string, unknown>) => {
      mockJwtService.verifyAsync.mockResolvedValue({
        enrollmentId: 'enroll-1',
        purpose: 'RUDE_UPDATE',
      });
      mockPrisma.institution.findFirst.mockResolvedValue({
        enableDigitalRudeUpdates: true,
        maxRudeUpdatesPerYear: 5,
      });
      mockPrisma.enrollment.findUnique.mockResolvedValue({
        id: 'enroll-1',
        studentId: 'student-1',
        status: 'INSCRITO',
        rudeUpdateCount: 0,
        academicYear: { status: 'ACTIVE' },
        student: { guardians: [], ...student },
        rudeRecord: null,
      });
      mockPrisma.dataUpdateRequest.findFirst.mockResolvedValue(null);
    };

    it('debe rechazar el envío si el tutor no modificó ningún dato', async () => {
      ctx({ names: 'DANIEL', lastNamePaterno: 'MAMANI' });
      await expect(
        service.submitUpdate('t', { names: 'daniel', lastNamePaterno: ' MAMANI ', birthDate: '', guardians: [] } as any),
      ).rejects.toThrow(BadRequestException);
      expect(mockPrisma.dataUpdateRequest.create).not.toHaveBeenCalled();
    });

    it('debe guardar solo los campos modificados', async () => {
      ctx({ names: 'DANIEL', lastNamePaterno: 'MAMANI' });
      mockPrisma.dataUpdateRequest.create.mockResolvedValue({ id: 'r1' });

      await service.submitUpdate('t', { names: 'DANIEL', lastNamePaterno: 'MAMANI', birthDate: '', zone: 'VILLA NUEVA', guardians: [] } as any);

      const stored = mockPrisma.dataUpdateRequest.create.mock.calls[0][0].data.proposedData;
      expect(stored).toEqual({ zone: 'VILLA NUEVA', guardians: [] });
    });

    it('debe rechazar un C.I. que ya pertenece a otro estudiante', async () => {
      ctx({ names: 'DANIEL', lastNamePaterno: 'MAMANI' });
      mockPrisma.student.findFirst.mockResolvedValue({ names: 'OTRO', lastNamePaterno: 'X' });
      await expect(
        service.submitUpdate('t', { names: 'DANIEL', lastNamePaterno: 'MAMANI', birthDate: '', ci: '1234567', guardians: [] } as any),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('approveUpdate (Aprobar Fusión RUDE)', () => {
    it('debe lanzar BadRequestException si la solicitud no existe o no está PENDING', async () => {
      mockPrisma.dataUpdateRequest.findUnique.mockResolvedValue(null);

      await expect(service.approveUpdate('non-existent-id')).rejects.toThrow(
        BadRequestException,
      );
    });

    const baseEnrollment = (overrides: Record<string, unknown> = {}) => ({
      studentId: 'student-1',
      status: 'INSCRITO',
      academicYear: { status: 'ACTIVE' },
      student: { id: 'student-1', names: 'DANIEL', guardians: [] },
      rudeRecord: null,
      ...overrides,
    });

    it('debe ejecutar la transacción con SOLO lo que cambió y emitir el evento', async () => {
      const pendingRequest = {
        id: 'req-1',
        status: 'PENDING',
        enrollmentId: 'enroll-1',
        proposedData: { names: 'DANIEL M', lastNamePaterno: '' },
        enrollment: baseEnrollment(),
      };
      mockPrisma.dataUpdateRequest.findUnique.mockResolvedValue(pendingRequest);
      mockTransactionService.executeApprovalTransaction.mockResolvedValue({});

      const result = await service.approveUpdate('req-1', 'admin-user-id');

      expect(result.status).toBe('APPROVED');
      expect(
        mockTransactionService.executeApprovalTransaction,
      ).toHaveBeenCalledWith(
        'req-1',
        'student-1',
        'enroll-1',
        expect.objectContaining({ patch: { names: 'DANIEL M' } }),
        'admin-user-id',
      );
      expect(eventEmitter.emit).toHaveBeenCalledWith('data.update.approved', {
        enrollmentId: 'enroll-1',
        studentId: 'student-1',
        studentName: 'DANIEL',
      });
    });

    it('debe rechazar si ya no hay diferencias con el expediente actual', async () => {
      mockPrisma.dataUpdateRequest.findUnique.mockResolvedValue({
        id: 'req-1',
        status: 'PENDING',
        enrollmentId: 'enroll-1',
        proposedData: { names: 'daniel' }, // igual tras normalizar
        enrollment: baseEnrollment(),
      });

      await expect(service.approveUpdate('req-1')).rejects.toThrow(
        BadRequestException,
      );
      expect(
        mockTransactionService.executeApprovalTransaction,
      ).not.toHaveBeenCalled();
    });

    it('debe bloquear si el estudiante fue retirado o la gestión ya no está activa', async () => {
      mockPrisma.dataUpdateRequest.findUnique.mockResolvedValue({
        id: 'req-1',
        status: 'PENDING',
        enrollmentId: 'enroll-1',
        proposedData: { names: 'OTRO' },
        enrollment: baseEnrollment({ status: 'RETIRADO' }),
      });
      await expect(service.approveUpdate('req-1')).rejects.toThrow(
        BadRequestException,
      );

      mockPrisma.dataUpdateRequest.findUnique.mockResolvedValue({
        id: 'req-1',
        status: 'PENDING',
        enrollmentId: 'enroll-1',
        proposedData: { names: 'OTRO' },
        enrollment: baseEnrollment({ academicYear: { status: 'CLOSED' } }),
      });
      await expect(service.approveUpdate('req-1')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('debe bloquear si el C.I. propuesto ya pertenece a otro estudiante', async () => {
      mockPrisma.dataUpdateRequest.findUnique.mockResolvedValue({
        id: 'req-1',
        status: 'PENDING',
        enrollmentId: 'enroll-1',
        proposedData: { ci: '7777777' },
        enrollment: baseEnrollment(),
      });
      mockPrisma.student.findFirst.mockResolvedValue({ names: 'OTRA', lastNamePaterno: 'PERSONA' });

      await expect(service.approveUpdate('req-1')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('rejectUpdate (Rechazar Solicitud RUDE)', () => {
    it('debe rechazar la solicitud, archivarla y emitir el evento correspondiente', async () => {
      const pendingRequest = {
        id: 'req-1',
        status: 'PENDING',
        enrollment: {
          studentId: 'student-1',
        },
      };
      mockPrisma.dataUpdateRequest.findUnique.mockResolvedValue(pendingRequest);

      const result = await service.rejectUpdate(
        'req-1',
        'Documentos ilegibles',
        'admin-user-id',
      );

      expect(result.message).toBe('Solicitud rechazada correctamente.');
      expect(mockPrisma.dataUpdateRequest.update).toHaveBeenCalledWith({
        where: { id: 'req-1' },
        data: {
          status: 'REJECTED',
          reviewedAt: expect.any(Date),
          reviewedById: 'admin-user-id',
          rejectionReason: 'Documentos ilegibles',
        },
      });
      expect(eventEmitter.emit).toHaveBeenCalledWith('data.update.rejected', {
        studentId: 'student-1',
        reason: 'Documentos ilegibles',
      });
    });
  });

  describe('envíos de la campaña (interruptor de Configuración)', () => {
    const sends: Array<[string, (s: DataUpdatesService) => Promise<unknown>, keyof typeof mockBroadcastService]> = [
      ['generar enlace', (s) => s.generateUpdateToken('enr-1'), 'generateUpdateToken'],
      ['envío individual', (s) => s.broadcastUpdateCampaign('enr-1'), 'broadcastUpdateCampaign'],
      ['envío por curso', (s) => s.broadcastToClassroom('cls-1'), 'broadcastToClassroom'],
      ['push a todos', (s) => s.broadcastToAll(), 'broadcastToAll'],
    ];

    it.each(sends)('%s: se bloquea con la campaña apagada', async (_name, send, method) => {
      mockPrisma.institution.findFirst.mockResolvedValue({ enableDigitalRudeUpdates: false });
      await expect(send(service)).rejects.toThrow(BadRequestException);
      expect(mockBroadcastService[method]).not.toHaveBeenCalled();
    });

    it.each(sends)('%s: sale con la campaña activa', async (_name, send, method) => {
      mockPrisma.institution.findFirst.mockResolvedValue({ enableDigitalRudeUpdates: true });
      mockPrisma.enrollment.findUnique.mockResolvedValue({ id: 'enr-1' });
      mockBroadcastService[method].mockResolvedValue('ok');
      await expect(send(service)).resolves.toBe('ok');
      expect(mockBroadcastService[method]).toHaveBeenCalled();
    });

    it('la vista previa por curso no depende del interruptor', async () => {
      mockPrisma.institution.findFirst.mockResolvedValue({ enableDigitalRudeUpdates: false });
      mockBroadcastService.previewClassroomBroadcast.mockResolvedValue({ total: 0 });
      await expect(service.previewClassroomBroadcast('cls-1')).resolves.toEqual({ total: 0 });
    });
  });

  describe('markPhysicalDelivery (Registrar Carpeta Física)', () => {
    it('debe actualizar el contador de actualizaciones superando el maxUpdates configurado', async () => {
      mockPrisma.institution.findFirst.mockResolvedValue({
        maxRudeUpdatesPerYear: 5,
      });

      const result = await service.markPhysicalDelivery('enroll-1');

      expect(result.message).toBe('Entrega física registrada.');
      expect(mockPrisma.enrollment.update).toHaveBeenCalledWith({
        where: { id: 'enroll-1' },
        data: { rudeUpdateCount: 6 },
      });
    });
  });
});

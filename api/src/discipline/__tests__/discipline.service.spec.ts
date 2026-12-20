import { Test, TestingModule } from '@nestjs/testing';
import { DisciplineService } from '../discipline.service';
import { PrismaService } from '../../prisma/prisma.service';
import { FirebaseService } from '../../firebase/firebase.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { EncryptionService } from '../../common/services/encryption.service';
import { SystemNotificationsService } from '../../system-notifications/system-notifications.service';
import { NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { DisciplinaryFaultType, CitationReason, CitationStatus } from '../../../prisma/generated/client';

describe('DisciplineService', () => {
  let service: DisciplineService;
  let prisma: any;
  let firebaseService: any;
  let eventEmitter: any;

  const mockPrisma = {
    user: {
      findUnique: jest.fn(),
    },
    student: {
      findUnique: jest.fn(),
    },
    academicYear: {
      findUnique: jest.fn(),
    },
    disciplinaryRecord: {
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      count: jest.fn(),
    },
    parentCitation: {
      count: jest.fn(),
      create: jest.fn(),
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  };

  const mockFirebaseService = {
    sendMulticastNotification: jest.fn().mockResolvedValue({ successCount: 1 }),
  };

  const mockNotifications = {
    createNotification: jest.fn().mockResolvedValue({ id: 'n1' }),
  };

  const mockEventEmitter = {
    emit: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DisciplineService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: FirebaseService, useValue: mockFirebaseService },
        { provide: EventEmitter2, useValue: mockEventEmitter },
        { provide: EncryptionService, useValue: { decrypt: jest.fn((v) => v) } },
        { provide: SystemNotificationsService, useValue: mockNotifications },
      ],
    }).compile();

    service = module.get<DisciplineService>(DisciplineService);
    prisma = module.get(PrismaService);
    firebaseService = module.get(FirebaseService);
    eventEmitter = module.get(EventEmitter2);
    jest.clearAllMocks();
  });

  describe('createDisciplinaryRecord (Asentado en Kárdex)', () => {
    it('debe registrar falta disciplinaria (LEVE/GRAVE) y emitir evento', async () => {
      mockPrisma.student.findUnique.mockResolvedValue({
        id: 'stud-1',
        names: 'Mateo',
        lastNamePaterno: 'Pérez',
      });
      mockPrisma.academicYear.findUnique.mockResolvedValue({ id: 'ay-2026' });

      mockPrisma.disciplinaryRecord.create.mockResolvedValue({
        id: 'disc-1',
        faultType: DisciplinaryFaultType.LEVE,
        title: 'Uniforme incompleto',
        student: { id: 'stud-1', names: 'Mateo' },
      });

      const dto = {
        studentId: 'stud-1',
        academicYearId: 'ay-2026',
        faultType: DisciplinaryFaultType.LEVE,
        title: 'Uniforme incompleto',
        description: 'No porta el suéter reglamentario',
      };

      const result = await service.createDisciplinaryRecord(dto as any, 'regente-1');
      expect(result.id).toBe('disc-1');
      expect(mockEventEmitter.emit).toHaveBeenCalledWith(
        'discipline.incident.created',
        expect.anything(),
      );
    });

    it('debe lanzar NotFoundException si el estudiante no existe', async () => {
      mockPrisma.student.findUnique.mockResolvedValue(null);

      await expect(
        service.createDisciplinaryRecord(
          {
            studentId: 'no-existe',
            academicYearId: 'ay-1',
            faultType: DisciplinaryFaultType.LEVE,
            title: 'Falta',
            description: 'Desc',
          } as any,
          'regente-1',
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('createParentCitation (Citación Digital con Correlativo Oficial)', () => {
    it('debe crear citación con correlativo CIT-YYYY-XXXX y despachar notificación push si hay FCM token', async () => {
      mockPrisma.student.findUnique.mockResolvedValue({
        id: 'stud-1',
        names: 'Mateo',
        guardians: [
          {
            guardianId: 'guard-1',
            guardian: {
              user: {
                id: 'user-padre-1',
                sessions: [{ fcmToken: 'token-fcm-123' }],
              },
            },
          },
        ],
      });
      mockPrisma.parentCitation.count.mockResolvedValue(5);
      mockPrisma.parentCitation.create.mockResolvedValue({
        id: 'cit-1',
        citationNumber: 'CIT-2026-0006',
        status: CitationStatus.PENDING,
        title: 'Entrevista con Regencia',
        student: { names: 'Mateo' },
      });
      mockPrisma.parentCitation.update.mockResolvedValue({
        id: 'cit-1',
        status: 'NOTIFIED',
      });

      const dto = {
        studentId: 'stud-1',
        guardianId: 'guard-1',
        reason: CitationReason.DISCIPLINARY,
        title: 'Entrevista con Regencia',
        description: 'Tratar temas de conducta',
        scheduledDate: new Date(Date.now() + 7 * 86_400_000).toISOString(),
      };

      const res = await service.createParentCitation(dto as any, 'regente-1');
      expect(res.id).toBe('cit-1');
      expect(mockPrisma.parentCitation.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            citationNumber: expect.stringMatching(/^CIT-\d{4}-0006$/),
          }),
        }),
      );
      expect(mockFirebaseService.sendMulticastNotification).toHaveBeenCalled();
      // También queda en la bandeja de la app del tutor.
      expect(mockNotifications.createNotification).toHaveBeenCalledWith(
        'user-padre-1',
        expect.objectContaining({ type: 'ACTION_REQUIRED' }),
        { push: false },
      );
    });

    it('rechaza una citación programada en el pasado', async () => {
      await expect(
        service.createParentCitation(
          { studentId: 'stud-1', title: 'x', description: 'y', scheduledDate: '2025-01-01T10:00:00Z' } as any,
          'regente-1',
        ),
      ).rejects.toThrow(/fecha y hora futuras/);
      expect(mockPrisma.parentCitation.create).not.toHaveBeenCalled();
    });

    it.each([
      ['de otro estudiante', { studentId: 'otro', sanctionStatus: 'ACTIVE' }, /no pertenece/],
      ['cumplida', { studentId: 'stud-1', sanctionStatus: 'FULFILLED' }, /ya está cumplida/],
      ['anulada', { studentId: 'stud-1', sanctionStatus: 'CANCELLED' }, /ya está anulada/],
    ])('rechaza citar por una falta %s', async (_caso, record, error) => {
      mockPrisma.student.findUnique.mockResolvedValue({ id: 'stud-1', names: 'Mateo', guardians: [] });
      mockPrisma.disciplinaryRecord.findUnique.mockResolvedValue(record);
      mockPrisma.parentCitation.create.mockClear();
      await expect(
        service.createParentCitation(
          {
            studentId: 'stud-1',
            disciplinaryRecordId: 'rec-1',
            title: 'x',
            description: 'y',
            scheduledDate: new Date(Date.now() + 86_400_000).toISOString(),
          } as any,
          'regente-1',
        ),
      ).rejects.toThrow(error);
      expect(mockPrisma.parentCitation.create).not.toHaveBeenCalled();
    });
  });

  describe('createDisciplinaryRecord · fecha del incidente', () => {
    it('rechaza un incidente con fecha futura', async () => {
      const future = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
      await expect(
        service.createDisciplinaryRecord(
          { studentId: 'stud-1', faultType: 'LEVE', title: 'x', description: 'y', incidentDate: future } as any,
          'regente-1',
        ),
      ).rejects.toThrow(/no puede ser futura/);
    });

    it('acepta hoy a las 23:59 de Bolivia (la web manda el día a mediodía, la app en UTC)', async () => {
      const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/La_Paz' }).format(new Date());
      mockPrisma.student.findUnique.mockResolvedValue(null);
      await expect(
        service.createDisciplinaryRecord(
          { studentId: 'stud-1', faultType: 'LEVE', title: 'x', description: 'y', incidentDate: `${today}T23:59:00-04:00` } as any,
          'regente-1',
        ),
      ).rejects.toThrow(/Estudiante no encontrado/);
    });

    it('acepta el instante actual en UTC (lo que envía la app móvil de noche)', async () => {
      mockPrisma.student.findUnique.mockResolvedValue(null);
      // Pasa la validación de fecha y llega a buscar al estudiante.
      await expect(
        service.createDisciplinaryRecord(
          { studentId: 'stud-1', faultType: 'LEVE', title: 'x', description: 'y', incidentDate: new Date().toISOString() } as any,
          'regente-1',
        ),
      ).rejects.toThrow(/Estudiante no encontrado/);
    });
  });

  describe('confirmCitationByParent (Confirmación por Padre de Familia)', () => {
    it('debe actualizar estado a CONFIRMED_BY_PARENT cuando el tutor confirma', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'user-padre-1',
        guardian: { id: 'guard-1' },
      });

      mockPrisma.parentCitation.findUnique.mockResolvedValue({
        id: 'cit-1',
        status: CitationStatus.PENDING,
        student: {
          guardians: [{ guardianId: 'guard-1' }],
        },
      });

      mockPrisma.parentCitation.update.mockResolvedValue({
        id: 'cit-1',
        status: CitationStatus.CONFIRMED_BY_PARENT,
        parentResponseNotes: 'Asistiré puntualmente',
      });

      const res = await service.confirmCitationByParent(
        'cit-1',
        { responseNotes: 'Asistiré puntualmente' } as any,
        'user-padre-1',
      );

      expect(res.status).toBe(CitationStatus.CONFIRMED_BY_PARENT);
    });

    it('debe lanzar BadRequestException si el usuario no tiene perfil de tutor vinculado', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        id: 'user-sin-guardian',
        guardian: null,
      });

      await expect(
        service.confirmCitationByParent(
          'cit-1',
          { responseNotes: 'Nota' } as any,
          'user-sin-guardian',
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('acceso al kárdex y sanciones', () => {
    beforeEach(() => {
      mockPrisma.disciplinaryRecord.findMany.mockResolvedValue([]);
      mockPrisma.disciplinaryRecord.count.mockResolvedValue(0);
    });

    it('un portero (sin permisos de disciplina ni de familia) no consulta el kárdex', async () => {
      await expect(
        service.getDisciplinaryRecords({}, { userId: 'p1', permissions: ['create:any:Departure', 'read:all:Departure'] } as any),
      ).rejects.toThrow(ForbiddenException);
    });

    it('un docente solo ve estudiantes de los cursos donde dicta clases', async () => {
      await service.getDisciplinaryRecords({}, { userId: 'doc-1', permissions: ['create:own:Attendance'] } as any);
      const where = mockPrisma.disciplinaryRecord.findMany.mock.calls.at(-1)[0].where;
      expect(JSON.stringify(where)).toContain('"teacherId":"doc-1"');
    });

    it('Dirección ve todo el kárdex', async () => {
      await service.getDisciplinaryRecords({}, { userId: 'd1', permissions: ['read:all:Discipline'] } as any);
      expect(mockPrisma.disciplinaryRecord.findMany.mock.calls.at(-1)[0].where).toEqual({});
    });

    it('cualquier manage:all que no sea de disciplina no cambia sanciones', async () => {
      await expect(
        service.updateSanctionStatus('r1', 'FULFILLED', { permissions: ['manage:all:Holiday', 'manage:all:Departure'] }),
      ).rejects.toThrow(ForbiddenException);
    });
  });
});

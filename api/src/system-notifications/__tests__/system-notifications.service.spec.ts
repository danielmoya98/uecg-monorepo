import { Test, TestingModule } from '@nestjs/testing';
import { SystemNotificationsService } from '../system-notifications.service';
import { PrismaService } from '../../prisma/prisma.service';
import { RealtimeService } from '../../realtime/realtime.service';
import { FirebaseService } from '../../firebase/firebase.service';
import { NotFoundException } from '@nestjs/common';
import { SystemNotificationType } from '../../../prisma/generated/client';

describe('SystemNotificationsService', () => {
  let service: SystemNotificationsService;
  let prisma: any;
  let realtimeService: any;

  const mockPrisma = {
    notification: {
      findMany: jest.fn(),
      count: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    user: {
      findMany: jest.fn(),
    },
    userSession: {
      findMany: jest.fn(),
    },
  };

  const mockRealtimeService = {
    sendToUser: jest.fn(),
  };

  const mockFirebase = {
    isReady: true,
    sendMulticastNotification: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SystemNotificationsService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: RealtimeService, useValue: mockRealtimeService },
        { provide: FirebaseService, useValue: mockFirebase },
      ],
    }).compile();

    service = module.get<SystemNotificationsService>(SystemNotificationsService);
    prisma = module.get(PrismaService);
    realtimeService = module.get(RealtimeService);
    jest.clearAllMocks();
    mockFirebase.isReady = true;
    mockPrisma.userSession.findMany.mockResolvedValue([]);
  });

  describe('getUserNotifications', () => {
    it('debe retornar las notificaciones del usuario y el conteo de no leídas', async () => {
      mockPrisma.notification.findMany.mockResolvedValue([
        { id: 'notif-1', title: 'Aviso', read: false },
      ]);
      mockPrisma.notification.count.mockResolvedValue(1);

      const result = await service.getUserNotifications('user-1');
      expect(result.notifications.length).toBe(1);
      expect(result.unreadCount).toBe(1);
    });
  });

  describe('markAsRead', () => {
    it('debe marcar como leída si la notificación pertenece al usuario', async () => {
      mockPrisma.notification.findFirst.mockResolvedValue({ id: 'notif-1', userId: 'user-1' });
      mockPrisma.notification.update.mockResolvedValue({ id: 'notif-1', read: true });

      const res = await service.markAsRead('user-1', 'notif-1');
      expect(res.read).toBe(true);
    });

    it('debe lanzar NotFoundException si no existe o no pertenece al usuario', async () => {
      mockPrisma.notification.findFirst.mockResolvedValue(null);

      await expect(service.markAsRead('user-1', 'notif-ajena')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('notifyRole', () => {
    it('debe notificar a todos los usuarios activos del rol indicado y emitir por realtime SSE', async () => {
      mockPrisma.user.findMany.mockResolvedValue([
        { id: 'dir-1' },
        { id: 'dir-2' },
      ]);
      mockPrisma.notification.create.mockResolvedValue({
        id: 'n-1',
        title: 'Alerta Directores',
        type: SystemNotificationType.WARNING,
      });

      const dto = {
        title: 'Alerta Directores',
        message: 'Revisión obligatoria',
        type: SystemNotificationType.WARNING,
      };

      const result = await service.notifyRole('DIRECTOR', dto as any);
      expect(result.length).toBe(2);
      expect(mockRealtimeService.sendToUser).toHaveBeenCalledTimes(2);
    });
  });

  describe('notifyPermission', () => {
    it('busca usuarios activos cuyo rol tiene el permiso y les crea la notificación', async () => {
      mockPrisma.user.findMany.mockResolvedValue([{ id: 'u1' }]);
      mockPrisma.notification.create.mockResolvedValue({ id: 'n1' });

      const result = await service.notifyPermission(['manage:all:Attendance'], {
        title: 'Solicitud de Justificación',
        message: 'x',
      } as any);

      expect(result).toHaveLength(1);
      expect(mockPrisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            status: 'ACTIVE',
            OR: [
              { role: { permissions: { some: { permission: { OR: [{ action: 'manage:all', subject: 'Attendance' }] } } } } },
              // También a quien tiene la tarea delegada y vigente.
              { receivedGrants: { some: expect.objectContaining({ task: { in: ['ATTENDANCE'] }, revokedAt: null }) } },
            ],
          },
        }),
      );
    });

    it('una solicitud de justificación del tutor avisa a quien gestiona asistencia; la del personal no', async () => {
      const spy = jest.spyOn(service, 'notifyPermission').mockResolvedValue([] as any);
      await service.handleAttendanceJustification({ studentName: 'Wendy', fromGuardian: true });
      expect(spy).toHaveBeenCalledWith(['manage:all:Attendance'], expect.objectContaining({ type: 'ACTION_REQUIRED' }));
      spy.mockClear();
      await service.handleAttendanceJustification({ studentName: 'Wendy' });
      expect(spy).not.toHaveBeenCalled();
    });
  });

  describe('createNotification (push al celular)', () => {
    const created = {
      id: 'n-1',
      type: 'SUCCESS',
      title: 'Solicitud de Nota Aprobada',
      message: 'Dirección aprobó tu rectificación.',
      link: '/grades',
      metadata: null,
    };

    beforeEach(() => {
      mockPrisma.notification.create.mockResolvedValue(created);
    });

    it('envía push a los tokens del usuario, sin repetir, con datos de texto', async () => {
      mockPrisma.userSession.findMany.mockResolvedValue([
        { fcmToken: 'tok-a' },
        { fcmToken: 'tok-a' },
        { fcmToken: 'tok-b' },
      ]);

      await service.createNotification('teacher-1', { title: created.title, message: created.message } as any);

      expect(mockRealtimeService.sendToUser).toHaveBeenCalledWith('teacher-1', expect.objectContaining({ type: 'notification-received' }));
      expect(mockFirebase.sendMulticastNotification).toHaveBeenCalledWith(
        ['tok-a', 'tok-b'],
        created.title,
        created.message,
        { type: 'SYSTEM_NOTIFICATION', notificationId: 'n-1', severity: 'SUCCESS', link: '/grades' },
      );
    });

    it('con push: false no envía push (el llamador manda el suyo)', async () => {
      mockPrisma.userSession.findMany.mockResolvedValue([{ fcmToken: 'tok-a' }]);
      await service.createNotification('u-1', { title: 't', message: 'm' } as any, { push: false });
      expect(mockFirebase.sendMulticastNotification).not.toHaveBeenCalled();
    });

    it('sin Firebase listo ni tokens, la notificación se crea igual', async () => {
      mockFirebase.isReady = false;
      await expect(service.createNotification('u-1', { title: 't', message: 'm' } as any)).resolves.toEqual(created);
      expect(mockPrisma.userSession.findMany).not.toHaveBeenCalled();
    });

    it('un fallo de FCM no tumba la notificación', async () => {
      mockPrisma.userSession.findMany.mockResolvedValue([{ fcmToken: 'tok-a' }]);
      mockFirebase.sendMulticastNotification.mockRejectedValueOnce(new Error('FCM caído'));
      await expect(service.createNotification('u-1', { title: 't', message: 'm' } as any)).resolves.toEqual(created);
    });
  });
});

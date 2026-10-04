import { Test, TestingModule } from '@nestjs/testing';
import { SystemNotificationsService } from '../system-notifications.service';
import { PrismaService } from '../../prisma/prisma.service';
import { RealtimeService } from '../../realtime/realtime.service';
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
  };

  const mockRealtimeService = {
    sendToUser: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SystemNotificationsService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: RealtimeService, useValue: mockRealtimeService },
      ],
    }).compile();

    service = module.get<SystemNotificationsService>(SystemNotificationsService);
    prisma = module.get(PrismaService);
    realtimeService = module.get(RealtimeService);
    jest.clearAllMocks();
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
});

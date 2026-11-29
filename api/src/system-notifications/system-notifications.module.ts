import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { RealtimeModule } from '../realtime/realtime.module';
import { FirebaseModule } from '../firebase/firebase.module';
import { NoticeBroadcastsService } from './notice-broadcasts.service';
import { SystemNotificationsController } from './system-notifications.controller';
import { SystemNotificationsService } from './system-notifications.service';

@Module({
  imports: [PrismaModule, RealtimeModule, FirebaseModule],
  controllers: [SystemNotificationsController],
  providers: [SystemNotificationsService, NoticeBroadcastsService],
  exports: [SystemNotificationsService, NoticeBroadcastsService],
})
export class SystemNotificationsModule {}

import { SystemNotificationsModule } from '../system-notifications/system-notifications.module';
import { Module } from '@nestjs/common';
import { AttendanceService } from './attendance.service';
import { AttendanceController } from './attendance.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { IdentityModule } from '../identity/identity.module';
import { AttendanceCronService } from './attendance.cron';
import { FirebaseModule } from '../firebase/firebase.module'; // 🔥 IMPORTANTE
import { AttendanceListener } from './attendance.listener'; // 🔥 IMPORTAMOS EL LISTENER
import { JustificationDocumentsService } from './justification-documents.service';
import { AttendanceTodayService } from './attendance-today.service';

import { InstitutionsModule } from '../institutions/institutions.module';
import { EarlyAlertsModule } from '../early-alerts/early-alerts.module';
import { CalendarSeasonsModule } from '../calendar-seasons/calendar-seasons.module';

@Module({
  imports: [PrismaModule, IdentityModule, FirebaseModule, InstitutionsModule, SystemNotificationsModule, CalendarSeasonsModule, EarlyAlertsModule],
  controllers: [AttendanceController],
  providers: [
    AttendanceService,
    AttendanceCronService,
    AttendanceListener,
    AttendanceTodayService,
    JustificationDocumentsService,
  ],
  exports: [AttendanceService, AttendanceTodayService, JustificationDocumentsService],
})
export class AttendanceModule {}

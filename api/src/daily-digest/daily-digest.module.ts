import { Module } from "@nestjs/common";
import { AttendanceModule } from "../attendance/attendance.module";
import { PrismaModule } from "../prisma/prisma.module";
import { SystemNotificationsModule } from "../system-notifications/system-notifications.module";
import { TeacherComplianceModule } from "../teacher-compliance/teacher-compliance.module";
import { DailyDigestController } from "./daily-digest.controller";
import { DailyDigestService } from "./daily-digest.service";

@Module({
  imports: [
    PrismaModule,
    AttendanceModule,
    TeacherComplianceModule,
    SystemNotificationsModule,
  ],
  controllers: [DailyDigestController],
  providers: [DailyDigestService],
})
export class DailyDigestModule {}

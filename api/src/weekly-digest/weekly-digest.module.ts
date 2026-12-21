import { Module } from "@nestjs/common";
import { PrismaModule } from "../prisma/prisma.module";
import { SystemNotificationsModule } from "../system-notifications/system-notifications.module";
import { WeeklyDigestController } from "./weekly-digest.controller";
import { WeeklyDigestService } from "./weekly-digest.service";

@Module({
  imports: [PrismaModule, SystemNotificationsModule],
  controllers: [WeeklyDigestController],
  providers: [WeeklyDigestService],
})
export class WeeklyDigestModule {}

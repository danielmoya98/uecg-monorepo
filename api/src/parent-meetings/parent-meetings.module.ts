import { Module } from "@nestjs/common";
import { PrismaModule } from "../prisma/prisma.module";
import { SystemNotificationsModule } from "../system-notifications/system-notifications.module";
import { ParentMeetingsController } from "./parent-meetings.controller";
import { ParentMeetingsService } from "./parent-meetings.service";

@Module({
  imports: [PrismaModule, SystemNotificationsModule],
  controllers: [ParentMeetingsController],
  providers: [ParentMeetingsService],
})
export class ParentMeetingsModule {}

import { Module } from "@nestjs/common";
import { CalendarSeasonsModule } from "../calendar-seasons/calendar-seasons.module";
import { PrismaModule } from "../prisma/prisma.module";
import { SystemNotificationsModule } from "../system-notifications/system-notifications.module";
import { EventRemindersService } from "./event-reminders.service";
import { SchoolEventsController } from "./school-events.controller";
import { SchoolEventsService } from "./school-events.service";

@Module({
  imports: [PrismaModule, CalendarSeasonsModule, SystemNotificationsModule],
  controllers: [SchoolEventsController],
  providers: [SchoolEventsService, EventRemindersService],
})
export class SchoolEventsModule {}

import { Module } from "@nestjs/common";
import { CalendarSeasonsModule } from "../calendar-seasons/calendar-seasons.module";
import { PrismaModule } from "../prisma/prisma.module";
import { SystemNotificationsModule } from "../system-notifications/system-notifications.module";
import { AgendaController } from "./agenda.controller";
import { AgendaService } from "./agenda.service";

@Module({
  imports: [PrismaModule, CalendarSeasonsModule, SystemNotificationsModule],
  controllers: [AgendaController],
  providers: [AgendaService],
})
export class AgendaModule {}

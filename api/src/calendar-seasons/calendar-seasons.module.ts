import { Module } from '@nestjs/common';
import { SystemNotificationsModule } from '../system-notifications/system-notifications.module';
import { CalendarSeasonsController } from './calendar-seasons.controller';
import { CalendarSeasonsService } from './calendar-seasons.service';

@Module({
  imports: [SystemNotificationsModule],
  controllers: [CalendarSeasonsController],
  providers: [CalendarSeasonsService],
  exports: [CalendarSeasonsService],
})
export class CalendarSeasonsModule {}

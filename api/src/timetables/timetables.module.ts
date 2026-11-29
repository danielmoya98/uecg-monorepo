import { Module } from '@nestjs/common';
import { TimetablesService } from './timetables.service';
import { TimetablesController } from './timetables.controller';
import { BullModule } from '@nestjs/bullmq';
import { PrismaModule } from '../prisma/prisma.module';
import { TimetablesProcessor } from './timetables.processor';
import { CleanupService } from './cleanup.service';

import { InstitutionsModule } from '../institutions/institutions.module';
import { CalendarSeasonsModule } from '../calendar-seasons/calendar-seasons.module';

@Module({
  imports: [
    PrismaModule,
    InstitutionsModule,
    CalendarSeasonsModule,
    // Registramos la cola específica para este módulo
    BullModule.registerQueue({
      name: 'timetables-queue',
    }),
  ],
  controllers: [TimetablesController],
  providers: [TimetablesService, TimetablesProcessor, CleanupService],
})
export class TimetablesModule {}

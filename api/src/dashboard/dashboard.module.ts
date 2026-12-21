import { Module } from '@nestjs/common';

import { DashboardController } from './dashboard.controller';

import { DashboardService } from './dashboard.service';

import { PrismaModule } from '../prisma/prisma.module';

import { InstitutionsModule } from '../institutions/institutions.module';

import { FirebaseModule } from '../firebase/firebase.module';
import { AttendanceModule } from '../attendance/attendance.module';
import { CalendarSeasonsModule } from '../calendar-seasons/calendar-seasons.module';
import { EarlyAlertsModule } from '../early-alerts/early-alerts.module';
import { TeacherComplianceModule } from '../teacher-compliance/teacher-compliance.module';
import { TeacherDayService } from './teacher-day.service';

@Module({
  imports: [
    PrismaModule,
    InstitutionsModule,
    FirebaseModule,
    AttendanceModule,
    CalendarSeasonsModule,
    EarlyAlertsModule,
    TeacherComplianceModule,
  ],

  controllers: [DashboardController],

  providers: [DashboardService, TeacherDayService],
})
export class DashboardModule {}

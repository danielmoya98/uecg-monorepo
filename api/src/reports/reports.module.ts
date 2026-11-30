// src/modules/reports/reports.module.ts
import { Module } from '@nestjs/common';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';
import { GradeSheetService } from './grade-sheet.service';
import { AttendanceSheetService } from './attendance-sheet.service';
import { PrismaModule } from '../prisma/prisma.module';

import { InstitutionsModule } from '../institutions/institutions.module';

@Module({
  imports: [
    PrismaModule,
    InstitutionsModule,
  ],
  controllers: [ReportsController],

  providers: [ReportsService, GradeSheetService, AttendanceSheetService],
  exports: [ReportsService],
})
export class ReportsModule {}

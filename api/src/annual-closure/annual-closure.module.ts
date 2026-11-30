import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AnnualClosureController } from './annual-closure.controller';
import { AnnualClosureService } from './annual-closure.service';
import { AnnualClosureListener } from './annual-closure.listener';
import { SystemNotificationsModule } from '../system-notifications/system-notifications.module';
import { InstitutionsModule } from '../institutions/institutions.module';
import { ClosureWizardService } from './closure-wizard.service';
import { ClosureRolloverService } from './closure-rollover.service';
import { AcademicYearsModule } from '../academic-years/academic-years.module';

@Module({
  imports: [PrismaModule, SystemNotificationsModule, InstitutionsModule, AcademicYearsModule],
  controllers: [AnnualClosureController],
  providers: [AnnualClosureService, AnnualClosureListener, ClosureWizardService, ClosureRolloverService],
  exports: [AnnualClosureService],
})
export class AnnualClosureModule {}

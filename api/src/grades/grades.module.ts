import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { GradesController } from './grades.controller';
import { GradesService } from './grades.service';
import { ContinuousAssessmentController } from './continuous-assessment.controller';
import { ContinuousAssessmentService } from './continuous-assessment.service';
import { ContinuousAssessmentListener } from './continuous-assessment.listener';
import { GradeExtensionsController } from './grade-extensions.controller';
import { GradeExtensionsService } from './grade-extensions.service';
import { GradeExtensionRequestsController } from './grade-extension-requests.controller';
import { GradeExtensionRequestsService } from './grade-extension-requests.service';
import { SystemNotificationsModule } from '../system-notifications/system-notifications.module';
import { PreSieController } from './pre-sie.controller';
import { PreSieService } from './pre-sie.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [
    PrismaModule,
    SystemNotificationsModule,
    BullModule.registerQueue({
      name: 'notifications-queue',
    }),
  ],
  controllers: [
    GradesController,
    ContinuousAssessmentController,
    GradeExtensionsController,
    GradeExtensionRequestsController,
    PreSieController,
  ],
  providers: [
    GradesService,
    ContinuousAssessmentService,
    ContinuousAssessmentListener,
    GradeExtensionsService,
    GradeExtensionRequestsService,
    PreSieService,
  ],
  exports: [
    GradesService,
    ContinuousAssessmentService,
    GradeExtensionsService,
    PreSieService,
  ],
})
export class GradesModule {}


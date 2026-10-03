import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { GradesController } from './grades.controller';
import { GradesService } from './grades.service';
import { ContinuousAssessmentController } from './continuous-assessment.controller';
import { ContinuousAssessmentService } from './continuous-assessment.service';
import { GradeExtensionsController } from './grade-extensions.controller';
import { GradeExtensionsService } from './grade-extensions.service';
import { PreSieController } from './pre-sie.controller';
import { PreSieService } from './pre-sie.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [
    PrismaModule,
    BullModule.registerQueue({
      name: 'notifications-queue',
    }),
  ],
  controllers: [
    GradesController,
    ContinuousAssessmentController,
    GradeExtensionsController,
    PreSieController,
  ],
  providers: [
    GradesService,
    ContinuousAssessmentService,
    GradeExtensionsService,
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


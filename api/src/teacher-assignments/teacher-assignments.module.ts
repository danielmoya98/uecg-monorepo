import { Module } from '@nestjs/common';
import { TeacherAssignmentsService } from './teacher-assignments.service';
import { TeacherAssignmentsController } from './teacher-assignments.controller';
import { TeacherSubstitutionsService } from './teacher-substitutions.service';
import { SubstituteSuggestionsService } from './substitute-suggestions.service';
import { TeacherSubstitutionsController } from './teacher-substitutions.controller';
import { TeacherSubstitutionsListener } from './teacher-substitutions.listener';
import { SystemNotificationsModule } from '../system-notifications/system-notifications.module';

@Module({
  imports: [SystemNotificationsModule],
  controllers: [
    TeacherAssignmentsController,
    TeacherSubstitutionsController,
  ],
  providers: [
    TeacherAssignmentsService,
    TeacherSubstitutionsService,
    TeacherSubstitutionsListener,
    SubstituteSuggestionsService,
  ],
  exports: [
    TeacherAssignmentsService,
    TeacherSubstitutionsService,
  ],
})
export class TeacherAssignmentsModule {}

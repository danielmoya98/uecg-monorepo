import { Module } from '@nestjs/common';
import { TeacherAssignmentsService } from './teacher-assignments.service';
import { TeacherAssignmentsController } from './teacher-assignments.controller';
import { TeacherSubstitutionsService } from './teacher-substitutions.service';
import { TeacherSubstitutionsController } from './teacher-substitutions.controller';

@Module({
  controllers: [
    TeacherAssignmentsController,
    TeacherSubstitutionsController,
  ],
  providers: [
    TeacherAssignmentsService,
    TeacherSubstitutionsService,
  ],
  exports: [
    TeacherAssignmentsService,
    TeacherSubstitutionsService,
  ],
})
export class TeacherAssignmentsModule {}

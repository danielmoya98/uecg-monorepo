import { Module } from '@nestjs/common';
import { InfrastructureModule } from './infrastructure/infrastructure.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { CommonModule } from './common/common.module';

// Módulos de Dominio
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { InstitutionsModule } from './institutions/institutions.module';
import { AcademicYearsModule } from './academic-years/academic-years.module';
import { ClassroomsModule } from './classrooms/classrooms.module';
import { SubjectsModule } from './subjects/subjects.module';
import { TeacherAssignmentsModule } from './teacher-assignments/teacher-assignments.module';
import { TimetablesModule } from './timetables/timetables.module';
import { StudentsModule } from './students/students.module';
import { EnrollmentsModule } from './enrollments/enrollments.module';
import { PhysicalSpacesModule } from './physical-spaces/physical-spaces.module';
import { DataUpdatesModule } from './data-updates/data-updates.module';
import { GuardiansModule } from './guardians/guardians.module';
import { IdentityModule } from './identity/identity.module';
import { AttendanceModule } from './attendance/attendance.module';
import { ClassPeriodsModule } from './class-periods/class-periods.module';
import { GradesModule } from './grades/grades.module';
import { TrimestersModule } from './trimesters/trimesters.module';
import { AuditModule } from './audit/audit.module';
import { DelegationsModule } from './delegations/delegations.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { ReportsModule } from './reports/reports.module';
import { RealtimeModule } from './realtime/realtime.module';
import { DeparturesModule } from './departures/departures.module';
import { DisciplineModule } from './discipline/discipline.module';
import { AnnualClosureModule } from './annual-closure/annual-closure.module';
import { SystemNotificationsModule } from './system-notifications/system-notifications.module';
import { CalendarSeasonsModule } from './calendar-seasons/calendar-seasons.module';
import { HealthModule } from './health/health.module';
import { WebsiteModule } from './website/website.module';
import { AgendaModule } from './agenda/agenda.module';
import { DistrictIndicatorsModule } from './district-indicators/district-indicators.module';
import { VisitorsModule } from './visitors/visitors.module';
import { ParentMeetingsModule } from './parent-meetings/parent-meetings.module';
import { SurveysModule } from './surveys/surveys.module';
import { WhatsappMessagesModule } from './whatsapp-messages/whatsapp-messages.module';
import { StudentObservationsModule } from './student-observations/student-observations.module';
import { EarlyAlertsModule } from './early-alerts/early-alerts.module';
import { DailyDigestModule } from './daily-digest/daily-digest.module';
import { WeeklyDigestModule } from './weekly-digest/weekly-digest.module';
import { SchoolEventsModule } from './school-events/school-events.module';
import { TeacherComplianceModule } from './teacher-compliance/teacher-compliance.module';
import { GradeComparisonModule } from './grade-comparison/grade-comparison.module';
import { CourseAdvisorModule } from './course-advisor/course-advisor.module';
import { KeyMomentsModule } from './key-moments/key-moments.module';
import { FilesModule } from './files/files.module';

@Module({
  imports: [
    InfrastructureModule, // 🛠️ Toda la magia y configuración técnica está aislada aquí
    CommonModule,
    RealtimeModule,
    SystemNotificationsModule,
    // 🏫 Dominios de Negocio
    UsersModule,
    AuthModule,
    DelegationsModule,
    InstitutionsModule,
    AcademicYearsModule,
    ClassroomsModule,
    SubjectsModule,
    TeacherAssignmentsModule,
    TimetablesModule,
    StudentsModule,
    EnrollmentsModule,
    PhysicalSpacesModule,
    DataUpdatesModule,
    GuardiansModule,
    IdentityModule,
    AttendanceModule,
    ClassPeriodsModule,
    GradesModule,
    TrimestersModule,
    AuditModule,
    DashboardModule,
    ReportsModule,
    DeparturesModule,
    DisciplineModule,
    AnnualClosureModule,
    CalendarSeasonsModule,
    WebsiteModule,
    HealthModule,
    EarlyAlertsModule,
    StudentObservationsModule,
    AgendaModule,
    ParentMeetingsModule,
    SurveysModule,
    VisitorsModule,
    DistrictIndicatorsModule,
    WhatsappMessagesModule,
    TeacherComplianceModule,
    GradeComparisonModule,
    DailyDigestModule,
    WeeklyDigestModule,
    SchoolEventsModule,
    CourseAdvisorModule,
    KeyMomentsModule,
    FilesModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}

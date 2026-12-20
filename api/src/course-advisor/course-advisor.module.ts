import { Module } from "@nestjs/common";
import { EarlyAlertsModule } from "../early-alerts/early-alerts.module";
import { PrismaModule } from "../prisma/prisma.module";
import { CourseAdvisorController } from "./course-advisor.controller";
import { CourseAdvisorService } from "./course-advisor.service";

@Module({
  imports: [PrismaModule, EarlyAlertsModule],
  controllers: [CourseAdvisorController],
  providers: [CourseAdvisorService],
})
export class CourseAdvisorModule {}

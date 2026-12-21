import { Module } from "@nestjs/common";
import { CalendarSeasonsModule } from "../calendar-seasons/calendar-seasons.module";
import { PrismaModule } from "../prisma/prisma.module";
import { TeacherComplianceController } from "./teacher-compliance.controller";
import { TeacherComplianceService } from "./teacher-compliance.service";

@Module({
  imports: [PrismaModule, CalendarSeasonsModule],
  controllers: [TeacherComplianceController],
  providers: [TeacherComplianceService],
  exports: [TeacherComplianceService],
})
export class TeacherComplianceModule {}

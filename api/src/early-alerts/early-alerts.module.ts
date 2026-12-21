import { Module } from "@nestjs/common";
import { PrismaModule } from "../prisma/prisma.module";
import { EarlyAlertsController } from "./early-alerts.controller";
import { EarlyAlertsService } from "./early-alerts.service";
import { TeacherRiskService } from "./teacher-risk.service";

@Module({
  imports: [PrismaModule],
  controllers: [EarlyAlertsController],
  providers: [EarlyAlertsService, TeacherRiskService],
  exports: [EarlyAlertsService, TeacherRiskService],
})
export class EarlyAlertsModule {}

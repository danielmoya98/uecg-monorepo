import { Module } from "@nestjs/common";
import { PrismaModule } from "../prisma/prisma.module";
import { EarlyAlertsController } from "./early-alerts.controller";
import { EarlyAlertsService } from "./early-alerts.service";

@Module({
  imports: [PrismaModule],
  controllers: [EarlyAlertsController],
  providers: [EarlyAlertsService],
  exports: [EarlyAlertsService],
})
export class EarlyAlertsModule {}

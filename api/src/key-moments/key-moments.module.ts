import { Module } from "@nestjs/common";
import { EarlyAlertsModule } from "../early-alerts/early-alerts.module";
import { PrismaModule } from "../prisma/prisma.module";
import { KeyMomentsController } from "./key-moments.controller";
import { KeyMomentsService } from "./key-moments.service";

@Module({
  imports: [PrismaModule, EarlyAlertsModule],
  controllers: [KeyMomentsController],
  providers: [KeyMomentsService],
})
export class KeyMomentsModule {}

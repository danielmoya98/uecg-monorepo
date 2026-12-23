import { Module } from "@nestjs/common";
import { PrismaModule } from "../prisma/prisma.module";
import { SystemNotificationsModule } from "../system-notifications/system-notifications.module";
import { SurveysController } from "./surveys.controller";
import { SurveysService } from "./surveys.service";

@Module({
  imports: [PrismaModule, SystemNotificationsModule],
  controllers: [SurveysController],
  providers: [SurveysService],
})
export class SurveysModule {}

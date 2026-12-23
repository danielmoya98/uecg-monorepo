import { BullModule } from "@nestjs/bullmq";
import { Module } from "@nestjs/common";
import { HealthController } from "./health.controller";

@Module({
  imports: [BullModule.registerQueue({ name: "notifications-queue" })],
  controllers: [HealthController],
})
export class HealthModule {}

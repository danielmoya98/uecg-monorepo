import { Module } from "@nestjs/common";
import { EarlyAlertsModule } from "../early-alerts/early-alerts.module";
import { PrismaModule } from "../prisma/prisma.module";
import { WhatsappMessagesController } from "./whatsapp-messages.controller";
import { WhatsappMessagesService } from "./whatsapp-messages.service";

@Module({
  imports: [PrismaModule, EarlyAlertsModule],
  controllers: [WhatsappMessagesController],
  providers: [WhatsappMessagesService],
})
export class WhatsappMessagesModule {}

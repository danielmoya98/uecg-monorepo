import { Module } from "@nestjs/common";
import { CommonModule } from "../common/common.module";
import { PrismaModule } from "../prisma/prisma.module";
import { VisitorsController } from "./visitors.controller";
import { VisitorsService } from "./visitors.service";

@Module({
  imports: [PrismaModule, CommonModule],
  controllers: [VisitorsController],
  providers: [VisitorsService],
})
export class VisitorsModule {}

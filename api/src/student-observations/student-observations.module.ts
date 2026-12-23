import { Module } from "@nestjs/common";
import { PrismaModule } from "../prisma/prisma.module";
import { StudentObservationsController } from "./student-observations.controller";
import { StudentObservationsService } from "./student-observations.service";

@Module({
  imports: [PrismaModule],
  controllers: [StudentObservationsController],
  providers: [StudentObservationsService],
})
export class StudentObservationsModule {}

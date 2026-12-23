import { Module } from "@nestjs/common";
import { PrismaModule } from "../prisma/prisma.module";
import { GradeComparisonController } from "./grade-comparison.controller";
import { GradeComparisonService } from "./grade-comparison.service";

@Module({
  imports: [PrismaModule],
  controllers: [GradeComparisonController],
  providers: [GradeComparisonService],
})
export class GradeComparisonModule {}

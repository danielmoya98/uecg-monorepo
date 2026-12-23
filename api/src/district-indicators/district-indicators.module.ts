import { Module } from "@nestjs/common";
import { PrismaModule } from "../prisma/prisma.module";
import { DistrictIndicatorsController } from "./district-indicators.controller";
import { DistrictIndicatorsService } from "./district-indicators.service";

@Module({
  imports: [PrismaModule],
  controllers: [DistrictIndicatorsController],
  providers: [DistrictIndicatorsService],
})
export class DistrictIndicatorsModule {}

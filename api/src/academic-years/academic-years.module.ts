import { Module } from "@nestjs/common";
import { AcademicYearsService } from "./academic-years.service";
import { CloneStructureService } from "./clone-structure.service";
import { AcademicYearsController } from "./academic-years.controller";
import { TrimestersModule } from "../trimesters/trimesters.module";

@Module({
  imports: [TrimestersModule],
  controllers: [AcademicYearsController],
  providers: [AcademicYearsService, CloneStructureService],
  exports: [AcademicYearsService],
})
export class AcademicYearsModule {}

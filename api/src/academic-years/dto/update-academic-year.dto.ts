import { OmitType, PartialType } from "@nestjs/swagger";
import { CreateAcademicYearDto } from "./create-academic-year.dto";

/** El modo de calificación se fija al crear la gestión y no se edita. */
export class UpdateAcademicYearDto extends PartialType(
  OmitType(CreateAcademicYearDto, ["gradingMode"] as const),
) {}

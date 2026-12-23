import { PickType } from "@nestjs/swagger";
import { CreateSubstitutionDto } from "./create-substitution.dto";

export class SubstituteSuggestionsDto extends PickType(CreateSubstitutionDto, [
  "teacherAssignmentId",
  "startDate",
  "endDate",
] as const) {}

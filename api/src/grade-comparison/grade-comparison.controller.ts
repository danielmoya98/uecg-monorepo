import {
  Controller,
  Get,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";
import { ApiCookieAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { SystemPermissions } from "../auth/constants/permissions.constant";
import { RequirePermissions } from "../auth/decorators/permissions.decorator";
import { PermissionsGuard } from "../auth/guards/permissions.guard";
import { GradeComparisonService } from "./grade-comparison.service";

@ApiTags("Comparar notas")
@ApiCookieAuth("uecg_access_token")
@UseGuards(AuthGuard("jwt"), PermissionsGuard)
@Controller("grade-comparison")
export class GradeComparisonController {
  constructor(private readonly service: GradeComparisonService) {}

  @Get()
  // Solo Dirección: compara los resultados de cada docente.
  @RequirePermissions(SystemPermissions.MANAGE_ALL_TEACHER_ASSIGNMENT)
  @ApiOperation({
    summary: "Promedios, reprobados y dispersión por curso y materia",
  })
  compare(
    @Query("academicYearId", new ParseUUIDPipe({ optional: true }))
    academicYearId?: string,
  ) {
    return this.service.compare(academicYearId);
  }
}

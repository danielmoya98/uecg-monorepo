import { Controller, Get, UseGuards } from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";
import { ApiCookieAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { SystemPermissions } from "../auth/constants/permissions.constant";
import { RequirePermissions } from "../auth/decorators/permissions.decorator";
import { PermissionsGuard } from "../auth/guards/permissions.guard";
import { TeacherComplianceService } from "./teacher-compliance.service";

@ApiTags("Cumplimiento docente")
@ApiCookieAuth("uecg_access_token")
@UseGuards(AuthGuard("jwt"), PermissionsGuard)
@Controller("teacher-compliance")
export class TeacherComplianceController {
  constructor(private readonly service: TeacherComplianceService) {}

  @Get()
  // Solo Dirección: es información laboral de cada docente.
  @RequirePermissions(SystemPermissions.MANAGE_ALL_TEACHER_ASSIGNMENT)
  @ApiOperation({
    summary: "Clases sin asistencia y notas pendientes por docente",
  })
  list() {
    return this.service.list();
  }
}

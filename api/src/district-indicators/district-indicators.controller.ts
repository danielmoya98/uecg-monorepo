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
import { DistrictIndicatorsService } from "./district-indicators.service";

@ApiTags("Indicadores para la Distrital")
@ApiCookieAuth("uecg_access_token")
@UseGuards(AuthGuard("jwt"), PermissionsGuard)
@Controller("district-indicators")
export class DistrictIndicatorsController {
  constructor(private readonly service: DistrictIndicatorsService) {}

  @Get()
  @RequirePermissions(SystemPermissions.READ_ALL_ENROLLMENT)
  @ApiOperation({
    summary: "Matrícula, abandono y aprobación por grado y sexo",
  })
  get(
    @Query("academicYearId", new ParseUUIDPipe({ optional: true }))
    academicYearId?: string,
  ) {
    return this.service.get(academicYearId);
  }
}

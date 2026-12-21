import { Body, Controller, Get, Patch, UseGuards } from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";
import { ApiCookieAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { SystemPermissions } from "../auth/constants/permissions.constant";
import { RequirePermissions } from "../auth/decorators/permissions.decorator";
import { PermissionsGuard } from "../auth/guards/permissions.guard";
import { DailyDigestService } from "./daily-digest.service";
import { UpdateDigestSettingsDto } from "./update-digest-settings.dto";

@ApiTags("Resumen diario")
@ApiCookieAuth("uecg_access_token")
@UseGuards(AuthGuard("jwt"), PermissionsGuard)
@RequirePermissions(SystemPermissions.MANAGE_ALL_INSTITUTION)
@Controller("daily-digest")
export class DailyDigestController {
  constructor(private readonly service: DailyDigestService) {}

  @Get()
  @ApiOperation({ summary: "Ajustes del resumen diario y vista previa de hoy" })
  get() {
    return this.service.get();
  }

  @Patch()
  @ApiOperation({ summary: "Enciende, apaga o cambia la hora del resumen" })
  update(@Body() dto: UpdateDigestSettingsDto) {
    return this.service.updateSettings(dto);
  }
}

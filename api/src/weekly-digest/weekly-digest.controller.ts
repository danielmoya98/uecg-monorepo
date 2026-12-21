import { Body, Controller, Get, Patch, Req, UseGuards } from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";
import { ApiCookieAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { SystemPermissions } from "../auth/constants/permissions.constant";
import { RequirePermissions } from "../auth/decorators/permissions.decorator";
import { PermissionsGuard } from "../auth/guards/permissions.guard";
import { MyWeeklyDigestDto, UpdateWeeklyDigestDto } from "./weekly-digest.dto";
import { WeeklyDigestService } from "./weekly-digest.service";

type AuthRequest = { user: { userId: string } };

@ApiTags("Resumen semanal para tutores")
@ApiCookieAuth("uecg_access_token")
@UseGuards(AuthGuard("jwt"), PermissionsGuard)
@Controller("weekly-digest")
export class WeeklyDigestController {
  constructor(private readonly service: WeeklyDigestService) {}

  @Get()
  @RequirePermissions(SystemPermissions.MANAGE_ALL_INSTITUTION)
  @ApiOperation({ summary: "Ajustes del colegio y cuántos tutores lo reciben" })
  get() {
    return this.service.get();
  }

  @Patch()
  @RequirePermissions(SystemPermissions.MANAGE_ALL_INSTITUTION)
  @ApiOperation({ summary: "Enciende, apaga o cambia el día y la hora" })
  update(@Body() dto: UpdateWeeklyDigestDto) {
    return this.service.updateSettings(dto);
  }

  @Get("mine")
  @RequirePermissions(SystemPermissions.READ_OWN_GUARDIAN)
  @ApiOperation({ summary: "Si el tutor quiere recibirlo" })
  getMine(@Req() req: AuthRequest) {
    return this.service.getMine(req.user.userId);
  }

  @Patch("mine")
  @RequirePermissions(SystemPermissions.READ_OWN_GUARDIAN)
  @ApiOperation({ summary: "El tutor lo enciende o lo apaga" })
  setMine(@Req() req: AuthRequest, @Body() dto: MyWeeklyDigestDto) {
    return this.service.setMine(req.user.userId, dto.enabled);
  }
}

import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Req,
  UseGuards,
} from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";
import { ApiCookieAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import type { Request } from "express";
import { SystemPermissions } from "../auth/constants/permissions.constant";
import { RequirePermissions } from "../auth/decorators/permissions.decorator";
import { PermissionsGuard } from "../auth/guards/permissions.guard";
import type { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { AlertRulesDto, CreateFollowUpDto } from "./dto/early-alerts.dto";
import { EarlyAlertsService } from "./early-alerts.service";

type AuthRequest = Request & { user: AuthenticatedUser };

@ApiTags("Alertas tempranas")
@ApiCookieAuth("uecg_access_token")
@UseGuards(AuthGuard("jwt"), PermissionsGuard)
@Controller("early-alerts")
export class EarlyAlertsController {
  constructor(private readonly service: EarlyAlertsService) {}

  @Get()
  @RequirePermissions(SystemPermissions.READ_ALL_STUDENT)
  @ApiOperation({ summary: "Estudiantes que necesitan atención y por qué" })
  list(@Req() req: AuthRequest) {
    return this.service.list(req.user);
  }

  @Put("rules")
  @RequirePermissions(SystemPermissions.MANAGE_ALL_INSTITUTION)
  @ApiOperation({ summary: "Cambia desde cuándo se alerta" })
  updateRules(@Body() rules: AlertRulesDto) {
    return this.service.updateRules(rules);
  }

  @Post(":enrollmentId/follow-ups")
  @RequirePermissions(SystemPermissions.READ_ALL_STUDENT)
  @ApiOperation({ summary: "Anota qué se hizo ante una alerta" })
  addFollowUp(
    @Param("enrollmentId", ParseUUIDPipe) enrollmentId: string,
    @Body() { note }: CreateFollowUpDto,
    @Req() req: AuthRequest,
  ) {
    return this.service.addFollowUp(enrollmentId, note, req.user);
  }
}

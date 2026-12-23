import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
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
import { CreateSurveyDto, ReplySurveyDto } from "./surveys.dto";
import { SurveysService } from "./surveys.service";

type AuthRequest = Request & { user: AuthenticatedUser };

/** Encuestas a las familias: las crea quien envía los comunicados (Dirección). */
@ApiTags("Encuestas a las familias")
@ApiCookieAuth("uecg_access_token")
@UseGuards(AuthGuard("jwt"), PermissionsGuard)
@RequirePermissions(SystemPermissions.MANAGE_ALL_NOTICE)
@Controller("surveys")
export class SurveysController {
  constructor(private readonly surveys: SurveysService) {}

  @Get("mine")
  @RequirePermissions(SystemPermissions.READ_OWN_GUARDIAN)
  @ApiOperation({ summary: "Encuestas abiertas para el tutor" })
  mine(@Req() req: AuthRequest) {
    return this.surveys.mine(req.user.userId);
  }

  @Post(":id/reply")
  @RequirePermissions(SystemPermissions.READ_OWN_GUARDIAN)
  @ApiOperation({ summary: "El tutor responde, una sola vez y en anónimo" })
  reply(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: ReplySurveyDto,
    @Req() req: AuthRequest,
  ) {
    return this.surveys.reply(id, dto.optionId, req.user.userId);
  }

  @Get()
  @ApiOperation({ summary: "Encuestas de la gestión activa, con resultados" })
  list() {
    return this.surveys.list();
  }

  @Post()
  @ApiOperation({ summary: "Publica una encuesta y avisa a los tutores" })
  create(@Body() dto: CreateSurveyDto, @Req() req: AuthRequest) {
    return this.surveys.create(dto, req.user.userId);
  }

  @Patch(":id/close")
  @ApiOperation({ summary: "Cierra la encuesta antes de su fecha" })
  close(@Param("id", ParseUUIDPipe) id: string) {
    return this.surveys.close(id);
  }
}

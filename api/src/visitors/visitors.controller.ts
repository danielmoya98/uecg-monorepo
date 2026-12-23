import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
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
import { CreateVisitorDto } from "./visitors.dto";
import { VisitorsService } from "./visitors.service";

type AuthRequest = Request & { user: AuthenticatedUser };

/** Mismos permisos que las salidas: quien atiende la portería registra; Dirección consulta. */
@ApiTags("Visitantes en portería")
@ApiCookieAuth("uecg_access_token")
@UseGuards(AuthGuard("jwt"), PermissionsGuard)
@RequirePermissions(
  SystemPermissions.CREATE_ANY_DEPARTURE,
  SystemPermissions.MANAGE_ALL_DEPARTURE,
)
@Controller("visitors")
export class VisitorsController {
  constructor(private readonly visitors: VisitorsService) {}

  @Get()
  @RequirePermissions(
    SystemPermissions.READ_ALL_DEPARTURE,
    SystemPermissions.MANAGE_ALL_DEPARTURE,
  )
  @ApiOperation({ summary: "Visitantes de un día (por defecto, hoy)" })
  list(@Query("date") date?: string) {
    return this.visitors.list(date);
  }

  @Post()
  @ApiOperation({ summary: "Registra el ingreso de un visitante" })
  create(@Body() dto: CreateVisitorDto, @Req() req: AuthRequest) {
    return this.visitors.create(dto, req.user.userId);
  }

  @Patch(":id/exit")
  @ApiOperation({ summary: "Registra la salida de un visitante" })
  exit(@Param("id", ParseUUIDPipe) id: string, @Req() req: AuthRequest) {
    return this.visitors.exit(id, req.user.userId);
  }
}

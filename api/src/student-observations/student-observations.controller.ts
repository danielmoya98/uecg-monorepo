import {
  Body,
  Controller,
  Delete,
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
import {
  CreateObservationDto,
  UpdateObservationDto,
} from "./dto/student-observations.dto";
import { StudentObservationsService } from "./student-observations.service";

type AuthRequest = Request & { user: AuthenticatedUser };

/** Docentes y Dirección entran; qué ve y qué escribe cada uno lo decide el servicio. */
@ApiTags("Observaciones de seguimiento")
@ApiCookieAuth("uecg_access_token")
@UseGuards(AuthGuard("jwt"), PermissionsGuard)
@RequirePermissions(
  SystemPermissions.UPDATE_OWN_GRADE,
  SystemPermissions.MANAGE_ALL_TEACHER_ASSIGNMENT,
)
@Controller("student-observations")
export class StudentObservationsController {
  constructor(private readonly service: StudentObservationsService) {}

  @Get(":enrollmentId")
  @ApiOperation({ summary: "Observaciones del estudiante que puedes ver" })
  list(
    @Param("enrollmentId", ParseUUIDPipe) enrollmentId: string,
    @Req() req: AuthRequest,
  ) {
    return this.service.list(req.user, enrollmentId);
  }

  @Post(":enrollmentId")
  @ApiOperation({ summary: "Anota una observación (docente o asesor)" })
  create(
    @Param("enrollmentId", ParseUUIDPipe) enrollmentId: string,
    @Body() dto: CreateObservationDto,
    @Req() req: AuthRequest,
  ) {
    return this.service.create(req.user, enrollmentId, dto);
  }

  @Patch(":id")
  @ApiOperation({ summary: "Corrige la propia, dentro de las 24 horas" })
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateObservationDto,
    @Req() req: AuthRequest,
  ) {
    return this.service.update(req.user, id, dto);
  }

  @Delete(":id")
  @ApiOperation({ summary: "Borra la propia, dentro de las 24 horas" })
  remove(@Param("id", ParseUUIDPipe) id: string, @Req() req: AuthRequest) {
    return this.service.remove(req.user, id);
  }
}

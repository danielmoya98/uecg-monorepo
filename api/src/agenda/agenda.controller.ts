import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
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
import { CreateAgendaItemDto } from "./agenda.dto";
import { AgendaService } from "./agenda.service";

type AuthRequest = Request & { user: AuthenticatedUser };

/** Los docentes anotan en sus materias; el estudiante y su tutor solo leen. */
@ApiTags("Agenda de exámenes y tareas")
@ApiCookieAuth("uecg_access_token")
@UseGuards(AuthGuard("jwt"), PermissionsGuard)
@RequirePermissions(
  SystemPermissions.UPDATE_OWN_GRADE,
  SystemPermissions.MANAGE_ALL,
)
@Controller("agenda")
export class AgendaController {
  constructor(private readonly service: AgendaService) {}

  @Get("mine")
  @RequirePermissions(
    SystemPermissions.READ_OWN_GRADE,
    SystemPermissions.READ_OWN_STUDENT,
  )
  @ApiOperation({ summary: "Lo que viene para el estudiante en sesión" })
  mine(@Req() req: AuthRequest) {
    return this.service.mine(req.user);
  }

  @Get("student/:studentId")
  @RequirePermissions(
    SystemPermissions.READ_OWN_GUARDIAN,
    SystemPermissions.READ_ALL_GRADE,
  )
  @ApiOperation({ summary: "Lo que viene para un hijo" })
  forStudent(
    @Param("studentId", ParseUUIDPipe) studentId: string,
    @Req() req: AuthRequest,
  ) {
    return this.service.forStudent(studentId, req.user);
  }

  @Get("assignments/:id")
  @ApiOperation({ summary: "Lo anotado en una materia, desde hoy" })
  forAssignment(
    @Param("id", ParseUUIDPipe) id: string,
    @Req() req: AuthRequest,
  ) {
    return this.service.forAssignment(id, req.user);
  }

  @Post("assignments/:id")
  @ApiOperation({ summary: "Anota un examen o una tarea y avisa al curso" })
  create(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: CreateAgendaItemDto,
    @Req() req: AuthRequest,
  ) {
    return this.service.create(id, dto, req.user);
  }

  @Delete(":id")
  @ApiOperation({ summary: "Quita algo de la agenda" })
  remove(@Param("id", ParseUUIDPipe) id: string, @Req() req: AuthRequest) {
    return this.service.remove(id, req.user);
  }
}

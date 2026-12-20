import {
  Body,
  Controller,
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
import { CreateFollowUpDto } from "../early-alerts/dto/early-alerts.dto";
import { CourseAdvisorService } from "./course-advisor.service";

type AuthRequest = Request & { user: AuthenticatedUser };

/** El permiso es el del docente; qué curso puede ver lo decide `Classroom.advisorId`. */
@ApiTags("Asesor de curso")
@ApiCookieAuth("uecg_access_token")
@UseGuards(AuthGuard("jwt"), PermissionsGuard)
@RequirePermissions(SystemPermissions.READ_OWN_ENROLLMENT)
@Controller("my-classroom")
export class CourseAdvisorController {
  constructor(private readonly service: CourseAdvisorService) {}

  @Get()
  @ApiOperation({
    summary: "Cursos de la gestión activa que asesora el docente",
  })
  classrooms(@Req() req: AuthRequest) {
    return this.service.classrooms(req.user.userId);
  }

  @Get("students/:enrollmentId")
  @ApiOperation({
    summary:
      "Notas, asistencia y conducta de un estudiante del curso asesorado",
  })
  student(
    @Param("enrollmentId", ParseUUIDPipe) enrollmentId: string,
    @Req() req: AuthRequest,
  ) {
    return this.service.student(req.user.userId, enrollmentId);
  }

  @Post("students/:enrollmentId/notes")
  @ApiOperation({ summary: "Nota del asesor para Dirección" })
  addNote(
    @Param("enrollmentId", ParseUUIDPipe) enrollmentId: string,
    @Body() { note }: CreateFollowUpDto,
    @Req() req: AuthRequest,
  ) {
    return this.service.addNote(req.user.userId, enrollmentId, note);
  }

  @Get(":classroomId")
  @ApiOperation({ summary: "Estudiantes del curso asesorado con su resumen" })
  students(
    @Param("classroomId", ParseUUIDPipe) classroomId: string,
    @Req() req: AuthRequest,
  ) {
    return this.service.students(req.user.userId, classroomId);
  }
}

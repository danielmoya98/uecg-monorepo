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
import {
  CreateParentMeetingDto,
  MeetingAttendanceDto,
  ReplyParentMeetingDto,
} from "./parent-meetings.dto";
import { ParentMeetingsService } from "./parent-meetings.service";

type AuthRequest = Request & { user: AuthenticatedUser };

/** Con el permiso del docente se entra; a qué curso convoca lo decide `Classroom.advisorId`. */
@ApiTags("Reuniones de padres")
@ApiCookieAuth("uecg_access_token")
@UseGuards(AuthGuard("jwt"), PermissionsGuard)
@RequirePermissions(
  SystemPermissions.MANAGE_ALL_CITATION,
  SystemPermissions.READ_OWN_ENROLLMENT,
)
@Controller("parent-meetings")
export class ParentMeetingsController {
  constructor(private readonly meetings: ParentMeetingsService) {}

  @Get("mine")
  @RequirePermissions(SystemPermissions.READ_OWN_GUARDIAN)
  @ApiOperation({ summary: "Próximas reuniones del tutor, con su respuesta" })
  mine(@Req() req: AuthRequest) {
    return this.meetings.mine(req.user);
  }

  @Patch(":id/reply")
  @RequirePermissions(SystemPermissions.READ_OWN_GUARDIAN)
  @ApiOperation({ summary: "El tutor confirma si asistirá" })
  reply(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: ReplyParentMeetingDto,
    @Req() req: AuthRequest,
  ) {
    return this.meetings.reply(id, dto, req.user);
  }

  @Get()
  @ApiOperation({ summary: "Reuniones de la gestión activa" })
  list(@Req() req: AuthRequest) {
    return this.meetings.list(req.user);
  }

  @Post()
  @ApiOperation({ summary: "Convoca una reunión y avisa a los tutores" })
  create(@Body() dto: CreateParentMeetingDto, @Req() req: AuthRequest) {
    return this.meetings.create(dto, req.user);
  }

  @Get(":id")
  @ApiOperation({ summary: "Familias convocadas, respuestas y asistencia" })
  detail(@Param("id", ParseUUIDPipe) id: string, @Req() req: AuthRequest) {
    return this.meetings.detail(id, req.user);
  }

  @Patch(":id/cancel")
  @ApiOperation({ summary: "Cancela la reunión y avisa a los tutores" })
  cancel(@Param("id", ParseUUIDPipe) id: string, @Req() req: AuthRequest) {
    return this.meetings.cancel(id, req.user);
  }

  @Patch(":id/attendance")
  @ApiOperation({ summary: "Marca si un tutor asistió" })
  setAttendance(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: MeetingAttendanceDto,
    @Req() req: AuthRequest,
  ) {
    return this.meetings.setAttendance(id, dto, req.user);
  }
}

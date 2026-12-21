import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";
import { ApiCookieAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { SystemPermissions } from "../auth/constants/permissions.constant";
import { RequirePermissions } from "../auth/decorators/permissions.decorator";
import { PermissionsGuard } from "../auth/guards/permissions.guard";
import { UpdateDigestSettingsDto } from "../daily-digest/update-digest-settings.dto";
import { EventRemindersService } from "./event-reminders.service";
import { CreateSchoolEventDto } from "./school-event.dto";
import { SchoolEventsService } from "./school-events.service";

@ApiTags("Eventos del calendario")
@ApiCookieAuth("uecg_access_token")
@UseGuards(AuthGuard("jwt"), PermissionsGuard)
@RequirePermissions(SystemPermissions.MANAGE_ALL_CALENDAR_SEASON)
@Controller("school-events")
export class SchoolEventsController {
  constructor(
    private readonly events: SchoolEventsService,
    private readonly reminders: EventRemindersService,
  ) {}

  @Get("reminders")
  @RequirePermissions(SystemPermissions.MANAGE_ALL_INSTITUTION)
  @ApiOperation({ summary: "Ajustes del recordatorio y lo que avisaría hoy" })
  getReminders() {
    return this.reminders.get();
  }

  @Patch("reminders")
  @RequirePermissions(SystemPermissions.MANAGE_ALL_INSTITUTION)
  @ApiOperation({ summary: "Enciende, apaga o cambia la hora" })
  updateReminders(@Body() dto: UpdateDigestSettingsDto) {
    return this.reminders.updateSettings(dto);
  }

  @Get()
  @ApiOperation({ summary: "Eventos de una gestión" })
  list(@Query("academicYearId", ParseUUIDPipe) academicYearId: string) {
    return this.events.list(academicYearId);
  }

  @Post()
  @ApiOperation({ summary: "Anota un evento en el calendario" })
  create(@Body() dto: CreateSchoolEventDto) {
    return this.events.create(dto);
  }

  @Delete(":id")
  @ApiOperation({ summary: "Quita un evento del calendario" })
  remove(@Param("id", ParseUUIDPipe) id: string) {
    return this.events.remove(id);
  }
}

import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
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
import {
  UpdateWhatsappTemplateDto,
  WhatsappDraftsQueryDto,
} from "./whatsapp-messages.dto";
import { WhatsappMessagesService } from "./whatsapp-messages.service";

@ApiTags("Mensajes de WhatsApp")
@ApiCookieAuth("uecg_access_token")
@UseGuards(AuthGuard("jwt"), PermissionsGuard)
@Controller("whatsapp-messages")
export class WhatsappMessagesController {
  constructor(private readonly messages: WhatsappMessagesService) {}

  @Get("templates")
  @RequirePermissions(SystemPermissions.MANAGE_ALL_INSTITUTION)
  @ApiOperation({ summary: "Textos de los mensajes" })
  templates() {
    return this.messages.templates();
  }

  @Patch("templates/:kind")
  @RequirePermissions(SystemPermissions.MANAGE_ALL_INSTITUTION)
  @ApiOperation({ summary: "Cambia el texto de un mensaje" })
  update(@Param("kind") kind: string, @Body() dto: UpdateWhatsappTemplateDto) {
    return this.messages.updateTemplate(kind, dto.body);
  }

  /** Lleva el celular de los tutores: solo quien ya lo ve en citaciones o tutores vinculados. */
  @Get("students/:studentId")
  @RequirePermissions(
    SystemPermissions.MANAGE_ALL_CITATION,
    SystemPermissions.MANAGE_ALL_DISCIPLINE,
    SystemPermissions.MANAGE_ALL_GUARDIAN_LINK,
  )
  @ApiOperation({
    summary: "Mensajes listos para los tutores de un estudiante",
  })
  drafts(
    @Param("studentId", ParseUUIDPipe) studentId: string,
    @Query() query: WhatsappDraftsQueryDto,
    @Req() req: Request & { user: AuthenticatedUser },
  ) {
    return this.messages.drafts(studentId, query, req.user);
  }
}

import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";
import {
  ApiConsumes,
  ApiCookieAuth,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import type { Response } from "express";
import { SystemPermissions } from "../auth/constants/permissions.constant";
import { RequirePermissions } from "../auth/decorators/permissions.decorator";
import { PermissionsGuard } from "../auth/guards/permissions.guard";
import { documentUpload } from "../files/document";
import { type AuthRequest, DocumentsService } from "../files/documents.service";
import { FilesService } from "../files/files.service";
import { HomeworkFeedbackDto, SubmitHomeworkDto } from "./agenda.dto";
import { HomeworkService } from "./homework.service";

/** El docente las crea desde la agenda; aquí se entregan y se revisan. */
@ApiTags("Tareas en línea")
@ApiCookieAuth("uecg_access_token")
@UseGuards(AuthGuard("jwt"), PermissionsGuard)
@RequirePermissions(
  SystemPermissions.UPDATE_OWN_GRADE,
  SystemPermissions.MANAGE_ALL,
)
@Controller("homework")
export class HomeworkController {
  constructor(
    private readonly service: HomeworkService,
    private readonly files: FilesService,
    private readonly documents: DocumentsService,
  ) {}

  @Get("mine")
  @RequirePermissions(
    SystemPermissions.READ_OWN_GRADE,
    SystemPermissions.READ_OWN_STUDENT,
  )
  @ApiOperation({ summary: "Tareas en línea del estudiante en sesión" })
  mine(@Req() req: AuthRequest) {
    return this.service.mine(req.user);
  }

  @Get("student/:studentId")
  @RequirePermissions(
    SystemPermissions.READ_OWN_GUARDIAN,
    SystemPermissions.READ_ALL_GRADE,
  )
  @ApiOperation({ summary: "Tareas en línea de un hijo" })
  forStudent(
    @Param("studentId", ParseUUIDPipe) studentId: string,
    @Req() req: AuthRequest,
  ) {
    return this.service.forStudent(studentId, req.user);
  }

  @Get("assignments/:id")
  @ApiOperation({ summary: "Tareas en línea de una materia" })
  forAssignment(
    @Param("id", ParseUUIDPipe) id: string,
    @Req() req: AuthRequest,
  ) {
    return this.service.forAssignment(id, req.user);
  }

  @Get("submissions/:id/document")
  @RequirePermissions(
    SystemPermissions.READ_OWN_GRADE,
    SystemPermissions.READ_OWN_STUDENT,
    SystemPermissions.READ_OWN_GUARDIAN,
    SystemPermissions.UPDATE_OWN_GRADE,
    SystemPermissions.READ_ALL_GRADE,
  )
  @ApiOperation({ summary: "Abre el documento de una entrega" })
  async openDocument(
    @Param("id", ParseUUIDPipe) id: string,
    @Req() req: AuthRequest,
    @Res() res: Response,
  ) {
    return this.documents.send(
      await this.service.documentId(id, req.user),
      req,
      res,
      {
        category: "CALIFICACIONES",
        action: "HOMEWORK_DOCUMENT_OPEN",
        description: "Abrió el archivo de una tarea entregada",
      },
    );
  }

  @Delete("submissions/:id/document")
  @ApiOperation({ summary: "Elimina el archivo; la entrega se conserva" })
  async removeDocument(
    @Param("id", ParseUUIDPipe) id: string,
    @Req() req: AuthRequest,
  ) {
    return this.documents.remove(
      await this.service.removableDocumentId(id, req.user),
    );
  }

  @Post("submissions/:id/feedback")
  @ApiOperation({ summary: "Comenta una entrega y avisa al estudiante" })
  giveFeedback(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: HomeworkFeedbackDto,
    @Req() req: AuthRequest,
  ) {
    return this.service.giveFeedback(id, dto.feedback, req.user);
  }

  @Get(":id/submissions")
  @ApiOperation({ summary: "Quién entregó y quién falta" })
  submissions(@Param("id", ParseUUIDPipe) id: string, @Req() req: AuthRequest) {
    return this.service.submissions(id, req.user);
  }

  @Post(":id/submission")
  @RequirePermissions(
    SystemPermissions.READ_OWN_GRADE,
    SystemPermissions.READ_OWN_STUDENT,
  )
  @UseInterceptors(documentUpload())
  @ApiConsumes("application/json", "multipart/form-data")
  @ApiOperation({ summary: "El estudiante entrega su tarea, o la cambia" })
  submit(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: SubmitHomeworkDto,
    @Req() req: AuthRequest,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.service.submit(
      id,
      dto,
      req.user,
      file && (() => this.files.save("HOMEWORK", file.buffer, req.user.userId)),
    );
  }
}

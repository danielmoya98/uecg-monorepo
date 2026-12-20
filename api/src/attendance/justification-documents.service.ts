import { Injectable, NotFoundException } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import type { Request, Response } from "express";
import type { AuditEvent } from "../audit/interfaces/audit-event.interface";
import type { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { FilesService } from "../files/files.service";
import { PrismaService } from "../prisma/prisma.service";

export type AuthRequest = Request & { user: AuthenticatedUser };

/** Certificado adjunto a una justificación. El permiso lo revisa cada controlador antes de llamar. */
@Injectable()
export class JustificationDocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly files: FilesService,
    private readonly events: EventEmitter2,
  ) {}

  /** Con `studentId`, solo si la justificación es de ese estudiante. */
  async send(id: string, req: AuthRequest, res: Response, studentId?: string) {
    const { data, contentType } = await this.files.read(
      await this.fileId(id, studentId),
    );
    // La auditoría general no registra lecturas; abrir el documento de un menor sí debe constar.
    this.events.emit("system.audit.log", {
      userId: req.user.userId,
      actorRole: req.user.role,
      actorLabel: req.user.email,
      category: "ASISTENCIA",
      action: "JUSTIFICATION_DOCUMENT_OPEN",
      description: "Abrió el certificado de una justificación",
      method: req.method,
      route: req.originalUrl,
      statusCode: 200,
      ipAddress: req.ip ?? "",
      userAgent: req.headers["user-agent"] ?? "Unknown",
      timestamp: new Date(),
    } satisfies AuditEvent);
    res
      .set({
        "Content-Type": contentType,
        "Content-Disposition": "inline",
        "Cache-Control": "private, no-store",
      })
      .send(data);
  }

  async remove(id: string) {
    await this.files.remove(await this.fileId(id));
    return { message: "Certificado eliminado." };
  }

  private async fileId(id: string, studentId?: string) {
    const found = await this.prisma.attendanceJustification.findFirst({
      where: { id, ...(studentId ? { enrollment: { studentId } } : {}) },
      select: { documentFileId: true },
    });
    if (!found?.documentFileId)
      throw new NotFoundException("Esta justificación no tiene certificado.");
    return found.documentFileId;
  }
}

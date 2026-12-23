import { Injectable, NotFoundException } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import type { Request, Response } from "express";
import type { AuditEvent } from "../audit/interfaces/audit-event.interface";
import type { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { FilesService } from "./files.service";

export type AuthRequest = Request & { user: AuthenticatedUser };

/**
 * Entrega y borra los documentos de los módulos. El permiso lo revisa cada módulo antes de llamar:
 * aquí llega el archivo que esa persona ya puede ver, o `null` si no hay.
 */
@Injectable()
export class DocumentsService {
  constructor(
    private readonly files: FilesService,
    private readonly events: EventEmitter2,
  ) {}

  /** La auditoría general no registra lecturas; abrir el documento de un menor sí debe constar. */
  async send(
    fileId: string | null | undefined,
    req: AuthRequest,
    res: Response,
    audit: Pick<AuditEvent, "category" | "action" | "description">,
  ) {
    const { data, contentType } = await this.files.read(this.required(fileId));
    this.events.emit("system.audit.log", {
      userId: req.user.userId,
      actorRole: req.user.role,
      actorLabel: req.user.email,
      ...audit,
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

  async remove(fileId: string | null | undefined) {
    await this.files.remove(this.required(fileId));
    return { message: "Documento eliminado." };
  }

  private required(fileId: string | null | undefined) {
    if (!fileId) throw new NotFoundException("No tiene un documento adjunto.");
    return fileId;
  }
}

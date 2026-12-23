import { Injectable, NotFoundException } from "@nestjs/common";
import type { Response } from "express";
import { type AuthRequest, DocumentsService } from "../files/documents.service";
import { PrismaService } from "../prisma/prisma.service";

export type { AuthRequest };

/** Certificado adjunto a una justificación. El permiso lo revisa cada controlador antes de llamar. */
@Injectable()
export class JustificationDocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly documents: DocumentsService,
  ) {}

  /** Con `studentId`, solo si la justificación es de ese estudiante. */
  async send(id: string, req: AuthRequest, res: Response, studentId?: string) {
    await this.documents.send(await this.fileId(id, studentId), req, res, {
      category: "ASISTENCIA",
      action: "JUSTIFICATION_DOCUMENT_OPEN",
      description: "Abrió el certificado de una justificación",
    });
  }

  async remove(id: string) {
    await this.documents.remove(await this.fileId(id));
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

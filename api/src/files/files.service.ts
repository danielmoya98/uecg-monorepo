import {
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { randomUUID } from "crypto";
import type { StoredFile } from "../../prisma/generated/client";
import { EncryptionService } from "../common/services/encryption.service";
import { PrismaService } from "../prisma/prisma.service";
import { type CleanDocument, cleanDocument } from "./document";
import { FileStorage } from "./storage/file-storage";

/** De qué módulo es el archivo. */
export type FileKind =
  | "JUSTIFICATION"
  | "CITATION"
  | "GRADE_CHANGE"
  | "HOMEWORK"
  | "WEBSITE";

const DAY = 86_400_000;

/**
 * Archivos de los módulos, cifrados. Nunca se llega a ellos por un enlace del almacén: los entrega
 * la API, después de que el módulo dueño revise el permiso.
 */
@Injectable()
export class FilesService {
  private readonly logger = new Logger(FilesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: FileStorage,
    private readonly encryption: EncryptionService,
  ) {}

  async save(
    kind: FileKind,
    input: Buffer,
    userId: string,
  ): Promise<StoredFile> {
    return this.store(kind, await cleanDocument(input), userId);
  }

  /** Guarda un archivo que ya pasó por `document.ts`. */
  async store(
    kind: FileKind,
    { data, contentType }: CleanDocument,
    userId: string,
  ): Promise<StoredFile> {
    const storageKey = `${kind.toLowerCase()}/${new Date().getFullYear()}/${randomUUID()}`;
    await this.storage.put(storageKey, this.encryption.encryptBytes(data));
    try {
      return await this.prisma.storedFile.create({
        data: {
          kind,
          storageKey,
          contentType,
          size: data.length,
          uploadedById: userId,
        },
      });
    } catch (e) {
      await this.storage.remove(storageKey).catch(() => undefined);
      throw e;
    }
  }

  async read(id: string): Promise<{ data: Buffer; contentType: string }> {
    const file = await this.prisma.storedFile.findUnique({ where: { id } });
    const stored = file && (await this.storage.get(file.storageKey));
    if (!file || !stored) {
      // Pasa al copiar la base a otro entorno sin copiar también los archivos.
      if (file) this.logger.warn(`Falta en el almacén el archivo ${id}`);
      throw new NotFoundException("El archivo ya no está disponible.");
    }
    try {
      return {
        data: this.encryption.decryptBytes(stored),
        contentType: file.contentType,
      };
    } catch (e) {
      this.logger.error(`No se pudo descifrar el archivo ${id}`, e as Error);
      throw new InternalServerErrorException("No se pudo abrir el archivo.");
    }
  }

  /** Primero los bytes: si eso falla, el registro queda y se puede volver a intentar. */
  async remove(id: string) {
    const file = await this.prisma.storedFile.findUnique({ where: { id } });
    if (!file) return;
    await this.storage.remove(file.storageKey);
    await this.prisma.storedFile.deleteMany({ where: { id } });
  }

  /**
   * Borra lo que quedó suelto (se guardó, pero no llegó a adjuntarse) y lo que superó el plazo de
   * conservación. Sin `FILES_RETENTION_DAYS` nada vence: el plazo lo decide el colegio.
   * Las fotos de la landing no vencen: se quitan desde el panel.
   */
  @Cron(CronExpression.EVERY_DAY_AT_4AM)
  async cleanUp() {
    const days = Number(process.env.FILES_RETENTION_DAYS);
    const unattached = { lt: new Date(Date.now() - DAY) };
    const files = await this.prisma.storedFile.findMany({
      where: {
        OR: [
          {
            kind: "JUSTIFICATION",
            justification: null,
            createdAt: unattached,
          },
          { kind: "CITATION", citation: null, createdAt: unattached },
          { kind: "GRADE_CHANGE", gradeChange: null, createdAt: unattached },
          { kind: "HOMEWORK", homework: null, createdAt: unattached },
          { kind: "WEBSITE", websitePhoto: null, createdAt: unattached },
          ...(days > 0
            ? [
                {
                  kind: { not: "WEBSITE" },
                  createdAt: { lt: new Date(Date.now() - days * DAY) },
                },
              ]
            : []),
        ],
      },
      select: { id: true },
    });
    for (const { id } of files)
      await this.remove(id).catch((e) =>
        this.logger.error(`No se pudo borrar el archivo ${id}`, e as Error),
      );
    if (files.length) this.logger.log(`Archivos borrados: ${files.length}`);
  }
}

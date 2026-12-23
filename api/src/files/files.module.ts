import { Global, Logger, Module } from "@nestjs/common";
import { PrismaModule } from "../prisma/prisma.module";
import { DocumentsService } from "./documents.service";
import { FilesService } from "./files.service";
import { FileStorage } from "./storage/file-storage";
import { LocalStorage } from "./storage/local-storage";
import { S3Storage } from "./storage/s3-storage";

const NEON_VARS = [
  "FILES_BUCKET",
  "AWS_ENDPOINT_URL_S3",
  "AWS_REGION",
  "AWS_ACCESS_KEY_ID",
  "AWS_SECRET_ACCESS_KEY",
];

/** `FILES_DRIVER`: `local` (por defecto, carpeta de la PC) o `neon` (en línea). */
export function createStorage(
  env: Record<string, string | undefined>,
): FileStorage {
  const driver = env.FILES_DRIVER || "local";
  if (driver === "neon") {
    const missing = NEON_VARS.filter((name) => !env[name]);
    if (missing.length)
      throw new Error(`FILES_DRIVER=neon necesita: ${missing.join(", ")}`);
    return new S3Storage(env.FILES_BUCKET!);
  }
  if (driver !== "local")
    throw new Error(`FILES_DRIVER no válido: «${driver}» (usa local o neon)`);
  if (env.NODE_ENV === "production")
    new Logger("FilesModule").warn(
      "Los archivos se guardan en el disco del servidor. En un hosting que lo borra al reiniciar (Render gratis) se pierden: usa FILES_DRIVER=neon.",
    );
  return new LocalStorage(env.FILES_DIR || "storage");
}

@Global()
@Module({
  imports: [PrismaModule],
  providers: [
    FilesService,
    DocumentsService,
    { provide: FileStorage, useFactory: () => createStorage(process.env) },
  ],
  exports: [FilesService, DocumentsService],
})
export class FilesModule {}

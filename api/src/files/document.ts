import { BadRequestException } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import sharp from "sharp";

export const MAX_FILE_BYTES = 5 * 1024 * 1024;
/** Alcanza para leer un certificado al ampliarlo. */
const MAX_SIDE = 1600;
const PDF_SIGNATURE = "%PDF-";

export interface CleanDocument {
  data: Buffer;
  contentType: "image/jpeg" | "application/pdf";
}

/** Un archivo en memoria, en el campo `file`. Sin archivo, la petición sigue igual. */
export const documentUpload = () =>
  FileInterceptor("file", { limits: { fileSize: MAX_FILE_BYTES, files: 1 } });

/**
 * Mira el contenido, no el nombre ni el tipo declarado. Las fotos se vuelven a generar: así se sabe
 * que de verdad son fotos, pesan poco y pierden los datos ocultos (ubicación GPS, modelo del celular).
 * Los PDF se guardan como llegan.
 */
export async function cleanDocument(input: Buffer): Promise<CleanDocument> {
  if (input.toString("latin1", 0, PDF_SIGNATURE.length) === PDF_SIGNATURE)
    return { data: input, contentType: "application/pdf" };
  try {
    const image = sharp(input, { limitInputPixels: 50_000_000 });
    const { format } = await image.metadata();
    if (!["jpeg", "png", "webp"].includes(format)) throw new Error(format);
    const data = await image
      .rotate() // aplica la orientación, que viajaba en los datos ocultos
      .resize(MAX_SIDE, MAX_SIDE, { fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 80 })
      .toBuffer();
    return { data, contentType: "image/jpeg" };
  } catch {
    throw new BadRequestException(
      "Adjunta una foto (JPG, PNG o WebP) o un PDF.",
    );
  }
}

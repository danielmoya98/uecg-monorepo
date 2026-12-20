import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
  S3ServiceException,
} from "@aws-sdk/client-s3";
import { FileStorage } from "./file-storage";

/**
 * En línea: Neon Object Storage (compatible con S3). Las credenciales, la región y la dirección
 * salen de las variables estándar `AWS_*` que entrega Neon.
 */
export class S3Storage extends FileStorage {
  private readonly client = new S3Client({
    // Neon solo acepta direcciones del tipo /bucket/clave.
    forcePathStyle: true,
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });

  constructor(private readonly bucket: string) {
    super();
  }

  async put(key: string, data: Buffer) {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: data,
        // El contenido va cifrado: el tipo real está en la base de datos.
        ContentType: "application/octet-stream",
      }),
    );
  }

  async get(key: string) {
    try {
      const { Body } = await this.client.send(
        new GetObjectCommand({ Bucket: this.bucket, Key: key }),
      );
      return Body ? Buffer.from(await Body.transformToByteArray()) : null;
    } catch (e) {
      if (e instanceof S3ServiceException && e.$metadata.httpStatusCode === 404)
        return null;
      throw e;
    }
  }

  async remove(key: string) {
    await this.client.send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: key }),
    );
  }
}

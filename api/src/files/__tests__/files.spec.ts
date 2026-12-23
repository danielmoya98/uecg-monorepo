import { mkdtemp, readdir, readFile, rm } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import sharp from "sharp";
import { EncryptionService } from "../../common/services/encryption.service";
import type { PrismaService } from "../../prisma/prisma.service";
import { cleanDocument } from "../document";
import { createStorage } from "../files.module";
import { FilesService } from "../files.service";
import { LocalStorage } from "../storage/local-storage";
import { S3Storage } from "../storage/s3-storage";

const photo = (width = 3000, height = 2000) =>
  sharp({ create: { width, height, channels: 3, background: "#c33" } });

describe("cleanDocument", () => {
  it("reduce la foto y quita la ubicación y la orientación ocultas", async () => {
    const input = await photo()
      .withExif({
        IFD0: { Make: "CelularDePrueba" },
        IFD3: { GPSLatitude: "16/1 30/1 0/1" },
      })
      .withMetadata({ orientation: 6 })
      .jpeg()
      .toBuffer();
    expect((await sharp(input).metadata()).exif).toBeDefined();

    const { data, contentType } = await cleanDocument(input);
    const meta = await sharp(data).metadata();
    expect(contentType).toBe("image/jpeg");
    expect(meta.exif).toBeUndefined();
    // Girada: era horizontal con orientación 6, queda vertical.
    expect([meta.width, meta.height]).toEqual([1067, 1600]);
  });

  it("acepta PNG, WebP y PDF", async () => {
    for (const input of [
      await photo(50, 50).png().toBuffer(),
      await photo(50, 50).webp().toBuffer(),
    ])
      expect((await cleanDocument(input)).contentType).toBe("image/jpeg");
    expect((await cleanDocument(Buffer.from("%PDF-1.7 x"))).contentType).toBe(
      "application/pdf",
    );
  });

  it("rechaza lo que no es foto ni PDF, aunque el nombre lo diga", async () => {
    for (const input of [
      Buffer.from("<script>alert(1)</script>"),
      Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>',
      ),
      await photo(50, 50).gif().toBuffer(),
      Buffer.alloc(0),
    ])
      await expect(cleanDocument(input)).rejects.toThrow("Adjunta una foto");
  });
});

describe("createStorage", () => {
  const neon = {
    FILES_DRIVER: "neon",
    FILES_BUCKET: "b",
    AWS_ENDPOINT_URL_S3: "https://x.test",
    AWS_REGION: "us-east-1",
    AWS_ACCESS_KEY_ID: "id",
    AWS_SECRET_ACCESS_KEY: "secret",
  };

  it("sin configurar usa la carpeta local", () => {
    expect(createStorage({})).toBeInstanceOf(LocalStorage);
  });

  it("con neon usa el almacén en línea y avisa qué variable falta", () => {
    expect(createStorage(neon)).toBeInstanceOf(S3Storage);
    expect(() => createStorage({ ...neon, FILES_BUCKET: "" })).toThrow(
      "FILES_BUCKET",
    );
  });

  it("no arranca con un valor desconocido", () => {
    expect(() => createStorage({ FILES_DRIVER: "s4" })).toThrow("s4");
  });
});

describe("FilesService en la carpeta local", () => {
  let dir: string;
  let files: FilesService;
  let rows: Record<string, any>[];
  const prisma = {
    storedFile: {
      create: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      deleteMany: jest.fn(),
    },
  };
  const stored = async () =>
    (await readdir(dir, { recursive: true, withFileTypes: true })).filter((f) =>
      f.isFile(),
    );

  beforeEach(async () => {
    process.env.ENCRYPTION_KEY = "clave-solo-para-esta-prueba";
    dir = await mkdtemp(join(tmpdir(), "uecg-files-"));
    rows = [];
    prisma.storedFile.create.mockImplementation(({ data }) => {
      const row = { id: `f${rows.length}`, ...data };
      rows.push(row);
      return Promise.resolve(row);
    });
    prisma.storedFile.findUnique.mockImplementation(({ where }) =>
      Promise.resolve(rows.find((r) => r.id === where.id) ?? null),
    );
    prisma.storedFile.deleteMany.mockImplementation(({ where }) => {
      rows = rows.filter((r) => r.id !== where.id);
      return Promise.resolve({ count: 1 });
    });
    files = new FilesService(
      prisma as unknown as PrismaService,
      new LocalStorage(dir),
      new EncryptionService(),
    );
  });
  afterEach(() => rm(dir, { recursive: true, force: true }));

  const pdf = Buffer.from("%PDF-1.7 certificado privado");

  it("guarda cifrado y devuelve el original", async () => {
    const file = await files.save("JUSTIFICATION", pdf, "u1");
    const onDisk = await readFile(join(dir, file.storageKey));
    expect(onDisk.includes("certificado")).toBe(false);
    expect(await files.read(file.id)).toEqual({
      data: pdf,
      contentType: "application/pdf",
    });
  });

  it("no entrega un archivo alterado", async () => {
    const file = await files.save("JUSTIFICATION", pdf, "u1");
    const storage = new LocalStorage(dir);
    const bytes = (await storage.get(file.storageKey))!;
    bytes[bytes.length - 1] ^= 1;
    await storage.put(file.storageKey, bytes);
    await expect(files.read(file.id)).rejects.toThrow("No se pudo abrir");
  });

  it("si la base falla, no deja el archivo suelto", async () => {
    prisma.storedFile.create.mockRejectedValueOnce(new Error("bd"));
    await expect(files.save("JUSTIFICATION", pdf, "u1")).rejects.toThrow("bd");
    expect(await stored()).toHaveLength(0);
  });

  it("borra el archivo y su registro; después responde que no está", async () => {
    const file = await files.save("JUSTIFICATION", pdf, "u1");
    await files.remove(file.id);
    expect(await stored()).toHaveLength(0);
    await expect(files.read(file.id)).rejects.toThrow("ya no está disponible");
  });

  it("solo aplica un plazo de conservación si el colegio lo define", async () => {
    prisma.storedFile.findMany.mockResolvedValue([]);
    delete process.env.FILES_RETENTION_DAYS;
    await files.cleanUp();
    const rules = () => prisma.storedFile.findMany.mock.lastCall[0].where.OR;
    expect(rules()).toHaveLength(5);
    process.env.FILES_RETENTION_DAYS = "365";
    await files.cleanUp();
    expect(rules()).toHaveLength(6);
    // Las fotos de la landing no vencen.
    expect(rules()[5].kind).toEqual({ not: "WEBSITE" });
    delete process.env.FILES_RETENTION_DAYS;
  });

  it("una clave nunca sale de la carpeta", async () => {
    await expect(new LocalStorage(dir).get("../fuera")).rejects.toThrow(
      "fuera",
    );
  });
});

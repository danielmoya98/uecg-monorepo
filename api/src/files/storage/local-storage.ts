import { mkdir, readFile, rm, writeFile } from "fs/promises";
import { dirname, resolve, sep } from "path";
import { FileStorage } from "./file-storage";

const missing = (e: unknown) => (e as { code?: string })?.code === "ENOENT";

/** Entorno local: una carpeta de la PC. No necesita internet ni otro programa. */
export class LocalStorage extends FileStorage {
  private readonly root: string;

  constructor(dir: string) {
    super();
    this.root = resolve(dir);
  }

  async put(key: string, data: Buffer) {
    const path = this.path(key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, data);
  }

  async get(key: string) {
    try {
      return await readFile(this.path(key));
    } catch (e) {
      if (missing(e)) return null;
      throw e;
    }
  }

  async remove(key: string) {
    await rm(this.path(key), { force: true });
  }

  /** Las claves las genera la API, pero ninguna puede salir de la carpeta. */
  private path(key: string) {
    const path = resolve(this.root, key);
    if (!path.startsWith(this.root + sep))
      throw new Error("Clave de archivo fuera de la carpeta de archivos.");
    return path;
  }
}

/**
 * Dónde viven los bytes. La API no sabe si es el disco o la nube: solo guarda, lee y borra por clave.
 * El entorno lo elige `FILES_DRIVER` (ver `files.module.ts`).
 */
export abstract class FileStorage {
  abstract put(key: string, data: Buffer): Promise<void>;
  /** `null` si el archivo no está. */
  abstract get(key: string): Promise<Buffer | null>;
  /** Borrar algo que ya no está no es un error. */
  abstract remove(key: string): Promise<void>;
}

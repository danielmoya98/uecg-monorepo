import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';

import * as crypto from 'crypto';

@Injectable()
export class EncryptionService {
  private readonly algorithm = 'aes-256-gcm';

  private readonly logger = new Logger(EncryptionService.name);

  constructor() {
    if (process.env.NODE_ENV === 'production' && !process.env.ENCRYPTION_KEY) {
      this.logger.error(
        'ENCRYPTION_KEY no está definida en producción: se usa una clave derivada de JWT_SECRET. ' +
          'Defínela (para no perder datos ya cifrados, con el mismo valor que JWT_SECRET) y no cambies JWT_SECRET sin migrar los datos.',
      );
    }
  }

  // ======================================================
  // SECURE KEY
  // ======================================================

  private get key(): Buffer {
    const secret =
      process.env.ENCRYPTION_KEY ||
      process.env.JWT_SECRET ||
      process.env.SESSION_SECRET ||
      'uecg-school-platform-encryption-salt-2026';

    if (!process.env.ENCRYPTION_KEY) {
      this.logger.debug(
        'ℹ️ ENCRYPTION_KEY no configurada expresamente; utilizando clave derivada del entorno',
      );
    }

    return crypto.createHash('sha256').update(secret).digest();
  }

  // ======================================================
  // ENCRYPT
  // ======================================================

  encrypt(text: string | null): string | null {
    if (!text) return null;

    try {
      const iv = crypto.randomBytes(16);

      const cipher = crypto.createCipheriv(this.algorithm, this.key, iv);

      let encrypted = cipher.update(text, 'utf8', 'hex');

      encrypted += cipher.final('hex');

      const authTag = cipher.getAuthTag().toString('hex');

      return `${iv.toString('hex')}:${authTag}:${encrypted}`;
    } catch (error) {
      this.logger.error('❌ Error encriptando', error);

      throw new InternalServerErrorException('Error de seguridad interno.');
    }
  }

  // ======================================================
  // DECRYPT
  // ======================================================

  decrypt(encryptedText: string | null): string | null {
    if (!encryptedText) return null;

    try {
      const parts = encryptedText.split(':');

      // Formato heredado de seed-base (AES-256-CBC): iv:datos (2 partes hex)
      if (parts.length === 2 && /^[0-9a-f]{32}$/i.test(parts[0]) && /^[0-9a-f]+$/i.test(parts[1])) {
        return this.decryptLegacyCbc(parts[0], parts[1]) ?? encryptedText;
      }

      // 🔥 Si no tiene formato iv:authTag:encryptedData, ya es texto plano
      if (parts.length !== 3) {
        return encryptedText;
      }

      return this.decryptWithKey(encryptedText, this.key);
    } catch {
      // Intento de rescate con la clave salt de inicialización/seed
      try {
        const fallbackKey = crypto
          .createHash('sha256')
          .update('uecg-school-platform-encryption-salt-2026')
          .digest();
        return this.decryptWithKey(encryptedText, fallbackKey);
      } catch (fallbackError) {
        this.logger.warn('⚠️ Falló decrypt con clave oficial y fallback salt', fallbackError);
        return encryptedText;
      }
    }
  }

  /** Descifra datos AES-256-CBC antiguos probando las claves conocidas. */
  private decryptLegacyCbc(ivHex: string, dataHex: string): string | null {
    const secrets = [
      process.env.ENCRYPTION_KEY,
      process.env.JWT_SECRET,
      '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef', // clave por defecto de seed-base
      'uecg-school-platform-encryption-salt-2026',
    ].filter((x): x is string => !!x);
    for (const secret of secrets) {
      try {
        const key = crypto.createHash('sha256').update(secret).digest();
        const decipher = crypto.createDecipheriv(
          'aes-256-cbc',
          key,
          Buffer.from(ivHex, 'hex'),
        );
        return decipher.update(dataHex, 'hex', 'utf8') + decipher.final('utf8');
      } catch {
        /* probar la siguiente clave */
      }
    }
    return null;
  }

  private decryptWithKey(encryptedText: string, key: Buffer): string {
    const [ivHex, authTagHex, encryptedData] = encryptedText.split(':');
    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(authTagHex, 'hex');
    const decipher = crypto.createDecipheriv(this.algorithm, key, iv);
    decipher.setAuthTag(authTag);
    let decrypted = decipher.update(encryptedData, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  }

  // ======================================================
  // ARCHIVOS
  // ======================================================

  /** Cifra los bytes de un archivo. Formato: iv (12) + authTag (16) + datos. */
  encryptBytes(data: Buffer): Buffer {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv(this.algorithm, this.key, iv);
    const encrypted = Buffer.concat([cipher.update(data), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), encrypted]);
  }

  /** Lanza un error si la clave no es la misma o si el archivo fue alterado. */
  decryptBytes(data: Buffer): Buffer {
    const decipher = crypto.createDecipheriv(this.algorithm, this.key, data.subarray(0, 12), {
      authTagLength: 16,
    });
    decipher.setAuthTag(data.subarray(12, 28));
    return Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]);
  }

  // ======================================================
  // BLIND INDEX
  // ======================================================

  generateBlindIndex(text: string | null): string | null {
    if (!text) return null;

    return crypto
      .createHmac('sha256', this.key)
      .update(text.toLowerCase().trim())
      .digest('hex');
  }

  // ======================================================
  // ÍNDICE DEL CARNET DE IDENTIDAD
  // ======================================================

  /** Quita el sufijo de expedición: «1234567 CH» y «1234567» son el mismo carnet. */
  static normalizeCi(ci: string): string {
    return ci
      .trim()
      .replace(/\s+(CH|LP|CB|OR|PT|TJ|SC|BE|PD)$/i, '')
      .trim();
  }

  /** Índice ciego del CI (sin expedición) para guardar en `ciHash`. */
  generateCiIndex(ci: string | null): string | null {
    if (!ci) return null;
    return this.generateBlindIndex(EncryptionService.normalizeCi(ci));
  }

  /**
   * Hashes con los que buscar un CI escrito por el usuario. Incluye la forma literal
   * por compatibilidad con registros guardados antes con la expedición incluida.
   */
  ciSearchHashes(identifier: string): string[] {
    const hashes = [this.generateBlindIndex(identifier), this.generateCiIndex(identifier)];
    return Array.from(new Set(hashes.filter((h): h is string => !!h)));
  }
}

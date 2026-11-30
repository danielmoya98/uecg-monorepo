import { BadRequestException, NotFoundException } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import type { Response } from 'express';

/** Carpeta donde los workers dejan los ZIP generados en segundo plano. */
export const EXPORTS_DIR = () => path.join(process.cwd(), 'temp-exports');

const SAFE_ZIP_NAME = /^[A-Za-z0-9_-][A-Za-z0-9._-]*\.zip$/;

/**
 * Devuelve la ruta de un ZIP dentro de temp-exports solo si el nombre es un archivo plano
 * (sin "..", barras ni rutas absolutas). Evita que un nombre manipulado lea otros archivos.
 */
export function resolveExportZip(fileName: string): string {
  if (!fileName || !SAFE_ZIP_NAME.test(fileName) || fileName.includes('..')) {
    throw new BadRequestException('Nombre de archivo no válido.');
  }
  const dir = EXPORTS_DIR();
  const filePath = path.resolve(dir, fileName);
  if (path.dirname(filePath) !== path.resolve(dir)) {
    throw new BadRequestException('Nombre de archivo no válido.');
  }
  if (!fs.existsSync(filePath)) {
    throw new NotFoundException('El archivo ya no existe o expiró.');
  }
  return filePath;
}

/** Envía un ZIP de temp-exports validando el nombre. */
export function sendExportZip(fileName: string, res: Response): void {
  const filePath = resolveExportZip(fileName);
  res.set({
    'Content-Type': 'application/zip',
    'Content-Disposition': `attachment; filename="${fileName}"`,
  });
  fs.createReadStream(filePath).pipe(res);
}

/** Convierte un texto en un nombre de archivo seguro (sin tildes ni símbolos). */
export function toSafeFileSegment(value: string | null | undefined, fallback = 'SN'): string {
  const clean = (value ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return clean || fallback;
}

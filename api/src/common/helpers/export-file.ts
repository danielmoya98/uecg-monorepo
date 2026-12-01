import { BadRequestException, NotFoundException } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { randomBytes } from 'crypto';
import type { Response } from 'express';

/** Carpeta donde los workers dejan los ZIP generados en segundo plano. */
export const EXPORTS_DIR = () => path.join(process.cwd(), 'temp-exports');

export const CARNETS_ZIP_PREFIX = 'Lote_Carnets_';
export const TIMETABLES_ZIP_PREFIX = 'Horarios_';

const SAFE_ZIP_NAME = /^[A-Za-z0-9_-][A-Za-z0-9._-]*\.zip$/;

/**
 * Devuelve la ruta de un ZIP dentro de temp-exports solo si el nombre es un archivo plano
 * (sin "..", barras ni rutas absolutas). Evita que un nombre manipulado lea otros archivos.
 */
export function resolveExportZip(fileName: string, prefix: string): string {
  // Cada descarga solo entrega su propio tipo de lote (los carnets llevan QR que sirven
  // para ingresar: no deben salir por la descarga de horarios ni al revés).
  if (
    !fileName ||
    !fileName.startsWith(prefix) ||
    !SAFE_ZIP_NAME.test(fileName) ||
    fileName.includes('..')
  ) {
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

/** Nombre de un lote nuevo: prefijo + marca de tiempo + parte aleatoria (no se adivina). */
export function newExportZipName(prefix: string): string {
  return `${prefix}${Date.now()}_${randomBytes(8).toString('hex')}.zip`;
}

/** Envía un ZIP de temp-exports validando el nombre. */
export function sendExportZip(fileName: string, prefix: string, res: Response): void {
  const filePath = resolveExportZip(fileName, prefix);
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

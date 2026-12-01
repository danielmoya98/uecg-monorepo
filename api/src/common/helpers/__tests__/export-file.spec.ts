import { BadRequestException, NotFoundException } from '@nestjs/common';
import {
  resolveExportZip,
  toSafeFileSegment,
  newExportZipName,
  CARNETS_ZIP_PREFIX,
  TIMETABLES_ZIP_PREFIX,
} from '../export-file';

describe('resolveExportZip', () => {
  it.each([
    '../.env',
    '..%2F.env',
    '..\\.env',
    '/etc/passwd.zip',
    'sub/archivo.zip',
    '..zip',
    '.env',
    'Lote.zip.exe',
    '',
  ])('rechaza el nombre manipulado %p', (name) => {
    expect(() => resolveExportZip(name, CARNETS_ZIP_PREFIX)).toThrow(BadRequestException);
  });

  it('acepta un nombre de lote válido (y avisa si ya no existe)', () => {
    expect(() => resolveExportZip('Lote_Carnets_123.zip', CARNETS_ZIP_PREFIX)).toThrow(
      NotFoundException,
    );
  });

  it('cada descarga solo entrega su propio tipo de lote', () => {
    // Los carnets llevan QR que sirven para ingresar: no salen por la descarga de horarios.
    expect(() => resolveExportZip('Lote_Carnets_123.zip', TIMETABLES_ZIP_PREFIX)).toThrow(
      BadRequestException,
    );
    expect(() => resolveExportZip('Horarios_x_123.zip', CARNETS_ZIP_PREFIX)).toThrow(
      BadRequestException,
    );
  });

  it('los nombres nuevos son válidos y no se pueden adivinar por la hora', () => {
    const a = newExportZipName(CARNETS_ZIP_PREFIX);
    const b = newExportZipName(CARNETS_ZIP_PREFIX);
    expect(a).toMatch(/^Lote_Carnets_\d+_[0-9a-f]{16}\.zip$/);
    expect(a).not.toBe(b);
    expect(() => resolveExportZip(a, CARNETS_ZIP_PREFIX)).toThrow(NotFoundException);
  });
});

describe('toSafeFileSegment', () => {
  it('quita tildes y símbolos', () => {
    expect(toSafeFileSegment('Peña Ñandú / José')).toBe('Pena_Nandu_Jose');
  });
  it('usa el respaldo si queda vacío', () => {
    expect(toSafeFileSegment(null)).toBe('SN');
  });
});

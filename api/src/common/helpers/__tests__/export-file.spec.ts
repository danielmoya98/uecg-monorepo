import { BadRequestException, NotFoundException } from '@nestjs/common';
import { resolveExportZip, toSafeFileSegment } from '../export-file';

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
    expect(() => resolveExportZip(name)).toThrow(BadRequestException);
  });

  it('acepta un nombre de lote válido (y avisa si ya no existe)', () => {
    expect(() => resolveExportZip('Lote_Carnets_123.zip')).toThrow(NotFoundException);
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

import { readFileSync } from 'fs';
import { join } from 'path';

/**
 * IDEAS_FUTURAS §13: los reportes no dicen si son «oficiales», «informativos» ni
 * «borrador». Con el trimestre abierto solo se indica a qué fecha son las notas.
 */
describe('Plantillas de reportes sin leyendas de estado', () => {
  const read = (file: string) =>
    readFileSync(join(__dirname, '..', 'templates', file), 'utf8').replace(
      /\/\*[\s\S]*?\*\/|\/\/.*$/gm,
      '',
    );

  it.each(['GradeSheetPdf.tsx', 'AttendanceSheetPdf.tsx'])('%s no tiene sellos de estado', (file) => {
    expect(read(file)).not.toMatch(
      /DOCUMENTO OFICIAL|Documento Oficial|INFORMATIVO|informativo|BORRADOR|SIN VALOR OFICIAL/,
    );
  });

  it('la sábana con el periodo abierto muestra la fecha de las notas', () => {
    expect(read('GradeSheetPdf.tsx')).toMatch(/NOTAS AL/);
  });
});

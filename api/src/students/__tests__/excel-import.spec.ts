import * as xlsx from 'xlsx';
import { mapRow, parseMapping, readHeaders, readRows, rowProblems, suggestMapping } from '../excel-import';

const book = (aoa: unknown[][]): Buffer => {
  const wb = xlsx.utils.book_new();
  xlsx.utils.book_append_sheet(wb, xlsx.utils.aoa_to_sheet(aoa), 'Hoja');
  return xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
};

describe('excel-import', () => {
  it('relaciona los encabezados de la plantilla y los habituales', () => {
    expect(suggestMapping(['CI_Tutor', 'CI', 'Nombre', 'Sexo', 'Fecha de Nacimiento', 'Otro'])).toEqual({
      CI_Tutor: 'CI_Tutor',
      CI_Estudiante: 'CI',
      Nombres: 'Nombre',
      Genero: 'Sexo',
      Fecha_Nacimiento: 'Fecha de Nacimiento',
    });
  });

  it('lee encabezados sin datos y conserva el número de fila de Excel', () => {
    const { sheet, rows } = readRows(book([['Nombre', 'Vacía'], ['ANA'], [], ['LUIS']]));
    expect(readHeaders(sheet, rows)).toEqual(['Nombre', 'Vacía']);
    expect(rows.map((r) => r.row)).toEqual([2, 4]);
    expect(mapRow(rows[1].cells, { Nombres: 'Nombre' })).toEqual({ Nombres: 'LUIS' });
  });

  it('junta todos los problemas de una fila', () => {
    const problems = rowProblems({ Nombres: 'ANA', CI_Estudiante: '1', Fecha_Nacimiento: 'ayer', Genero: 'X', CI_Tutor: ' ' });
    expect(problems[0]).toBe('Falta: CI_Tutor, Nombres_Tutor');
    expect(problems.join(' ')).toMatch(/Fecha_Nacimiento.*Genero/);
  });

  it('rechaza una relación de columnas con datos desconocidos', () => {
    expect(parseMapping(undefined)).toBeNull();
    expect(parseMapping('{"Nombres":"Nombre"}')).toEqual({ Nombres: 'Nombre' });
    for (const bad of ['no', '[]', '{"x":"y"}', '{"Nombres":1}', '{"__proto__":"y"}', '{"toString":"y"}']) {
      expect(() => parseMapping(bad)).toThrow('no es válida');
    }
  });
});

import { everyWordIn, searchWords } from '../helpers/search-words';

describe('búsqueda por palabras', () => {
  it('separa por espacios y descarta vacíos', () => {
    expect(searchWords('  Mamani   Arias ')).toEqual(['Mamani', 'Arias']);
    expect(searchWords('')).toEqual([]);
    expect(searchWords(undefined)).toEqual([]);
  });

  it('exige cada palabra en alguno de los campos (cualquier orden)', () => {
    const where = everyWordIn('Mamani Arias', (w) => [
      { names: { contains: w } },
      { lastNamePaterno: { contains: w } },
    ]);
    expect(where).toEqual({
      AND: [
        { OR: [{ names: { contains: 'Mamani' } }, { lastNamePaterno: { contains: 'Mamani' } }] },
        { OR: [{ names: { contains: 'Arias' } }, { lastNamePaterno: { contains: 'Arias' } }] },
      ],
    });
  });

  it('sin texto no filtra', () => {
    expect(everyWordIn('   ', (w) => [{ names: { contains: w } }])).toBeUndefined();
  });
});

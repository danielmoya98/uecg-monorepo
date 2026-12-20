import { nullsLast, sortOrder, type SortDirection } from '../helpers/sort';

const columns = {
  name: (dir: SortDirection) => [{ lastName: nullsLast(dir) }, { name: dir }],
};
const fallback = [{ date: 'desc' }];

describe('sortOrder', () => {
  it('ordena ascendente y descendente, con el id como desempate', () => {
    expect(sortOrder<object>('name', columns, fallback)).toEqual([
      { lastName: { sort: 'asc', nulls: 'last' } },
      { name: 'asc' },
      { id: 'asc' },
    ]);
    expect(sortOrder<object>('-name', columns, fallback)[1]).toEqual({ name: 'desc' });
  });

  it.each([undefined, '', '-', 'password', '-ciHash', 'constructor', '__proto__'])(
    'con «%s» usa el orden habitual',
    (sort) => {
      expect(sortOrder<object>(sort, columns, fallback)).toEqual([{ date: 'desc' }, { id: 'asc' }]);
    },
  );
});

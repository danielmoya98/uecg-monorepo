export type SortDirection = 'asc' | 'desc';

/** Columnas que una lista deja ordenar: nombre público → orden de Prisma. */
export type SortColumns<T> = Record<string, (dir: SortDirection) => T[]>;

/** Para campos opcionales: los vacíos quedan al final en ambos sentidos. */
export const nullsLast = (sort: SortDirection) => ({ sort, nulls: 'last' as const });

/**
 * `?sort=name` (ascendente) o `?sort=-name` (descendente). Solo acepta las columnas
 * de `columns`; cualquier otra cosa devuelve el orden habitual de la lista, así un
 * enlace viejo no falla. El `id` al final evita que una fila se repita o se pierda
 * entre páginas cuando hay empates.
 */
export function sortOrder<T>(
  sort: string | undefined,
  columns: SortColumns<T>,
  fallback: T[],
): (T | { id: 'asc' })[] {
  const desc = sort?.startsWith('-') ?? false;
  const key = desc ? sort!.slice(1) : sort;
  const order = key && Object.hasOwn(columns, key) ? columns[key](desc ? 'desc' : 'asc') : fallback;
  return [...order, { id: 'asc' }];
}

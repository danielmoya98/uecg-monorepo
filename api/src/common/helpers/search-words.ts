/**
 * Búsqueda por palabras: «Mamani Arias» encuentra a quien tenga «Mamani» en un
 * campo y «Arias» en otro (nombres, apellido paterno, materno...), en cualquier
 * orden. Cada palabra debe aparecer en al menos uno de los campos.
 */
export function searchWords(search?: string | null, max = 6): string[] {
  return (search ?? '').trim().split(/\s+/).filter(Boolean).slice(0, max);
}

/**
 * Condición Prisma: todas las palabras de `search`, cada una en alguno de los
 * campos que arma `fieldsFor(palabra)`. Devuelve `undefined` si no hay texto.
 */
export function everyWordIn<T>(
  search: string | null | undefined,
  fieldsFor: (word: string) => T[],
): { AND: { OR: T[] }[] } | undefined {
  const words = searchWords(search);
  if (!words.length) return undefined;
  return { AND: words.map((w) => ({ OR: fieldsFor(w) })) };
}

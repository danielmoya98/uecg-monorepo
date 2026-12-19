import { useQuery } from '@tanstack/react-query'
import { useDebounce } from './use-debounce'

/**
 * Pregunta a la API por lo que se está escribiendo (¿ese correo existe?, ¿esa CI ya está
 * registrada?) cuando se deja de teclear. Si la consulta falla no molesta ni bloquea: la
 * API vuelve a validar al guardar.
 *
 * `value` vacío o `null` = no consultar (incompleto, sin permiso…).
 */
export function useLiveCheck<T>(key: string, value: string | null, check: (value: string) => Promise<T>) {
  const settled = useDebounce(value, 500)
  const { data, isFetching } = useQuery({
    queryKey: ['live-check', key, settled],
    queryFn: () => check(settled!),
    enabled: !!settled && settled === value,
    staleTime: 30_000,
    retry: false,
  })
  const current = !!value && settled === value
  return { result: current ? data : undefined, checking: !!value && (!current || isFetching) && !(current && data) }
}

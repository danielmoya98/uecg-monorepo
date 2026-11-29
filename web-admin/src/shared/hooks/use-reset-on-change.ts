import { useState } from 'react'

const NOT_YET = '\u0000primer-render'

/**
 * Ejecuta `reset` en el mismo render en que cambian `deps`. Es el patrón que recomienda
 * React en lugar de un useEffect con setState: evita el render intermedio con datos viejos.
 *
 * - `deps` se compara por CONTENIDO (JSON): admite objetos y listas aunque se recreen en
 *   cada render, y un refetch que trae los mismos datos no pisa lo que el usuario editó.
 * - `immediate`: ejecuta también en el primer render (para inicializar estado a partir de
 *   datos que ya están en caché al montar).
 */
export function useResetOnChange(deps: readonly unknown[], reset: () => void, opts: { immediate?: boolean } = {}) {
  const key = JSON.stringify(deps)
  const [prev, setPrev] = useState(opts.immediate ? NOT_YET : key)
  if (prev !== key) {
    setPrev(key)
    reset()
  }
}

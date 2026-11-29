import { useEffect } from 'react'

/**
 * Asigna `data-label` a cada celda de las tablas dentro de `.swiss-cards`
 * tomando el texto de su encabezado, para que en pantallas pequeñas (< 768px)
 * el CSS las muestre como tarjetas con etiqueta (ver `index.css`).
 *
 * Se monta una sola vez en el layout: observa el documento y re-etiqueta
 * cuando React renderiza o actualiza filas (incluye cajones/modales en portales).
 */
export function useResponsiveTables() {
  useEffect(() => {
    let frame = 0

    const labelTables = () => {
      document.querySelectorAll<HTMLTableElement>('.swiss-cards table').forEach((table) => {
        const headers = Array.from(table.querySelectorAll('thead th')).map(
          (th) => th.textContent?.replace(/\s+/g, ' ').trim() ?? '',
        )
        if (headers.length === 0) return

        table.querySelectorAll('tbody tr').forEach((row) => {
          let col = 0
          Array.from(row.children).forEach((cell) => {
            if (!(cell instanceof HTMLTableCellElement)) return
            const label = cell.colSpan > 1 ? '' : (headers[col] ?? '')
            if (label) {
              if (cell.getAttribute('data-label') !== label) cell.setAttribute('data-label', label)
            } else if (cell.hasAttribute('data-label')) {
              cell.removeAttribute('data-label')
            }
            col += cell.colSpan || 1
          })
        })
      })
    }

    const schedule = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(labelTables)
    }

    const observer = new MutationObserver(schedule)
    observer.observe(document.body, { childList: true, subtree: true })
    schedule()

    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [])
}

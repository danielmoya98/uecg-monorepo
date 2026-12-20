import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { SwissTableContainer } from '../swiss-table-container'

function Table({ extra = false }: { extra?: boolean }) {
  return (
    <SwissTableContainer viewId="prueba">
      <table>
        <thead>
          <tr>
            {extra && <th />}
            <th>Nombre</th>
            <th>Correo</th>
            <th>Acciones</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            {extra && <td />}
            <td>Ana</td>
            <td>ana@x.test</td>
            <td>ver</td>
          </tr>
        </tbody>
      </table>
    </SwissTableContainer>
  )
}

describe('«Vista» de las tablas', () => {
  beforeEach(() => localStorage.clear())

  it('oculta una columna, la recuerda y la sigue aunque cambie de posición', async () => {
    const { rerender } = render(<Table />)
    expect(screen.getByText('ana@x.test')).toBeVisible()

    fireEvent.keyDown(screen.getByRole('button', { name: /vista/i }), { key: 'Enter' })
    expect(screen.getAllByRole('menuitemcheckbox').map((e) => e.textContent)).toEqual(['Correo'])
    fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Correo' }))
    expect(screen.getByText('ana@x.test')).not.toBeVisible()
    expect(localStorage.getItem('uecg_tables_local')).toContain('"prueba":["Correo"]')

    rerender(<Table extra />)
    // jsdom guarda en caché `:nth-child` al mover celdas: se comprueba la regla, no `toBeVisible`.
    const rule = () => [...document.querySelectorAll('style')].at(-1)!.textContent
    await waitFor(() => expect(rule()).toContain(':nth-child(3)'))

    fireEvent.click(screen.getByRole('menuitem', { name: 'Mostrar todas' }))
    expect(localStorage.getItem('uecg_tables_local')).toContain('"prueba":[]')
  })

  it('guarda el espaciado compacto', () => {
    render(<Table />)
    fireEvent.keyDown(screen.getByRole('button', { name: /vista/i }), { key: 'Enter' })
    fireEvent.click(screen.getByRole('menuitemradio', { name: /compacto/i }))
    expect(JSON.parse(localStorage.getItem('uecg_tables_local')!).dense).toBe(true)
    expect(document.querySelector('[data-dense="true"]')).toBeInTheDocument()
  })
})

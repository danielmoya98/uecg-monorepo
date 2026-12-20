import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { useTableSort } from '@/shared/hooks/use-table-sort'
import { SwissTableContainer } from '../swiss-table-container'
import { SortTh } from '../sort-th'

function Table() {
  const sort = useTableSort()
  return (
    <SwissTableContainer sort={sort} sortColumns={{ name: 'Nombre', date: 'Fecha' }}>
      <table>
        <thead>
          <tr>
            <SortTh sort={sort} column="name">Nombre</SortTh>
            <SortTh sort={sort} column="date">Fecha</SortTh>
            <SortTh column="x">Acciones</SortTh>
          </tr>
        </thead>
      </table>
    </SwissTableContainer>
  )
}

it('el encabezado anuncia el sentido y solo una columna ordena a la vez', () => {
  render(<Table />)
  const name = screen.getByRole('columnheader', { name: 'Nombre' })
  const date = screen.getByRole('columnheader', { name: 'Fecha' })
  fireEvent.click(screen.getByRole('button', { name: 'Nombre' }))
  expect(name).toHaveAttribute('aria-sort', 'ascending')
  fireEvent.click(screen.getByRole('button', { name: 'Nombre' }))
  expect(name).toHaveAttribute('aria-sort', 'descending')
  fireEvent.click(screen.getByRole('button', { name: 'Fecha' }))
  expect(name).toHaveAttribute('aria-sort', 'none')
  expect(date).toHaveAttribute('aria-sort', 'ascending')
  // El menú de celular comparte el mismo orden.
  expect(screen.getByText('Fecha ↑', { selector: 'button *, button' })).toBeInTheDocument()
  // Sin orden, es un encabezado común.
  expect(screen.queryByRole('button', { name: 'Acciones' })).not.toBeInTheDocument()
})

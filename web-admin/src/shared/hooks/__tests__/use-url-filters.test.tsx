import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { listSearch } from '@/shared/lib/url-filters'
import { FilterChips } from '@/shared/ui/filter-chips'
import { useUrlFilters } from '../use-url-filters'

// Aquí se prueba con el router de verdad (setup.ts lo reemplaza por uno inerte).
vi.mock('@tanstack/react-router', async (importOriginal) => await importOriginal())

const DEFAULTS = { tab: 'a', level: '', status: 'TODOS' }
const STICKY = ['tab'] as const

function List() {
  const list = useUrlFilters(DEFAULTS, STICKY)
  return (
    <>
      <input aria-label="Buscar" value={list.text} onChange={(e) => list.setText(e.target.value)} />
      <output>{JSON.stringify({ q: list.q, page: list.page, ...list.values })}</output>
      <button onClick={() => list.set({ level: 'PRIMARIA' })}>primaria</button>
      <button onClick={() => list.set({ status: 'TODOS' })}>todos</button>
      <button onClick={() => list.setPage(3)}>pagina3</button>
      <button onClick={() => list.sort.set('-name')}>ordenar</button>
      <FilterChips
        total={1}
        entity={['estudiante', 'estudiantes']}
        onClearAll={list.clear}
        chips={[
          list.q && { key: 'q', label: 'Búsqueda', value: list.q, onRemove: list.clearText },
          list.values.level && { key: 'level', label: 'Nivel', value: 'Primaria', onRemove: () => list.set({ level: '' }) },
        ]}
      />
    </>
  )
}

async function open(url: string) {
  const root = createRootRoute()
  const route = createRoute({
    getParentRoute: () => root,
    path: '/lista',
    validateSearch: listSearch('tab', 'level', 'status'),
    component: List,
  })
  const router = createRouter({
    routeTree: root.addChildren([route]),
    history: createMemoryHistory({ initialEntries: [url] }),
  })
  render(<RouterProvider router={router as never} />)
  await screen.findByLabelText('Buscar')
  return router
}
const read = () => JSON.parse(document.querySelector('output')!.textContent!)

describe('useUrlFilters', () => {
  it('toma búsqueda, filtros y página de la dirección', async () => {
    await open('/lista?q=mamani&level=PRIMARIA&page=2')
    expect(read()).toEqual({ q: 'mamani', page: 2, tab: 'a', level: 'PRIMARIA', status: 'TODOS' })
    expect(screen.getByLabelText('Buscar')).toHaveValue('mamani')
  })

  it('una búsqueda numérica (RUDE, CI) llega como texto y una página inválida es la primera', async () => {
    await open('/lista?q=80730145&page=-4')
    expect(read()).toMatchObject({ q: '80730145', page: 1 })
  })

  it('filtrar vuelve a la página 1 y «Atrás» deshace el filtro', async () => {
    const router = await open('/lista?page=2')
    fireEvent.click(screen.getByText('primaria'))
    await waitFor(() => expect(read()).toMatchObject({ level: 'PRIMARIA', page: 1 }))
    expect(router.state.location.search).toEqual({ level: 'PRIMARIA' })
    act(() => router.history.back())
    await waitFor(() => expect(read()).toMatchObject({ level: '', page: 2 }))
  })

  it('el orden va en la dirección, vuelve a la página 1 y «Limpiar todo» no lo quita', async () => {
    const router = await open('/lista?page=2&level=PRIMARIA')
    fireEvent.click(screen.getByText('ordenar'))
    await waitFor(() => expect(router.state.location.search).toEqual({ level: 'PRIMARIA', sort: '-name' }))
    fireEvent.click(screen.getByRole('button', { name: 'Limpiar todo' }))
    await waitFor(() => expect(router.state.location.search).toEqual({ sort: '-name' }))
  })

  it('el valor por defecto no aparece en la dirección', async () => {
    const router = await open('/lista?status=RETIRADO')
    fireEvent.click(screen.getByText('todos'))
    await waitFor(() => expect(router.state.location.search).toEqual({}))
  })

  it('escribir se aplica al dejar de teclear, sin sumar pasos a «Atrás»', async () => {
    const router = await open('/lista')
    const before = router.history.length
    for (const value of ['m', 'ma', 'mam']) fireEvent.change(screen.getByLabelText('Buscar'), { target: { value } })
    expect(read().q).toBe('')
    await waitFor(() => expect(read().q).toBe('mam'), { timeout: 2000 })
    expect(router.history.length).toBe(before)
  })

  it('el buscador sigue a la dirección cuando cambia por otra vía', async () => {
    const router = await open('/lista?q=mamani')
    await act(() => router.navigate({ to: '/lista', search: { q: 'quispe' } } as never))
    await waitFor(() => expect(screen.getByLabelText('Buscar')).toHaveValue('quispe'))
  })

  it('cada etiqueta quita su filtro; «Limpiar todo» quita todos menos la pestaña', async () => {
    const router = await open('/lista?tab=b&q=mamani&level=PRIMARIA')
    expect(screen.getByText('1 estudiante')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Quitar filtro Nivel: Primaria' }))
    await waitFor(() => expect(router.state.location.search).toEqual({ tab: 'b', q: 'mamani' }))
    fireEvent.click(screen.getByText('primaria'))
    await waitFor(() => expect(read().level).toBe('PRIMARIA'))
    fireEvent.click(screen.getByRole('button', { name: 'Limpiar todo' }))
    await waitFor(() => expect(router.state.location.search).toEqual({ tab: 'b' }))
    expect(screen.getByLabelText('Buscar')).toHaveValue('')
    expect(screen.queryByRole('group', { name: 'Filtros activos' })).toBeNull()
  })
})

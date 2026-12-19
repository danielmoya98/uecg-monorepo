import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { useBatchSelection } from '../use-batch-selection'

type Row = { id: string; name: string; own?: boolean }
const page1: Row[] = [{ id: 'a', name: 'Ana' }, { id: 'b', name: 'Beto' }]
const page2: Row[] = [{ id: 'c', name: 'Cata' }, { id: 'd', name: 'Davi', own: true }]
const isSelectable = (r: Row) => !r.own

const setup = () => renderHook(({ rows }) => useBatchSelection(rows, { isSelectable }), { initialProps: { rows: page1 } })

describe('useBatchSelection', () => {
  it('suma lo de otra página y conserva sus datos', () => {
    const { result, rerender } = setup()
    act(() => result.current.toggleSelectAll())
    rerender({ rows: page2 })
    expect(result.current.hiddenCount).toBe(2)
    expect(result.current.isAllSelected).toBe(false)

    act(() => result.current.toggleSelectAll())
    expect(result.current.selectedItems.map((r) => r.name)).toEqual(['Ana', 'Beto', 'Cata'])
    expect(result.current.isAllSelected).toBe(true)

    // Desmarcar «todos» solo quita los de esta página.
    act(() => result.current.toggleSelectAll())
    expect(result.current.selectedIds).toEqual(['a', 'b'])
  })

  it('no deja elegir filas bloqueadas y usa los datos recién cargados', () => {
    const { result, rerender } = setup()
    act(() => result.current.toggleSelect('a'))
    expect(result.current.isIndeterminate).toBe(true)
    rerender({ rows: [{ id: 'a', name: 'Ana María' }] })
    expect(result.current.selectedItems[0].name).toBe('Ana María')
    rerender({ rows: page2 })
    act(() => result.current.toggleSelect('d'))
    expect(result.current.isSelected('d')).toBe(false)
  })

  it('deselect deja elegido lo que falló', () => {
    const { result } = setup()
    act(() => result.current.toggleSelectAll())
    act(() => result.current.deselect(['a']))
    expect(result.current.selectedIds).toEqual(['b'])
  })
})

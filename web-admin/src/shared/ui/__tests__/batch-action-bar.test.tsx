import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { SwissBatchActionBar } from '../swiss-batch-action-bar'

const base = { selectedCount: 2, entity: ['falta', 'faltas'] as [string, string], onClear: vi.fn() }

describe('SwissBatchActionBar', () => {
  it('no aparece si el rol no tiene ninguna acción', () => {
    render(<SwissBatchActionBar {...base} actions={[false, undefined]} />)
    expect(screen.queryByRole('region')).toBeNull()
  })

  it('con más de tres acciones, las demás van en «Más»', async () => {
    const last = vi.fn()
    const actions = ['Uno', 'Dos', 'Tres', 'Cuatro'].map((label) => ({ label, onClick: label === 'Cuatro' ? last : vi.fn() }))
    render(<SwissBatchActionBar {...base} hiddenCount={1} actions={actions} />)
    expect(screen.getByText('1 fuera de esta vista')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Dos' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Tres' })).toBeNull()
    fireEvent.keyDown(screen.getByRole('button', { name: /^Más/ }), { key: 'Enter' })
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Cuatro' }))
    expect(last).toHaveBeenCalled()
  })

  it('mientras trabaja no deja lanzar otra acción ni soltar la selección', () => {
    const onClear = vi.fn()
    render(<SwissBatchActionBar {...base} onClear={onClear} busy actions={[{ label: 'Marcar', onClick: vi.fn() }]} />)
    expect(screen.getByRole('button', { name: 'Marcar' })).toBeDisabled()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onClear).not.toHaveBeenCalled()
  })
})

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react'
import '@testing-library/jest-dom'
import { useState } from 'react'
import { DrawerShell } from '@/shared/ui/drawer-shell'
import { UnsavedChangesDialog } from '@/shared/ui/unsaved-changes'
import { useUnsavedChanges } from '@/shared/hooks/use-unsaved-changes'
import { dirtySources, shouldBlockLeaving, useUnsavedStore } from '@/shared/lib/unsaved-changes'

function Form({ save }: { save?: () => Promise<boolean> }) {
  const [value, setValue] = useState('')
  useUnsavedChanges(value !== '', { label: 'la materia', save })
  return <input aria-label="Nombre" value={value} onChange={(e) => setValue(e.target.value)} />
}

function Harness({ onClose, save }: { onClose: () => void; save?: () => Promise<boolean> }) {
  return (
    <>
      <DrawerShell isOpen onClose={onClose} title="Editar materia">
        <Form save={save} />
      </DrawerShell>
      <UnsavedChangesDialog />
    </>
  )
}

beforeEach(() => useUnsavedStore.setState({ sources: {}, ask: null }))

describe('aviso de cambios sin guardar (paso 13)', () => {
  it('sin cambios, Esc cierra el drawer sin preguntar', async () => {
    const onClose = vi.fn()
    render(<Harness onClose={onClose} />)
    fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(screen.queryByText('Tienes cambios sin guardar')).not.toBeInTheDocument()
  })

  it('con cambios, ✕ pregunta; «Seguir editando» lo deja abierto y «Cerrar sin guardar» cierra', async () => {
    const onClose = vi.fn()
    render(<Harness onClose={onClose} />)
    fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Física' } })
    expect(dirtySources()).toHaveLength(1)

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar cajón (ESC)' }))
    expect(await screen.findByText('Tienes cambios sin guardar')).toBeInTheDocument()
    expect(screen.getByText(/Hiciste cambios en la materia/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Seguir editando' }))
    await act(async () => {})
    expect(onClose).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar cajón (ESC)' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Cerrar sin guardar' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
  })

  it('«Guardar» lanza el guardado del formulario y no cierra por su cuenta', async () => {
    const onClose = vi.fn()
    const save = vi.fn().mockResolvedValue(false)
    render(<Harness onClose={onClose} save={save} />)
    fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Física' } })
    fireEvent.keyDown(document, { key: 'Escape' })
    fireEvent.click(await screen.findByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(save).toHaveBeenCalled())
    expect(onClose).not.toHaveBeenCalled()
  })

  it('al salir de la página: «Guardar y salir» deja pasar solo si se guardó', async () => {
    const save = vi.fn().mockResolvedValue(true)
    render(
      <>
        <Form save={save} />
        <UnsavedChangesDialog />
      </>,
    )
    fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Física' } })
    const leaving = shouldBlockLeaving()
    fireEvent.click(await screen.findByRole('button', { name: 'Guardar y salir' }))
    await expect(leaving).resolves.toBe(false)
    expect(save).toHaveBeenCalled()
  })
})

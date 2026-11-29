import { describe, it, expect, vi } from 'vitest'
import { render, fireEvent } from '@testing-library/react'
import { DrawerShell } from '../drawer-shell'

describe('DrawerShell · cierre con Escape', () => {
  it('cierra una sola vez', () => {
    const onClose = vi.fn()
    render(
      <DrawerShell isOpen onClose={onClose} title="Prueba">
        <p>contenido</p>
      </DrawerShell>,
    )
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('no cierra mientras se está guardando', () => {
    const onClose = vi.fn()
    render(
      <DrawerShell isOpen isSubmitting onClose={onClose} title="Prueba">
        <p>contenido</p>
      </DrawerShell>,
    )
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).not.toHaveBeenCalled()
  })
})

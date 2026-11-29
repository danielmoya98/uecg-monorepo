import { describe, it, expect, vi } from 'vitest'
import { useForm } from 'react-hook-form'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { DateField, DrawerShell } from '@/shared/ui'

const openCalendar = () => fireEvent.click(screen.getByRole('button', { name: 'Abrir calendario' }))

describe('DateField', () => {
  it('conserva un input de fecha real enlazado a su etiqueta', () => {
    render(
      <>
        <label htmlFor="f">Fecha Inicio</label>
        <DateField id="f" defaultValue="2026-03-02" onChange={() => {}} />
      </>,
    )
    const input = screen.getByLabelText('Fecha Inicio') as HTMLInputElement
    expect(input.type).toBe('date')
    expect(input.value).toBe('2026-03-02')
  })

  it('elegir un día del calendario dispara onChange con la fecha ISO', async () => {
    const onChange = vi.fn()
    render(<DateField defaultValue="2026-03-02" onChange={(e) => onChange(e.target.value)} />)
    openCalendar()
    expect(await screen.findByRole('grid', { name: 'Marzo 2026' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('gridcell', { name: '15 de Marzo de 2026' }))
    expect(onChange).toHaveBeenLastCalledWith('2026-03-15')
    await waitFor(() => expect(screen.queryByRole('grid')).not.toBeInTheDocument())
  })

  it('funciona con register() de react-hook-form', async () => {
    let read: () => string = () => ''
    function Form() {
      const { register, getValues } = useForm({ defaultValues: { startDate: '2026-02-01' } })
      read = () => getValues('startDate')
      return <DateField {...register('startDate')} />
    }
    render(<Form />)
    openCalendar()
    fireEvent.click(await screen.findByRole('gridcell', { name: '10 de Febrero de 2026' }))
    expect(read()).toBe('2026-02-10')
  })

  it('respeta min/max: los días fuera de rango quedan desactivados', async () => {
    render(<DateField defaultValue="2026-05-10" min="2026-05-05" max="2026-05-20" onChange={() => {}} />)
    openCalendar()
    expect(await screen.findByRole('gridcell', { name: '4 de Mayo de 2026' })).toBeDisabled()
    expect(screen.getByRole('gridcell', { name: '12 de Mayo de 2026' })).toBeEnabled()
    expect(screen.getByRole('gridcell', { name: '21 de Mayo de 2026' })).toBeDisabled()
  })

  it('dentro de un cajón, Escape cierra el calendario y no el cajón', async () => {
    const onClose = vi.fn()
    render(
      <DrawerShell isOpen onClose={onClose} title="Feriados">
        <DateField defaultValue="2026-05-10" onChange={() => {}} />
      </DrawerShell>,
    )
    openCalendar()
    const grid = await screen.findByRole('grid')
    fireEvent.keyDown(grid, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('grid')).not.toBeInTheDocument())
    expect(onClose).not.toHaveBeenCalled()
  })
})

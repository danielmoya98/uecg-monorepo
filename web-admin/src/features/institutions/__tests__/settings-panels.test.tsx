import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import AttendanceSettingsPanel from '../components/attendance-settings-panel'
import CampaignSettingsPanel from '../components/campaign-settings-panel'

vi.mock('@/shared/hooks/use-unsaved-changes', () => ({ useUnsavedChanges: () => undefined }))

const campaign = { enableDigitalRudeUpdates: false, maxRudeUpdatesPerYear: 2, activeNotificationChannels: ['PUSH_APP'] }
const attendance = {
  enableQrAttendance: true,
  enableBiometricAttendance: true,
  lateToleranceMinutes: 5,
  absentToleranceMinutes: 15,
  notificationFrequency: 'ALERTS_ONLY',
}

it('el interruptor se guarda al tocarlo y no borra lo escrito', () => {
  const onSwitch = vi.fn()
  const props = { isSubmitting: false, onSubmit: vi.fn(), onSwitch }
  const { rerender } = render(<CampaignSettingsPanel {...props} initialData={campaign} />)
  const max = screen.getByLabelText('Envíos por estudiante al año')
  fireEvent.change(max, { target: { value: '4' } })
  fireEvent.click(screen.getByRole('switch'))
  expect(onSwitch).toHaveBeenCalledWith({ enableDigitalRudeUpdates: true }, 'Actualización de fichas por los tutores: encendida')
  rerender(<CampaignSettingsPanel {...props} initialData={{ ...campaign, enableDigitalRudeUpdates: true }} />)
  expect(screen.getByRole('switch')).toBeChecked()
  expect(max).toHaveValue(4)
})

it('los canales son casillas y el formulario envía solo sus campos', async () => {
  const onSubmit = vi.fn().mockResolvedValue(true)
  render(<CampaignSettingsPanel initialData={campaign} isSubmitting={false} onSubmit={onSubmit} onSwitch={vi.fn()} />)
  expect(screen.getByRole('checkbox', { name: /App móvil/ })).toBeChecked()
  fireEvent.click(screen.getByRole('checkbox', { name: /WhatsApp manual/ }))
  fireEvent.click(await screen.findByRole('button', { name: 'Guardar cambios' }))
  await waitFor(() =>
    expect(onSubmit).toHaveBeenCalledWith({ maxRudeUpdatesPerYear: 2, activeNotificationChannels: ['PUSH_APP', 'WHATSAPP'] }),
  )
})

it('la asistencia no ofrece el reloj biométrico y valida los minutos', async () => {
  const onSubmit = vi.fn()
  render(<AttendanceSettingsPanel initialData={attendance} isSubmitting={false} onSubmit={onSubmit} onSwitch={vi.fn()} />)
  expect(screen.queryByText(/biométrico/i)).not.toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Es falta después de'), { target: { value: '3' } })
  fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
  expect(await screen.findByText('No puede ser menor que los minutos de atraso')).toBeInTheDocument()
  expect(onSubmit).not.toHaveBeenCalled()
})

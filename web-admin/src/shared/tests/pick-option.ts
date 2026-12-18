import { fireEvent, screen } from '@testing-library/react'

/** Abre un `SwissFormSelect` y elige una opción, como lo haría una persona. */
export function pickOption(trigger: HTMLElement, name: string | RegExp) {
  fireEvent.click(trigger)
  fireEvent.click(screen.getByRole('option', { name }))
}

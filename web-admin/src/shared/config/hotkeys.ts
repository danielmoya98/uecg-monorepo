/**
 * Registro central de atajos del panel (DECISIONES_UX §3.3): una tecla = un significado.
 * La ventana de ayuda («?») lista exactamente esto. Al agregar un atajo nuevo, súmalo aquí.
 * `mod`: requiere Ctrl (⌘ en Mac).
 */
export interface HotkeyDefinition {
  keys: string[]
  mod?: boolean
  label: string
  where: string
}

export const HOTKEYS: HotkeyDefinition[] = [
  { keys: ['K'], mod: true, label: 'Buscador global del sistema', where: 'En todo el panel' },
  { keys: ['?'], label: 'Ayuda: atajos de teclado o guía de la página', where: 'En todo el panel' },
  { keys: ['N'], label: 'Nuevo / Registrar', where: 'Pantallas con botón de crear' },
  { keys: ['F'], label: 'Ir al buscador de la página', where: 'Tablas con buscador' },
  { keys: ['S'], mod: true, label: 'Guardar', where: 'Planilla de notas' },
  { keys: ['←', '→'], label: 'Página anterior / siguiente', where: 'Tablas paginadas' },
  { keys: ['Esc'], label: 'Cerrar el panel lateral o limpiar la selección', where: 'En todo el panel (siempre activo)' },
]

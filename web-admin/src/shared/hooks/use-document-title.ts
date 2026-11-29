import { useEffect } from 'react'

export const APP_TITLE = 'U.E.C.G.'

/** Título de la pestaña: «Pantalla · U.E.C.G.» (solo «U.E.C.G.» si no hay nombre). */
export function useDocumentTitle(title?: string | null) {
  useEffect(() => {
    document.title = title ? `${title} · ${APP_TITLE}` : APP_TITLE
  }, [title])
}

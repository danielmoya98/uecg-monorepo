import { toast } from 'sonner'
import { useNavigate, useRouter } from '@tanstack/react-router'
import { useMutation } from '@tanstack/react-query'
import type { AxiosError } from 'axios'
import { queryClient } from '@/app/providers/query-client'
import { AuthService } from '../api/auth.service'
import type { AuthUser, LoginPayload, LoginResponse } from '../types/auth.types'
import { apiErrorMessage } from '@/shared/api/api-error'

// Roles cuyo acceso es exclusivamente la app móvil.
const MOBILE_ONLY_ROLES = ['PADRE', 'ESTUDIANTE', 'PORTERO']

interface ApiError {
  message?: string | string[]
}

export function useLogin() {
  const navigate = useNavigate()
  const router = useRouter()

  return useMutation<LoginResponse, AxiosError<ApiError>, LoginPayload>({
    mutationFn: ({ email, password }) => AuthService.login(email, password),

    onSuccess: async (result) => {
      if (result.status === 'SETUP_REQUIRED') {
        toast.error(result.message ?? 'Cambio de clave requerido')
        localStorage.setItem('uecg_setup_token', result.setupToken!)
        navigate({ to: '/setup-password' })
        return
      }

      if (result.status === 'SUCCESS' && MOBILE_ONLY_ROLES.includes(result.user?.role ?? '')) {
        // Cerramos la sesión recién abierta: este rol opera solo desde la app móvil.
        await AuthService.logout().catch(() => undefined)
        toast.error('Tu perfil utiliza la aplicación móvil. El panel web es solo para el personal administrativo y docente.')
        return
      }

      if (result.status === 'SUCCESS') {
        // 1. Guardamos la sesión (detona el storage-update automáticamente)
        AuthService.saveSessionMetadata(result.user as AuthUser)
        document.cookie = 'uecg_is_logged_in=true; path=/; max-age=28800; SameSite=Lax'

        // 2. Limpiamos la caché vieja de consultas
        queryClient.clear()

        // 3. Forzamos la re-evaluación síncrona
        await router.invalidate()

        toast.success(`Bienvenido ${result.user?.fullName}`)

        // 🟢 SOLUCIÓN SIN PARPADEO: Navegación suave interna por transiciones de memoria de la SPA
        navigate({ to: '/dashboard' })
      }
    },

    onError: (error) => {
      const message = apiErrorMessage(error, 'Credenciales inválidas')
      toast.error(Array.isArray(message) ? message[0] : message)
    },
  })
}

import { useEffect, useState, useCallback, useRef } from 'react'
import { useNavigate, useRouter } from '@tanstack/react-router'
import { QrCode, RefreshCw, CheckCircle2, Shield } from 'lucide-react'
import { m } from 'framer-motion'
import { toast } from 'sonner'
import { queryClient } from '@/app/providers/query-client'
import { AuthService } from '../api/auth.service'
import { MOBILE_ONLY_MESSAGE, withLiveAccess } from '../lib/panel-access'
import type { AuthUser } from '../types/auth.types'
import { Button } from '@/shared/ui'

export function QrLoginPanel() {
  const navigate = useNavigate()
  const router = useRouter()

  const [challengeId, setChallengeId] = useState<string | null>(null)
  const [serverQrImage, setServerQrImage] = useState<string | null>(null)
  const [timeLeft, setTimeLeft] = useState<number>(300)
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [isQrImageLoaded, setIsQrImageLoaded] = useState<boolean>(false)
  const [isAuthorized, setIsAuthorized] = useState<boolean>(false)

  const pollTokenRef = useRef<string | null>(null)
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const handleAuthorizedLogin = useCallback(async (authorized: AuthUser) => {
    setIsAuthorized(true)
    if (pollingRef.current) clearInterval(pollingRef.current)
    if (timerRef.current) clearInterval(timerRef.current)

    const user = await withLiveAccess(authorized)
    if (!user) {
      await AuthService.logout().catch(() => undefined)
      toast.error(MOBILE_ONLY_MESSAGE)
      setIsAuthorized(false)
      setTimeLeft(0)
      return
    }
    AuthService.saveSessionMetadata(user)
    document.cookie = 'uecg_is_logged_in=true; path=/; max-age=28800; SameSite=Lax'
    queryClient.clear()
    await router.invalidate()

    toast.success(`Acceso concedido. ¡Bienvenido(a) ${user.fullName}!`)
    navigate({ to: '/dashboard' })
  }, [navigate, router])

  // La petición no toca el estado; el resultado se aplica en callbacks (.then/.finally),
  // que es lo que React espera de un efecto que sincroniza con la red.
  const requestChallenge = useCallback(() => {
    if (pollingRef.current) clearInterval(pollingRef.current)
    if (timerRef.current) clearInterval(timerRef.current)
    return AuthService.createQrChallenge()
      .then((res) => {
        const data = res.data ?? res
        if (data.challengeId && data.pollToken) {
          pollTokenRef.current = data.pollToken
          setChallengeId(data.challengeId)
          setServerQrImage(data.qrImage || null)
          setTimeLeft(data.expiresIn || 300)
        }
      })
      .catch(() => {
        toast.error('No se pudo generar el código QR')
      })
      .finally(() => setIsLoading(false))
  }, [])

  /** Botón «generar otro»: muestra la carga y pide un desafío nuevo. */
  const fetchNewChallenge = useCallback(() => {
    setIsLoading(true)
    setIsQrImageLoaded(false)
    void requestChallenge()
  }, [requestChallenge])

  useEffect(() => {
    void requestChallenge()
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current)
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [requestChallenge])

  // Timer countdown
  useEffect(() => {
    if (!challengeId || isAuthorized) return

    timerRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          if (timerRef.current) clearInterval(timerRef.current)
          if (pollingRef.current) clearInterval(pollingRef.current)
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [challengeId, isAuthorized])

  // Polling challenge status. Depende de «expiró» (cambia una vez), no de timeLeft: si
  // dependiera del contador, el efecto se rehacía cada segundo y el intervalo de 2 s nunca llegaba a disparar.
  const isExpired = timeLeft === 0
  useEffect(() => {
    if (!challengeId || isAuthorized || isExpired) return

    pollingRef.current = setInterval(async () => {
      try {
        if (!pollTokenRef.current) return
        const res = await AuthService.getQrChallengeStatus(challengeId, pollTokenRef.current)
        const data = res.data ?? res
        if (data.status === 'AUTHORIZED' && data.user) {
          handleAuthorizedLogin(data.user)
        } else if (data.status === 'EXPIRED') {
          if (pollingRef.current) clearInterval(pollingRef.current)
          setTimeLeft(0)
        }
      } catch {
        // Ignoramos errores transitorios de polling
      }
    }, 2000)

    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current)
    }
  }, [challengeId, isAuthorized, isExpired, handleAuthorizedLogin])

  // Solo la imagen generada por la API local: el desafío nunca se envía a servicios externos.
  const qrImageUrl = serverQrImage || ''

  return (
    <div className="flex flex-col items-center gap-5 text-center select-none">
      <div className="flex flex-col gap-1">
        <span className="text-micro font-black uppercase tracking-widest text-uecg-blue flex items-center justify-center gap-1.5">
          <Shield className="w-3.5 h-3.5" /> Acceso Rápido para Docentes
        </span>
        <p className="text-xs text-uecg-gray leading-relaxed max-w-xs">
          Abra la aplicación móvil <strong>UECG</strong> en su teléfono y escanee el código para ingresar.
        </p>
      </div>

      <div className="relative p-4 bg-white border-2 border-uecg-line shadow-inner flex flex-col items-center justify-center w-56 h-56 overflow-hidden">
        {/* ESTADO 1: AUTORIZADO CON ÉXITO */}
        {isAuthorized ? (
          <m.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="flex flex-col items-center gap-2 text-emerald-600"
          >
            <CheckCircle2 className="w-12 h-12" />
            <span className="text-xs font-black uppercase tracking-wider">
              ¡Acceso Autorizado!
            </span>
            <span className="text-micro text-gray-400 tabular-nums">
              Iniciando sesión...
            </span>
          </m.div>
        ) : timeLeft === 0 ? (
          /* ESTADO 2: CÓDIGO EXPIRADO */
          <div className="flex flex-col items-center gap-3 p-2 bg-gray-50/90 w-full h-full justify-center">
            <QrCode className="w-8 h-8 text-gray-400 opacity-40" />
            <span className="text-micro font-black uppercase tracking-wider text-red-600">
              Código Expirado
            </span>
            <Button variant="dark"
              onClick={fetchNewChallenge}
            >
              <RefreshCw className="w-3 h-3" /> Generar Nuevo
            </Button>
          </div>
        ) : (
          /* ESTADO 3: CARGA CON VIEWFINDER SUIZO / QR RENDERIZADO */
          <>
            {/* Swiss QR Scanner Loader mientras se genera o descarga la imagen */}
            {(!isQrImageLoaded || isLoading) && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-white p-3 z-10">
                <div className="relative w-44 h-44 flex flex-col items-center justify-center border border-dashed border-blue-200/80 bg-blue-50/20 overflow-hidden">
                  {/* Marcadores de esquina estilo viewfinder suizo */}
                  <div className="absolute top-1.5 left-1.5 w-3 h-3 border-t-2 border-l-2 border-uecg-blue" />
                  <div className="absolute top-1.5 right-1.5 w-3 h-3 border-t-2 border-r-2 border-uecg-blue" />
                  <div className="absolute bottom-1.5 left-1.5 w-3 h-3 border-b-2 border-l-2 border-uecg-blue" />
                  <div className="absolute bottom-1.5 right-1.5 w-3 h-3 border-b-2 border-r-2 border-uecg-blue" />

                  {/* Láser de escaneo animado */}
                  <m.div
                    animate={{ y: [-60, 60, -60] }}
                    transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                    className="absolute w-36 h-0.5 bg-gradient-to-r from-transparent via-uecg-blue to-transparent shadow-[0_0_8px_rgba(0,0,137,0.5)]"
                  />

                  {/* Icono central y micro-tipografía */}
                  <m.div
                    animate={{ opacity: [0.65, 1, 0.65] }}
                    transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
                    className="flex flex-col items-center gap-1.5 text-center px-2 z-10"
                  >
                    <div className="w-10 h-10 bg-blue-50 border border-blue-200/70 flex items-center justify-center text-uecg-blue shadow-xs">
                      <QrCode className="w-5 h-5 animate-pulse" />
                    </div>
                    <span className="text-micro font-black uppercase tracking-wider text-uecg-dark mt-1">
                      Generando QR Seguro...
                    </span>
                    <span className="text-micro tabular-nums text-uecg-gray tracking-tight">
                      Cifrado de sesión único
                    </span>
                  </m.div>
                </div>
              </div>
            )}

            {/* Imagen del QR (Se muestra con transición una vez cargada) */}
            {qrImageUrl && (
              <div className="flex flex-col items-center justify-center w-full h-full">
                <img
                  src={qrImageUrl}
                  alt="Código QR de Acceso Web"
                  onLoad={() => setIsQrImageLoaded(true)}
                  onError={() => {
                    setIsQrImageLoaded(true)
                    toast.error('Error al generar la imagen QR')
                  }}
                  className={`w-44 h-44 object-contain transition-opacity duration-300 ${
                    isQrImageLoaded ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              </div>
            )}
          </>
        )}
      </div>

      {!isLoading && !isAuthorized && timeLeft > 0 && (
        <div className="flex flex-col items-center gap-2 w-full">
          <div className="flex items-center justify-between w-full max-w-xs text-micro tabular-nums text-uecg-gray">
            <span>Expira en:</span>
            <span className="font-bold text-uecg-dark">{timeLeft}s</span>
          </div>
          <div className="w-full max-w-xs bg-gray-200 h-1 overflow-hidden">
            <div
              className="bg-uecg-blue h-full transition-all duration-1000 ease-linear"
              style={{ width: `${(timeLeft / 300) * 100}%` }}
            />
          </div>
        </div>
      )}
    </div>
  )
}

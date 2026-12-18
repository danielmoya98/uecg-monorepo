import { useEffect, useState, useRef } from 'react'
import type { Html5Qrcode } from 'html5-qrcode'
import { loadHtml5Qrcode } from '../lib/load-qr-scanner'
import { ScanLine, UserCheck, Play, Square } from 'lucide-react'
import { toast } from 'sonner'
import { AttendanceService } from '../api/attendance.service'

import { Button } from '@/shared/ui'
import { logger } from '@/shared/utils/logger'
import { apiErrorMessage, asApiError } from '@/shared/api/api-error'
import { markUiSoundPlayed } from '@/shared/lib/ui-sounds'

interface QRScannerProps {
  classPeriodIds: string[]
  /** Curso del bloque: el servidor igual decide la clase por su horario. */
  classroomId?: string
  teacherAssignmentId?: string
  /** Se llama tras un registro exitoso para refrescar listas */
  onResult?: () => void
}

/** Cómo se ve cada lectura: color de la franja, de la etiqueta y del historial. */
type ScanKind = 'ok' | 'late' | 'absent' | 'license' | 'duplicate' | 'foreign' | 'error'

const KIND_STYLE: Record<ScanKind, { bar: string; badge: string; text: string; label: string }> = {
  ok: { bar: 'bg-green-500', badge: 'text-green-700 bg-green-50 border-green-200', text: 'text-green-700', label: 'Estudiante' },
  late: { bar: 'bg-yellow-500', badge: 'text-yellow-700 bg-yellow-50 border-yellow-200', text: 'text-yellow-700', label: 'Estudiante' },
  absent: { bar: 'bg-orange-500', badge: 'text-orange-700 bg-orange-50 border-orange-200', text: 'text-orange-700', label: 'Estudiante' },
  license: { bar: 'bg-blue-500', badge: 'text-blue-700 bg-blue-50 border-blue-200', text: 'text-blue-700', label: 'Estudiante' },
  duplicate: { bar: 'bg-gray-400', badge: 'text-gray-600 bg-gray-100 border-gray-300', text: 'text-gray-500', label: 'Ya registrado' },
  foreign: { bar: 'bg-orange-600', badge: 'text-orange-800 bg-orange-50 border-orange-300', text: 'text-orange-700', label: 'No es de esta clase' },
  error: { bar: 'bg-red-500', badge: 'text-red-700 bg-red-50 border-red-200', text: 'text-red-600', label: 'Lectura rechazada' },
}

const STATUS_VIEW: Record<string, { label: string; kind: ScanKind }> = {
  PRESENT: { label: 'PRESENTE', kind: 'ok' },
  LATE: { label: 'ATRASO', kind: 'late' },
  ABSENT: { label: 'FALTA', kind: 'absent' },
  EXCUSED: { label: 'LICENCIA', kind: 'license' },
}

interface LastScanState {
  name: string
  status: string
  time: string
  kind: ScanKind
  detail?: string
}

export const QRScanner = ({
  classPeriodIds,
  classroomId,
  teacherAssignmentId,
  onResult,
}: QRScannerProps) => {
  const [history, setHistory] = useState<LastScanState[]>([])
  const [isScanning, setIsScanning] = useState(false)
  const [lastScan, setLastScan] = useState<LastScanState | null>(null)

  const scannerRef = useRef<Html5Qrcode | null>(null)
  const cooldownRef = useRef<Set<string>>(new Set())
  const isStartingRef = useRef(false)

  const playBeep = (type: 'success' | 'warning' | 'error') => {
    // El pitido del escáner ya avisa: el toast que lo acompaña no suena encima.
    markUiSoundPlayed()
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AudioCtx) return
      const ctx = new AudioCtx()
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()

      osc.connect(gain)
      gain.connect(ctx.destination)

      if (type === 'success') {
        osc.type = 'sine'
        osc.frequency.setValueAtTime(800, ctx.currentTime)
        gain.gain.setValueAtTime(0.1, ctx.currentTime)
        osc.start()
        osc.stop(ctx.currentTime + 0.15)
      } else if (type === 'warning') {
        osc.type = 'square'
        osc.frequency.setValueAtTime(400, ctx.currentTime)
        gain.gain.setValueAtTime(0.05, ctx.currentTime)
        osc.start()
        osc.stop(ctx.currentTime + 0.2)
      } else {
        osc.type = 'sawtooth'
        osc.frequency.setValueAtTime(150, ctx.currentTime)
        gain.gain.setValueAtTime(0.1, ctx.currentTime)
        osc.start()
        osc.stop(ctx.currentTime + 0.4)
      }
    } catch (e) {
      logger.error('Audio API no soportada', e)
    }
  }

  const handleScan = async (decodedText: string) => {
    if (cooldownRef.current.has(decodedText)) return
    cooldownRef.current.add(decodedText)
    setTimeout(() => cooldownRef.current.delete(decodedText), 3000)

    const push = (entry: LastScanState) => {
      setLastScan(entry)
      setHistory((prev) => [entry, ...prev].slice(0, 8))
    }
    const time = new Date().toLocaleTimeString('es-BO')

    try {
      const raw = await AttendanceService.scanQR({
        qrToken: decodedText,
        classPeriodIds: classPeriodIds,
        classroomId,
        teacherAssignmentId,
      })
      // El interceptor puede dejar la respuesta en `raw` o en `raw.data`
      const result = (raw?.data ?? raw) as {
        studentName?: string
        status?: string
        alreadyRegistered?: boolean
        message?: string
      }
      const name = result?.studentName ?? 'Estudiante'
      const view = STATUS_VIEW[result?.status ?? 'PRESENT'] ?? STATUS_VIEW.PRESENT
      const detail = result?.message ?? raw?.message

      if (result?.alreadyRegistered) {
        playBeep('warning')
        toast.info(detail ?? `${name} ya registró su asistencia en esta clase.`)
        push({ name, status: `YA REGISTRADO · ${view.label}`, time, kind: 'duplicate', detail })
        return
      }

      // Atraso o falta por llegar tarde: se registró, pero no es una lectura "verde".
      playBeep(view.kind === 'ok' || view.kind === 'license' ? 'success' : 'warning')
      if (view.kind === 'ok') toast.success(`${name} - Presente`)
      else toast.warning(`${name} - ${detail ?? view.label}`)
      push({ name, status: view.label, time, kind: view.kind, detail: view.kind === 'ok' ? undefined : detail })
      onResult?.()
    } catch (error: unknown) {
      const msg = apiErrorMessage(error, 'No se pudo leer esta credencial QR')
      const err = asApiError(error).response?.data?.error
      if (err?.code === 'STUDENT_NOT_IN_CLASS') {
        // Carnet de otro curso: aviso distinto (Dirección también lo recibe).
        playBeep('warning')
        toast.warning(msg, { duration: 6000 })
        const who = (err as { details?: { studentName?: string } }).details?.studentName
        push({ name: who ?? 'Otro curso', status: 'OTRO CURSO', time, kind: 'foreign', detail: msg })
        return
      }
      playBeep('error')
      toast.error(msg)
      push({ name: 'Carnet no registrado', status: 'NO REGISTRADO', time, kind: 'error', detail: msg })
    }
  }

  const startScanner = async () => {
    if (isStartingRef.current || scannerRef.current?.isScanning) return
    isStartingRef.current = true
    setIsScanning(true)

    try {
      // Aseguramos tener el elemento DOM cargado
      scannerRef.current = new (await loadHtml5Qrcode())('qr-reader')
      await scannerRef.current.start(
        { facingMode: 'environment' },
        {
          fps: 10,
          qrbox: { width: 250, height: 250 },
        },
        (decodedText) => {
          handleScan(decodedText)
        },
        () => {}, // Callback de fallas silencioso para no inundar la consola
      )
    } catch (err) {
      logger.error('Error starting scanner', err)
      toast.error('No se pudo acceder a la cámara del dispositivo.')
      setIsScanning(false)
    } finally {
      isStartingRef.current = false
    }
  }

  const stopScanner = async () => {
    if (scannerRef.current?.isScanning) {
      try {
        await scannerRef.current.stop()
      } catch (err) {
        logger.error('Error stopping scanner', err)
      }
    }
    setIsScanning(false)
  }

  useEffect(() => {
    return () => {
      // Destructor de seguridad completo al desmontar
      if (scannerRef.current?.isScanning) {
        scannerRef.current.stop().catch((e) => logger.error('Cleanup stop failure', e))
      }
    }
  }, [])

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      {/* CAM PANEL */}
      <div className="lg:col-span-7 flex flex-col gap-4">
        <div className="bg-white border border-uecg-line p-6 shadow-sm flex flex-col gap-4 relative">
          <div className="flex items-center justify-between">
            <span className="text-micro font-black uppercase tracking-widest text-uecg-gray flex items-center gap-2">
              <span className="w-4 h-4 bg-uecg-dark text-white flex items-center justify-center tabular-nums text-micro">
                2
              </span>
              Estación Biométrica QR
            </span>
            {isScanning && (
              <span className="flex items-center gap-1 text-micro font-bold text-green-600 uppercase tracking-widest animate-pulse">
                <span className="w-2 h-2 rounded-full bg-green-600" /> Cámara Activa
              </span>
            )}
          </div>

          <div className="relative w-full aspect-video bg-black flex items-center justify-center overflow-hidden border border-uecg-line">
            <div id="qr-reader" className="absolute inset-0 w-full h-full [&_video]:object-cover" />

            {!isScanning && (
              <div className="relative z-10 flex flex-col items-center justify-center text-center p-6 text-gray-500">
                <ScanLine className="w-16 h-16 text-uecg-gray opacity-45 mb-4 animate-pulse" />
                <p className="text-micro font-black uppercase tracking-widest text-uecg-gray">
                  Cámara Detenida
                </p>
                <p className="text-micro font-medium text-gray-400 max-w-xs mt-2">
                  Presione el botón inferior para activar el lector QR y registrar alumnos en tiempo real.
                </p>
              </div>
            )}
          </div>

          <div className="flex gap-4">
            {!isScanning ? (
              <Button variant="dark" size="lg"
                onClick={startScanner} className="w-full"
              >
                <Play className="w-4 h-4" /> Iniciar Escáner
              </Button>
            ) : (
              <Button variant="danger" size="lg"
                onClick={stopScanner} className="w-full"
              >
                <Square className="w-4 h-4" /> Detener Escáner
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* FEED DE ÚLTIMAS LECTURAS */}
      <div className="lg:col-span-5">
        <div className="bg-white border border-uecg-line shadow-sm h-full flex flex-col min-h-[300px]">
          <div className="bg-uecg-dark p-6 border-b border-uecg-line text-white shrink-0 select-none">
            <span className="text-micro font-black text-uecg-gray uppercase tracking-widest block leading-none">
              Control de Accesos
            </span>
            <h3 className="text-xl font-black uppercase tracking-tighter mt-1 flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-uecg-blue" />
              Última Lectura
            </h3>
          </div>

          <div className="flex-1 p-6 bg-gray-50 flex items-center justify-center overflow-y-auto">
            {!lastScan ? (
              <div className="text-center text-uecg-gray select-none">
                <ScanLine className="w-12 h-12 text-uecg-gray mx-auto mb-3 opacity-30" />
                <p className="text-micro font-bold uppercase tracking-widest">
                  Esperando Credenciales...
                </p>
              </div>
            ) : (
              <div className="w-full bg-white border border-uecg-line p-6 shadow-md relative overflow-hidden animate-in zoom-in-95">
                <div className={`absolute left-0 top-0 bottom-0 w-2 ${KIND_STYLE[lastScan.kind].bar}`} />
                <div className="pl-2">
                  <span className="text-micro font-black text-uecg-gray uppercase tracking-widest block mb-1">
                    {KIND_STYLE[lastScan.kind].label}
                  </span>
                  <h4 className="text-lg font-black uppercase tracking-tight text-uecg-dark leading-tight">
                    {lastScan.name}
                  </h4>
                  {lastScan.detail && (
                    <p className={`text-caption font-bold mt-2 leading-snug ${KIND_STYLE[lastScan.kind].text}`}>
                      {lastScan.detail}
                    </p>
                  )}
                  <div className="flex items-center gap-3 mt-3 select-none">
                    <span
                      className={`text-micro font-black uppercase tracking-widest px-2 py-0.5 border ${KIND_STYLE[lastScan.kind].badge}`}
                    >
                      {lastScan.status}
                    </span>
                    <span className="text-micro font-bold text-uecg-gray tracking-widest tabular-nums">
                      {lastScan.time}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
          {history.length > 1 && (
            <ul className="border-t border-uecg-line divide-y divide-uecg-line max-h-44 overflow-y-auto">
              {history.slice(1).map((h, i) => (
                <li key={i} className="flex items-center justify-between px-4 py-2 text-micro">
                  <span className="font-bold uppercase text-uecg-text truncate mr-2">{h.name}</span>
                  <span
                    className={`font-black uppercase tracking-widest whitespace-nowrap ${KIND_STYLE[h.kind].text}`}
                  >
                    {h.status} · {h.time}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}

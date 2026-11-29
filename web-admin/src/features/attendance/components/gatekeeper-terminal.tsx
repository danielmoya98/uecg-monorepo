import { useEffect, useState, useRef } from 'react'
import type { Html5Qrcode } from 'html5-qrcode'
import { loadHtml5Qrcode } from '../lib/load-qr-scanner'
import {
  ShieldCheck,
  UserCheck,
  AlertTriangle,
  LogOut,
  Camera,
  CameraOff,
  UserX,
  Clock,
  CheckCircle2,
  XCircle,
  FileBadge,
  Sparkles,
  QrCode,
  Search,
} from 'lucide-react'
import { toast } from 'sonner'
import { DeparturesService } from '../api/departures.service'
import { Button } from '@/shared/ui'
import type {
  VerifyScanResponse,
  DepartureType,
  VerifiedGuardian,
} from '../types/departures.types'
import { logger } from '@/shared/utils/logger'

export const GatekeeperTerminal = () => {
  const [isScanning, setIsScanning] = useState(false)
  const [scanResult, setScanResult] = useState<VerifyScanResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [processingDeparture, setProcessingDeparture] = useState(false)
  const [departureNotes, setDepartureNotes] = useState('')
  const [manualCode, setManualCode] = useState('')

  const scannerRef = useRef<Html5Qrcode | null>(null)
  const isStartingRef = useRef(false)
  const cooldownRef = useRef(false)

  const playBeep = (type: 'success' | 'warning' | 'error') => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext
      if (!AudioCtx) return
      const ctx = new AudioCtx()
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()

      osc.connect(gain)
      gain.connect(ctx.destination)

      if (type === 'success') {
        osc.type = 'sine'
        osc.frequency.setValueAtTime(880, ctx.currentTime)
        gain.gain.setValueAtTime(0.12, ctx.currentTime)
        osc.start()
        osc.stop(ctx.currentTime + 0.18)
      } else if (type === 'warning') {
        osc.type = 'square'
        osc.frequency.setValueAtTime(440, ctx.currentTime)
        gain.gain.setValueAtTime(0.08, ctx.currentTime)
        osc.start()
        osc.stop(ctx.currentTime + 0.25)
      } else {
        osc.type = 'sawtooth'
        osc.frequency.setValueAtTime(140, ctx.currentTime)
        gain.gain.setValueAtTime(0.15, ctx.currentTime)
        osc.start()
        osc.stop(ctx.currentTime + 0.45)
      }
    } catch {
      // Audio context fallbacks ignored silently
    }
  }

  const handleVerifyScan = async (token: string) => {
    if (cooldownRef.current || !token.trim()) return
    cooldownRef.current = true
    setTimeout(() => {
      cooldownRef.current = false
    }, 2000)

    setLoading(true)
    try {
      const res = await DeparturesService.verifyScan(token.trim())
      setScanResult(res)
      setDepartureNotes('')
      playBeep('success')

      if (res.isPass) {
        toast.info(
          `Pase Temporal detectado para ${res.pass?.student.fullName}. Verifique la cédula de identidad del tercero.`,
        )
      } else {
        const student = res.student
        if (student?.currentLevel === 'PRIMARIA') {
          toast.info(
            `Estudiante de Primaria: ${student.fullName}. Retiro condicionado a tutor o pase.`,
          )
        } else {
          toast.info(`Estudiante escaneado: ${student?.fullName}`)
        }
      }
    } catch (err: unknown) {
      playBeep('error')
      const axiosError = err as {
        response?: { data?: { message?: string | string[] } }
      }
      const msg =
        axiosError.response?.data?.message || 'Error al verificar credencial QR'
      toast.error(typeof msg === 'string' ? msg : 'Error de validación de QR')
      setScanResult(null)
    } finally {
      setLoading(false)
    }
  }

  const handleConfirmDeparture = async (
    type: DepartureType,
    guardianId?: string,
    temporaryPassId?: string,
  ) => {
    if (!scanResult) return
    const studentId = scanResult.isPass
      ? scanResult.pass?.student.id
      : scanResult.student?.id

    if (!studentId) return

    setProcessingDeparture(true)
    try {
      await DeparturesService.recordDeparture({
        studentId,
        departureType: type,
        guardianId,
        temporaryPassId,
        notes: departureNotes.trim() || undefined,
        gatekeeperDevice: 'TERMINAL_WEB_PORTERIA',
      })

      playBeep('success')
      toast.success(
        'Salida registrada correctamente. Notificación push enviada en tiempo real a los tutores.',
      )
      setScanResult(null)
      setDepartureNotes('')
    } catch (err: unknown) {
      playBeep('error')
      const axiosError = err as {
        response?: { data?: { message?: string | string[] } }
      }
      const msg =
        axiosError.response?.data?.message || 'No se pudo registrar la salida'
      toast.error(typeof msg === 'string' ? msg : 'Error al registrar salida')
    } finally {
      setProcessingDeparture(false)
    }
  }

  const startScanner = async () => {
    if (isStartingRef.current || scannerRef.current?.isScanning) return
    isStartingRef.current = true

    try {
      const html5QrCode = new (await loadHtml5Qrcode())('gatekeeper-qr-reader')
      scannerRef.current = html5QrCode

      await html5QrCode.start(
        { facingMode: 'environment' },
        {
          fps: 15,
          qrbox: { width: 280, height: 280 },
          aspectRatio: 1.0,
        },
        (decodedText) => {
          handleVerifyScan(decodedText)
        },
        () => {},
      )
      setIsScanning(true)
    } catch {
      toast.error('No se pudo acceder a la cámara para el escaneo.')
      setIsScanning(false)
    } finally {
      isStartingRef.current = false
    }
  }

  const stopScanner = async () => {
    if (scannerRef.current && isScanning) {
      try {
        await scannerRef.current.stop()
        scannerRef.current.clear()
        scannerRef.current = null
        setIsScanning(false)
      } catch (err) {
        logger.error('Error al detener escáner:', err)
      }
    }
  }

  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        scannerRef.current
          .stop()
          .then(() => scannerRef.current?.clear())
          .catch(() => {})
      }
    }
  }, [])

  return (
    <div className="flex flex-col gap-6 w-full animate-in fade-in duration-300">
      {/* BARRA SUPERIOR DE CONTROL */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-5 bg-white border border-uecg-line shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-uecg-blue/10 flex items-center justify-center text-uecg-blue font-black border border-uecg-blue/20">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-sm font-black uppercase tracking-wider text-uecg-dark">
              Terminal de Salida y Portería
            </h2>
            <p className="text-caption font-bold text-uecg-gray tracking-wide">
              Validación criptográfica de carnets QR, control de tutores y pases efímeros.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={isScanning ? stopScanner : startScanner}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-black uppercase tracking-wider transition-all shadow-sm ${
              isScanning
                ? 'bg-rose-600 hover:bg-rose-700 text-white'
                : 'bg-uecg-blue hover:bg-uecg-blue-hover text-white'
            }`}
          >
            {isScanning ? (
              <>
                <CameraOff className="w-4 h-4" /> Detener Cámara
              </>
            ) : (
              <>
                <Camera className="w-4 h-4" /> Iniciar Escáner Cámara
              </>
            )}
          </button>
        </div>
      </div>

      {/* INPUT MANUAL O PISTOLA USB */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (manualCode.trim()) {
            handleVerifyScan(manualCode)
            setManualCode('')
          }
        }}
        className="flex items-center gap-2 bg-white p-3 border border-uecg-line shadow-sm"
      >
        <div className="relative flex-1">
          <QrCode className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-uecg-gray" />
          <input
            type="text"
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            placeholder="Escanear con lector USB o pegar código QR / Token aquí..."
            className="uecg-field w-full font-mono"
          />
        </div>
        <Button variant="dark"
          type="submit"
          disabled={loading || !manualCode.trim()}
        >
          <Search className="w-3.5 h-3.5" /> Verificar
        </Button>
      </form>

      {/* ÁREA PRINCIPAL: VISOR CÁMARA + PANEL DE INSPECCIÓN */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LECTOR QR CÁMARA */}
        <div className="lg:col-span-5 bg-white border border-uecg-line p-5 shadow-sm flex flex-col items-center">
          <div className="w-full flex items-center justify-between pb-3 mb-3 border-b border-uecg-line">
            <span className="text-caption font-black uppercase tracking-widest text-uecg-dark flex items-center gap-2">
              <Camera className="w-4 h-4 text-uecg-blue" />
              Lector en Directo
            </span>
            <span
              className={`text-micro font-black uppercase px-2 py-0.5 tracking-widest ${
                isScanning
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-gray-100 text-gray-600'
              }`}
            >
              {isScanning ? 'ACTIVO' : 'EN ESPERA'}
            </span>
          </div>

          <div
            id="gatekeeper-qr-reader"
            className="w-full min-h-[300px] bg-slate-900 border border-uecg-line flex items-center justify-center overflow-hidden"
          >
            {!isScanning && (
              <div className="text-center p-6 text-slate-400">
                <QrCode className="w-12 h-12 mx-auto mb-2 opacity-40 text-slate-300" />
                <p className="text-xs font-bold uppercase tracking-wider">
                  Cámara inactiva
                </p>
                <p className="text-micro text-slate-400 mt-1">
                  Haga clic en &quot;Iniciar Escáner Cámara&quot; o use un lector de código de barras USB.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* PANEL DE VALIDACIÓN Y ACCIÓN DE SALIDA */}
        <div className="lg:col-span-7 bg-white border border-uecg-line p-6 shadow-sm min-h-[400px]">
          {loading ? (
            <div className="py-20 flex flex-col items-center justify-center text-uecg-gray">
              <div className="w-10 h-10 border-4 border-uecg-blue border-t-transparent animate-spin mb-4" />
              <p className="text-xs font-black uppercase tracking-widest text-uecg-dark">
                Verificando Llave de Seguridad...
              </p>
            </div>
          ) : !scanResult ? (
            <div className="py-20 flex flex-col items-center justify-center text-center text-uecg-gray">
              <ShieldCheck className="w-16 h-16 opacity-30 text-uecg-blue mb-3" />
              <h3 className="text-sm font-black uppercase tracking-widest text-uecg-dark">
                Esperando Escaneo de Credencial
              </h3>
              <p className="text-xs font-bold text-uecg-gray max-w-sm mt-1">
                Aproxime el carnet QR del estudiante o el pase temporal generado por el tutor para habilitar el retiro.
              </p>
            </div>
          ) : scanResult.isPass && scanResult.pass ? (
            /* CASO: PASE TEMPORAL DE TERCERO (ABUELA, TÍO, TRANSPORTE) */
            <div className="flex flex-col gap-5">
              <div className="p-4 bg-amber-50 border-2 border-amber-400 flex items-start gap-3">
                <FileBadge className="w-6 h-6 text-amber-700 flex-shrink-0 mt-0.5" />
                <div>
                  <span className="text-micro font-black uppercase tracking-widest text-amber-800 bg-amber-200 px-2 py-0.5">
                    PASE TEMPORAL PARA TERCERO
                  </span>
                  <h3 className="text-base font-black text-amber-950 mt-1">
                    Retiro Autorizado por Tutor
                  </h3>
                  <p className="text-xs text-amber-800 mt-0.5">
                    Este pase fue emitido por el tutor legal:{' '}
                    <strong>{scanResult.pass.guardian?.fullName || 'Tutor Registrado'}</strong>.
                  </p>
                </div>
              </div>

              {/* DATOS DEL TERCERO AUTORIZADO (EXIGIR CI) */}
              <div className="bg-gray-50 border border-uecg-line p-4 space-y-3">
                <span className="text-micro font-black uppercase tracking-widest text-uecg-gray block">
                  Identidad del Tercero (Verificar Documento Físico en Portería)
                </span>
                <div className="grid grid-cols-2 gap-4 text-xs">
                  <div>
                    <span className="text-micro font-bold text-uecg-gray block uppercase">
                      Nombre Completo
                    </span>
                    <strong className="text-sm text-uecg-dark">
                      {scanResult.pass.guestNames}{' '}
                      {scanResult.pass.guestLastNamePaterno}{' '}
                      {scanResult.pass.guestLastNameMaterno || ''}
                    </strong>
                  </div>
                  <div>
                    <span className="text-micro font-bold text-uecg-gray block uppercase">
                      Cédula de Identidad (CI)
                    </span>
                    <span className="text-base font-black text-rose-700 font-mono">
                      {scanResult.pass.guestCi}
                    </span>
                  </div>
                  <div>
                    <span className="text-micro font-bold text-uecg-gray block uppercase">
                      Parentesco / Relación
                    </span>
                    <span className="font-bold text-uecg-dark">
                      {scanResult.pass.relationship}
                    </span>
                  </div>
                  <div>
                    <span className="text-micro font-bold text-uecg-gray block uppercase">
                      Teléfono
                    </span>
                    <span className="font-mono text-uecg-dark">
                      {scanResult.pass.guestPhone}
                    </span>
                  </div>
                </div>

                {scanResult.pass.reason && (
                  <div className="pt-2 border-t border-uecg-line text-xs">
                    <span className="text-micro font-bold text-uecg-gray block uppercase">
                      Motivo declarado
                    </span>
                    <p className="text-gray-700 italic">
                      &quot;{scanResult.pass.reason}&quot;
                    </p>
                  </div>
                )}
              </div>

              {/* ESTUDIANTE A RETIRAR */}
              <div className="flex items-center gap-4 p-4 border border-uecg-line bg-white">
                <div className="w-14 h-14 bg-uecg-blue/10 border border-uecg-line flex items-center justify-center text-lg font-black text-uecg-blue">
                  {scanResult.pass.student.photoUrl ? (
                    <img
                      src={scanResult.pass.student.photoUrl}
                      alt={scanResult.pass.student.fullName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    scanResult.pass.student.fullName.charAt(0)
                  )}
                </div>
                <div>
                  <span className="text-micro font-black uppercase text-uecg-gray tracking-wider">
                    Estudiante a Entregar
                  </span>
                  <h4 className="text-base font-black text-uecg-dark">
                    {scanResult.pass.student.fullName}
                  </h4>
                  <span className="text-xs font-bold text-uecg-blue">
                    {scanResult.pass.student.currentGrade || 'Sin grado'} - {scanResult.pass.student.currentLevel || 'Nivel Escolar'}
                  </span>
                </div>
              </div>

              {/* BOTÓN DE ACCIÓN */}
              <div className="pt-2">
                <button
                  type="button"
                  disabled={processingDeparture || scanResult.pass.status !== 'ACTIVE'}
                  onClick={() =>
                    handleConfirmDeparture(
                      'TEMPORARY_PASS',
                      undefined,
                      scanResult.pass?.id,
                    )
                  }
                  className="w-full py-4 bg-amber-600 hover:bg-amber-700 text-white font-black text-sm uppercase tracking-wider transition-colors disabled:opacity-50 flex items-center justify-center gap-2 shadow-md"
                >
                  <CheckCircle2 className="w-5 h-5" />
                  Confirmar Retiro por Tercero (CI Verificada)
                </button>
              </div>
            </div>
          ) : (
            /* CASO: ESTUDIANTE REGULAR ESCANEADO */
            <div className="flex flex-col gap-6">
              {/* FICHA DEL ESTUDIANTE */}
              <div className="flex items-start justify-between gap-4 p-4 bg-gray-50 border border-uecg-line">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 bg-white border border-uecg-line shadow-sm flex items-center justify-center text-xl font-black text-uecg-blue overflow-hidden">
                    {scanResult.student?.photoUrl ? (
                      <img
                        src={scanResult.student.photoUrl}
                        alt={scanResult.student.fullName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      scanResult.student?.fullName.charAt(0)
                    )}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-micro font-black uppercase px-2 py-0.5 tracking-wider ${
                          scanResult.student?.currentLevel === 'PRIMARIA'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-purple-100 text-purple-800'
                        }`}
                      >
                        NIVEL {scanResult.student?.currentLevel || 'REGULAR'}
                      </span>
                      <span className="text-micro font-mono text-uecg-gray">
                        RUDE: {scanResult.student?.rude}
                      </span>
                    </div>
                    <h3 className="text-lg font-black text-uecg-dark mt-1">
                      {scanResult.student?.fullName}
                    </h3>
                    <p className="text-xs font-bold text-uecg-gray">
                      Grado Actual: {scanResult.student?.currentGrade || 'No registrado'}
                    </p>
                  </div>
                </div>

                {/* AUTONOMÍA STATUS */}
                <div className="text-right">
                  {scanResult.student?.currentLevel === 'PRIMARIA' ? (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-50 border border-rose-300 text-rose-800 text-micro font-black uppercase">
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                      Retiro Autónomo Prohibido
                    </div>
                  ) : scanResult.student?.allowsAutonomousDeparture ? (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 border border-emerald-300 text-emerald-800 text-micro font-black uppercase">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      Retiro Autónomo Habilitado
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 border border-amber-300 text-amber-800 text-micro font-black uppercase">
                      <XCircle className="w-3.5 h-3.5 text-amber-600" />
                      Requiere Acompañante
                    </div>
                  )}
                </div>
              </div>

              {/* ALERTA DE HORARIO SI ESTÁ EN PERIODO DE CLASES */}
              {scanResult.currentScheduleSlot && (
                <div className="p-3 bg-amber-50 border border-amber-200 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 text-amber-900">
                    <Clock className="w-4 h-4 text-amber-700" />
                    <span>
                      En este momento cursa:{' '}
                      <strong>{scanResult.currentScheduleSlot.subject}</strong> (
                      {scanResult.currentScheduleSlot.timeRange}) con Prof.{' '}
                      {scanResult.currentScheduleSlot.teacher}.
                    </span>
                  </div>
                  <span className="text-micro font-black uppercase px-2 py-0.5 bg-amber-200 text-amber-900">
                    Salida Anticipada
                  </span>
                </div>
              )}

              {/* LISTA DE TUTORES AUTORIZADOS */}
              <div>
                <h4 className="text-xs font-black uppercase tracking-wider text-uecg-dark mb-3 flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-uecg-blue" />
                  Tutores Registrados y Facultados para Retiro
                </h4>

                {(!scanResult.student?.guardians ||
                  scanResult.student.guardians.length === 0) ? (
                  <div className="p-4 bg-gray-50 border border-dashed border-uecg-line text-center text-xs text-uecg-gray">
                    No existen tutores registrados para este estudiante.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {scanResult.student.guardians.map(
                      (guardian: VerifiedGuardian) => (
                        <div
                          key={guardian.id}
                          className={`p-3.5 border transition-all ${
                            guardian.canPickUp
                              ? 'bg-white border-uecg-line hover:border-uecg-blue'
                              : 'bg-rose-50/50 border-rose-200 opacity-80'
                          }`}
                        >
                          <div className="flex items-start justify-between">
                            <div>
                              <span className="text-micro font-black uppercase text-uecg-blue">
                                {guardian.relationship}
                              </span>
                              <h5 className="text-xs font-black text-uecg-dark">
                                {guardian.fullName}
                              </h5>
                              <p className="text-micro text-uecg-gray font-mono">
                                CI: {guardian.ci} {guardian.phone && `• Tel: ${guardian.phone}`}
                              </p>
                            </div>
                            <div>
                              {guardian.canPickUp ? (
                                <span className="text-micro font-black uppercase bg-emerald-100 text-emerald-800 px-2 py-0.5">
                                  AUTORIZADO
                                </span>
                              ) : (
                                <span className="text-micro font-black uppercase bg-rose-100 text-rose-800 px-2 py-0.5 flex items-center gap-1">
                                  <UserX className="w-3 h-3" /> NO PUEDE RETIRAR
                                </span>
                              )}
                            </div>
                          </div>

                          {guardian.pickupNotes && (
                            <p className="text-micro text-rose-700 italic mt-1.5 bg-rose-50 p-1 border border-rose-100">
                              Nota: {guardian.pickupNotes}
                            </p>
                          )}

                          {guardian.canPickUp && (
                            <div className="mt-3 pt-2 border-t border-gray-100">
                              <Button variant="success"
                                disabled={processingDeparture}
                                onClick={() =>
                                  handleConfirmDeparture(
                                    'TUTOR_PICKUP',
                                    guardian.id,
                                  )
                                } className="w-full"
                              >
                                <LogOut className="w-3.5 h-3.5" />
                                Entregar a {guardian.relationship}
                              </Button>
                            </div>
                          )}
                        </div>
                      ),
                    )}
                  </div>
                )}
              </div>

              {/* RETIRO AUTÓNOMO PARA SECUNDARIA */}
              {scanResult.student?.currentLevel === 'SECUNDARIA' &&
                scanResult.student.allowsAutonomousDeparture && (
                  <div className="pt-2 border-t border-uecg-line">
                    <button
                      type="button"
                      disabled={processingDeparture}
                      onClick={() => handleConfirmDeparture('AUTONOMOUS')}
                      className="w-full py-3 bg-purple-700 hover:bg-purple-800 text-white text-xs font-black uppercase tracking-wider transition-colors disabled:opacity-50 flex items-center justify-center gap-2 shadow-sm"
                    >
                      <Sparkles className="w-4 h-4" />
                      Registrar Retiro Autónomo (Estudiante de Secundaria)
                    </button>
                  </div>
                )}

              {/* OBSERVACIONES ADICIONALES */}
              <div className="pt-2">
                <input
                  type="text"
                  value={departureNotes}
                  onChange={(e) => setDepartureNotes(e.target.value)}
                  placeholder="Observaciones de salida (ej. retirado por emergencia médica, permiso de dirección)..."
                  className="uecg-field w-full"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

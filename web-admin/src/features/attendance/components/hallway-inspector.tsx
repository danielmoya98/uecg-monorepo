import { useState, useRef, useEffect } from 'react'
import type { Html5Qrcode } from 'html5-qrcode'
import { loadHtml5Qrcode } from '../lib/load-qr-scanner'
import {
  Compass,
  Camera,
  CameraOff,
  AlertTriangle,
  CheckCircle2,
  Clock,
  BookOpen,
  MapPin,
  QrCode,
  Search,
} from 'lucide-react'
import { toast } from 'sonner'
import { DeparturesService } from '../api/departures.service'
import type { HallwayCheckResponse } from '../types/departures.types'
import { logger } from '@/shared/utils/logger'

export const HallwayInspector = () => {
  const [isScanning, setIsScanning] = useState(false)
  const [scanResult, setScanResult] = useState<HallwayCheckResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [hasPass, setHasPass] = useState(false)
  const [reason, setReason] = useState('')
  const [manualCode, setManualCode] = useState('')

  const scannerRef = useRef<Html5Qrcode | null>(null)
  const isStartingRef = useRef(false)
  const cooldownRef = useRef(false)

  const handleCheck = async (token: string) => {
    if (cooldownRef.current || !token.trim()) return
    cooldownRef.current = true
    setTimeout(() => {
      cooldownRef.current = false
    }, 2000)

    setLoading(true)
    try {
      const res = await DeparturesService.checkHallway(
        token.trim(),
        hasPass,
        reason.trim() || undefined,
      )
      setScanResult(res)
      if (res.isInClass) {
        toast.warning(
          `Atención: ${res.student.fullName} debería estar en clase de ${res.currentSlot?.subject}.`,
        )
      } else {
        toast.success(
          `${res.student.fullName} no tiene materia programada en este horario.`,
        )
      }
    } catch (err: unknown) {
      const axiosError = err as {
        response?: { data?: { message?: string | string[] } }
      }
      const msg =
        axiosError.response?.data?.message || 'Error al inspeccionar estudiante'
      toast.error(typeof msg === 'string' ? msg : 'Error de verificación')
      setScanResult(null)
    } finally {
      setLoading(false)
    }
  }

  const startScanner = async () => {
    if (isStartingRef.current || scannerRef.current?.isScanning) return
    isStartingRef.current = true

    try {
      const html5QrCode = new (await loadHtml5Qrcode())('hallway-qr-reader')
      scannerRef.current = html5QrCode

      await html5QrCode.start(
        { facingMode: 'environment' },
        {
          fps: 15,
          qrbox: { width: 280, height: 280 },
          aspectRatio: 1.0,
        },
        (decodedText) => {
          handleCheck(decodedText)
        },
        () => {},
      )
      setIsScanning(true)
    } catch {
      toast.error('No se pudo iniciar la cámara para el escaneo.')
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
      {/* HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-5 bg-white border border-uecg-line shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-indigo-50 flex items-center justify-center text-indigo-700 font-black border border-indigo-200">
            <Compass className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-sm font-black uppercase tracking-wider text-uecg-dark">
              Inspector de Pasillos y Recreo
            </h2>
            <p className="text-caption font-bold text-uecg-gray tracking-wide">
              Comprobación en tiempo real del horario escolar, materias activas y pases de aula.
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
                : 'bg-indigo-700 hover:bg-indigo-800 text-white'
            }`}
          >
            {isScanning ? (
              <>
                <CameraOff className="w-4 h-4" /> Detener Cámara
              </>
            ) : (
              <>
                <Camera className="w-4 h-4" /> Iniciar Escáner
              </>
            )}
          </button>
        </div>
      </div>

      {/* INPUT MANUAL / USB BARCODE */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (manualCode.trim()) {
            handleCheck(manualCode)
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
            placeholder="Escanear carnet QR con dispositivo USB o ingresar token de alumno..."
            className="uecg-field w-full font-mono"
          />
        </div>
        <button
          type="submit"
          disabled={loading || !manualCode.trim()}
          className="px-5 py-2 bg-indigo-900 text-white text-xs font-black uppercase tracking-wider hover:bg-black transition-colors disabled:opacity-50 flex items-center gap-2"
        >
          <Search className="w-3.5 h-3.5" /> Verificar Pasillo
        </button>
      </form>

      {/* ÁREA PRINCIPAL */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* CÁMARA */}
        <div className="lg:col-span-5 bg-white border border-uecg-line p-5 shadow-sm flex flex-col items-center">
          <div className="w-full flex items-center justify-between pb-3 mb-3 border-b border-uecg-line">
            <span className="text-caption font-black uppercase tracking-widest text-uecg-dark flex items-center gap-2">
              <Camera className="w-4 h-4 text-indigo-600" />
              Lector de Pasillo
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
            id="hallway-qr-reader"
            className="w-full min-h-[300px] bg-slate-900 border border-uecg-line flex items-center justify-center overflow-hidden"
          >
            {!isScanning && (
              <div className="text-center p-6 text-slate-400">
                <Compass className="w-12 h-12 mx-auto mb-2 opacity-40 text-slate-300" />
                <p className="text-xs font-bold uppercase tracking-wider">
                  Cámara en pausa
                </p>
                <p className="text-micro text-slate-400 mt-1">
                  Active la cámara o use la entrada superior para validar el carnet del estudiante.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* DETALLES DE COMPROBACIÓN EN AULA */}
        <div className="lg:col-span-7 bg-white border border-uecg-line p-6 shadow-sm min-h-[400px]">
          {loading ? (
            <div className="py-20 flex flex-col items-center justify-center text-uecg-gray">
              <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent animate-spin mb-4" />
              <p className="text-xs font-black uppercase tracking-widest text-uecg-dark">
                Cruzando Horario Escolar en Tiempo Real...
              </p>
            </div>
          ) : !scanResult ? (
            <div className="py-20 flex flex-col items-center justify-center text-center text-uecg-gray">
              <Compass className="w-16 h-16 opacity-30 text-indigo-600 mb-3" />
              <h3 className="text-sm font-black uppercase tracking-widest text-uecg-dark">
                Verificación de Alumno en Tránsito
              </h3>
              <p className="text-xs font-bold text-uecg-gray max-w-sm mt-1">
                Escanee el carnet de un estudiante para comprobar al instante si cuenta con permiso o debería estar en su aula de clase.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              {/* ESTADO DE EN AULA O LIBRE */}
              {scanResult.isInClass ? (
                <div className="p-4 bg-rose-50 border-2 border-rose-400 flex items-start gap-3">
                  <AlertTriangle className="w-6 h-6 text-rose-700 flex-shrink-0 mt-0.5" />
                  <div>
                    <span className="text-micro font-black uppercase tracking-widest text-rose-800 bg-rose-200 px-2 py-0.5">
                      FUERA DE AULA EN HORA DE CLASE
                    </span>
                    <h3 className="text-base font-black text-rose-950 mt-1">
                      El estudiante debería estar en clase actualmente
                    </h3>
                    <p className="text-xs text-rose-800 mt-0.5">
                      Verifique si porta pase físico firmado por el docente de la materia.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="p-4 bg-emerald-50 border-2 border-emerald-400 flex items-start gap-3">
                  <CheckCircle2 className="w-6 h-6 text-emerald-700 flex-shrink-0 mt-0.5" />
                  <div>
                    <span className="text-micro font-black uppercase tracking-widest text-emerald-800 bg-emerald-200 px-2 py-0.5">
                      HORA LIBRE / RECREO
                    </span>
                    <h3 className="text-base font-black text-emerald-950 mt-1">
                      Sin clase asignada en este momento
                    </h3>
                    <p className="text-xs text-emerald-800 mt-0.5">
                      El estudiante no tiene periodos lectivos activos según el horario vigente.
                    </p>
                  </div>
                </div>
              )}

              {/* DATOS DEL ESTUDIANTE */}
              <div className="flex items-center gap-4 p-4 border border-uecg-line bg-gray-50">
                <div className="w-14 h-14 bg-white border border-uecg-line flex items-center justify-center text-lg font-black text-indigo-700">
                  {scanResult.student.photoUrl ? (
                    <img
                      src={scanResult.student.photoUrl}
                      alt={scanResult.student.fullName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    scanResult.student.fullName.charAt(0)
                  )}
                </div>
                <div>
                  <h4 className="text-base font-black text-uecg-dark">
                    {scanResult.student.fullName}
                  </h4>
                  <div className="flex items-center gap-2 text-xs font-bold text-uecg-gray mt-0.5">
                    <span>RUDE: {scanResult.student.rude}</span>
                    {scanResult.student.classroom && (
                      <span>• Curso: {scanResult.student.classroom}</span>
                    )}
                  </div>
                </div>
              </div>

              {/* DETALLE DEL PERIODO EN CURSO (SI APLICA) */}
              {scanResult.currentSlot && (
                <div className="p-4 border border-uecg-line bg-white space-y-3">
                  <span className="text-micro font-black uppercase tracking-widest text-uecg-gray block">
                    Clase en Desarrollo
                  </span>
                  <div className="grid grid-cols-2 gap-4 text-xs">
                    <div className="flex items-start gap-2">
                      <BookOpen className="w-4 h-4 text-indigo-600 mt-0.5 flex-shrink-0" />
                      <div>
                        <span className="text-micro font-bold text-uecg-gray uppercase block">
                          Materia
                        </span>
                        <strong className="text-sm text-uecg-dark">
                          {scanResult.currentSlot.subject}
                        </strong>
                      </div>
                    </div>
                    <div className="flex items-start gap-2">
                      <Clock className="w-4 h-4 text-indigo-600 mt-0.5 flex-shrink-0" />
                      <div>
                        <span className="text-micro font-bold text-uecg-gray uppercase block">
                          Horario y Periodo
                        </span>
                        <strong className="text-uecg-dark">
                          {scanResult.currentSlot.period} (
                          {scanResult.currentSlot.timeRange})
                        </strong>
                      </div>
                    </div>
                    <div>
                      <span className="text-micro font-bold text-uecg-gray uppercase block">
                        Docente Responsable
                      </span>
                      <span className="font-bold text-uecg-dark">
                        {scanResult.currentSlot.teacher}
                      </span>
                    </div>
                    <div className="flex items-start gap-2">
                      <MapPin className="w-4 h-4 text-indigo-600 mt-0.5 flex-shrink-0" />
                      <div>
                        <span className="text-micro font-bold text-uecg-gray uppercase block">
                          Aula
                        </span>
                        <span className="font-bold text-uecg-dark">
                          {scanResult.currentSlot.classroom}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* REGISTRO DE INCIDENCIA / PASE */}
              <div className="p-4 border border-uecg-line bg-gray-50/50 space-y-3">
                <span className="text-micro font-black uppercase tracking-widest text-uecg-dark block">
                  Constatación de Pase de Pasillo
                </span>
                <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-uecg-dark">
                  <input
                    type="checkbox"
                    checked={hasPass}
                    onChange={(e) => setHasPass(e.target.checked)}
                    className="w-4 h-4 accent-indigo-600 rounded"
                  />
                  <span>
                    El estudiante porta pase físico firmado por el docente (Baño / Enfermería / Dirección)
                  </span>
                </label>
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Motivo o anotación del inspector (ej. 'Comisión de material al aula 103')..."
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

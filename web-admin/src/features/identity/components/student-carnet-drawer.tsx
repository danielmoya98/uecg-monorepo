import { Download, ScanLine, AlertTriangle, KeySquare, RefreshCcw, History } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { DrawerShell } from '@/shared/ui/drawer-shell'
import type { Enrollment, QRAccessResult, CarnetReissueReason } from '../types/identity.types'
import { CarnetHistoryList } from './carnet-history-list'
import { CarnetReissueForm } from './carnet-reissue-form'
import { Spinner, confirm, Button, IconButton } from '@/shared/ui'

// El motor PDF pesa ~1,5 MB: se carga solo al mostrar un carnet activo.
const CarnetPdfViewer = lazy(() => import('./student-carnet-pdf').then((m) => ({ default: m.CarnetPdfViewer })))
const CarnetPdfDownload = lazy(() => import('./student-carnet-pdf').then((m) => ({ default: m.CarnetPdfDownload })))

const PdfFallback = () => (
  <div className="h-full flex items-center justify-center text-uecg-gray">
    <Spinner size="lg" label="Cargando visor del carnet" />
  </div>
)


interface StudentCarnetDrawerProps {
  isOpen: boolean
  onClose: () => void
  enrollment: Enrollment | null
  qrData: QRAccessResult | null
  isLoadingQr: boolean
  isGenerating: boolean
  isRevoking: boolean
  onGenerate: () => void
  onRevoke: (note?: string) => void
  /** Reposición por pérdida o deterioro: anula el carnet actual y emite uno nuevo. */
  onReissue?: (reason: CarnetReissueReason, note?: string) => Promise<unknown>
  isReissuing?: boolean
  canManageIdentity: boolean
}

export const StudentCarnetDrawer = ({
  isOpen,
  onClose,
  enrollment,
  qrData,
  isLoadingQr,
  isGenerating,
  isRevoking,
  onGenerate,
  onRevoke,
  onReissue,
  isReissuing = false,
  canManageIdentity,
}: StudentCarnetDrawerProps) => {
  const [mode, setMode] = useState<'view' | 'reissue' | 'history'>('view')

  // Escape lo maneja DrawerShell (respeta isSubmitting): un segundo listener cerraba dos veces y saltaba esa protección.

  if (!isOpen || !enrollment) return null

  const isQrActive = qrData?.isActive || false
  const finalQrBase64 = qrData?.qr || ''

  const isRevoked = qrData?.status === 'REVOKED'
  const history = qrData?.history ?? []
  const busy = isGenerating || isRevoking || isReissuing

  const handleRevokeConfirm = async () => {
    const ok = await confirm({
      title: enrollment
        ? `¿Anular el carnet de ${enrollment.student.names} ${enrollment.student.lastNamePaterno} sin reponerlo?`
        : '¿Anular el carnet sin reponerlo?',
      description:
        'El QR actual dejará de funcionar y el estudiante no podrá ingresar hasta que se emita uno nuevo. Si lo perdió, usa mejor "Reponer carnet": anula y emite en un solo paso.',
      confirmLabel: 'Anular carnet',
      tone: 'danger',
    })
    if (ok) onRevoke()
  }

  const handleReissue = async (reason: CarnetReissueReason, note?: string) => {
    if (!onReissue) return
    try {
      await onReissue(reason, note)
      setMode('view')
    } catch {
      // El aviso de error lo muestra quien hace la reposición.
    }
  }

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title="Carnet de Estudiante"
      kicker="Identidad Digital"
      icon={<ScanLine className="w-5 h-5 text-white" />}
      headerVariant="dark"
      isSubmitting={busy}
      maxWidth="max-w-lg"
    >
      <div className="flex flex-col h-full">

        {/* Contenido principal */}
        <div className="flex-1 p-6 overflow-hidden bg-gray-50 flex flex-col relative" tabIndex={0}>
          {mode === 'reissue' && isQrActive ? (
            <CarnetReissueForm
              isSubmitting={isReissuing}
              onCancel={() => setMode('view')}
              onSubmit={handleReissue}
            />
          ) : mode === 'history' ? (
            <CarnetHistoryList history={history} onBack={() => setMode('view')} />
          ) : isLoadingQr ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-uecg-gray gap-4 z-10 bg-white/90">
              <Spinner size="md" label="" className="w-10 h-10 text-uecg-blue" />
              <span className="text-micro font-black uppercase tracking-widest animate-pulse">
                Consultando registro de identidad...
              </span>
            </div>
          ) : isQrActive ? (
            <div className="flex-1 border border-uecg-line shadow-md overflow-hidden bg-white animate-in fade-in zoom-in-95 duration-300">
              <Suspense fallback={<PdfFallback />}>
                <CarnetPdfViewer enrollment={enrollment} qrBase64={finalQrBase64} />
              </Suspense>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-10 bg-white border border-dashed border-uecg-line shadow-sm animate-in fade-in">
              <div className="w-20 h-20 bg-gray-50 border border-gray-200 rounded-none flex items-center justify-center mb-5 rotate-12">
                <KeySquare className="w-8 h-8 text-gray-400 -rotate-12" />
              </div>
              <h3 className="text-sm font-black uppercase tracking-widest text-uecg-dark mb-2">
                {isRevoked ? 'Carnet anulado' : 'Carnet sin emitir'}
              </h3>
              <p className="text-micro font-bold text-uecg-gray uppercase tracking-widest leading-relaxed mb-8 max-w-[260px]">
                {isRevoked
                  ? 'El carnet anterior fue anulado y ya no sirve para ingresar. Emite uno nuevo para entregarlo.'
                  : 'Este estudiante aún no tiene carnet. Al emitirlo podrá ingresar con el QR.'}
              </p>

              {canManageIdentity ? (
                <Button variant="primary" size="lg"
                  onClick={onGenerate}
                  disabled={isGenerating}
                >
                  {isGenerating ? (
                    <Spinner size="md" label="" />
                  ) : (
                    <ScanLine className="w-4 h-4" />
                  )}
                  {isRevoked ? 'Emitir carnet nuevo' : 'Emitir carnet'}
                </Button>
              ) : (
                <p className="text-micro font-black text-red-600 bg-red-50 border border-red-200 p-3 uppercase tracking-widest">
                  COMUNÍQUESE CON DIRECCIÓN PARA GENERAR EL CARNET.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Footer del Drawer */}
        <footer className="p-5 border-t border-uecg-line bg-gray-50 flex gap-3 shrink-0">
          {history.length > 0 && (
            <IconButton
              label={`Historial del carnet (${history.length})`}
              size="lg"
              onClick={() => setMode(mode === 'history' ? 'view' : 'history')}
              disabled={busy}
              className="shrink-0"
            >
              <History className="w-4 h-4" />
            </IconButton>
          )}

          {isQrActive && canManageIdentity && onReissue && (
            <IconButton
              label="Reponer carnet (pérdida o deterioro)"
              size="lg"
              onClick={() => setMode('reissue')}
              disabled={busy || isLoadingQr || mode === 'reissue'}
              className="shrink-0"
            >
              {isReissuing ? <Spinner size="md" label="" /> : <RefreshCcw className="w-4 h-4" />}
            </IconButton>
          )}

          {isQrActive && canManageIdentity && (
            <IconButton label="Anular carnet sin reponer" variant="danger" size="lg"
              onClick={handleRevokeConfirm}
              disabled={busy || isLoadingQr} className="shrink-0"
            >
              {isRevoking ? (
                <Spinner size="md" label="" />
              ) : (
                <AlertTriangle className="w-4 h-4" />
              )}
            </IconButton>
          )}

          <button
            onClick={onClose}
            type="button"
            className="flex-1 py-3 text-micro font-bold uppercase tracking-widest border border-uecg-line bg-white hover:bg-gray-100 text-uecg-gray transition-colors shadow-sm outline-none cursor-pointer"
          >
            {isQrActive ? 'Cerrar Panel' : 'Cancelar'}
          </button>

          {isQrActive && finalQrBase64 && mode === 'view' && (
            <Suspense
              fallback={
                <span className="flex-[2] py-3 text-micro font-black uppercase tracking-widest bg-uecg-dark text-white flex justify-center items-center gap-2 opacity-70">
                  <Spinner size="sm" label="" /> Preparando…
                </span>
              }
            >
            <CarnetPdfDownload
              enrollment={enrollment}
              qrBase64={finalQrBase64}
              className="flex-[2] py-3 text-micro font-black uppercase tracking-widest bg-uecg-dark text-white hover:bg-black transition-colors flex justify-center items-center gap-2 shadow-sm outline-none cursor-pointer"
            >
              {(loading) =>
                loading ? (
                  <>
                    <Spinner size="sm" label="" /> Compilando...
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5" /> Descargar PDF
                  </>
                )
              }
            </CarnetPdfDownload>
            </Suspense>
          )}
        </footer>
      </div>
    </DrawerShell>
  )
}
export default StudentCarnetDrawer


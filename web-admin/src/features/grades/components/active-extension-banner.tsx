import { useState } from 'react'
import { Clock, ShieldCheck, AlertCircle } from 'lucide-react'
import type { GradeSubmissionExtension } from '../types/grades.types'

interface ActiveExtensionBannerProps {
  extension: GradeSubmissionExtension
}

export const ActiveExtensionBanner = ({ extension }: ActiveExtensionBannerProps) => {
  const expiresDate = new Date(extension.expiresAt)
  const [now] = useState(() => Date.now())
  const isExpiringSoon = expiresDate.getTime() - now < 1000 * 60 * 60 * 12 // menos de 12 h

  const formattedDate = expiresDate.toLocaleString('es-BO', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })

  return (
    <div
      className={`border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm ${
        isExpiringSoon
          ? 'bg-amber-50/90 border-amber-300 text-amber-900'
          : 'bg-emerald-50/90 border-emerald-300 text-emerald-900'
      }`}
      role="status"
    >
      <div className="flex items-start sm:items-center gap-3">
        <div
          className={`p-2 rounded-none border ${
            isExpiringSoon
              ? 'bg-amber-100 border-amber-300 text-amber-700'
              : 'bg-emerald-100 border-emerald-300 text-emerald-700'
          }`}
        >
          {isExpiringSoon ? <Clock className="w-5 h-5 animate-pulse" /> : <ShieldCheck className="w-5 h-5" />}
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="text-caption font-black uppercase tracking-widest text-emerald-800">
              Prórroga Oficial Activa
            </span>
            <span className="text-micro font-bold px-1.5 py-0.5 bg-emerald-700 text-white uppercase tracking-wider">
              Edición Habilitada
            </span>
          </div>
          <p className="text-xs font-semibold text-gray-700 mt-0.5">
            Motivo autorizado: <span className="font-normal italic">"{extension.reason}"</span>
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:self-center bg-white/80 px-3 py-1.5 border border-emerald-200">
        <AlertCircle className="w-4 h-4 text-emerald-600" />
        <div className="text-micro font-bold uppercase tracking-wider text-gray-600">
          Vence el: <span className="text-uecg-dark font-black">{formattedDate}</span>
        </div>
      </div>
    </div>
  )
}

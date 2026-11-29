// Partes del carnet que dependen de @react-pdf/renderer (~1,5 MB). Este módulo solo se
// descarga cuando se abre un carnet activo (ver React.lazy en student-carnet-drawer).
import type { ReactNode } from 'react'
import { PDFViewer, PDFDownloadLink } from '@react-pdf/renderer'
import { StudentCarnetDocument } from './student-carnet-document'
import type { Enrollment } from '../types/identity.types'

interface CarnetPdfProps {
  enrollment: Enrollment
  qrBase64: string
}

export function CarnetPdfViewer({ enrollment, qrBase64 }: CarnetPdfProps) {
  return (
    <PDFViewer width="100%" height="100%" className="border-none">
      <StudentCarnetDocument student={enrollment.student} enrollment={enrollment} qrBase64={qrBase64} />
    </PDFViewer>
  )
}

export function CarnetPdfDownload({
  enrollment,
  qrBase64,
  className,
  children,
}: CarnetPdfProps & { className?: string; children: (loading: boolean) => ReactNode }) {
  return (
    <PDFDownloadLink
      document={<StudentCarnetDocument student={enrollment.student} enrollment={enrollment} qrBase64={qrBase64} />}
      fileName={`Carnet_${enrollment.student.ci || enrollment.student.id}.pdf`}
      className={className}
    >
      {({ loading }) => children(loading)}
    </PDFDownloadLink>
  )
}

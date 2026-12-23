import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { FileSpreadsheet, FileText } from 'lucide-react'
import { toast } from 'sonner'
import { useWorkingYear } from '@/features/academic-years/hooks/use-working-year'
import { previewPdf } from '@/shared/lib/pdf-preview'
import { Button, PageHeader, SkeletonList, SwissEmptyState, SwissTableContainer, Tabs } from '@/shared/ui'
import { downloadBlob } from '@/shared/utils/download'
import { DistrictIndicatorsService } from '../api/district-indicators.service'
import { approvalRate, countOf, dropoutRate, indicatorRows, indicatorsPdf, indicatorsWorkbook, levelLabel, percent, type IndicatorRow } from '../lib/indicators'

const TH = 'px-3 py-3 text-right text-micro font-black uppercase tracking-wider text-uecg-gray'
const TD = 'px-3 py-3 text-right tabular-nums'
type Sex = 'both' | 'male' | 'female'

export function DistrictIndicatorsPage() {
  const [sex, setSex] = useState<Sex>('both')
  const year = useWorkingYear()
  const yearId = year.data?.id
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['district-indicators', yearId],
    queryFn: () => DistrictIndicatorsService.get(yearId!),
    enabled: !!yearId,
  })
  const pdf = useMutation({
    mutationFn: () => indicatorsPdf(data!),
    onSuccess: ({ blob, fileName }) => previewPdf(blob, fileName, `Indicadores ${data!.year}`),
    onError: () => toast.error('No se pudo generar el PDF.'),
  })
  const excel = () => {
    const { blob, fileName } = indicatorsWorkbook(data!)
    downloadBlob(blob, fileName)
  }

  const rows = data ? indicatorRows(data.grades) : []
  const total = rows[rows.length - 1]
  const empty = !data?.grades.length

  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader
        title="Indicadores para la Distrital"
        description={`Matrícula, abandono y aprobación por grado y sexo${data ? ` · Gestión ${data.year}` : ''}. Solo cantidades, sin nombres.`}
      >
        <Button variant="secondary" disabled={empty} onClick={excel} leftIcon={<FileSpreadsheet className="h-4 w-4" />}>Excel</Button>
        <Button variant="primary" disabled={empty} loading={pdf.isPending} onClick={() => pdf.mutate()} leftIcon={<FileText className="h-4 w-4" />}>PDF</Button>
      </PageHeader>

      {year.isLoading || (!!yearId && isPending) ? (
        <SkeletonList rows={6} label="Cargando indicadores" />
      ) : isError ? (
        <SwissEmptyState variant="error" action={{ label: 'Reintentar', onClick: () => void refetch() }} />
      ) : !data || empty ? (
        <SwissEmptyState variant="not-configured" title="Esta gestión no tiene cursos" action={{ label: 'Ir a Cursos', to: '/classrooms' }} />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {rows.filter((r) => r.kind !== 'grade').map((r) => <Enrollment key={r.key} row={r} />)}
          </div>

          <Tabs
            aria-label="Ver por sexo"
            value={sex}
            onValueChange={(v) => setSex(v as Sex)}
            items={[
              { value: 'both', label: 'Todos' },
              { value: 'male', label: 'Varones' },
              { value: 'female', label: 'Mujeres' },
            ]}
          />
          <SwissTableContainer>
            <table className="w-full min-w-[860px] border-collapse text-xs text-uecg-text">
              <thead>
                <tr className="border-b border-uecg-line bg-uecg-surface">
                  <th scope="col" className={`${TH} !text-left`}>Grado</th>
                  <th scope="col" className={TH}>Inscritos en el año</th>
                  <th scope="col" className={TH}>Traslados</th>
                  <th scope="col" className={TH}>Retiros</th>
                  <th scope="col" className={TH}>Abandono</th>
                  <th scope="col" className={TH}>Matrícula actual</th>
                  <th scope="col" className={TH}>Aprobados</th>
                  <th scope="col" className={TH}>Reprobados</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-uecg-line">
                {rows.map((r) => {
                  const c = r[sex]
                  const judged = c.approved + c.failed > 0
                  return (
                    <tr key={r.key} className={r.kind === 'grade' ? '' : 'bg-uecg-surface font-black'}>
                      <th scope="row" className="block pb-2 text-left text-sm font-bold md:table-cell md:px-3 md:py-3 md:text-xs">{r.label}</th>
                      <td className={TD}>{c.enrolled}</td>
                      <td className={TD}>{c.transferred}</td>
                      <td className={TD}>{c.withdrawn}</td>
                      <td className={TD}>
                        {c.dropped}
                        {c.dropped > 0 && <span className="text-uecg-gray"> · {percent(dropoutRate(c))}</span>}
                      </td>
                      <td className={`${TD} font-black`}>{c.current}</td>
                      <td className={TD}>
                        {countOf(c, 'approved') ?? '—'}
                        {judged && <span className="text-uecg-gray"> · {percent(approvalRate(c))}</span>}
                      </td>
                      <td className={TD}>{countOf(c, 'failed') ?? '—'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </SwissTableContainer>

          <ul className="flex flex-col gap-1 text-caption text-uecg-gray">
            {total.both.pending > 0 && (
              <li>
                {total.both.pending} estudiantes todavía no tienen el resultado del año: aprobados y reprobados salen del dictamen del Cierre de Gestión.
              </li>
            )}
            {data.inReview > 0 && <li>No incluye {data.inReview} {data.inReview === 1 ? 'inscripción' : 'inscripciones'} en trámite.</li>}
            <li>Abandono: bajas con el motivo «Abandono o deserción escolar». Las demás cuentan como retiro o traslado.</li>
          </ul>
        </>
      )}
    </div>
  )
}

function Enrollment({ row }: { row: IndicatorRow }) {
  const { male, female, both } = row
  return (
    <div className="border border-uecg-line bg-uecg-card p-4">
      <p className="text-micro font-black uppercase tracking-widest text-uecg-gray">
        {row.kind === 'total' ? 'Todo el colegio' : levelLabel(row.key)}
      </p>
      <p className="mt-1 text-2xl font-black tabular-nums text-uecg-text">{both.current}</p>
      <p className="text-caption text-uecg-text">
        {male.current} varones · {female.current} mujeres
      </p>
      <p className="text-caption text-uecg-gray">
        {row.courses} {row.courses === 1 ? 'curso' : 'cursos'}
      </p>
    </div>
  )
}

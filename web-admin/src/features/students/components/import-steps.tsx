import { useRef, useState, type DragEvent } from 'react'
import { AlertTriangle, CheckCircle2, CircleAlert, Download, FileSpreadsheet, Trash2, Upload } from 'lucide-react'
import { Badge, Button, FieldStatus, IconButton, SwissFormSelect, Tabs } from '@/shared/ui'
import { cn } from '@/shared/utils/cn'
import { matchesWords } from '@/shared/lib/search'
import { shiftLabel } from '@/shared/lib/shift-label'
import { classroomLabel } from '@/features/discipline/lib/classroom-label'
import type { Classroom } from '@/features/classrooms/types/classrooms.types'
import { downloadImportTemplate, type StudentImport } from '../hooks/use-student-import'
import { IMPORT_COLUMNS, type ImportResult } from '../constants/import-template'

const formatBytes = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`

const STATUSES = [
  { value: 'REVISION_SIE', label: 'Revisión SIE', hint: 'Lo normal: se confirman después con el código del SIE.' },
  { value: 'INSCRITO', label: 'Inscrito oficial', hint: 'Solo para listas exportadas del SIE. Las filas sin código RUDE entran igual en revisión.' },
]

/** Los mensajes de la API usan el nombre de la plantilla; la persona puede tener otros encabezados. */
const readable = (message: string) =>
  IMPORT_COLUMNS.reduce((text, c) => text.replace(new RegExp(`\\b${c.key}\\b`), c.label), message)

function StepTitle({ title, children }: { title: string; children: string }) {
  return (
    <div>
      <h2 className="text-lg font-black text-uecg-text">{title}</h2>
      <p className="text-caption text-uecg-secondary">{children}</p>
    </div>
  )
}

interface CourseStepProps {
  classrooms: Classroom[]
  classroomId: string
  onClassroomChange: (id: string) => void
  status: string
  onStatusChange: (status: string) => void
  /** Se intentó avanzar sin elegir curso. */
  showError: boolean
}

export function CourseStep({ classrooms, classroomId, onClassroomChange, status, onStatusChange, showError }: CourseStepProps) {
  const error = showError && !classroomId ? 'Elige el curso' : undefined
  return (
    <div className="flex flex-col gap-6">
      <StepTitle title="¿A qué curso van?">Cada archivo lleva la lista de un solo curso.</StepTitle>
      <div className="max-w-md">
        <label htmlFor="import-classroom" className="label-swiss">
          Curso
        </label>
        <SwissFormSelect
          id="import-classroom"
          value={classroomId}
          onChange={(e) => onClassroomChange(e.target.value)}
          placeholder="Elige un curso"
          aria-invalid={!!error}
          aria-describedby="import-classroom-status"
          options={classrooms.map((c) => ({ value: c.id, label: `${classroomLabel(c)} · ${shiftLabel(c.shift)}` }))}
        />
        <FieldStatus id="import-classroom-status" error={error} />
      </div>
      <fieldset>
        <legend className="label-swiss">Estado con el que ingresan</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {STATUSES.map((s) => (
            <label
              key={s.value}
              className={cn(
                'flex cursor-pointer items-start gap-3 border p-4',
                status === s.value ? 'border-uecg-blue bg-uecg-surface-tint' : 'border-uecg-line hover:bg-uecg-surface',
              )}
            >
              <input
                type="radio"
                name="import-status"
                value={s.value}
                checked={status === s.value}
                onChange={() => onStatusChange(s.value)}
                className="mt-0.5 h-4 w-4"
              />
              <span>
                <span className="block text-caption font-bold text-uecg-text">{s.label}</span>
                <span className="block text-micro text-uecg-secondary">{s.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-wrap items-center justify-between gap-3 border border-dashed border-uecg-line-strong p-4">
        <p className="text-caption text-uecg-secondary">¿Todavía no tienes la lista? Empieza con la plantilla.</p>
        <Button variant="secondary" size="sm" onClick={downloadImportTemplate} leftIcon={<Download className="h-4 w-4" />}>
          Descargar plantilla
        </Button>
      </div>
    </div>
  )
}

export function FileStep({ data, showError }: { data: StudentImport; showError: boolean }) {
  const input = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const { file } = data
  const choose = (files: FileList | null) => {
    if (files?.[0]) data.chooseFile(files[0])
  }
  const drag = (over: boolean) => (e: DragEvent) => {
    e.preventDefault()
    setDragging(over)
  }

  return (
    <div className="flex flex-col gap-6">
      <StepTitle title="Sube la lista">La primera fila debe tener los encabezados. No se guarda nada hasta el último paso.</StepTitle>
      {file ? (
        <div className="flex items-center gap-4 border border-uecg-line p-4">
          <FileSpreadsheet className="h-7 w-7 shrink-0 text-uecg-success" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="truncate text-caption font-bold text-uecg-text">{file.name}</p>
            <p className="text-micro text-uecg-gray">{formatBytes(file.size)}</p>
          </div>
          <IconButton label="Quitar el archivo" variant="danger" size="sm" onClick={data.clearFile}>
            <Trash2 className="h-4 w-4" />
          </IconButton>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => input.current?.click()}
          onDragEnter={drag(true)}
          onDragOver={drag(true)}
          onDragLeave={drag(false)}
          onDrop={(e) => {
            drag(false)(e)
            choose(e.dataTransfer.files)
          }}
          className={cn(
            'flex flex-col items-center gap-2 border-2 border-dashed px-6 py-14 text-center transition-colors',
            dragging ? 'border-uecg-blue bg-uecg-surface-tint' : 'border-uecg-line-strong hover:border-uecg-blue hover:bg-uecg-surface',
          )}
        >
          <Upload className="h-7 w-7 text-uecg-blue" aria-hidden />
          <span className="text-sm font-bold text-uecg-text">Arrastra el archivo aquí o pulsa para elegirlo</span>
          <span className="text-micro text-uecg-gray">Excel (.xlsx o .xls), hasta 5 MB</span>
        </button>
      )}
      <input
        ref={input}
        type="file"
        accept=".xlsx,.xls"
        aria-label="Archivo Excel"
        className="hidden"
        onChange={(e) => {
          choose(e.target.files)
          // Permite volver a elegir el mismo archivo ya corregido.
          e.target.value = ''
        }}
      />
      {showError && !file && <FieldStatus error="Elige un archivo" />}
    </div>
  )
}

export function ColumnsStep({ data, showError }: { data: StudentImport; showError: boolean }) {
  const { preview, mapping, setColumn } = data
  if (!preview) return null
  const unused = preview.headers.filter((h) => !Object.values(mapping).includes(h))

  return (
    <div className="flex flex-col gap-6">
      <StepTitle title="Relaciona las columnas">
        Ya relacionamos las que reconocimos. Revisa el ejemplo de cada una y completa las que falten.
      </StepTitle>
      <div className="border border-uecg-line">
        {IMPORT_COLUMNS.map((column) => {
          const header = mapping[column.key] ?? ''
          const missing = showError && column.required && !header
          const id = `import-column-${column.key}`
          return (
            <div
              key={column.key}
              className="grid items-center gap-x-4 gap-y-1.5 border-b border-uecg-line p-3 last:border-b-0 md:grid-cols-[1fr_16rem_1fr]"
            >
              <div>
                <label htmlFor={id} className="text-caption font-bold text-uecg-text">
                  {column.label}
                  {column.required && <span className="text-uecg-danger"> *</span>}
                </label>
                {column.hint && <p className="text-micro text-uecg-gray">{column.hint}</p>}
              </div>
              <div>
                <SwissFormSelect
                  id={id}
                  value={header}
                  onChange={(e) => setColumn(column.key, e.target.value)}
                  aria-invalid={missing}
                  options={[
                    { value: '', label: column.required ? 'Elige una columna' : 'No está en el archivo' },
                    ...preview.headers.map((h) => ({ value: h, label: h })),
                  ]}
                />
                {missing && <FieldStatus error="Obligatoria" />}
              </div>
              <p className="truncate text-micro text-uecg-secondary">
                {header && (preview.samples[header] ? `Ejemplo: ${preview.samples[header]}` : 'Columna vacía')}
              </p>
            </div>
          )
        })}
      </div>
      {unused.length > 0 && (
        <p className="text-micro text-uecg-gray">No se usarán: {unused.join(', ')}.</p>
      )}
    </div>
  )
}

type RowFilter = 'all' | 'errors' | 'warnings'

export function ReviewStep({ data, classroom }: { data: StudentImport; classroom: string }) {
  const { preview } = data
  const [chosen, setFilter] = useState<RowFilter | null>(null)
  const [query, setQuery] = useState('')
  if (!preview) return null

  const ready = preview.total - preview.errorCount
  const filter = chosen ?? (preview.errorCount ? 'errors' : 'all')
  const rows = preview.rows.filter(
    (r) =>
      (filter === 'all' || (filter === 'errors' ? r.errors.length > 0 : !r.errors.length && r.warnings.length > 0)) &&
      matchesWords(r.name, query),
  )

  return (
    <div className="flex flex-col gap-5">
      <StepTitle title="Revisa y confirma">
        {`Van a ${classroom}, con ${preview.freeSeats} ${preview.freeSeats === 1 ? 'cupo libre' : 'cupos libres'}. Todavía no se guardó nada.`}
      </StepTitle>
      <p
        className={cn(
          'flex items-start gap-2 border-l-4 bg-uecg-surface p-4 text-caption text-uecg-text',
          preview.errorCount ? 'border-uecg-warning' : 'border-uecg-success',
        )}
      >
        {preview.errorCount ? (
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-uecg-warning" aria-hidden />
        ) : (
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-uecg-success" aria-hidden />
        )}
        <span>
          <strong>
            {ready} de {preview.total} filas se pueden importar.
          </strong>{' '}
          {preview.errorCount > 0 &&
            (ready
              ? 'Corrige las demás en el Excel y sube el archivo otra vez, o importa ahora solo las que están bien.'
              : 'Corrige el Excel y sube el archivo otra vez.')}
        </span>
      </p>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <Tabs
          aria-label="Filas"
          value={filter}
          onValueChange={(v) => setFilter(v as RowFilter)}
          items={[
            { value: 'errors', label: 'Con errores', badge: preview.errorCount, disabled: !preview.errorCount },
            { value: 'warnings', label: 'Con avisos', badge: preview.warningCount, disabled: !preview.warningCount },
            { value: 'all', label: 'Todas', badge: preview.total },
          ]}
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar por nombre"
          aria-label="Buscar por nombre"
          className="uecg-field w-full sm:w-64"
        />
      </div>

      <div className="max-h-[26rem] overflow-auto border border-uecg-line">
        <table className="w-full text-left text-caption">
          <thead className="sticky top-0 bg-uecg-surface text-micro text-uecg-gray">
            <tr>
              <th scope="col" className="w-16 px-4 py-2 font-bold">Fila</th>
              <th scope="col" className="px-4 py-2 font-bold">Estudiante</th>
              <th scope="col" className="px-4 py-2 font-bold">Resultado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-uecg-line">
            {rows.map((r) => (
              <tr key={r.row} className="align-top">
                <td className="px-4 py-2.5 tabular-nums text-uecg-gray">{r.row}</td>
                <td className="px-4 py-2.5 font-bold text-uecg-text">{r.name || 'Sin nombre'}</td>
                <td className="px-4 py-2.5">
                  {!r.errors.length && !r.warnings.length && <Badge tone="success">Lista</Badge>}
                  <ul className="flex flex-col gap-1">
                    {r.errors.map((e) => (
                      <li key={e} className="flex items-start gap-1.5 text-uecg-danger">
                        <CircleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-label="Error" /> {readable(e)}
                      </li>
                    ))}
                    {r.warnings.map((w) => (
                      <li key={w} className="flex items-start gap-1.5 text-uecg-warning">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-label="Aviso" /> {readable(w)}
                      </li>
                    ))}
                  </ul>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={3} className="px-4 py-8 text-center text-uecg-gray">
                  Ninguna fila coincide.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {preview.rows.length < preview.total && (
        <p className="text-micro text-uecg-gray">
          Se muestran las primeras {preview.rows.length} filas; los totales cuentan las {preview.total}.
        </p>
      )}
    </div>
  )
}

export function ImportResultPanel({ result, classroom, onReset }: { result: ImportResult; classroom: string; onReset: () => void }) {
  const { successCount, errorCount, errors, pendingRudeCount = 0 } = result
  const Icon = successCount ? CheckCircle2 : CircleAlert
  return (
    <section className="flex flex-col gap-5 border border-uecg-line bg-uecg-card p-6 shadow-sm sm:p-8">
      <div className="flex items-start gap-3">
        <Icon className={cn('mt-1 h-7 w-7 shrink-0', successCount ? 'text-uecg-success' : 'text-uecg-danger')} aria-hidden />
        <div>
          <h2 className="text-xl font-black text-uecg-text">
            {successCount
              ? `${successCount} ${successCount === 1 ? 'estudiante quedó inscrito' : 'estudiantes quedaron inscritos'} en ${classroom}`
              : 'No se inscribió a ningún estudiante'}
          </h2>
          {pendingRudeCount > 0 && (
            <p className="mt-1 text-caption text-uecg-secondary">
              El Excel solo trae datos básicos. Para completar la ficha RUDE, envía el enlace desde Actualizaciones RUDE a
              las familias.
            </p>
          )}
        </div>
      </div>
      {errorCount > 0 && (
        <div className="border-l-4 border-uecg-danger bg-uecg-surface p-4">
          <h3 className="text-caption font-bold text-uecg-text">
            {errorCount} {errorCount === 1 ? 'fila rechazada' : 'filas rechazadas'}: corrígelas y vuelve a subir el archivo
          </h3>
          <p className="text-micro text-uecg-gray">Las que ya entraron se marcarán como inscritas, no se duplican.</p>
          <ul className="mt-2 max-h-64 list-disc overflow-auto pl-5 text-caption text-uecg-secondary">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}
      <Button variant="secondary" className="self-start" onClick={onReset}>
        Importar otro archivo
      </Button>
    </section>
  )
}

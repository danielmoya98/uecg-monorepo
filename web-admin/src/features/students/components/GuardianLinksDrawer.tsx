import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Search, Trash2, Users } from 'lucide-react'
import { toast } from 'sonner'
import { DrawerShell, DrawerBody } from '@/shared/ui/drawer-shell'
import { GuardianLinksService, type GuardianLink } from '../api/guardian-links.service'
import { Badge, Button, SkeletonList, SwissFormSelect } from '@/shared/ui'
import type { StudentRow } from '../types/student-row'
import { apiErrorMessage } from '@/shared/api/api-error'
import { offerUndo } from '@/shared/lib/optimistic'

interface Props {
  isOpen: boolean
  onClose: () => void
  enrollment: StudentRow | null
}

const RELATIONSHIPS = ['PADRE', 'MADRE', 'TUTOR'] as const

const errorMessage = (error: unknown, fallback: string) => {
  const err = error as { response?: { data?: { message?: string | string[]; error?: { message?: string | string[] } } } }
  const raw = apiErrorMessage(err, fallback)
  return Array.isArray(raw) ? raw[0] : raw
}

const selectClass = 'border border-uecg-line bg-white px-2 py-2 text-micro font-black uppercase tracking-widest text-uecg-dark outline-none focus:border-uecg-blue'

export default function GuardianLinksDrawer({ isOpen, onClose, enrollment }: Props) {
  const queryClient = useQueryClient()
  const studentId: string | undefined =
    enrollment?.studentId || enrollment?.student?.id
  const studentName: string = enrollment?.studentName || 'Estudiante'
  const [term, setTerm] = useState('')
  const [submittedTerm, setSubmittedTerm] = useState('')
  const [newRelationship, setNewRelationship] = useState<string>('TUTOR')

  const linksKey = ['guardian-links', studentId]
  const { data: links = [], isLoading } = useQuery({
    queryKey: linksKey,
    queryFn: () => GuardianLinksService.list(studentId as string),
    enabled: isOpen && !!studentId,
  })
  const { data: results = [], isFetching: searching } = useQuery({
    queryKey: ['guardian-search', submittedTerm],
    queryFn: () => GuardianLinksService.search(submittedTerm),
    enabled: isOpen && submittedTerm.length >= 2,
  })

  const refresh = () => queryClient.invalidateQueries({ queryKey: linksKey })

  const addMutation = useMutation({
    mutationFn: (guardianId: string) =>
      GuardianLinksService.create(studentId as string, { guardianId, relationship: newRelationship, canPickUp: true }),
    onSuccess: () => { toast.success('Tutor vinculado'); refresh() },
    onError: (e) => toast.error(errorMessage(e, 'No se pudo vincular')),
  })
  const updateMutation = useMutation({
    mutationFn: (v: { guardianId: string; body: { relationship?: string; canPickUp?: boolean } }) =>
      GuardianLinksService.update(studentId as string, v.guardianId, v.body),
    onSuccess: refresh,
    onError: (e) => toast.error(errorMessage(e, 'No se pudo actualizar')),
  })
  // Quitar el vínculo no avisa a nadie: sin confirmación y con «Deshacer», que vuelve a
  // crearlo con el mismo parentesco y permiso de retiro (DECISIONES_UX §2.2).
  const removeMutation = useMutation({
    mutationFn: (link: GuardianLink) => GuardianLinksService.remove(studentId as string, link.guardianId),
    onSuccess: (_d, link) => {
      refresh()
      offerUndo({
        message: `${link.guardian.fullName} ya no está vinculado a ${studentName}`,
        description: 'Dejó de verlo en la app y ya no puede retirarlo del colegio.',
        undo: () =>
          GuardianLinksService.create(studentId as string, {
            guardianId: link.guardianId,
            relationship: link.relationship,
            canPickUp: link.canPickUp,
            ...(link.pickupNotes ? { pickupNotes: link.pickupNotes } : {}),
          }).then(refresh),
        undoneMessage: `${link.guardian.fullName} vuelve a estar vinculado`,
      })
    },
    onError: (e) => toast.error(errorMessage(e, 'No se pudo desvincular')),
  })

  const linkedIds = new Set(links.map((l: GuardianLink) => l.guardianId))
  const busy = addMutation.isPending || updateMutation.isPending || removeMutation.isPending

  return (
    <DrawerShell
      isOpen={isOpen}
      onClose={onClose}
      title="Tutores vinculados"
      kicker={studentName}
      icon={<Users className="w-5 h-5 text-white" />}
      isSubmitting={busy}
      maxWidth="max-w-[520px]"
    >
      <DrawerBody className="flex flex-col gap-6">
        <section className="flex flex-col gap-2">
          <h3 className="text-micro font-black uppercase tracking-widest text-uecg-gray">Vinculados</h3>
          {isLoading ? (
            <SkeletonList rows={2} avatar label="Cargando tutores vinculados" />
          ) : links.length === 0 ? (
            <p className="border border-dashed border-uecg-line p-6 text-center text-micro font-black uppercase tracking-widest text-uecg-gray">Sin tutores vinculados</p>
          ) : (
            links.map((l: GuardianLink) => (
              <div key={l.guardianId} className="border border-uecg-line p-3 flex flex-col gap-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-black uppercase tracking-wide text-uecg-dark">{l.guardian.fullName}</p>
                    <p className="text-micro font-bold uppercase tracking-widest text-uecg-gray">
                      {l.guardian.phone || 'Sin teléfono'} · {l.guardian.hasAppAccount ? 'Con cuenta en la app' : 'Sin cuenta en la app'}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    aria-label="Desvincular tutor"
                    onClick={() => removeMutation.mutate(l)}
                    className="p-2 text-red-600 hover:bg-red-50 cursor-pointer disabled:opacity-40"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <SwissFormSelect
                    value={l.relationship}
                    disabled={busy}
                    onChange={(e) => updateMutation.mutate({ guardianId: l.guardianId, body: { relationship: e.target.value } })}
                    className={selectClass}
                  >
                    {RELATIONSHIPS.map((r) => <option key={r} value={r}>{r}</option>)}
                  </SwissFormSelect>
                  <label className="flex items-center gap-2 text-micro font-black uppercase tracking-widest text-uecg-text cursor-pointer">
                    <input
                      type="checkbox"
                      checked={l.canPickUp}
                      disabled={busy}
                      onChange={(e) => updateMutation.mutate({ guardianId: l.guardianId, body: { canPickUp: e.target.checked } })}
                      className="h-4 w-4 accent-uecg-blue"
                    />
                    Autorizado a recoger
                  </label>
                </div>
              </div>
            ))
          )}
        </section>

        <section className="flex flex-col gap-2">
          <h3 className="text-micro font-black uppercase tracking-widest text-uecg-gray">Agregar tutor existente</h3>
          <form
            onSubmit={(e) => { e.preventDefault(); setSubmittedTerm(term.trim()) }}
            className="flex flex-col sm:flex-row gap-2"
          >
            <input
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder="Nombre, apellido o teléfono"
              className="uecg-field flex-1 font-bold"
            />
            <SwissFormSelect value={newRelationship} onChange={(e) => setNewRelationship(e.target.value)} className={selectClass}>
              {RELATIONSHIPS.map((r) => <option key={r} value={r}>{r}</option>)}
            </SwissFormSelect>
            <Button type="submit" variant="primary" size="md" loading={searching} leftIcon={<Search className="w-4 h-4" />}>
              Buscar
            </Button>
          </form>
          {submittedTerm.length >= 2 && !searching && results.length === 0 && (
            <p className="p-4 text-center text-micro font-black uppercase tracking-widest text-uecg-gray">Sin coincidencias</p>
          )}
          {results.map((g) => (
            <div key={g.id} className="flex items-center justify-between gap-2 border border-uecg-line p-3">
              <div>
                <p className="text-xs font-black uppercase tracking-wide text-uecg-dark">{g.fullName}</p>
                <p className="text-micro font-bold uppercase tracking-widest text-uecg-gray">{g.phone || 'Sin teléfono'}</p>
              </div>
              {linkedIds.has(g.id) ? (
                <Badge tone="neutral">Ya vinculado</Badge>
              ) : (
                <Button size="sm" variant="secondary" disabled={busy} onClick={() => addMutation.mutate(g.id)} leftIcon={<Plus className="w-3.5 h-3.5" />}>
                  Vincular
                </Button>
              )}
            </div>
          ))}
        </section>
      </DrawerBody>
    </DrawerShell>
  )
}

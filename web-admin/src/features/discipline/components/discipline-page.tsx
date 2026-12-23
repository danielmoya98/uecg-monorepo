import { useWorkingYear } from '@/features/academic-years/hooks/use-working-year'
import React, { useState, useMemo } from 'react';
import { FileText, UserCheck, AlertTriangle, Clock, Plus, CheckCircle2, XCircle, MessageSquare, MessageCircle, Send, Printer, CalendarDays } from 'lucide-react';
import { toast } from 'sonner';
import { useQuery } from '@tanstack/react-query';
import { useRouteContext } from '@tanstack/react-router';
import { useBatchBusy, useBatchSelection } from '@/shared/hooks';
import { capBatch, plural, runBatch } from '@/shared/lib/batch';
import { exportPdf } from '@/shared/lib/downloads';
import { CITATION_BATCH_MAX, exportCitations } from '../lib/export-citations';
import { matchesWhen, WHEN_OPTIONS } from '../lib/citation-dates';
import { useResetOnChange } from '@/shared/hooks/use-reset-on-change';
import { DisciplineService } from '../api/discipline.service';
import { EnrollmentsService } from '@/features/enrollments/api/enrollments.service';
import {
  CITATION_REASON_LABELS,
  CITATION_STATUS_LABELS,
  studentFullName,
} from '../types/discipline.types';
import type {
  DisciplinaryRecord,
  ParentCitation,
  DisciplinaryFaultType,
  DisciplinarySanctionStatus,
  CitationReason,
  CitationOutcome,
} from '../types/discipline.types';
import { DrawerShell, DrawerHeader } from '@/shared/ui/drawer-shell';
import { SwissSearchInput } from '@/shared/ui/swiss-search-input';
import { SortTh } from '@/shared/ui/sort-th';
import { sortRows } from '@/shared/lib/table-sort';
import { SwissTableContainer } from '@/shared/ui/swiss-table-container';
import { PageHeader, PageHeaderButton } from '@/shared/ui/page-header';
import { SwissEmptyState } from '@/shared/ui/swiss-empty-state';
import { StudentPicker, type PickedStudent } from './student-picker'
import { classroomLabel } from '../lib/classroom-label';
import { Spinner, Button, DateField, Tabs, FilterChips, SwissSelect, SwissFormSelect, SwissTextarea, SelectBox, SwissBatchActionBar, confirm, DocumentButtons, DocumentField } from '@/shared/ui'
import { logger } from '@/shared/utils/logger'
import { asApiError, apiErrorMessage } from '@/shared/api/api-error'
import { matchesWords } from '@/shared/lib/search'
import { offerUndo } from '@/shared/lib/optimistic'
import { WhatsappDialog, canWriteWhatsapp, type WhatsappTarget } from '@/features/whatsapp-messages'
import { useUrlFilters } from '@/shared/hooks/use-url-filters'

const DISCIPLINE_FILTERS = { tab: 'kardex', fault: 'ALL', sanction: 'ALL', citation: 'ALL', classroom: 'ALL', when: 'ALL' };
const STICKY_TAB = ['tab'] as const;

const FAULT_OPTIONS = [
  { id: 'ALL', label: 'Todas las faltas' },
  { id: 'LEVE', label: 'Leves' },
  { id: 'GRAVE', label: 'Graves' },
  { id: 'MUY_GRAVE', label: 'Muy graves' },
];
const SANCTION_OPTIONS = [
  { id: 'ALL', label: 'Todo cumplimiento' },
  { id: 'ACTIVE', label: 'Vigentes' },
  { id: 'FULFILLED', label: 'Cumplidas' },
  { id: 'CANCELLED', label: 'Anuladas' },
];
const CITATION_OPTIONS = [
  { id: 'ALL', label: 'Todos los estados' },
  { id: 'PENDING', label: 'Pendientes de envío' },
  { id: 'NOTIFIED', label: 'Notificadas' },
  { id: 'CONFIRMED_BY_PARENT', label: 'Confirmadas por tutor' },
  { id: 'ATTENDED', label: 'Atendidas (con acta)' },
  { id: 'UNATTENDED', label: 'No asistió' },
  { id: 'CANCELLED', label: 'Canceladas' },
];
const nameOf = (options: { id: string; label: string }[], id: string) => options.find((o) => o.id === id)?.label ?? id;
const studentClassroom = (student?: DisciplinaryRecord['student']) => classroomLabel(student?.enrollments?.[0]?.classroom);

const SANCTION_LABELS: Record<DisciplinarySanctionStatus, string> = {
  ACTIVE: 'vigente',
  FULFILLED: 'cumplida',
  CANCELLED: 'anulada',
};

interface GuardianOption {
  id: string;
  label: string;
}

const isClosed = (s: ParentCitation['status']) => s === 'ATTENDED' || s === 'UNATTENDED' || s === 'CANCELLED';

const formatDate = (iso?: string | null) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleDateString('es-BO', { day: '2-digit', month: 'short', year: 'numeric' });
};

const formatTime = (iso?: string | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleTimeString('es-BO', { hour: '2-digit', minute: '2-digit' });
};

const pickedFromRecord = (r: DisciplinaryRecord): PickedStudent => {
  const en = r.student?.enrollments?.[0];
  return {
    studentId: r.studentId,
    enrollmentId: en?.id ?? '',
    fullName: studentFullName(r.student),
    rudeCode: r.student?.rudeCode,
    classroomLabel: classroomLabel(en?.classroom),
  };
};

// Orden de las dos tablas (la lista llega completa: se ordena aquí).
const FAULT_LEVEL: Record<DisciplinaryRecord['faultType'], number> = { LEVE: 1, GRAVE: 2, MUY_GRAVE: 3 };
const RECORD_SORT = { date: 'Fecha', student: 'Estudiante', fault: 'Tipificación', status: 'Cumplimiento', by: 'Registrado por' };
const RECORD_KEYS = {
  date: (r: DisciplinaryRecord) => r.incidentDate,
  student: (r: DisciplinaryRecord) => studentFullName(r.student),
  fault: (r: DisciplinaryRecord) => FAULT_LEVEL[r.faultType],
  status: (r: DisciplinaryRecord) => SANCTION_OPTIONS.findIndex((o) => o.id === r.sanctionStatus),
  by: (r: DisciplinaryRecord) => r.reportedBy?.fullName,
};
const CITATION_SORT = { number: 'Correlativo', student: 'Estudiante', date: 'Cita programada', status: 'Respuesta' };
const CITATION_KEYS = {
  number: (c: ParentCitation) => c.citationNumber,
  student: (c: ParentCitation) => studentFullName(c.student),
  date: (c: ParentCitation) => c.scheduledDate,
  status: (c: ParentCitation) => CITATION_OPTIONS.findIndex((o) => o.id === c.status),
};

export default function DisciplinePage() {
  // Pestaña, búsqueda y filtros viven en la URL.
  const list = useUrlFilters(DISCIPLINE_FILTERS, STICKY_TAB);
  const sort = list.sort.value;
  const { values: filters, q: search } = list;
  const activeTab = filters.tab === 'citations' ? 'citations' : 'kardex';

  // Estados de datos
  const boardQuery = useQuery({
    queryKey: ['discipline-board'],
    queryFn: async () => {
      const [recs, cits] = await Promise.all([
        DisciplineService.getRecords({ limit: 200 }),
        DisciplineService.getCitations({ limit: 200 }),
      ]);
      return { recs, cits };
    },
  });
  const records: DisciplinaryRecord[] = useMemo(() => boardQuery.data?.recs ?? [], [boardQuery.data]);
  const citations: ParentCitation[] = useMemo(() => boardQuery.data?.cits ?? [], [boardQuery.data]);
  const loading = boardQuery.isPending;
  const { data: currentYear, isClosed: yearClosed } = useWorkingYear();
  const academicYearId = currentYear?.id;

  // Filtros
  // Cursos que aparecen en lo registrado (el tablero ya viene filtrado por permisos).
  const classroomOptions = useMemo(() => {
    const labels = new Set([...records, ...citations].map((x) => studentClassroom(x.student)));
    return [{ id: 'ALL', label: 'Todos los cursos' }, ...[...labels].sort().map((l) => ({ id: l, label: l }))];
  }, [records, citations]);

  // Drawers y Modales
  const [isRecordDrawerOpen, setIsRecordDrawerOpen] = useState(false);
  const [isCitationDrawerOpen, setIsCitationDrawerOpen] = useState(false);
  const [selectedCitationForResolve, setSelectedCitationForResolve] =
    useState<ParentCitation | null>(null);

  // Formulario de Falta
  const [recordStudent, setRecordStudent] = useState<PickedStudent | null>(null);
  const [faultType, setFaultType] = useState<DisciplinaryFaultType>('LEVE');
  // Fecha local (no UTC): pasadas las 20:00 en Bolivia, toISOString ya daba el día siguiente.
  const todayLocal = new Date().toLocaleDateString('en-CA');
  const [incidentDate, setIncidentDate] = useState(todayLocal);
  const [faultTitle, setFaultTitle] = useState('');
  const [faultDescription, setFaultDescription] = useState('');
  const [faultLocation, setFaultLocation] = useState('');
  const [reparatoryAction, setReparatoryAction] = useState('');
  const [witnesses, setWitnesses] = useState('');
  const [submittingRecord, setSubmittingRecord] = useState(false);

  // Formulario de Citación
  const [citationStudent, setCitationStudent] = useState<PickedStudent | null>(null);
  const [citationRecordId, setCitationRecordId] = useState<string | undefined>();
  const [citationGuardianId, setCitationGuardianId] = useState('');
  const [citationReason, setCitationReason] = useState<CitationReason>('DISCIPLINARY');
  const [citationTitle, setCitationTitle] = useState('');
  const [citationDetail, setCitationDetail] = useState('');
  const [citationDate, setCitationDate] = useState('');
  const [citationLocation, setCitationLocation] = useState(
    'Regencia / Inspectoría General'
  );
  const [citationDocument, setCitationDocument] = useState<File | null>(null);
  const [submittingCitation, setSubmittingCitation] = useState(false);

  // Formulario de Acta de Compromiso
  const [meetingMinutes, setMeetingMinutes] = useState('');
  const [resolveStatus, setResolveStatus] = useState<CitationOutcome>('ATTENDED');
  const [submittingResolution, setSubmittingResolution] = useState(false);

  /** Recarga el tablero tras registrar, citar o resolver. */
  const loadData = async () => {
    await boardQuery.refetch();
  };

  // Tutores del estudiante elegido para la citación
  const guardiansQuery = useQuery({
    queryKey: ['enrollment-details', citationStudent?.enrollmentId],
    queryFn: () => EnrollmentsService.getDetails(citationStudent!.enrollmentId),
    enabled: !!citationStudent?.enrollmentId,
  });
  const guardians: GuardianOption[] = useMemo(
    () =>
      citationStudent?.enrollmentId
        ? (guardiansQuery.data?.student?.guardians ?? []).map((g) => ({
            id: g.id ?? '',
            label: `${[g.names, g.lastNamePaterno].filter(Boolean).join(' ')}${g.relationship ? ` (${g.relationship})` : ''}`,
          }))
        : [],
    [guardiansQuery.data, citationStudent?.enrollmentId],
  );
  const loadingGuardians = guardiansQuery.isFetching;
  // Al cambiar de estudiante se reinicia el tutor; si hay uno solo, se preselecciona.
  useResetOnChange([citationStudent?.enrollmentId, guardians.map((g) => g.id)], () => {
    setCitationGuardianId(guardians.length === 1 ? guardians[0].id : '');
  });

  // Filtrado de Kárdex
  const filteredRecords = useMemo(() => {
    const rows = records.filter((r) => {
      const hay = `${studentFullName(r.student)} ${r.student?.rudeCode || ''} ${r.title} ${r.description}`;
      return (
        matchesWords(hay, search) &&
        (filters.fault === 'ALL' || r.faultType === filters.fault) &&
        (filters.sanction === 'ALL' || r.sanctionStatus === filters.sanction) &&
        (filters.classroom === 'ALL' || studentClassroom(r.student) === filters.classroom)
      );
    });
    return sortRows(rows, sort, RECORD_KEYS);
  }, [records, search, filters, sort]);

  // Filtrado de Citaciones
  const filteredCitations = useMemo(() => {
    const rows = citations.filter((c) => {
      const hay = `${c.citationNumber} ${studentFullName(c.student)} ${c.guardian?.names || ''} ${c.guardian?.lastNamePaterno || ''} ${c.title}`;
      return (
        matchesWords(hay, search) &&
        (filters.citation === 'ALL' || c.status === filters.citation) &&
        matchesWhen(c.scheduledDate, filters.when) &&
        (filters.classroom === 'ALL' || studentClassroom(c.student) === filters.classroom)
      );
    });
    return sortRows(rows, sort, CITATION_KEYS);
  }, [citations, search, filters, sort]);

  // Acciones en lote: sanciones cumplidas (con «Deshacer») e imprimir citaciones.
  const { can } = useRouteContext({ from: '/_authenticated' });
  const canManage = can('manage:all', 'Discipline');
  const [whatsapp, setWhatsapp] = useState<WhatsappTarget | null>(null);
  const recordSelection = useBatchSelection(filteredRecords);
  const citationSelection = useBatchSelection(filteredCitations);
  const [batchBusy, during] = useBatchBusy();

  const fulfillSelected = () =>
    during(async () => {
      const rows = recordSelection.selectedItems;
      const pending = rows.filter((r) => r.sanctionStatus === 'ACTIVE');
      const skipped = rows.length - pending.length;
      if (!pending.length) return void toast.info('Ninguna de las elegidas tiene una sanción vigente.');
      const { failed } = await runBatch({
        items: pending,
        nameOf: (r) => studentFullName(r.student),
        progress: 'Marcando sanciones cumplidas',
        success: (n) => plural(n, 'sanción cumplida', 'sanciones cumplidas'),
        description: skipped ? `${skipped} no ${skipped === 1 ? 'estaba vigente y no cambió' : 'estaban vigentes y no cambiaron'}.` : undefined,
        run: (r) => DisciplineService.updateSanctionStatus(r.id, 'FULFILLED'),
        undo: (r) => DisciplineService.updateSanctionStatus(r.id, r.sanctionStatus),
        refresh: () => boardQuery.refetch(),
      });
      const failedIds = failed.map((f) => f.item.id);
      recordSelection.deselect(rows.map((r) => r.id).filter((id) => !failedIds.includes(id)));
    });

  const printSelected = () =>
    during(async () => {
      const valid = citationSelection.selectedItems.filter((c) => c.status !== 'CANCELLED');
      if (!valid.length) return void toast.info('Las citaciones elegidas están canceladas.');
      const items = capBatch(valid, CITATION_BATCH_MAX);
      const ok = await exportPdf({
        title: `Citaciones · ${items.length}`,
        errorMessage: 'No se pudo generar el PDF de las citaciones.',
        run: () => exportCitations(items),
      });
      if (ok) citationSelection.clearSelection();
    });

  // Handlers
  const resetRecordForm = () => {
    setRecordStudent(null);
    setFaultTitle('');
    setFaultDescription('');
    setFaultLocation('');
    setReparatoryAction('');
    setWitnesses('');
  };

  const handleCreateRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recordStudent) {
      toast.warning('Selecciona primero al estudiante.');
      return;
    }
    if (!academicYearId) {
      toast.warning('No hay una gestión académica vigente.');
      return;
    }
    setSubmittingRecord(true);
    try {
      await DisciplineService.createRecord({
        studentId: recordStudent.studentId,
        academicYearId,
        faultType,
        title: faultTitle.trim(),
        description: faultDescription.trim(),
        incidentDate: incidentDate ? new Date(`${incidentDate}T12:00:00`).toISOString() : undefined,
        location: faultLocation.trim() || undefined,
        sanction: reparatoryAction.trim() || undefined,
        witnesses: witnesses.trim() || undefined,
      });
      setIsRecordDrawerOpen(false);
      resetRecordForm();
      await loadData();
    } catch (caught) {
      const err = asApiError(caught);
      toast.error(apiErrorMessage(err, 'Error al registrar falta disciplinaria.'));
    } finally {
      setSubmittingRecord(false);
    }
  };

  const openCitationDrawer = (record?: DisciplinaryRecord) => {
    // Nunca arrastrar el documento de otro estudiante.
    setCitationDocument(null);
    if (record) {
      setCitationStudent(pickedFromRecord(record));
      setCitationRecordId(record.id);
      setCitationReason('DISCIPLINARY');
      setCitationTitle(`Citación por: ${record.title}`);
    } else {
      setCitationStudent(null);
      setCitationRecordId(undefined);
    }
    setIsCitationDrawerOpen(true);
  };

  const handleCreateCitation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!citationStudent) {
      toast.warning('Selecciona primero al estudiante.');
      return;
    }
    setSubmittingCitation(true);
    try {
      await DisciplineService.createCitation({
        studentId: citationStudent.studentId,
        guardianId: citationGuardianId || undefined,
        disciplinaryRecordId: citationRecordId,
        reason: citationReason,
        title: citationTitle.trim(),
        description: citationDetail.trim(),
        scheduledDate: new Date(citationDate).toISOString(),
        location: citationLocation.trim() || undefined,
      }, citationDocument);
      setIsCitationDrawerOpen(false);
      setCitationStudent(null);
      setCitationRecordId(undefined);
      setCitationTitle('');
      setCitationDetail('');
      setCitationDate('');
      setCitationDocument(null);
      list.set({ tab: 'citations' });
      await loadData();
    } catch (caught) {
      const err = asApiError(caught);
      toast.error(apiErrorMessage(err, 'Error al emitir citación digital.'));
    } finally {
      setSubmittingCitation(false);
    }
  };

  const handleResolveCitation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCitationForResolve || !meetingMinutes.trim()) return;
    setSubmittingResolution(true);
    try {
      await DisciplineService.resolveCitation(selectedCitationForResolve.id, {
        attendanceMinutes: meetingMinutes.trim(),
        status: resolveStatus,
      });
      setSelectedCitationForResolve(null);
      setMeetingMinutes('');
      setResolveStatus('ATTENDED');
      await loadData();
    } catch (caught) {
      const err = asApiError(caught);
      toast.error(apiErrorMessage(err, 'Error al redactar el acta de la citación.'));
    } finally {
      setSubmittingResolution(false);
    }
  };

  /**
   * Al anular una falta con citas por venir, pregunta si también se cancelan (DECISIONES_UX
   * §5.2). Devuelve `true` si se cancelaron: eso ya no se deshace y no se ofrece «Deshacer».
   */
  const cancelOpenCitations = async (record: DisciplinaryRecord) => {
    const open = (record.citations ?? []).filter((c) => !isClosed(c.status));
    if (!open.length) return false;
    const one = open.length === 1;
    const ok = await confirm({
      title: one ? `¿Cancelar también la citación ${open[0].citationNumber}?` : `¿Cancelar también las ${open.length} citaciones pendientes?`,
      description: `La falta de ${studentFullName(record.student)} quedó anulada.`,
      consequences: [
        ...open.map((c) => `${c.citationNumber}: ${formatDate(c.scheduledDate)}, ${formatTime(c.scheduledDate)}`),
        'La cancelación no llega como aviso al tutor: avísale si ya la había visto.',
      ],
      tone: 'danger',
      confirmLabel: one ? 'Cancelar la citación' : 'Cancelar las citaciones',
      cancelLabel: one ? 'Mantener la cita' : 'Mantener las citas',
    });
    if (!ok) return false;
    const { failed } = await runBatch({
      items: open,
      nameOf: (c) => c.citationNumber,
      progress: 'Cancelando citaciones',
      success: (n) => `Falta anulada y ${plural(n, 'citación cancelada', 'citaciones canceladas')}`,
      run: (c) =>
        DisciplineService.resolveCitation(c.id, {
          attendanceMinutes: 'Citación cancelada porque se anuló la falta.',
          status: 'CANCELLED',
        }),
      refresh: () => boardQuery.refetch(),
    });
    return failed.length < open.length;
  };

  // Reversible y no avisa a nadie → sin confirmación y con «Deshacer» (DECISIONES_UX §2.2).
  const handleUpdateSanctionStatus = async (
    record: DisciplinaryRecord,
    newStatus: DisciplinarySanctionStatus
  ) => {
    const previous = record.sanctionStatus;
    if (previous === newStatus) return;
    try {
      await DisciplineService.updateSanctionStatus(record.id, newStatus);
      await loadData();
      if (newStatus === 'CANCELLED' && (await cancelOpenCitations(record))) return;
      offerUndo({
        message: `Sanción de ${studentFullName(record.student)}: ${SANCTION_LABELS[newStatus]}`,
        description: record.title,
        undo: () => DisciplineService.updateSanctionStatus(record.id, previous).then(() => loadData()),
      });
    } catch (err) {
      logger.error('Error al actualizar estado de sanción:', err);
      toast.error(apiErrorMessage(asApiError(err), 'No se pudo cambiar el estado de la sanción.'));
    }
  };

  return (
    <div className="flex flex-col gap-6 w-full pb-16 animate-in fade-in duration-300">
      {/* HEADER PRINCIPAL */}
      <PageHeader
        trail={[{ label: activeTab === 'kardex' ? 'Kárdex disciplinario' : 'Citaciones a padres' }]}
        title="Regencia y convivencia"
        description="Faltas de los estudiantes, su cumplimiento y las citas con los tutores."
      >
        {/* En una gestión cerrada el kárdex es solo de consulta. */}
        {yearClosed ? null : activeTab === 'kardex' ? (
          <PageHeaderButton variant="primary" icon={Plus} onClick={() => setIsRecordDrawerOpen(true)}>
            Registrar falta
          </PageHeaderButton>
        ) : (
          <PageHeaderButton variant="primary" icon={Send} onClick={() => openCitationDrawer()}>
            Emitir citación
          </PageHeaderButton>
        )}
      </PageHeader>

      {/* TABS DE NAVEGACIÓN */}
      <Tabs
        aria-label="Secciones de regencia"
        value={activeTab}
        onValueChange={(tab) => list.set({ tab })}
        items={[
          { value: 'kardex', label: 'Kárdex Disciplinario', icon: <FileText className="w-4 h-4" />, badge: records.length },
          { value: 'citations', label: 'Citaciones a Padres', icon: <UserCheck className="w-4 h-4" />, badge: citations.length },
        ]}
      />

      {/* BARRA DE BÚSQUEDA Y FILTROS */}
      <div className="flex flex-col gap-3">
        <SwissSearchInput
          value={list.text}
          onChange={list.setText}
          placeholder={
            activeTab === 'kardex'
              ? 'Buscar por estudiante, RUDE o descripción...'
              : 'Buscar por N° correlativo CIT, estudiante o apoderado...'
          }
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <SwissSelect
            value={filters.classroom}
            onChange={(classroom) => list.set({ classroom })}
            options={classroomOptions}
            placeholder="Todos los cursos"
          />
          {activeTab === 'kardex' ? (
            <>
              <SwissSelect
                value={filters.fault}
                onChange={(fault) => list.set({ fault })}
                options={FAULT_OPTIONS}
                placeholder="Todas las faltas"
              />
              <SwissSelect
                value={filters.sanction}
                onChange={(sanction) => list.set({ sanction })}
                options={SANCTION_OPTIONS}
                placeholder="Todo cumplimiento"
              />
            </>
          ) : (
            <SwissSelect
              value={filters.citation}
              onChange={(citation) => list.set({ citation })}
              options={CITATION_OPTIONS}
              placeholder="Todos los estados"
            />
          )}
          {activeTab === 'citations' && (
            <SwissSelect
              value={filters.when}
              onChange={(when) => list.set({ when })}
              options={WHEN_OPTIONS}
              placeholder="Todas las fechas"
              icon={CalendarDays}
            />
          )}
        </div>
      </div>

      <FilterChips
        total={activeTab === 'kardex' ? filteredRecords.length : filteredCitations.length}
        entity={activeTab === 'kardex' ? ['falta', 'faltas'] : ['citación', 'citaciones']}
        isFetching={loading}
        onClearAll={list.clear}
        chips={[
          list.q && { key: 'q', label: 'Búsqueda', value: list.q, onRemove: list.clearText },
          filters.classroom !== 'ALL' && {
            key: 'classroom',
            label: 'Curso',
            value: filters.classroom,
            onRemove: () => list.set({ classroom: '' }),
          },
          activeTab === 'kardex' &&
            filters.fault !== 'ALL' && {
              key: 'fault',
              label: 'Falta',
              value: nameOf(FAULT_OPTIONS, filters.fault),
              onRemove: () => list.set({ fault: '' }),
            },
          activeTab === 'kardex' &&
            filters.sanction !== 'ALL' && {
              key: 'sanction',
              label: 'Cumplimiento',
              value: nameOf(SANCTION_OPTIONS, filters.sanction),
              onRemove: () => list.set({ sanction: '' }),
            },
          activeTab === 'citations' &&
            filters.citation !== 'ALL' && {
              key: 'citation',
              label: 'Estado',
              value: nameOf(CITATION_OPTIONS, filters.citation),
              onRemove: () => list.set({ citation: '' }),
            },
          activeTab === 'citations' &&
            filters.when !== 'ALL' && {
              key: 'when',
              label: 'Cita',
              value: nameOf(WHEN_OPTIONS, filters.when),
              onRemove: () => list.set({ when: '' }),
            },
        ]}
      />

      {/* CONTENIDO DE TAB 1: KÁRDEX DISCIPLINARIO */}
      {activeTab === 'kardex' && (
        <SwissTableContainer viewId="discipline-records" fixedColumns={['Estudiante / Curso']} sort={list.sort} sortColumns={RECORD_SORT} isFetching={loading}>
          {loading ? (
            <div className="flex items-center justify-center gap-2 p-16 text-micro font-black uppercase tracking-widest text-uecg-gray">
              <Spinner size="md" label="" className="text-uecg-blue" /> Cargando kárdex disciplinario...
            </div>
          ) : filteredRecords.length === 0 ? (
            <SwissEmptyState
              icon={FileText}
              title={list.isFiltered ? 'Ninguna falta coincide con los filtros' : 'Sin faltas registradas'}
              description={
                list.isFiltered ? 'Quita algún filtro para ver más.' : 'No se encontraron registros de faltas disciplinarias.'
              }
            />
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-uecg-line bg-uecg-surface/50 text-caption font-bold uppercase tracking-wider text-uecg-secondary">
                  {canManage && (
                    <th className="py-2.5 px-3 text-center w-10">
                      <SelectBox
                        label="Seleccionar todo lo que se ve"
                        checked={recordSelection.isAllSelected}
                        indeterminate={recordSelection.isIndeterminate}
                        onToggle={recordSelection.toggleSelectAll}
                      />
                    </th>
                  )}
                  <SortTh sort={list.sort} column="date" className="py-2.5 px-3">Fecha</SortTh>
                  <SortTh sort={list.sort} column="student" className="py-2.5 px-3">Estudiante / Curso</SortTh>
                  <SortTh sort={list.sort} column="fault" className="py-2.5 px-3">Tipificación</SortTh>
                  <th className="py-2.5 px-3">Hecho / Descripción</th>
                  <th className="py-2.5 px-3">Acción Reparatoria</th>
                  <SortTh sort={list.sort} column="status" className="py-2.5 px-3">Cumplimiento</SortTh>
                  <SortTh sort={list.sort} column="by" className="py-2.5 px-3">Registrado Por</SortTh>
                </tr>
              </thead>
              <tbody className="divide-y divide-uecg-line text-xs tabular-nums">
                {filteredRecords.map((r) => {
                  const classroom = classroomLabel(r.student?.enrollments?.[0]?.classroom);
                  const hasCitation = (r.citations?.length ?? 0) > 0;
                  return (
                    <tr key={r.id} className="hover:bg-uecg-surface/25 transition-colors">
                      {canManage && (
                        <td className="py-3 px-3 text-center w-10">
                          <SelectBox
                            label={`Seleccionar la falta de ${studentFullName(r.student)}`}
                            checked={recordSelection.isSelected(r.id)}
                            onToggle={() => recordSelection.toggleSelect(r.id)}
                          />
                        </td>
                      )}
                      <td className="py-3 px-3 text-uecg-secondary whitespace-nowrap">
                        {formatDate(r.incidentDate)}
                      </td>
                      <td className="py-3 px-3 font-sans">
                        <div className="font-bold text-uecg-black">
                          {studentFullName(r.student)}
                        </div>
                        <div className="text-micro text-uecg-secondary tabular-nums">
                          {classroom}
                          {r.student?.rudeCode ? ` • RUDE ${r.student.rudeCode}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-block px-2 py-0.5 text-micro font-bold tracking-wider ${
                            r.faultType === 'LEVE'
                              ? 'bg-amber-100 text-amber-800 border border-amber-300'
                              : r.faultType === 'GRAVE'
                              ? 'bg-orange-100 text-orange-800 border border-orange-300'
                              : 'bg-red-100 text-red-800 border border-red-300'
                          }`}
                        >
                          {r.faultType.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-sans max-w-xs text-xs text-uecg-black">
                        <div className="font-bold">{r.title}</div>
                        <div className="text-uecg-secondary line-clamp-2">{r.description}</div>
                        {r.location && (
                          <div className="text-micro text-uecg-secondary">Lugar: {r.location}</div>
                        )}
                      </td>
                      <td className="py-3 px-3 font-sans text-xs text-uecg-secondary">
                        {r.sanction || 'Ninguna especificada'}
                      </td>
                      <td className="py-3 px-3">
                        <SwissFormSelect
                          value={r.sanctionStatus}
                          onChange={(e) =>
                            handleUpdateSanctionStatus(
                              r,
                              e.target.value as DisciplinarySanctionStatus
                            )
                          }
                          aria-label={`Cumplimiento de la falta de ${studentFullName(r.student)}`}
                          disabled={!canManage}
                          className={`!min-h-0 min-w-28 text-micro font-bold px-2 py-1 ${
                            r.sanctionStatus === 'FULFILLED'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                              : r.sanctionStatus === 'CANCELLED'
                              ? 'bg-gray-100 text-gray-700 border-gray-300'
                              : 'bg-amber-50 text-amber-800 border-amber-300'
                          }`}
                        >
                          <option value="ACTIVE">VIGENTE</option>
                          <option value="FULFILLED">CUMPLIDA</option>
                          <option value="CANCELLED">ANULADA</option>
                        </SwissFormSelect>
                      </td>
                      <td className="py-3 px-3 text-caption font-sans text-uecg-secondary">
                        <div>{r.reportedBy?.fullName ?? 'Regencia'}</div>
                        {/* Solo se cita por una falta vigente (DECISIONES_UX §5.2; la API también lo exige). */}
                        {canManage && !yearClosed && r.sanctionStatus === 'ACTIVE' && (
                          <button
                            type="button"
                            onClick={() => openCitationDrawer(r)}
                            className="mt-1.5 flex items-center gap-1 whitespace-nowrap text-micro font-black uppercase tracking-wider text-uecg-blue hover:underline"
                          >
                            <Send className="w-3 h-3" />
                            {hasCitation ? 'Citar de nuevo' : 'Citar al tutor'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </SwissTableContainer>
      )}

      {/* CONTENIDO DE TAB 2: CITACIONES A PADRES */}
      {activeTab === 'citations' && (
        <SwissTableContainer viewId="discipline-citations" fixedColumns={['Estudiante / Tutor']} sort={list.sort} sortColumns={CITATION_SORT} isFetching={loading}>
          {loading ? (
            <div className="flex items-center justify-center gap-2 p-16 text-micro font-black uppercase tracking-widest text-uecg-gray">
              <Spinner size="md" label="" className="text-uecg-blue" /> Cargando citaciones a padres...
            </div>
          ) : filteredCitations.length === 0 ? (
            <SwissEmptyState
              icon={FileText}
              title={list.isFiltered ? 'Ninguna citación coincide con los filtros' : 'Sin citaciones'}
              description={list.isFiltered ? 'Quita algún filtro para ver más.' : 'No se encontraron citaciones emitidas.'}
            />
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-uecg-line bg-uecg-surface/50 text-caption font-bold uppercase tracking-wider text-uecg-secondary">
                  <th className="py-2.5 px-3 text-center w-10">
                    <SelectBox
                      label="Seleccionar todo lo que se ve"
                      checked={citationSelection.isAllSelected}
                      indeterminate={citationSelection.isIndeterminate}
                      onToggle={citationSelection.toggleSelectAll}
                    />
                  </th>
                  <SortTh sort={list.sort} column="number" className="py-2.5 px-3">Correlativo</SortTh>
                  <SortTh sort={list.sort} column="student" className="py-2.5 px-3">Estudiante / Tutor</SortTh>
                  <th className="py-2.5 px-3">Motivo</th>
                  <SortTh sort={list.sort} column="date" className="py-2.5 px-3">Cita Programada</SortTh>
                  <SortTh sort={list.sort} column="status" className="py-2.5 px-3">Respuesta del tutor</SortTh>
                  <th className="py-2.5 px-3">Acta</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-uecg-line text-xs tabular-nums">
                {filteredCitations.map((c) => {
                  const closed = isClosed(c.status);
                  const guardianName = c.guardian
                    ? `${c.guardian.names} ${c.guardian.lastNamePaterno}`
                    : 'Todos los tutores';
                  const badge: Record<string, string> = {
                    PENDING: 'text-amber-700 bg-amber-50 border-amber-200',
                    NOTIFIED: 'text-sky-700 bg-sky-50 border-sky-200',
                    CONFIRMED_BY_PARENT: 'text-emerald-700 bg-emerald-50 border-emerald-200',
                    ATTENDED: 'text-blue-700 bg-blue-50 border-blue-200',
                    UNATTENDED: 'text-red-700 bg-red-50 border-red-200',
                    CANCELLED: 'text-gray-700 bg-gray-100 border-gray-300',
                  };
                  const StatusIcon =
                    c.status === 'UNATTENDED' || c.status === 'CANCELLED'
                      ? XCircle
                      : c.status === 'PENDING' || c.status === 'NOTIFIED'
                      ? Clock
                      : CheckCircle2;

                  return (
                    <tr key={c.id} className="hover:bg-uecg-surface/25 transition-colors">
                      <td className="py-3 px-3 text-center w-10">
                        <SelectBox
                          label={`Seleccionar la citación ${c.citationNumber}`}
                          checked={citationSelection.isSelected(c.id)}
                          onToggle={() => citationSelection.toggleSelect(c.id)}
                        />
                      </td>
                      <td className="py-3 px-3 font-bold text-uecg-primary whitespace-nowrap">
                        {c.citationNumber}
                      </td>
                      <td className="py-3 px-3 font-sans">
                        <div className="font-bold text-uecg-black">
                          {studentFullName(c.student)}
                        </div>
                        <div className="text-micro text-uecg-secondary tabular-nums">
                          {classroomLabel(c.student?.enrollments?.[0]?.classroom)}
                        </div>
                        <div className="text-caption text-uecg-secondary">Tutor: {guardianName}</div>
                        {c.guardian?.phone && (
                          <div className="text-micro text-uecg-secondary tabular-nums">
                            Tel: {c.guardian.phone}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 font-sans">
                        <span className="inline-block text-micro font-bold px-1.5 py-0.5 bg-uecg-surface border border-uecg-line mb-1">
                          {CITATION_REASON_LABELS[c.reason] ?? c.reason}
                        </span>
                        <div className="text-xs font-bold text-uecg-black">{c.title}</div>
                        <div className="text-xs text-uecg-secondary line-clamp-2">
                          {c.description}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-sans whitespace-nowrap">
                        <div className="font-bold text-uecg-black">
                          {formatDate(c.scheduledDate)}
                        </div>
                        <div className="text-caption text-uecg-secondary tabular-nums">
                          {formatTime(c.scheduledDate)}
                        </div>
                        <div className="text-micro text-uecg-secondary">{c.location}</div>
                      </td>
                      <td className="py-3 px-3 font-sans">
                        <div
                          className={`flex items-center gap-1.5 px-2 py-1 border w-fit ${badge[c.status]}`}
                        >
                          <StatusIcon className="w-3.5 h-3.5" />
                          <span className="text-micro font-bold uppercase">
                            {CITATION_STATUS_LABELS[c.status]}
                          </span>
                        </div>
                        {c.parentConfirmedAt && (
                          <div className="text-micro text-uecg-secondary mt-1">
                            Acuse: {formatDate(c.parentConfirmedAt)} {formatTime(c.parentConfirmedAt)}
                          </div>
                        )}
                        {c.parentResponseNotes && (
                          <p className="text-micro text-emerald-800 italic mt-1 font-sans">
                            "{c.parentResponseNotes}"
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <button
                          onClick={() => {
                            setSelectedCitationForResolve(c);
                            setMeetingMinutes(c.attendanceMinutes || '');
                            setResolveStatus(
                              c.status === 'UNATTENDED' || c.status === 'CANCELLED'
                                ? c.status
                                : 'ATTENDED'
                            );
                          }}
                          className={
                            closed
                              ? 'px-2.5 py-1.5 border border-uecg-line hover:bg-uecg-surface text-uecg-black text-micro font-bold uppercase tracking-wider flex items-center gap-1.5'
                              : 'px-2.5 py-1.5 bg-uecg-primary hover:bg-uecg-primary/95 text-white text-micro font-bold uppercase tracking-wider flex items-center gap-1.5 shadow-sm'
                          }
                        >
                          {closed ? (
                            <FileText className="w-3 h-3" />
                          ) : (
                            <MessageSquare className="w-3 h-3" />
                          )}
                          <span>{closed ? 'Ver Acta' : 'Registrar Resultado'}</span>
                        </button>
                        {c.documentFileId && (
                          <DocumentButtons
                            noun="documento"
                            student={studentFullName(c.student)}
                            load={() => DisciplineService.getCitationDocument(c.id)}
                            remove={canManage ? () => DisciplineService.removeCitationDocument(c.id) : undefined}
                            onRemoved={() => void loadData()}
                            keeps="La citación se conserva. Los tutores ya no podrán abrirlo en la app."
                          />
                        )}
                        {!closed && canWriteWhatsapp(can) && new Date(c.scheduledDate) > new Date() && (
                          <button
                            onClick={() =>
                              setWhatsapp({
                                studentId: c.studentId,
                                studentName: studentFullName(c.student),
                                kind: 'CITATION',
                                citationId: c.id,
                                guardianId: c.guardian?.id,
                              })
                            }
                            aria-label={`Escribir por WhatsApp sobre la citación ${c.citationNumber}`}
                            className="mt-1.5 px-2.5 py-1.5 border border-uecg-line hover:bg-uecg-surface text-uecg-black text-micro font-bold uppercase tracking-wider flex items-center gap-1.5"
                          >
                            <MessageCircle className="w-3 h-3" />
                            <span>WhatsApp</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </SwissTableContainer>
      )}

      {activeTab === 'kardex' ? (
        <SwissBatchActionBar
          key="kardex"
          selectedCount={recordSelection.selectedCount}
          hiddenCount={recordSelection.hiddenCount}
          entity={['falta', 'faltas']}
          onClear={recordSelection.clearSelection}
          busy={batchBusy}
          actions={[
            canManage && { label: 'Marcar cumplidas', icon: CheckCircle2, variant: 'primary', onClick: () => void fulfillSelected() },
          ]}
        />
      ) : (
        <SwissBatchActionBar
          key="citations"
          selectedCount={citationSelection.selectedCount}
          hiddenCount={citationSelection.hiddenCount}
          entity={['citación', 'citaciones']}
          onClear={citationSelection.clearSelection}
          busy={batchBusy}
          actions={[{ label: 'Imprimir citaciones', icon: Printer, variant: 'primary', onClick: () => void printSelected() }]}
        />
      )}

      {/* DRAWER: REGISTRAR FALTA DISCIPLINARIA */}
      <DrawerShell
        isOpen={isRecordDrawerOpen}
        onClose={() => setIsRecordDrawerOpen(false)}
        maxWidth="max-w-[480px]"
        header={
          <DrawerHeader
            title="Registrar falta"
            kicker="Regencia"
            onClose={() => setIsRecordDrawerOpen(false)}
            variant="default"
          />
        }
      >
        <form onSubmit={handleCreateRecord} className="flex flex-col flex-1 min-h-0 text-xs font-sans">
          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-6 flex flex-col gap-4">
          <div>
            <label className="block font-bold text-uecg-black uppercase text-caption mb-1">
              Estudiante *
            </label>
            <StudentPicker
              academicYearId={academicYearId}
              value={recordStudent}
              onChange={setRecordStudent}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-uecg-black uppercase text-caption mb-1">
                Tipo de Falta *
              </label>
              <SwissFormSelect
                value={faultType}
                onChange={(e) => setFaultType(e.target.value as DisciplinaryFaultType)}
                className="uecg-field w-full"
              >
                <option value="LEVE">LEVE</option>
                <option value="GRAVE">GRAVE</option>
                <option value="MUY_GRAVE">MUY GRAVE</option>
              </SwissFormSelect>
            </div>
            <div>
              <label className="block font-bold text-uecg-black uppercase text-caption mb-1">
                Fecha del Hecho *
              </label>
              <DateField
                value={incidentDate}
                onChange={(e) => setIncidentDate(e.target.value)}
                max={todayLocal}
                className="tabular-nums" wrapperClassName="w-full"
                required
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-uecg-black uppercase text-caption mb-1">
              Título / Resumen *
            </label>
            <input
              type="text"
              value={faultTitle}
              onChange={(e) => setFaultTitle(e.target.value)}
              placeholder="Ej. Agresión verbal a un compañero"
              className="uecg-field w-full"
              required
            />
          </div>

          <div>
            <label className="block font-bold text-uecg-black uppercase text-caption mb-1">
              Descripción de los Hechos *
            </label>
            <SwissTextarea
              rows={4}
              value={faultDescription}
              onChange={(e) => setFaultDescription(e.target.value)}
              placeholder="Describa objetivamente los hechos acontecidos..."
              className="uecg-field w-full"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-uecg-black uppercase text-caption mb-1">
                Lugar
              </label>
              <input
                type="text"
                value={faultLocation}
                onChange={(e) => setFaultLocation(e.target.value)}
                placeholder="Ej. Patio, aula 3"
                className="uecg-field w-full"
              />
            </div>
            <div>
              <label className="block font-bold text-uecg-black uppercase text-caption mb-1">
                Testigos
              </label>
              <input
                type="text"
                value={witnesses}
                onChange={(e) => setWitnesses(e.target.value)}
                placeholder="Docentes o compañeros presentes"
                className="uecg-field w-full"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-uecg-black uppercase text-caption mb-1">
              Acción Reparatoria / Sanción Pedagógica
            </label>
            <SwissTextarea
              rows={2}
              value={reparatoryAction}
              onChange={(e) => setReparatoryAction(e.target.value)}
              placeholder="Ej. Limpieza comunitaria de biblioteca, trabajo de investigación, etc."
              className="uecg-field w-full"
            />
          </div>

          </div>

          <div className="shrink-0 px-6 py-4 border-t border-uecg-line bg-uecg-surface flex justify-end gap-2">
            <Button variant="secondary"
              onClick={() => setIsRecordDrawerOpen(false)}
            >
              Cancelar
            </Button>
            <Button variant="primary"
              type="submit"
              disabled={submittingRecord || !recordStudent}
            >
              <Plus className="w-4 h-4" />
              <span>{submittingRecord ? 'Guardando...' : 'Registrar falta'}</span>
            </Button>
          </div>
        </form>
      </DrawerShell>

      {/* DRAWER: EMITIR CITACIÓN A PADRES */}
      <DrawerShell
        isOpen={isCitationDrawerOpen}
        onClose={() => setIsCitationDrawerOpen(false)}
        maxWidth="max-w-[500px]"
        header={
          <DrawerHeader
            title="Citar al tutor"
            kicker="Regencia"
            onClose={() => setIsCitationDrawerOpen(false)}
            variant="default"
          />
        }
      >
        <form onSubmit={handleCreateCitation} className="flex flex-col flex-1 min-h-0 text-xs font-sans">
          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-6 flex flex-col gap-4">
          <div>
            <label className="block font-bold text-uecg-black uppercase text-caption mb-1">
              Estudiante *
            </label>
            <StudentPicker
              academicYearId={academicYearId}
              value={citationStudent}
              onChange={(s) => {
                setCitationStudent(s);
                setCitationRecordId(undefined);
              }}
            />
          </div>

          <div>
            <label className="block font-bold text-uecg-black uppercase text-caption mb-1">
              Tutor Destinatario
            </label>
            <SwissFormSelect
              value={citationGuardianId}
              onChange={(e) => setCitationGuardianId(e.target.value)}
              disabled={!citationStudent || loadingGuardians}
              className="uecg-field w-full"
            >
              <option value="">
                {loadingGuardians ? 'Cargando tutores...' : 'Todos los tutores vinculados'}
              </option>
              {guardians.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.label}
                </option>
              ))}
            </SwissFormSelect>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-uecg-black uppercase text-caption mb-1">
                Motivo *
              </label>
              <SwissFormSelect
                value={citationReason}
                onChange={(e) => setCitationReason(e.target.value as CitationReason)}
                className="uecg-field w-full"
              >
                {(Object.keys(CITATION_REASON_LABELS) as CitationReason[]).map((k) => (
                  <option key={k} value={k}>
                    {CITATION_REASON_LABELS[k]}
                  </option>
                ))}
              </SwissFormSelect>
            </div>
            <div>
              <label className="block font-bold text-uecg-black uppercase text-caption mb-1">
                Fecha y Hora de la Cita *
              </label>
              <input
                type="datetime-local"
                value={citationDate}
                min={`${todayLocal}T00:00`}
                onChange={(e) => setCitationDate(e.target.value)}
                className="uecg-field w-full tabular-nums"
                required
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-uecg-black uppercase text-caption mb-1">
              Asunto *
            </label>
            <input
              type="text"
              value={citationTitle}
              onChange={(e) => setCitationTitle(e.target.value)}
              placeholder="Ej. Reunión por inasistencias reiteradas"
              className="uecg-field w-full"
              required
            />
          </div>

          <div>
            <label className="block font-bold text-uecg-black uppercase text-caption mb-1">
              Lugar de la Cita
            </label>
            <input
              type="text"
              value={citationLocation}
              onChange={(e) => setCitationLocation(e.target.value)}
              className="uecg-field w-full"
            />
          </div>

          <div>
            <label className="block font-bold text-uecg-black uppercase text-caption mb-1">
              Detalle y Justificación *
            </label>
            <SwissTextarea
              rows={4}
              value={citationDetail}
              onChange={(e) => setCitationDetail(e.target.value)}
              placeholder="Explique el motivo puntual para conocimiento del padre..."
              className="uecg-field w-full"
              required
            />
          </div>

          <div>
            <span className="block font-bold text-uecg-black uppercase text-caption mb-1">
              Documento (opcional)
            </span>
            <DocumentField value={citationDocument} onChange={setCitationDocument} disabled={submittingCitation} />
            <p className="mt-1 text-caption text-uecg-gray">Lo podrán abrir en la app los tutores del estudiante.</p>
          </div>

          <div className="p-3 bg-uecg-warning-soft border border-uecg-warning/25 text-caption text-uecg-warning flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <p>
              Al emitirla recibe su número oficial y le llega un aviso al celular del tutor, si tiene
              la app, para que confirme que asistirá. El aviso no se puede retirar.
            </p>
          </div>

          </div>

          <div className="shrink-0 px-6 py-4 border-t border-uecg-line bg-uecg-surface flex justify-end gap-2">
            <Button variant="secondary"
              onClick={() => setIsCitationDrawerOpen(false)}
            >
              Cancelar
            </Button>
            <Button variant="primary"
              type="submit"
              disabled={submittingCitation || !citationStudent}
            >
              <Send className="w-4 h-4" />
              <span>{submittingCitation ? 'Emitiendo...' : 'Emitir citación'}</span>
            </Button>
          </div>
        </form>
      </DrawerShell>

      {/* MODAL / DRAWER: REDACTAR ACTA DE COMPROMISO TRAS REUNIÓN */}
      <DrawerShell
        isOpen={!!selectedCitationForResolve}
        onClose={() => setSelectedCitationForResolve(null)}
        maxWidth="max-w-[540px]"
        header={
          <DrawerHeader
            title={`Acta de compromiso: ${selectedCitationForResolve?.citationNumber ?? ''}`}
            kicker="Resultado de la cita"
            onClose={() => setSelectedCitationForResolve(null)}
            variant="blue"
          />
        }
      >
        <form onSubmit={handleResolveCitation} className="flex flex-col flex-1 min-h-0 text-xs font-sans">
          <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-6 flex flex-col gap-4">
          <div className="p-3 bg-uecg-surface border border-uecg-line flex flex-col gap-1">
            <div className="font-bold text-uecg-black">
              Estudiante: {studentFullName(selectedCitationForResolve?.student)}
            </div>
            <div className="text-uecg-secondary">
              Tutor:{' '}
              {selectedCitationForResolve?.guardian
                ? `${selectedCitationForResolve.guardian.names} ${selectedCitationForResolve.guardian.lastNamePaterno}`
                : 'Todos los tutores'}
            </div>
            <div className="text-uecg-secondary">
              Motivo:{' '}
              {selectedCitationForResolve
                ? CITATION_REASON_LABELS[selectedCitationForResolve.reason]
                : ''}{' '}
              — {selectedCitationForResolve?.title}
            </div>
          </div>

          <div>
            <label className="block font-bold text-uecg-black uppercase text-caption mb-1">
              Resultado de la Reunión *
            </label>
            <SwissFormSelect
              value={resolveStatus}
              onChange={(e) => setResolveStatus(e.target.value as CitationOutcome)}
              className="uecg-field w-full"
            >
              <option value="ATTENDED">El tutor asistió y firmó el acta</option>
              <option value="UNATTENDED">El tutor no se presentó</option>
              <option value="CANCELLED">La citación se canceló</option>
            </SwissFormSelect>
          </div>

          <div>
            <label className="block font-bold text-uecg-black uppercase text-caption mb-1">
              Acta de Conclusiones y Compromisos *
            </label>
            <SwissTextarea
              rows={8}
              value={meetingMinutes}
              onChange={(e) => setMeetingMinutes(e.target.value)}
              placeholder="Redacte los acuerdos suscritos entre regencia/dirección y el tutor, o el motivo de la ausencia/cancelación..."
              className="uecg-field w-full font-sans leading-relaxed"
              required
            />
          </div>

          </div>

          <div className="shrink-0 px-6 py-4 border-t border-uecg-line bg-uecg-surface flex justify-end gap-2">
            <Button variant="secondary"
              onClick={() => setSelectedCitationForResolve(null)}
            >
              Cerrar
            </Button>
            <Button variant="primary"
              type="submit"
              disabled={submittingResolution}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{submittingResolution ? 'Guardando...' : 'Guardar acta'}</span>
            </Button>
          </div>
        </form>
      </DrawerShell>

      <WhatsappDialog target={whatsapp} onClose={() => setWhatsapp(null)} />
    </div>
  );
}
